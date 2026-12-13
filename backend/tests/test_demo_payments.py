import re
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token


def _headers(user) -> dict[str, str]:
    token = create_access_token(subject=str(user.id), role=user.role)
    return {"Authorization": f"Bearer {token}"}


def _seed_event(
    client: TestClient,
    admin_headers: dict[str, str],
    *,
    code: str = "PAY-2026",
    price: str = "2999.00",
    seats: int = 10,
    days_offset: int = 10,
) -> dict:
    res = client.post(
        "/api/events",
        json={
            "event_code": code,
            "name": "Sunburn Festival 2026",
            "venue": "Vagator Beach, Goa",
            "city": "Goa",
            "category": "concert",
            "event_datetime": (datetime.now(timezone.utc) + timedelta(days=days_offset)).isoformat(),
            "ticket_price": price,
            "available_seats": seats,
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()


def test_initiate_requires_auth_and_validates_event_quantity_and_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    future_event = _seed_event(client, admin_headers, code="PAY-VAL", seats=3)
    past_event = _seed_event(client, admin_headers, code="PAY-PAST", seats=10, days_offset=-1)

    assert (
        client.post(
            "/api/payments/demo/initiate",
            json={"event_id": future_event["id"], "tickets": 1},
        ).status_code
        == 401
    )

    assert (
        client.post(
            "/api/payments/demo/initiate",
            json={"event_id": past_event["id"], "tickets": 1},
            headers=user_headers,
        ).status_code
        == 409
    )

    assert (
        client.post(
            "/api/payments/demo/initiate",
            json={"event_id": future_event["id"], "tickets": 4},
            headers=user_headers,
        ).status_code
        == 409
    )

    assert (
        client.post(
            "/api/payments/demo/initiate",
            json={"event_id": future_event["id"], "tickets": 0},
            headers=user_headers,
        ).status_code
        == 422
    )

    # Available seats remain untouched before confirmation
    event_data = client.get(f"/api/events/{future_event['id']}", headers=user_headers).json()
    assert event_data["available_seats"] == 3


def test_demo_payment_confirm_creates_single_booking_updates_seats_once_and_prevents_duplicates(
    client: TestClient,
    admin_headers: dict[str, str],
    create_user,
) -> None:
    event = _seed_event(client, admin_headers, code="PAY-CONF", price="1500.00", seats=8)
    owner = create_user(full_name="Rayyan Khan", email="rayyan.pay@example.com")
    other = create_user(full_name="Other User", email="other.pay@example.com")
    owner_headers = _headers(owner)
    other_headers = _headers(other)

    init_res = client.post(
        "/api/payments/demo/initiate",
        json={"event_id": event["id"], "tickets": 2},
        headers=owner_headers,
    )
    assert init_res.status_code == 201
    session = init_res.json()
    txn_id = session["transaction_id"]
    assert re.fullmatch(r"TXN[A-Z0-9]{8}", txn_id)
    assert session["status"] == "PENDING"
    assert Decimal(str(session["total_amount"])) == Decimal("3000.00")
    assert session["booking"] is None

    # Seats are NOT deducted while status is PENDING
    assert client.get(f"/api/events/{event['id']}", headers=owner_headers).json()["available_seats"] == 8

    # Another user cannot view or confirm this demo payment session
    assert client.get(f"/api/payments/demo/{txn_id}", headers=other_headers).status_code == 403
    assert (
        client.post(
            f"/api/payments/demo/{txn_id}/confirm",
            json={"payment_method": "upi", "idempotency_key": "idem-1"},
            headers=other_headers,
        ).status_code
        == 403
    )

    # Confirm payment cleanly
    confirm_res = client.post(
        f"/api/payments/demo/{txn_id}/confirm",
        json={"payment_method": "upi", "idempotency_key": "idem-1"},
        headers=owner_headers,
    )
    assert confirm_res.status_code == 200
    confirmed = confirm_res.json()
    assert confirmed["status"] == "SUCCEEDED"
    assert confirmed["payment_method"] == "upi"
    assert confirmed["booking"] is not None
    booking_id = confirmed["booking"]["id"]
    booking_ref = confirmed["booking"]["booking_reference"]
    assert re.fullmatch(r"ON[A-Z0-9]{9}", booking_ref)
    assert Decimal(str(confirmed["booking"]["total_amount"])) == Decimal("3000.00")
    assert confirmed["booking"]["status"] == "CONFIRMED"

    # Seats decremented exactly once (8 -> 6)
    assert client.get(f"/api/events/{event['id']}", headers=owner_headers).json()["available_seats"] == 6

    # Duplicate confirmation request with same or different idempotency key is idempotent
    dup_res = client.post(
        f"/api/payments/demo/{txn_id}/confirm",
        json={"payment_method": "card", "idempotency_key": "idem-2"},
        headers=owner_headers,
    )
    assert dup_res.status_code == 200
    dup_data = dup_res.json()
    assert dup_data["booking"]["id"] == booking_id
    assert dup_data["booking"]["booking_reference"] == booking_ref
    assert client.get(f"/api/events/{event['id']}", headers=owner_headers).json()["available_seats"] == 6

    # Only ONE booking exists in My Tickets, and QR pass works for it
    my_bookings = client.get("/api/bookings/me", headers=owner_headers).json()
    assert len(my_bookings) == 1
    assert my_bookings[0]["booking_reference"] == booking_ref

    qr_res = client.get(f"/api/bookings/{booking_id}/qr", headers=owner_headers)
    assert qr_res.status_code == 200
    assert "<svg" in qr_res.text


def test_failed_demo_payment_does_not_confirm_booking_or_deduct_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = _seed_event(client, admin_headers, code="PAY-FAIL", price="500.00", seats=5)
    init_res = client.post(
        "/api/payments/demo/initiate",
        json={"event_id": event["id"], "tickets": 2},
        headers=user_headers,
    )
    txn_id = init_res.json()["transaction_id"]

    fail_res = client.post(
        f"/api/payments/demo/{txn_id}/confirm",
        json={"payment_method": "card", "simulate_failure": True},
        headers=user_headers,
    )
    assert fail_res.status_code == 402

    fetched = client.get(f"/api/payments/demo/{txn_id}", headers=user_headers).json()
    assert fetched["status"] == "FAILED"
    assert fetched["booking"] is None
    assert client.get(f"/api/events/{event['id']}", headers=user_headers).json()["available_seats"] == 5
    assert client.get("/api/bookings/me", headers=user_headers).json() == []


def test_confirm_rejects_sensitive_fields_and_checks_remaining_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    create_user,
) -> None:
    event = _seed_event(client, admin_headers, code="PAY-RACE", price="100.00", seats=2)
    user_a = create_user(full_name="User A", email="ua@example.com")
    user_b = create_user(full_name="User B", email="ub@example.com")

    txn_a = client.post(
        "/api/payments/demo/initiate",
        json={"event_id": event["id"], "tickets": 2},
        headers=_headers(user_a),
    ).json()["transaction_id"]

    # Reject accidental card_number/cvv fields in request payload
    bad_payload_res = client.post(
        f"/api/payments/demo/{txn_a}/confirm",
        json={"payment_method": "card", "card_number": "4111111111111111", "cvv": "123"},
        headers=_headers(user_a),
    )
    assert bad_payload_res.status_code == 422

    # User B claims remaining seats before User A finishes paying
    assert (
        client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=_headers(user_b),
        ).status_code
        == 201
    )

    # User A confirmation must now fail cleanly due to insufficient seats
    res_a = client.post(
        f"/api/payments/demo/{txn_a}/confirm",
        json={"payment_method": "upi"},
        headers=_headers(user_a),
    )
    assert res_a.status_code == 409
