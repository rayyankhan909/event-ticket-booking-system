from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ConflictError, NotFoundError, ValidationBusinessError
from app.models.booking import Booking
from app.models.event import Event
from app.models.seat import BookingSeat, EventSeat, SeatCategory, SeatStatus, SeatingType
from app.schemas.event import EventCreateRequest, EventUpdateRequest
from app.schemas.seat import SeatingSectionConfig


def serialize_seating_sections(sections: list[SeatingSectionConfig] | None) -> list[dict] | None:
    if sections is None:
        return None
    return [
        {
            "name": sec.name,
            "category": sec.category.value,
            "rows": sec.rows,
            "seats_per_row": sec.seats_per_row,
            "price": f"{sec.price:.2f}",
        }
        for sec in sections
    ]


def compute_lowest_section_price(sections: list[SeatingSectionConfig] | None) -> Decimal | None:
    if not sections:
        return None
    return min(sec.price for sec in sections)


def generate_seats_for_event(
    db: Session,
    *,
    event: Event,
    sections: list[SeatingSectionConfig],
    start_order: int = 1,
) -> list[EventSeat]:
    """Generate and persist EventSeat rows for every row/seat configured in sections."""
    now = datetime.now(timezone.utc)
    created: list[EventSeat] = []
    order_cursor = start_order

    for sec in sections:
        for row_label in sec.rows:
            for seat_idx in range(1, sec.seats_per_row + 1):
                seat = EventSeat(
                    event_id=event.id,
                    section_name=sec.name,
                    seat_category=sec.category.value,
                    row_label=row_label,
                    seat_number=str(seat_idx),
                    seat_order=order_cursor,
                    price=sec.price,
                    status=SeatStatus.AVAILABLE.value,
                    created_at=now,
                    updated_at=now,
                )
                order_cursor += 1
                db.add(seat)
                created.append(seat)

    return created


def release_expired_seat_reservations(
    db: Session,
    *,
    event_id: int | None = None,
    now: datetime | None = None,
) -> int:
    """Release expired RESERVED seats back to AVAILABLE inside the current transaction."""
    current_time = now or datetime.now(timezone.utc)
    stmt = select(EventSeat).where(
        EventSeat.status == SeatStatus.RESERVED.value,
        EventSeat.reserved_until.is_not(None),
        EventSeat.reserved_until <= current_time,
    )
    if event_id is not None:
        stmt = stmt.where(EventSeat.event_id == event_id)

    expired_seats = list(db.scalars(stmt.order_by(EventSeat.id).with_for_update()).all())
    if not expired_seats:
        return 0

    touched_event_ids: set[int] = set()
    for seat in expired_seats:
        seat.status = SeatStatus.AVAILABLE.value
        seat.reserved_by_user_id = None
        seat.reserved_until = None
        seat.updated_at = current_time
        touched_event_ids.add(seat.event_id)

    for ev_id in touched_event_ids:
        sync_event_seat_counters(db, ev_id, now=current_time)

    return len(expired_seats)


def sync_event_seat_counters(db: Session, event_id: int, *, now: datetime | None = None) -> None:
    """Recompute Event.available_seats and Event.total_seats directly from EventSeat rows."""
    event = db.get(Event, event_id)
    if event is None or event.seating_type != SeatingType.ASSIGNED.value:
        return

    counts = db.execute(
        select(
            func.count(EventSeat.id),
            func.count(EventSeat.id).filter(EventSeat.status == SeatStatus.AVAILABLE.value),
        ).where(EventSeat.event_id == event_id)
    ).one()

    total_count = int(counts[0] or 0)
    avail_count = int(counts[1] or 0)
    event.total_seats = total_count
    event.available_seats = avail_count
    event.updated_at = now or datetime.now(timezone.utc)


def build_seat_availability(seats: list[EventSeat]) -> dict:
    """Calculate real overall and category-wise availability metrics from database seat rows."""
    total = len(seats)
    available = sum(1 for s in seats if s.status == SeatStatus.AVAILABLE.value)
    reserved = sum(1 for s in seats if s.status == SeatStatus.RESERVED.value)
    booked = sum(1 for s in seats if s.status == SeatStatus.BOOKED.value)
    pct = round((available * 100) / total) if total > 0 else 0

    categories = []
    for cat in (SeatCategory.VIP, SeatCategory.STANDARD, SeatCategory.ECONOMICAL):
        cat_seats = [s for s in seats if s.seat_category == cat.value]
        if not cat_seats:
            continue
        cat_total = len(cat_seats)
        cat_avail = sum(1 for s in cat_seats if s.status == SeatStatus.AVAILABLE.value)
        cat_res = sum(1 for s in cat_seats if s.status == SeatStatus.RESERVED.value)
        cat_booked = sum(1 for s in cat_seats if s.status == SeatStatus.BOOKED.value)
        cat_pct = round((cat_avail * 100) / cat_total) if cat_total > 0 else 0
        categories.append(
            {
                "category": cat.value,
                "total_seats": cat_total,
                "available_seats": cat_avail,
                "reserved_seats": cat_res,
                "booked_seats": cat_booked,
                "availability_percentage": cat_pct,
            }
        )

    return {
        "total_seats": total,
        "available_seats": available,
        "reserved_seats": reserved,
        "booked_seats": booked,
        "availability_percentage": pct,
        "categories": categories,
    }


def serialize_event_seat(seat: EventSeat, *, current_user_id: int | None = None) -> dict:
    return {
        "id": seat.id,
        "event_id": seat.event_id,
        "section_name": seat.section_name,
        "seat_category": seat.seat_category,
        "row_label": seat.row_label,
        "seat_number": seat.seat_number,
        "seat_order": seat.seat_order,
        "price": seat.price,
        "status": seat.status,
        "reserved_until": seat.reserved_until,
        "reserved_by_me": (
            current_user_id is not None
            and seat.status == SeatStatus.RESERVED.value
            and seat.reserved_by_user_id == current_user_id
        ),
    }


def get_event_seat_map(
    db: Session,
    *,
    event_id: int,
    current_user_id: int | None = None,
) -> dict:
    """Fetch the live seat map for an event after releasing any expired seat holds."""
    event = db.get(Event, event_id)
    if event is None:
        raise NotFoundError(f"Event with id {event_id} was not found.")

    released = release_expired_seat_reservations(db, event_id=event_id)
    if released:
        db.commit()

    seats = list(
        db.scalars(
            select(EventSeat)
            .where(EventSeat.event_id == event_id)
            .order_by(EventSeat.seat_order.asc(), EventSeat.id.asc())
        ).all()
    )

    return {
        "event_id": event.id,
        "seating_type": event.seating_type,
        "seats": [serialize_event_seat(seat, current_user_id=current_user_id) for seat in seats],
        "availability": build_seat_availability(seats),
    }


def reserve_seats_for_user(
    db: Session,
    *,
    event_id: int,
    user_id: int,
    seat_ids: list[int],
    commit: bool = True,
) -> dict:
    """Temporarily reserve requested assigned seats for the authenticated user."""
    if not seat_ids:
        raise ValidationBusinessError("Select at least one seat to reserve.")

    settings = get_settings()
    sorted_ids = sorted(set(seat_ids))

    try:
        event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
        if event is None:
            raise NotFoundError(f"Event with id {event_id} was not found.")
        if event.seating_type != SeatingType.ASSIGNED.value:
            raise ConflictError("This event does not use assigned seating.")

        now = datetime.now(timezone.utc)
        if event.event_datetime <= now:
            raise ConflictError("Cannot reserve seats for an event that has already started.")

        release_expired_seat_reservations(db, event_id=event_id, now=now)

        # Lock existing seats belonging to user on this event so old abandoned holds are replaced cleanly
        existing_user_holds = list(
            db.scalars(
                select(EventSeat)
                .where(
                    EventSeat.event_id == event_id,
                    EventSeat.status == SeatStatus.RESERVED.value,
                    EventSeat.reserved_by_user_id == user_id,
                    EventSeat.id.notin_(sorted_ids),
                )
                .order_by(EventSeat.id)
                .with_for_update()
            ).all()
        )
        for held in existing_user_holds:
            held.status = SeatStatus.AVAILABLE.value
            held.reserved_by_user_id = None
            held.reserved_until = None
            held.updated_at = now

        locked_seats = list(
            db.scalars(
                select(EventSeat)
                .where(EventSeat.event_id == event_id, EventSeat.id.in_(sorted_ids))
                .order_by(EventSeat.id)
                .with_for_update()
            ).all()
        )
        if len(locked_seats) != len(sorted_ids):
            raise NotFoundError("One or more requested seats do not exist for this event.")

        for seat in locked_seats:
            if seat.status == SeatStatus.BOOKED.value:
                raise ConflictError(
                    f"Seat {seat.section_name} Row {seat.row_label} Seat {seat.seat_number} is already occupied."
                )
            if seat.status == SeatStatus.RESERVED.value and seat.reserved_by_user_id != user_id:
                raise ConflictError(
                    f"Seat {seat.section_name} Row {seat.row_label} Seat {seat.seat_number} is temporarily reserved by another customer."
                )

        expires_at = now + timedelta(minutes=settings.seat_reservation_minutes)
        total_amount = Decimal("0.00")
        for seat in locked_seats:
            seat.status = SeatStatus.RESERVED.value
            seat.reserved_by_user_id = user_id
            seat.reserved_until = expires_at
            seat.updated_at = now
            total_amount += seat.price

        sync_event_seat_counters(db, event_id, now=now)
        if commit:
            db.commit()
        else:
            db.flush()

        all_seats = list(
            db.scalars(
                select(EventSeat)
                .where(EventSeat.event_id == event_id)
                .order_by(EventSeat.seat_order.asc(), EventSeat.id.asc())
            ).all()
        )
        ordered_reserved = [
            serialize_event_seat(s, current_user_id=user_id)
            for s in all_seats
            if s.id in set(sorted_ids)
        ]
        return {
            "event_id": event.id,
            "reservation_expires_at": expires_at,
            "seats": ordered_reserved,
            "total_amount": total_amount.quantize(Decimal("0.01")),
            "availability": build_seat_availability(all_seats),
        }
    except Exception:
        if commit:
            db.rollback()
        raise


def release_user_reservations(
    db: Session,
    *,
    event_id: int,
    user_id: int,
) -> dict:
    """Release all active temporary seat reservations held by user_id for event_id."""
    try:
        event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
        if event is None:
            raise NotFoundError(f"Event with id {event_id} was not found.")

        now = datetime.now(timezone.utc)
        release_expired_seat_reservations(db, event_id=event_id, now=now)

        user_seats = list(
            db.scalars(
                select(EventSeat)
                .where(
                    EventSeat.event_id == event_id,
                    EventSeat.status == SeatStatus.RESERVED.value,
                    EventSeat.reserved_by_user_id == user_id,
                )
                .order_by(EventSeat.id)
                .with_for_update()
            ).all()
        )
        for seat in user_seats:
            seat.status = SeatStatus.AVAILABLE.value
            seat.reserved_by_user_id = None
            seat.reserved_until = None
            seat.updated_at = now

        sync_event_seat_counters(db, event_id, now=now)
        db.commit()

        all_seats = list(
            db.scalars(
                select(EventSeat)
                .where(EventSeat.event_id == event_id)
                .order_by(EventSeat.seat_order.asc(), EventSeat.id.asc())
            ).all()
        )
        return {
            "event_id": event.id,
            "seating_type": event.seating_type,
            "seats": [serialize_event_seat(s, current_user_id=user_id) for s in all_seats],
            "availability": build_seat_availability(all_seats),
        }
    except Exception:
        db.rollback()
        raise


def _desired_seat_specs(sections: list[SeatingSectionConfig]) -> dict[tuple[str, str, str], tuple[str, str, str, str, Decimal, int]]:
    specs: dict[tuple[str, str, str], tuple[str, str, str, str, Decimal, int]] = {}
    order = 1
    for sec in sections:
        for row_label in sec.rows:
            for idx in range(1, sec.seats_per_row + 1):
                seat_no = str(idx)
                key = (sec.name.lower(), row_label.lower(), seat_no.lower())
                specs[key] = (sec.name, sec.category.value, row_label, seat_no, sec.price, order)
                order += 1
    return specs


def sync_event_seats_on_update(
    db: Session,
    *,
    event: Event,
    payload: EventUpdateRequest,
) -> None:
    """Safely update event seating configuration while protecting booked and reserved seats."""
    now = datetime.now(timezone.utc)
    release_expired_seat_reservations(db, event_id=event.id, now=now)

    existing_seats = list(
        db.scalars(
            select(EventSeat)
            .where(EventSeat.event_id == event.id)
            .order_by(EventSeat.id)
            .with_for_update()
        ).all()
    )
    has_bookings = db.scalar(select(Booking.id).where(Booking.event_id == event.id).limit(1)) is not None
    protected_seats = [
        s for s in existing_seats if s.status in {SeatStatus.BOOKED.value, SeatStatus.RESERVED.value}
    ]

    if event.seating_type != payload.seating_type.value:
        if has_bookings or protected_seats:
            raise ConflictError(
                "Cannot change seating type once bookings or active reservations exist."
            )
        for s in existing_seats:
            db.delete(s)
        db.flush()
        event.seating_type = payload.seating_type.value
        if payload.seating_type == SeatingType.ASSIGNED and payload.seating_sections:
            generated = generate_seats_for_event(db, event=event, sections=payload.seating_sections)
            event.seating_sections = serialize_seating_sections(payload.seating_sections)
            lowest = compute_lowest_section_price(payload.seating_sections)
            if lowest is not None:
                event.ticket_price = lowest
            event.available_seats = len(generated)
            event.total_seats = len(generated)
        else:
            event.seating_sections = None
        return

    if payload.seating_type != SeatingType.ASSIGNED:
        event.seating_sections = None
        return

    if not payload.seating_sections:
        raise ValidationBusinessError("Assigned seating events must define at least one seating section.")

    desired = _desired_seat_specs(payload.seating_sections)
    existing_by_key = {
        (s.section_name.lower(), s.row_label.lower(), s.seat_number.lower()): s
        for s in existing_seats
    }

    for protected in protected_seats:
        key = (protected.section_name.lower(), protected.row_label.lower(), protected.seat_number.lower())
        if key not in desired:
            raise ConflictError(
                f"Cannot remove or relocate {protected.section_name} Row {protected.row_label} Seat {protected.seat_number} while it is {protected.status.lower()}."
            )
        spec = desired[key]
        if protected.status == SeatStatus.BOOKED.value and (
            spec[1] != protected.seat_category or spec[4] != protected.price
        ):
            raise ConflictError(
                f"Cannot alter price or category for already booked seat Row {protected.row_label} Seat {protected.seat_number}."
            )

    for key, existing in existing_by_key.items():
        if key not in desired:
            db.delete(existing)
        elif existing.status == SeatStatus.AVAILABLE.value:
            spec = desired[key]
            existing.section_name = spec[0]
            existing.seat_category = spec[1]
            existing.price = spec[4]
            existing.seat_order = spec[5]
            existing.updated_at = now

    for key, spec in desired.items():
        if key not in existing_by_key:
            db.add(
                EventSeat(
                    event_id=event.id,
                    section_name=spec[0],
                    seat_category=spec[1],
                    row_label=spec[2],
                    seat_number=spec[3],
                    price=spec[4],
                    seat_order=spec[5],
                    status=SeatStatus.AVAILABLE.value,
                    created_at=now,
                    updated_at=now,
                )
            )

    db.flush()
    event.seating_sections = serialize_seating_sections(payload.seating_sections)
    lowest = compute_lowest_section_price(payload.seating_sections)
    if lowest is not None:
        event.ticket_price = lowest
    sync_event_seat_counters(db, event.id, now=now)


def lock_and_validate_seats_for_checkout(
    db: Session,
    *,
    event: Event,
    seat_ids: list[int],
    user_id: int,
    now: datetime,
) -> list[EventSeat]:
    """Lock target EventSeat rows ordered by ID and ensure user_id may finalize them."""
    if not seat_ids:
        raise ValidationBusinessError("Selected seats are required for this assigned-seating event.")

    release_expired_seat_reservations(db, event_id=event.id, now=now)
    sorted_ids = sorted(set(seat_ids))
    seats = list(
        db.scalars(
            select(EventSeat)
            .where(EventSeat.event_id == event.id, EventSeat.id.in_(sorted_ids))
            .order_by(EventSeat.id)
            .with_for_update()
        ).all()
    )
    if len(seats) != len(sorted_ids):
        raise NotFoundError("One or more selected seats could not be found for this event.")

    for seat in seats:
        if seat.status == SeatStatus.BOOKED.value:
            raise ConflictError(
                f"Seat {seat.section_name} Row {seat.row_label} Seat {seat.seat_number} is already booked."
            )
        if seat.status == SeatStatus.RESERVED.value and seat.reserved_by_user_id != user_id:
            raise ConflictError(
                f"Seat reservation expired and seat Row {seat.row_label} Seat {seat.seat_number} is held by another customer."
            )

    return seats


def finalize_seats_for_booking(
    db: Session,
    *,
    booking: Booking,
    seats: list[EventSeat],
    now: datetime,
) -> None:
    """Mark seats as BOOKED under booking.id and create immutable BookingSeat history snapshots."""
    for seat in seats:
        seat.status = SeatStatus.BOOKED.value
        seat.booking_id = booking.id
        seat.reserved_by_user_id = None
        seat.reserved_until = None
        seat.updated_at = now
        db.add(
            BookingSeat(
                booking_id=booking.id,
                event_id=booking.event_id,
                event_seat_id=seat.id,
                section_name=seat.section_name,
                seat_category=seat.seat_category,
                row_label=seat.row_label,
                seat_number=seat.seat_number,
                price_at_booking=seat.price,
            )
        )


def release_booked_seats_on_cancel(
    db: Session,
    *,
    booking: Booking,
    now: datetime,
) -> int:
    """Release seats tied to a cancelled booking back to AVAILABLE without erasing BookingSeat snapshots."""
    booked_seats = list(
        db.scalars(
            select(EventSeat)
            .where(EventSeat.booking_id == booking.id)
            .order_by(EventSeat.id)
            .with_for_update()
        ).all()
    )
    for seat in booked_seats:
        seat.status = SeatStatus.AVAILABLE.value
        seat.booking_id = None
        seat.reserved_by_user_id = None
        seat.reserved_until = None
        seat.updated_at = now

    if booked_seats:
        db.flush()
        sync_event_seat_counters(db, booking.event_id, now=now)

    return len(booked_seats)
