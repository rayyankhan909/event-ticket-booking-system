from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.user import User, UserRole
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


def _serialize_tiers(payload: EventCreateRequest | EventUpdateRequest) -> list[dict] | None:
    if payload.ticket_tiers is None:
        return None
    return [
        {
            "name": tier.name,
            "price": f"{tier.price:.2f}",
            "quantity": tier.quantity,
        }
        for tier in payload.ticket_tiers
    ]


def _ensure_event_owner_or_admin(event: Event, actor: User) -> None:
    """Enforce backend ownership so only the event creator or an ADMIN can manage private event data."""
    if event.created_by_user_id != actor.id and actor.role != UserRole.ADMIN.value:
        raise ForbiddenError("You do not have permission to access or modify this hosted event.")


def _confirmed_tickets_for_event(db: Session, event_id: int) -> int:
    total = db.scalar(
        select(func.coalesce(func.sum(Booking.ticket_count), 0)).where(
            Booking.event_id == event_id,
            Booking.status == BookingStatus.CONFIRMED.value,
        )
    )
    return int(total or 0)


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
        end_datetime=payload.end_datetime,
        ticket_price=payload.ticket_price,
        available_seats=payload.available_seats,
        total_seats=payload.available_seats,
        description=payload.description,
        banner_image=payload.banner_image,
        artists=payload.artists,
        venue_type=payload.venue_type,
        full_address=payload.full_address,
        city=payload.city,
        state=payload.state,
        pin_code=payload.pin_code,
        organizer_name=payload.organizer_name,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        cancellation_policy=payload.cancellation_policy,
        ticket_tiers=_serialize_tiers(payload),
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
        event.total_seats += seats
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


def _apply_event_updates(db: Session, event: Event, payload: EventUpdateRequest) -> Event:
    _ensure_unique_event_code(db, payload.event_code, exclude_event_id=event.id)
    sold_tickets = _confirmed_tickets_for_event(db, event.id)

    event.event_code = payload.event_code
    event.name = payload.name
    event.venue = payload.venue
    event.category = payload.category.value
    event.event_datetime = payload.event_datetime
    event.end_datetime = payload.end_datetime
    event.ticket_price = payload.ticket_price
    event.available_seats = payload.available_seats
    event.total_seats = sold_tickets + payload.available_seats
    if payload.description is not None:
        event.description = payload.description
    if payload.banner_image is not None:
        event.banner_image = payload.banner_image
    if payload.artists is not None:
        event.artists = payload.artists
    if payload.venue_type is not None:
        event.venue_type = payload.venue_type
    if payload.full_address is not None:
        event.full_address = payload.full_address
    if payload.city is not None:
        event.city = payload.city
    if payload.state is not None:
        event.state = payload.state
    if payload.pin_code is not None:
        event.pin_code = payload.pin_code
    if payload.organizer_name is not None:
        event.organizer_name = payload.organizer_name
    if payload.contact_email is not None:
        event.contact_email = payload.contact_email
    if payload.contact_phone is not None:
        event.contact_phone = payload.contact_phone
    if payload.cancellation_policy is not None:
        event.cancellation_policy = payload.cancellation_policy
    if payload.ticket_tiers is not None:
        event.ticket_tiers = _serialize_tiers(payload)
    event.updated_at = datetime.now(timezone.utc)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(f"Event code '{payload.event_code}' already exists.") from exc
    db.refresh(event)
    return event


def update_event(db: Session, event_id: int, payload: EventUpdateRequest) -> Event:
    """Update an existing event while enforcing unique event_code."""
    event = get_event_by_id(db, event_id)
    return _apply_event_updates(db, event, payload)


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


def _aggregate_sales_by_event_ids(
    db: Session,
    event_ids: list[int],
) -> dict[int, tuple[int, int, Decimal]]:
    if not event_ids:
        return {}

    confirmed_case = Booking.status == BookingStatus.CONFIRMED.value
    rows = db.execute(
        select(
            Booking.event_id,
            func.coalesce(func.sum(case((confirmed_case, 1), else_=0)), 0),
            func.coalesce(func.sum(case((confirmed_case, Booking.ticket_count), else_=0)), 0),
            func.coalesce(func.sum(case((confirmed_case, Booking.total_amount), else_=Decimal("0.00"))), Decimal("0.00")),
        )
        .where(Booking.event_id.in_(event_ids))
        .group_by(Booking.event_id)
    ).all()

    return {
        row[0]: (int(row[1]), int(row[2]), Decimal(row[3]).quantize(Decimal("0.01")))
        for row in rows
    }


def _to_hosted_summary_dict(event: Event, stats: tuple[int, int, Decimal]) -> dict:
    confirmed_count, tickets_sold, total_revenue = stats
    return {
        "id": event.id,
        "event_code": event.event_code,
        "name": event.name,
        "venue": event.venue,
        "category": event.category,
        "event_datetime": event.event_datetime,
        "end_datetime": event.end_datetime,
        "ticket_price": event.ticket_price,
        "available_seats": event.available_seats,
        "total_seats": event.total_seats,
        "description": event.description,
        "banner_image": event.banner_image,
        "artists": event.artists,
        "venue_type": event.venue_type,
        "full_address": event.full_address,
        "city": event.city,
        "state": event.state,
        "pin_code": event.pin_code,
        "organizer_name": event.organizer_name,
        "contact_email": event.contact_email,
        "contact_phone": event.contact_phone,
        "cancellation_policy": event.cancellation_policy,
        "ticket_tiers": event.ticket_tiers,
        "created_by_user_id": event.created_by_user_id,
        "created_at": event.created_at,
        "updated_at": event.updated_at,
        "confirmed_bookings_count": confirmed_count,
        "tickets_sold": tickets_sold,
        "total_revenue": total_revenue,
    }


def list_hosted_events_for_user(db: Session, user_id: int) -> list[dict]:
    """Return events hosted by user_id with real aggregated booking and sales metrics."""
    events = list(
        db.scalars(
            select(Event)
            .where(Event.created_by_user_id == user_id)
            .order_by(Event.created_at.desc(), Event.id.desc())
        ).all()
    )
    sales_map = _aggregate_sales_by_event_ids(db, [event.id for event in events])
    return [
        _to_hosted_summary_dict(event, sales_map.get(event.id, (0, 0, Decimal("0.00"))))
        for event in events
    ]


def get_hosted_event_detail(db: Session, event_id: int, actor: User) -> dict:
    """Return private hosted event details and booking ledger after verifying ownership."""
    event = get_event_by_id(db, event_id)
    _ensure_event_owner_or_admin(event, actor)

    sales_map = _aggregate_sales_by_event_ids(db, [event.id])
    summary = _to_hosted_summary_dict(event, sales_map.get(event.id, (0, 0, Decimal("0.00"))))

    bookings = list(
        db.scalars(
            select(Booking)
            .options(joinedload(Booking.user))
            .where(Booking.event_id == event.id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        ).all()
    )
    summary["bookings"] = [
        {
            "id": booking.id,
            "attendee_name": booking.user.full_name if booking.user else "Attendee",
            "ticket_count": booking.ticket_count,
            "price_per_ticket": booking.price_per_ticket,
            "total_amount": booking.total_amount,
            "status": booking.status,
            "booked_at": booking.booked_at,
            "cancelled_at": booking.cancelled_at,
        }
        for booking in bookings
    ]
    return summary


def update_hosted_event(
    db: Session,
    event_id: int,
    payload: EventUpdateRequest,
    actor: User,
) -> Event:
    """Update a hosted event only if the authenticated actor owns it or is an ADMIN."""
    event = get_event_by_id(db, event_id)
    _ensure_event_owner_or_admin(event, actor)
    return _apply_event_updates(db, event, payload)


def add_seats_for_hosted_event(db: Session, event_id: int, seats: int, actor: User) -> Event:
    """Atomically add seats to a hosted event after enforcing ownership or ADMIN privileges."""
    event = get_event_by_id(db, event_id)
    _ensure_event_owner_or_admin(event, actor)
    return add_seats_to_event(db, event_id, seats)
