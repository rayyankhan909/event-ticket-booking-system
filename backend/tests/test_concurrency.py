from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import threading

from sqlalchemy import func, select

from app.core.exceptions import ConflictError
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, EventCategory
from app.models.user import UserRole
from app.services.booking_service import create_booking
from tests.conftest import TestingSessionLocal


def test_concurrent_bookings_never_oversell_available_seats(create_user) -> None:
    with TestingSessionLocal() as setup_db:
        event = Event(
            event_code="RACE-001",
            name="Sold Out Soon",
            venue="Mega Arena",
            category=EventCategory.CONCERT.value,
            event_datetime=datetime.now(timezone.utc) + timedelta(days=5),
            ticket_price=Decimal("40.00"),
            available_seats=5,
        )
        setup_db.add(event)
        setup_db.commit()
        setup_db.refresh(event)
        event_id = event.id

    users = [
        create_user(full_name=f"User {i}", email=f"racer{i}@example.com", role=UserRole.USER.value)
        for i in range(10)
    ]

    barrier = threading.Barrier(len(users))

    def attempt_booking(user_id: int) -> str:
        with TestingSessionLocal() as thread_db:
            barrier.wait()
            try:
                create_booking(thread_db, user_id=user_id, event_id=event_id, ticket_count=2)
                return "SUCCESS"
            except ConflictError:
                return "CONFLICT"

    with ThreadPoolExecutor(max_workers=len(users)) as pool:
        outcomes = list(pool.map(attempt_booking, [u.id for u in users]))

    assert outcomes.count("SUCCESS") == 2
    assert outcomes.count("CONFLICT") == 8

    with TestingSessionLocal() as verify_db:
        refreshed_event = verify_db.get(Event, event_id)
        assert refreshed_event is not None
        assert refreshed_event.available_seats == 1

        confirmed_tickets = verify_db.scalar(
            select(func.coalesce(func.sum(Booking.ticket_count), 0)).where(
                Booking.event_id == event_id,
                Booking.status == BookingStatus.CONFIRMED.value,
            )
        )
        assert confirmed_tickets == 4
