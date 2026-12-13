import secrets
import string
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.booking import Booking, BookingStatus
from app.models.event import Event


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
    ticket_count: int,
) -> Booking:
    """Book tickets inside a transaction with row-level locking on the target event."""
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
        return booking
    except Exception:
        db.rollback()
        raise


def get_owned_confirmed_booking(db: Session, *, booking_id: int, user_id: int) -> Booking:
    """Load a confirmed booking owned by user_id for ticket/QR/PDF retrieval."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event), joinedload(Booking.user))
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
        .options(joinedload(Booking.event))
        .where(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(stmt).all())


def list_all_bookings(db: Session) -> list[Booking]:
    """Return all bookings with user and event details for admin oversight."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event), joinedload(Booking.user))
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(stmt).all())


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
        event.available_seats += booking.ticket_count
        event.updated_at = now

        db.commit()
        db.refresh(booking)
        _ = booking.event
        return booking
    except Exception:
        db.rollback()
        raise


def get_owned_confirmed_booking(db: Session, *, booking_id: int, user_id: int) -> Booking:
    """Load a confirmed booking owned by user_id for ticket/QR/PDF retrieval."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event), joinedload(Booking.user))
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
