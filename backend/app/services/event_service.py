from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.booking import Booking
from app.models.event import Event
from app.schemas.event import EventCreateRequest, EventUpdateRequest


def _ensure_unique_event_code(
    db: Session,
    event_code: str,
    exclude_event_id: int | None = None,
) -> None:
    stmt = select(Event).where(func.lower(Event.event_code) == event_code.lower())
    if exclude_event_id is not None:
        stmt = stmt.where(Event.id != exclude_event_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(f"Event code '{event_code}' already exists.")


def create_event(
    db: Session,
    payload: EventCreateRequest,
    *,
    created_by_user_id: int | None = None,
) -> Event:
    """Create a new event after verifying event_code uniqueness."""
    _ensure_unique_event_code(db, payload.event_code)
    event = Event(
        event_code=payload.event_code,
        name=payload.name,
        venue=payload.venue,
        category=payload.category.value,
        event_datetime=payload.event_datetime,
        ticket_price=payload.ticket_price,
        available_seats=payload.available_seats,
        created_by_user_id=created_by_user_id,
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(f"Event code '{payload.event_code}' already exists.") from exc
    db.refresh(event)
    return event


def list_upcoming_events(db: Session) -> list[Event]:
    """Return all upcoming events ordered chronologically."""
    now = datetime.now(timezone.utc)
    stmt = (
        select(Event)
        .where(Event.event_datetime > now)
        .order_by(Event.event_datetime.asc(), Event.id.asc())
    )
    return list(db.scalars(stmt).all())


def list_all_events(db: Session) -> list[Event]:
    """Return all events (including past events) for administrative management."""
    stmt = select(Event).order_by(Event.event_datetime.desc(), Event.id.desc())
    return list(db.scalars(stmt).all())


def add_seats_to_event(db: Session, event_id: int, seats: int) -> Event:
    """Atomically add seats to an existing event using a row lock."""
    try:
        event = db.scalar(
            select(Event)
            .where(Event.id == event_id)
            .with_for_update()
        )
        if event is None:
            raise NotFoundError(f"Event with id {event_id} was not found.")

        event.available_seats += seats
        event.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(event)
        return event
    except Exception:
        db.rollback()
        raise


def get_event_by_id(db: Session, event_id: int) -> Event:
    """Retrieve an event by ID or raise NotFoundError."""
    event = db.get(Event, event_id)
    if event is None:
        raise NotFoundError(f"Event with id {event_id} was not found.")
    return event


def update_event(db: Session, event_id: int, payload: EventUpdateRequest) -> Event:
    """Update an existing event while enforcing unique event_code."""
    event = get_event_by_id(db, event_id)
    _ensure_unique_event_code(db, payload.event_code, exclude_event_id=event.id)

    event.event_code = payload.event_code
    event.name = payload.name
    event.venue = payload.venue
    event.category = payload.category.value
    event.event_datetime = payload.event_datetime
    event.ticket_price = payload.ticket_price
    event.available_seats = payload.available_seats
    event.updated_at = datetime.now(timezone.utc)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(f"Event code '{payload.event_code}' already exists.") from exc
    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    """Delete an event if it exists and has no associated bookings."""
    event = get_event_by_id(db, event_id)
    has_bookings = db.scalar(select(Booking.id).where(Booking.event_id == event_id).limit(1))
    if has_bookings is not None:
        raise ConflictError("Cannot delete an event that has existing bookings.")

    db.delete(event)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("Cannot delete an event that has existing bookings.") from exc
