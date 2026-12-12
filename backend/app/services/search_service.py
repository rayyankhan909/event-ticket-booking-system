from datetime import date, datetime, time, timezone
from decimal import Decimal

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import ValidationBusinessError
from app.models.event import Event, EventCategory


def parse_date_or_datetime(raw: str, *, is_end: bool) -> datetime:
    """Parse either a YYYY-MM-DD date string or an ISO-8601 datetime string into UTC."""
    text = raw.strip()
    if not text:
        raise ValidationBusinessError("Date filter cannot be blank.")

    if len(text) == 10 and "T" not in text and " " not in text:
        try:
            parsed_date = date.fromisoformat(text)
            boundary_time = time.max if is_end else time.min
            return datetime.combine(parsed_date, boundary_time, tzinfo=timezone.utc)
        except ValueError as exc:
            raise ValidationBusinessError(f"Invalid date format: '{raw}'.") from exc

    normalized_iso = f"{text[:-1]}+00:00" if text.endswith(("Z", "z")) else text
    try:
        parsed_dt = datetime.fromisoformat(normalized_iso)
    except ValueError as exc:
        raise ValidationBusinessError(f"Invalid datetime format: '{raw}'.") from exc

    if parsed_dt.tzinfo is None:
        return parsed_dt.replace(tzinfo=timezone.utc)
    return parsed_dt.astimezone(timezone.utc)


def search_upcoming_events(
    db: Session,
    *,
    q: str | None = None,
    name: str | None = None,
    venue: str | None = None,
    category: EventCategory | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
) -> list[Event]:
    """Search upcoming events by keyword, name, venue, category, date range, and price range."""
    start_dt = parse_date_or_datetime(start_date, is_end=False) if start_date else None
    end_dt = parse_date_or_datetime(end_date, is_end=True) if end_date else None

    if start_dt is not None and end_dt is not None and start_dt > end_dt:
        raise ValidationBusinessError("start_date cannot be later than end_date.")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise ValidationBusinessError("min_price cannot exceed max_price.")

    now = datetime.now(timezone.utc)
    stmt = select(Event).where(Event.event_datetime > now)

    if q is not None and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Event.name.ilike(pattern),
                Event.venue.ilike(pattern),
                Event.category.ilike(pattern),
                Event.event_code.ilike(pattern),
            )
        )
    if name is not None and name.strip():
        stmt = stmt.where(Event.name.ilike(f"%{name.strip()}%"))
    if venue is not None and venue.strip():
        stmt = stmt.where(Event.venue.ilike(f"%{venue.strip()}%"))
    if category is not None:
        stmt = stmt.where(Event.category == category.value)
    if start_dt is not None:
        stmt = stmt.where(Event.event_datetime >= start_dt)
    if end_dt is not None:
        stmt = stmt.where(Event.event_datetime <= end_dt)
    if min_price is not None:
        stmt = stmt.where(Event.ticket_price >= min_price)
    if max_price is not None:
        stmt = stmt.where(Event.ticket_price <= max_price)

    stmt = stmt.order_by(Event.event_datetime.asc(), Event.id.asc())
    return list(db.scalars(stmt).all())
