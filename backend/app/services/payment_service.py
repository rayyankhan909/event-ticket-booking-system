import secrets
import string
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.exceptions import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
    PaymentFailedError,
    ValidationBusinessError,
)
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.payment import DemoPayment, PaymentMethod, PaymentStatus
from app.models.seat import EventSeat, SeatingType
from app.services.booking_service import generate_unique_booking_reference
from app.services.seat_service import (
    finalize_seats_for_booking,
    lock_and_validate_seats_for_checkout,
    reserve_seats_for_user,
    sync_event_seat_counters,
)

_TXN_ALPHABET = string.ascii_uppercase + string.digits


def _generate_unique_transaction_id(db: Session) -> str:
    """Allocate a unique 11-character simulated transaction reference prefixed with TXN."""
    for _ in range(25):
        suffix = "".join(secrets.choice(_TXN_ALPHABET) for _ in range(8))
        candidate = f"TXN{suffix}"
        exists = db.scalar(
            select(DemoPayment.id).where(DemoPayment.transaction_id == candidate).limit(1)
        )
        if exists is None:
            return candidate
    raise ConflictError("Could not allocate a transaction reference. Please retry.")


def _hydrate_payment_seats(db: Session, payment: DemoPayment) -> DemoPayment:
    if payment.booking and payment.booking.seats:
        payment.seats = [
            {
                "id": bs.event_seat_id or bs.id,
                "section_name": bs.section_name,
                "seat_category": bs.seat_category,
                "row_label": bs.row_label,
                "seat_number": bs.seat_number,
                "price": bs.price_at_booking,
            }
            for bs in payment.booking.seats
        ]
    elif payment.seat_ids:
        seats = list(
            db.scalars(
                select(EventSeat)
                .where(EventSeat.id.in_(payment.seat_ids))
                .order_by(EventSeat.seat_order.asc(), EventSeat.id.asc())
            ).all()
        )
        payment.seats = [
            {
                "id": s.id,
                "section_name": s.section_name,
                "seat_category": s.seat_category,
                "row_label": s.row_label,
                "seat_number": s.seat_number,
                "price": s.price,
            }
            for s in seats
        ]
    else:
        payment.seats = []
    return payment


def _reload_payment(db: Session, payment_id: int) -> DemoPayment:
    stmt = (
        select(DemoPayment)
        .options(
            joinedload(DemoPayment.event),
            joinedload(DemoPayment.booking).joinedload(Booking.event),
            joinedload(DemoPayment.booking).selectinload(Booking.seats),
        )
        .where(DemoPayment.id == payment_id)
    )
    payment = db.scalar(stmt)
    if payment is None:
        raise NotFoundError("Payment session was not found.")
    return _hydrate_payment_seats(db, payment)


def initiate_demo_payment(
    db: Session,
    *,
    user_id: int,
    event_id: int,
    ticket_count: int | None = None,
    seat_ids: list[int] | None = None,
) -> DemoPayment:
    """Create a pending demo checkout session without permanently booking seats until confirmation."""
    event = db.scalar(select(Event).where(Event.id == event_id))
    if event is None:
        raise NotFoundError(f"Event with id {event_id} was not found.")

    now = datetime.now(timezone.utc)
    if event.event_datetime <= now:
        raise ConflictError("Cannot initiate payment for an event that has already started or passed.")

    if event.seating_type == SeatingType.ASSIGNED.value:
        if not seat_ids:
            raise ValidationBusinessError(
                "Seat selection is required for assigned-seating events."
            )
        try:
            reservation = reserve_seats_for_user(
                db,
                event_id=event.id,
                user_id=user_id,
                seat_ids=seat_ids,
                commit=False,
            )
            qty = len(reservation["seats"])
            total_amount = reservation["total_amount"]
            avg_price = (total_amount / qty).quantize(Decimal("0.01"))
            payment = DemoPayment(
                transaction_id=_generate_unique_transaction_id(db),
                user_id=user_id,
                event_id=event.id,
                ticket_count=qty,
                price_per_ticket=avg_price,
                total_amount=total_amount,
                status=PaymentStatus.PENDING.value,
                seat_ids=[s["id"] for s in reservation["seats"]],
                reservation_expires_at=reservation["reservation_expires_at"],
                created_at=now,
                updated_at=now,
            )
            db.add(payment)
            db.commit()
            return _reload_payment(db, payment.id)
        except Exception:
            db.rollback()
            raise

    if ticket_count is None or ticket_count < 1:
        raise ValidationBusinessError("Ticket count must be at least 1.")
    if ticket_count > event.available_seats:
        raise ConflictError(
            f"Not enough seats available. Requested {ticket_count}, available {event.available_seats}."
        )

    price_snapshot = event.ticket_price
    total_amount = price_snapshot * ticket_count

    payment = DemoPayment(
        transaction_id=_generate_unique_transaction_id(db),
        user_id=user_id,
        event_id=event.id,
        ticket_count=ticket_count,
        price_per_ticket=price_snapshot,
        total_amount=total_amount,
        status=PaymentStatus.PENDING.value,
        created_at=now,
        updated_at=now,
    )
    db.add(payment)
    db.commit()
    return _reload_payment(db, payment.id)


def get_demo_payment_for_user(
    db: Session,
    *,
    transaction_id: str,
    user_id: int,
) -> DemoPayment:
    """Return a persisted demo checkout session belonging to the authenticated caller."""
    stmt = (
        select(DemoPayment)
        .options(
            joinedload(DemoPayment.event),
            joinedload(DemoPayment.booking).joinedload(Booking.event),
            joinedload(DemoPayment.booking).selectinload(Booking.seats),
        )
        .where(DemoPayment.transaction_id == transaction_id.strip().upper())
    )
    payment = db.scalar(stmt)
    if payment is None:
        raise NotFoundError(f"Transaction '{transaction_id}' was not found.")
    if payment.user_id != user_id:
        raise ForbiddenError("You can only view your own payment sessions.")
    return _hydrate_payment_seats(db, payment)


def confirm_demo_payment(
    db: Session,
    *,
    transaction_id: str,
    user_id: int,
    payment_method: PaymentMethod,
    idempotency_key: str | None = None,
    simulate_failure: bool = False,
) -> DemoPayment:
    """Idempotently confirm a demo payment and atomically book seats inside a DB transaction."""
    normalized_txn = transaction_id.strip().upper()
    committed_failure_detail: str | None = None

    try:
        payment = db.scalar(
            select(DemoPayment)
            .where(DemoPayment.transaction_id == normalized_txn)
            .with_for_update()
        )
        if payment is None:
            raise NotFoundError(f"Transaction '{transaction_id}' was not found.")
        if payment.user_id != user_id:
            raise ForbiddenError("You can only confirm your own payment sessions.")

        # Idempotent return when this payment attempt has already confirmed its booking
        if payment.status == PaymentStatus.SUCCEEDED.value and payment.booking_id is not None:
            db.commit()
            return _reload_payment(db, payment.id)

        if idempotency_key is not None:
            existing_by_key = db.scalar(
                select(DemoPayment).where(
                    DemoPayment.user_id == user_id,
                    DemoPayment.idempotency_key == idempotency_key,
                    DemoPayment.status == PaymentStatus.SUCCEEDED.value,
                    DemoPayment.booking_id.is_not(None),
                )
            )
            if existing_by_key is not None:
                db.commit()
                return _reload_payment(db, existing_by_key.id)

        now = datetime.now(timezone.utc)

        if simulate_failure:
            detail = "Simulated demo payment failed. No real money was charged and no tickets were booked."
            payment.status = PaymentStatus.FAILED.value
            payment.payment_method = payment_method.value
            payment.failure_reason = detail
            payment.updated_at = now
            db.commit()
            committed_failure_detail = detail
        else:
            event = db.scalar(
                select(Event)
                .where(Event.id == payment.event_id)
                .with_for_update()
            )
            if event is None:
                raise NotFoundError(f"Event with id {payment.event_id} was not found.")
            if event.event_datetime <= now:
                raise ConflictError("Cannot confirm booking for an event that has already started or passed.")
            if event.seating_type == SeatingType.ASSIGNED.value:
                locked_seats = lock_and_validate_seats_for_checkout(
                    db,
                    event=event,
                    seat_ids=payment.seat_ids or [],
                    user_id=user_id,
                    now=now,
                )
                qty = len(locked_seats)
                total_amount = sum((s.price for s in locked_seats), Decimal("0.00")).quantize(Decimal("0.01"))
                price_snapshot = (total_amount / qty).quantize(Decimal("0.01"))

                booking = Booking(
                    booking_reference=generate_unique_booking_reference(db),
                    user_id=user_id,
                    event_id=event.id,
                    ticket_count=qty,
                    price_per_ticket=price_snapshot,
                    total_amount=total_amount,
                    status=BookingStatus.CONFIRMED.value,
                    booked_at=now,
                )
                db.add(booking)
                db.flush()
                finalize_seats_for_booking(db, booking=booking, seats=locked_seats, now=now)
                sync_event_seat_counters(db, event.id, now=now)
            else:
                if payment.ticket_count > event.available_seats:
                    raise ConflictError(
                        f"Not enough seats available. Requested {payment.ticket_count}, available {event.available_seats}."
                    )

                price_snapshot = event.ticket_price
                total_amount = price_snapshot * payment.ticket_count

                booking = Booking(
                    booking_reference=generate_unique_booking_reference(db),
                    user_id=user_id,
                    event_id=event.id,
                    ticket_count=payment.ticket_count,
                    price_per_ticket=price_snapshot,
                    total_amount=total_amount,
                    status=BookingStatus.CONFIRMED.value,
                    booked_at=now,
                )
                event.available_seats -= payment.ticket_count
                event.updated_at = now
                db.add(booking)
                db.flush()

            payment.booking_id = booking.id
            payment.ticket_count = booking.ticket_count
            payment.price_per_ticket = price_snapshot
            payment.total_amount = total_amount
            payment.payment_method = payment_method.value
            payment.status = PaymentStatus.SUCCEEDED.value
            payment.idempotency_key = idempotency_key
            payment.failure_reason = None
            payment.updated_at = now

            db.commit()
            return _reload_payment(db, payment.id)
    except Exception:
        db.rollback()
        raise

    raise PaymentFailedError(committed_failure_detail or "Simulated demo payment failed.")
