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


CITY_SYNONYMS: dict[str, tuple[str, ...]] = {
    "bengaluru": ("bengaluru", "bangalore"),
    "bangalore": ("bengaluru", "bangalore"),
    "delhi": ("delhi", "new delhi", "delhi ncr", "gurugram", "gurgaon", "noida"),
    "new delhi": ("new delhi", "delhi", "delhi ncr", "gurugram", "gurgaon", "noida"),
    "delhi ncr": ("delhi", "new delhi", "delhi ncr", "gurugram", "gurgaon", "noida"),
    "mumbai": ("mumbai", "bombay"),
    "kolkata": ("kolkata", "calcutta"),
    "chennai": ("chennai", "madras"),
}


def _city_terms(raw_city: str) -> list[str]:
    """Return normalized city search variants so aliases like Bengaluru/Bangalore match reliably."""
    cleaned = raw_city.strip()
    if not cleaned:
        return []
    lowered = cleaned.lower()
    variants = CITY_SYNONYMS.get(lowered, (cleaned,))
    seen: list[str] = []
    for item in (cleaned, *variants):
        if item.lower() not in {x.lower() for x in seen}:
            seen.append(item)
    return seen


def search_upcoming_events(
    db: Session,
    *,
    q: str | None = None,
    name: str | None = None,
    venue: str | None = None,
    city: str | None = None,
    category: EventCategory | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
) -> list[Event]:
    """Search upcoming events by keyword, name, venue, city, category, date range, and price range."""
    start_dt = parse_date_or_datetime(start_date, is_end=False) if start_date else None
    end_dt = parse_date_or_datetime(end_date, is_end=True) if end_date else None

    if start_dt is not None and end_dt is not None and start_dt > end_dt:
        raise ValidationBusinessError("start_date cannot be later than end_date.")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise ValidationBusinessError("min_price cannot exceed max_price.")

    now = datetime.now(timezone.utc)
    stmt = select(Event).where(Event.event_datetime > now)

    if q is not None and q.strip():
        q_clauses = []
        for term in _city_terms(q):
            pattern = f"%{term}%"
            q_clauses.extend(
                [
                    Event.name.ilike(pattern),
                    Event.venue.ilike(pattern),
                    Event.city.ilike(pattern),
                    Event.state.ilike(pattern),
                    Event.full_address.ilike(pattern),
                    Event.category.ilike(pattern),
                    Event.event_code.ilike(pattern),
                ]
            )
        stmt = stmt.where(or_(*q_clauses))
    if name is not None and name.strip():
        stmt = stmt.where(Event.name.ilike(f"%{name.strip()}%"))
    if venue is not None and venue.strip():
        stmt = stmt.where(Event.venue.ilike(f"%{venue.strip()}%"))
    if city is not None and city.strip():
        city_clauses = []
        for term in _city_terms(city):
            pattern = f"%{term}%"
            city_clauses.extend(
                [
                    Event.city.ilike(pattern),
                    Event.venue.ilike(pattern),
                    Event.state.ilike(pattern),
                    Event.full_address.ilike(pattern),
                    Event.name.ilike(pattern),
                ]
            )
        stmt = stmt.where(or_(*city_clauses))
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
