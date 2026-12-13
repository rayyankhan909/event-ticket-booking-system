import secrets
import string
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, PaymentFailedError
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.payment import DemoPayment, PaymentMethod, PaymentStatus
from app.services.booking_service import generate_unique_booking_reference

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


def _reload_payment(db: Session, payment_id: int) -> DemoPayment:
    stmt = (
        select(DemoPayment)
        .options(
            joinedload(DemoPayment.event),
            joinedload(DemoPayment.booking).joinedload(Booking.event),
        )
        .where(DemoPayment.id == payment_id)
    )
    payment = db.scalar(stmt)
    if payment is None:
        raise NotFoundError("Payment session was not found.")
    return payment


def initiate_demo_payment(
    db: Session,
    *,
    user_id: int,
    event_id: int,
    ticket_count: int,
) -> DemoPayment:
    """Create a pending demo checkout session without deducting seats until confirmation."""
    event = db.scalar(select(Event).where(Event.id == event_id))
    if event is None:
        raise NotFoundError(f"Event with id {event_id} was not found.")

    now = datetime.now(timezone.utc)
    if event.event_datetime <= now:
        raise ConflictError("Cannot initiate payment for an event that has already started or passed.")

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
        )
        .where(DemoPayment.transaction_id == transaction_id.strip().upper())
    )
    payment = db.scalar(stmt)
    if payment is None:
        raise NotFoundError(f"Transaction '{transaction_id}' was not found.")
    if payment.user_id != user_id:
        raise ForbiddenError("You can only view your own payment sessions.")
    return payment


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
