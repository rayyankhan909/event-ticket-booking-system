import re
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.models.user import UserRole


def _headers(user) -> dict[str, str]:
    token = create_access_token(subject=str(user.id), role=user.role)
    return {"Authorization": f"Bearer {token}"}


def _seed_future_event(client: TestClient, admin_headers: dict[str, str]) -> dict:
    res = client.post(
        "/api/events",
        json={
            "event_code": "TKT-2026",
            "name": "Sunburn Festival 2026",
            "venue": "Vagator Beach, Goa",
            "category": "concert",
            "event_datetime": (datetime.now(timezone.utc) + timedelta(days=12)).isoformat(),
            "ticket_price": "2999.00",
            "available_seats": 50,
            "banner_image": "/images/categories/concert.png",
        },
        headers=admin_headers,
    )
    assert res.status_code == 201
    return res.json()


def test_booking_creates_persistent_unique_11_char_reference(
    client: TestClient,
    admin_headers: dict[str, str],
    create_user,
) -> None:
    event = _seed_future_event(client, admin_headers)
    user = create_user(full_name="Suhail Nawaz", email="suhail@example.com")
    headers = _headers(user)

    b1 = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=headers)
    b2 = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=headers)
    assert b1.status_code == 201
    assert b2.status_code == 201

    ref1 = b1.json()["booking_reference"]
    ref2 = b2.json()["booking_reference"]
    assert re.fullmatch(r"ON[A-Z0-9]{9}", ref1)
    assert re.fullmatch(r"ON[A-Z0-9]{9}", ref2)
    assert ref1 != ref2

    # Reloading /api/bookings/me preserves exact persistent references without regeneration
    mine_first = client.get("/api/bookings/me", headers=headers).json()
    mine_second = client.get("/api/bookings/me", headers=headers).json()
    assert {item["booking_reference"] for item in mine_first} == {ref1, ref2}
    assert {item["booking_reference"] for item in mine_second} == {ref1, ref2}


def test_ticket_qr_and_pdf_ownership_and_generation(
    client: TestClient,
    admin_headers: dict[str, str],
    create_user,
) -> None:
    event = _seed_future_event(client, admin_headers)
    owner = create_user(full_name="Ticket Owner", email="owner@example.com")
    other = create_user(full_name="Other User", email="other@example.com")
    owner_headers = _headers(owner)
    other_headers = _headers(other)

    booked = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=owner_headers)
    assert booked.status_code == 201
    booking = booked.json()
    booking_id = booking["id"]
    ref = booking["booking_reference"]

    # Unauthorized & IDOR checks
    assert client.get(f"/api/bookings/{booking_id}/qr").status_code == 401
    assert client.get(f"/api/bookings/{booking_id}/ticket.pdf").status_code == 401
    assert client.get(f"/api/bookings/{booking_id}/qr", headers=other_headers).status_code == 403
    assert client.get(f"/api/bookings/{booking_id}/ticket.pdf", headers=other_headers).status_code == 403
    assert client.get(f"/api/bookings/{booking_id}/ticket.pdf", headers=admin_headers).status_code == 403

    # Owner QR SVG succeeds and does not expose email/PII
    qr_res = client.get(f"/api/bookings/{booking_id}/qr", headers=owner_headers)
    assert qr_res.status_code == 200
    assert "image/svg+xml" in qr_res.headers["content-type"]
    assert "<svg" in qr_res.text
    assert "owner@example.com" not in qr_res.text

    # Owner PDF download succeeds with valid PDF bytes and booking reference filename
    pdf_res = client.get(f"/api/bookings/{booking_id}/ticket.pdf", headers=owner_headers)
    assert pdf_res.status_code == 200
    assert "application/pdf" in pdf_res.headers["content-type"]
    assert ref in pdf_res.headers.get("content-disposition", "")
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 500

    # Cancelling restores seats and blocks QR / PDF downloads for cancelled ticket
    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=owner_headers)
    assert cancel_res.status_code == 200
    assert client.get(f"/api/bookings/{booking_id}/qr", headers=owner_headers).status_code == 409
    assert client.get(f"/api/bookings/{booking_id}/ticket.pdf", headers=owner_headers).status_code == 409
