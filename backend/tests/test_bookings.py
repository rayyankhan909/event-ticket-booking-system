from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient


def create_sample_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    code: str = "BOOK-001",
    price: str = "50.00",
    seats: int = 10,
    days_offset: int = 5,
) -> dict:
    event_dt = (datetime.now(timezone.utc) + timedelta(days=days_offset)).isoformat()
    res = client.post(
        "/api/events",
        json={
            "event_code": code,
            "name": f"Event {code}",
            "venue": "Grand Hall",
            "category": "concert",
            "event_datetime": event_dt,
            "ticket_price": price,
            "available_seats": seats,
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()


def test_booking_requires_authentication(client: TestClient, admin_headers: dict[str, str]) -> None:
    event = create_sample_event(client, admin_headers)
    assert client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}).status_code == 401
    assert client.get("/api/bookings/me").status_code == 401


@pytest.mark.parametrize("bad_tickets", [0, -1, -5, 1.5, "2", True, False, None])
def test_booking_rejects_non_positive_or_non_strict_integer_tickets(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    bad_tickets,
) -> None:
    event = create_sample_event(client, admin_headers, seats=10)
    res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": bad_tickets},
        headers=user_headers,
    )
    assert res.status_code == 422

    refreshed = client.get(f"/api/events/{event['id']}", headers=user_headers)
    assert refreshed.json()["available_seats"] == 10


def test_booking_rejects_past_event_and_insufficient_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    past_event = create_sample_event(client, admin_headers, code="PAST-BK", seats=10, days_offset=-1)
    past_res = client.post(
        f"/api/events/{past_event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert past_res.status_code == 409

    small_event = create_sample_event(client, admin_headers, code="LOW-SEATS", seats=3, days_offset=3)
    over_res = client.post(
        f"/api/events/{small_event['id']}/book",
        json={"tickets": 4},
        headers=user_headers,
    )
    assert over_res.status_code == 409

    event_after = client.get(f"/api/events/{small_event['id']}", headers=user_headers)
    assert event_after.json()["available_seats"] == 3


def test_successful_booking_deducts_seats_and_snapshots_price(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = create_sample_event(client, admin_headers, code="SNAP-01", price="45.50", seats=8)

    book_res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    )
    assert book_res.status_code == 201
    booking = book_res.json()
    assert booking["ticket_count"] == 3
    assert Decimal(str(booking["price_per_ticket"])) == Decimal("45.50")
    assert Decimal(str(booking["total_amount"])) == Decimal("136.50")
    assert booking["status"] == "CONFIRMED"
    assert booking["event"]["event_code"] == "SNAP-01"

    updated_event = client.get(f"/api/events/{event['id']}", headers=user_headers)
    assert updated_event.json()["available_seats"] == 5

    # Admin updates ticket price later — historical booking must remain unchanged
    price_update = client.put(
        f"/api/events/{event['id']}",
        json={
            "event_code": "SNAP-01",
            "name": "Event SNAP-01",
            "venue": "Grand Hall",
            "category": "concert",
            "event_datetime": event["event_datetime"],
            "ticket_price": "99.00",
            "available_seats": 5,
        },
        headers=admin_headers,
    )
    assert price_update.status_code == 200

    my_bookings = client.get("/api/bookings/me", headers=user_headers)
    assert my_bookings.status_code == 200
    items = my_bookings.json()
    assert len(items) == 1
    assert Decimal(str(items[0]["price_per_ticket"])) == Decimal("45.50")
    assert Decimal(str(items[0]["total_amount"])) == Decimal("136.50")


def test_cancel_booking_restores_seats_and_enforces_rules(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    create_user,
) -> None:
    from app.core.security import create_access_token

    event = create_sample_event(client, admin_headers, code="CANC-01", price="30.00", seats=10)
    book_res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 4},
        headers=user_headers,
    )
    booking_id = book_res.json()["id"]

    other_user = create_user(full_name="Other User", email="other@example.com")
    other_headers = {
        "Authorization": f"Bearer {create_access_token(subject=str(other_user.id), role=other_user.role)}"
    }

    # Another user and even an admin cannot cancel someone else's booking
    assert client.post(f"/api/bookings/{booking_id}/cancel", headers=other_headers).status_code == 403
    assert client.post(f"/api/bookings/{booking_id}/cancel", headers=admin_headers).status_code == 403

    # Owner cancels before event starts
    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"
    assert cancel_res.json()["cancelled_at"] is not None

    event_after = client.get(f"/api/events/{event['id']}", headers=user_headers)
    assert event_after.json()["available_seats"] == 10

    # Duplicate cancellation rejected
    dup_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert dup_cancel.status_code == 409


def test_cancel_booking_rejected_after_event_starts(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = create_sample_event(client, admin_headers, code="START-01", seats=5, days_offset=2)
    book_res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    booking_id = book_res.json()["id"]

    # Move event start time into the past
    past_dt = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    client.put(
        f"/api/events/{event['id']}",
        json={
            "event_code": "START-01",
            "name": "Event START-01",
            "venue": "Grand Hall",
            "category": "concert",
            "event_datetime": past_dt,
            "ticket_price": "50.00",
            "available_seats": 3,
        },
        headers=admin_headers,
    )

    late_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert late_cancel.status_code == 409


def test_delete_event_blocked_when_bookings_exist(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = create_sample_event(client, admin_headers, code="LOCK-DEL", seats=5)
    book_res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert book_res.status_code == 201

    del_res = client.delete(f"/api/events/{event['id']}", headers=admin_headers)
    assert del_res.status_code == 409
