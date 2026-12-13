import secrets
import string
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationBusinessError
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.seat import SeatingType
from app.services.seat_service import (
    finalize_seats_for_booking,
    lock_and_validate_seats_for_checkout,
    release_booked_seats_on_cancel,
    sync_event_seat_counters,
)


_REFERENCE_ALPHABET = string.ascii_uppercase + string.digits


def generate_unique_booking_reference(db: Session) -> str:
    """Generate a unique 11-character uppercase alphanumeric booking ID prefixed with 'ON'."""
    for _ in range(25):
        suffix = "".join(secrets.choice(_REFERENCE_ALPHABET) for _ in range(9))
        candidate = f"ON{suffix}"
        exists = db.scalar(
            select(Booking.id).where(Booking.booking_reference == candidate).limit(1)
        )
        if exists is None:
            return candidate
    raise ConflictError("Could not allocate a unique booking reference. Please retry.")


def create_booking(
    db: Session,
    *,
    user_id: int,
    event_id: int,
    ticket_count: int | None = None,
    seat_ids: list[int] | None = None,
) -> Booking:
    """Book tickets inside a transaction with row-level locking on target event and seats."""
    try:
        event = db.scalar(
            select(Event)
            .where(Event.id == event_id)
            .with_for_update()
        )
        if event is None:
            raise NotFoundError(f"Event with id {event_id} was not found.")

        now = datetime.now(timezone.utc)
        if event.event_datetime <= now:
            raise ConflictError("Cannot book tickets for an event that has already started or passed.")

        if event.seating_type == SeatingType.ASSIGNED.value:
            if not seat_ids:
                raise ValidationBusinessError(
                    "Seat selection is required for assigned-seating events."
                )
            locked_seats = lock_and_validate_seats_for_checkout(
                db, event=event, seat_ids=seat_ids, user_id=user_id, now=now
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
            db.commit()
        else:
            if ticket_count is None or ticket_count < 1:
                raise ValidationBusinessError("Ticket count must be at least 1.")
            if ticket_count > event.available_seats:
                raise ConflictError(
                    f"Not enough seats available. Requested {ticket_count}, available {event.available_seats}."
                )

            price_snapshot = event.ticket_price
            total_amount = price_snapshot * ticket_count

            booking = Booking(
                booking_reference=generate_unique_booking_reference(db),
                user_id=user_id,
                event_id=event.id,
                ticket_count=ticket_count,
                price_per_ticket=price_snapshot,
                total_amount=total_amount,
                status=BookingStatus.CONFIRMED.value,
                booked_at=now,
            )
            event.available_seats -= ticket_count
            event.updated_at = now
            db.add(booking)
            db.commit()

        db.refresh(booking)
        _ = booking.event
        _ = booking.seats
        return booking
    except Exception:
        db.rollback()
        raise


def get_owned_confirmed_booking(db: Session, *, booking_id: int, user_id: int) -> Booking:
    """Load a confirmed booking owned by user_id for ticket/QR/PDF retrieval."""
    stmt = (
        select(Booking)
        .options(
            joinedload(Booking.event),
            joinedload(Booking.user),
            selectinload(Booking.seats),
        )
        .where(Booking.id == booking_id)
    )
    booking = db.scalar(stmt)
    if booking is None:
        raise NotFoundError(f"Booking with id {booking_id} was not found.")
    if booking.user_id != user_id:
        raise ForbiddenError("You can only access tickets for your own bookings.")
    if booking.status != BookingStatus.CONFIRMED.value:
        raise ConflictError("Ticket downloads and QR passes are only available for confirmed bookings.")
    return booking


def list_user_bookings(db: Session, *, user_id: int) -> list[Booking]:
    """Return all bookings belonging to the given user, newest first."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event), joinedload(Booking.seats))
        .where(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(stmt).unique().all())


def list_all_bookings(db: Session) -> list[Booking]:
    """Return all bookings with user and event details for admin oversight."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event), joinedload(Booking.user), joinedload(Booking.seats))
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(stmt).unique().all())


def cancel_booking(
    db: Session,
    *,
    booking_id: int,
    user_id: int,
) -> Booking:
    """Cancel an eligible booking owned by the caller and restore event seats atomically."""
    try:
        booking = db.scalar(
            select(Booking)
            .where(Booking.id == booking_id)
            .with_for_update()
        )
        if booking is None:
            raise NotFoundError(f"Booking with id {booking_id} was not found.")

        if booking.user_id != user_id:
            raise ForbiddenError("You can only cancel your own bookings.")

        if booking.status == BookingStatus.CANCELLED.value:
            raise ConflictError("Booking has already been cancelled.")

        event = db.scalar(
            select(Event)
            .where(Event.id == booking.event_id)
            .with_for_update()
        )
        if event is None:
            raise NotFoundError("Associated event was not found.")

        now = datetime.now(timezone.utc)
        if event.event_datetime <= now:
            raise ConflictError("Cannot cancel a booking after the event has started.")

        booking.status = BookingStatus.CANCELLED.value
        booking.cancelled_at = now
        if event.seating_type == SeatingType.ASSIGNED.value:
            release_booked_seats_on_cancel(db, booking=booking, now=now)
        else:
            event.available_seats += booking.ticket_count
            event.updated_at = now

        db.commit()
        db.refresh(booking)
        _ = booking.event
        _ = booking.seats
        return booking
    except Exception:
        db.rollback()
        raise
