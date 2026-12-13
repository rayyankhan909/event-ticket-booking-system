from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.models.user import UserRole


def _auth_header_for(user) -> dict[str, str]:
    token = create_access_token(subject=str(user.id), role=user.role)
    return {"Authorization": f"Bearer {token}"}


def _sample_host_payload(code: str = "HOST-001", name: str = "Sunburn Festival 2026") -> dict:
    start = datetime.now(timezone.utc) + timedelta(days=10)
    end = start + timedelta(hours=5)
    return {
        "event_code": code,
        "name": name,
        "venue": "Vagator Beach, Goa",
        "category": "concert",
        "event_datetime": start.isoformat(),
        "end_datetime": end.isoformat(),
        "ticket_price": "2999.00",
        "available_seats": 100,
        "description": "Electronic dance music festival at sunset in Goa.",
        "banner_image": "/images/categories/concert.png",
        "artists": ["Martin Garrix", "Alan Walker"],
        "venue_type": "physical",
        "full_address": "Vagator Hill Top, Anjuna",
        "city": "Goa",
        "state": "Goa",
        "pin_code": "403509",
        "organizer_name": "OnShow Live",
        "contact_email": "host@onshow.com",
        "contact_phone": "+91 9876543210",
        "cancellation_policy": "Cancellable up to 24 hours before event",
        "ticket_tiers": [
            {"name": "General Access", "price": "2999.00", "quantity": 80},
            {"name": "VIP Pass", "price": "5999.00", "quantity": 20},
        ],
    }


def test_guest_cannot_create_or_view_private_hosted_events(client: TestClient) -> None:
    payload = _sample_host_payload()
    assert client.post("/api/events/submit", json=payload).status_code == 401
    assert client.get("/api/events/hosted/me").status_code == 401
    assert client.get("/api/events/hosted/1").status_code == 401
    assert client.put("/api/events/hosted/1", json=payload).status_code == 401


def test_authenticated_user_hosts_multiple_events_and_ignores_spoofed_owner(
    client: TestClient,
    create_user,
) -> None:
    host_a = create_user(full_name="Host A", email="hosta@example.com", role=UserRole.USER.value)
    host_b = create_user(full_name="Host B", email="hostb@example.com", role=UserRole.USER.value)
    headers_a = _auth_header_for(host_a)
    headers_b = _auth_header_for(host_b)

    # Even if client tries passing created_by_user_id of Host B, backend must bind Host A from JWT
    payload_one = {**_sample_host_payload("HOST-A1", "Host A Jazz Night"), "created_by_user_id": host_b.id}
    payload_two = _sample_host_payload("HOST-A2", "Host A Comedy Special")

    res1 = client.post("/api/events/submit", json=payload_one, headers=headers_a)
    assert res1.status_code == 201
    body1 = res1.json()
    assert body1["created_by_user_id"] == host_a.id
    assert body1["total_seats"] == 100
    assert body1["available_seats"] == 100
    assert body1["artists"] == ["Martin Garrix", "Alan Walker"]
    assert body1["description"] == "Electronic dance music festival at sunset in Goa."

    res2 = client.post("/api/events/submit", json=payload_two, headers=headers_a)
    assert res2.status_code == 201

    my_events_a = client.get("/api/events/hosted/me", headers=headers_a)
    assert my_events_a.status_code == 200
    list_a = my_events_a.json()
    assert len(list_a) == 2
    assert {e["event_code"] for e in list_a} == {"HOST-A1", "HOST-A2"}

    # Host B sees zero events
    my_events_b = client.get("/api/events/hosted/me", headers=headers_b)
    assert my_events_b.status_code == 200
    assert my_events_b.json() == []


def test_hosted_events_include_real_booking_and_sales_metrics(
    client: TestClient,
    create_user,
) -> None:
    host = create_user(full_name="Host User", email="host@example.com")
    attendee = create_user(full_name="Attendee", email="attendee@example.com")
    host_headers = _auth_header_for(host)
    attendee_headers = _auth_header_for(attendee)

    created = client.post(
        "/api/events/submit",
        json=_sample_host_payload("SALES-01", "Live Concert"),
        headers=host_headers,
    )
    assert created.status_code == 201
    event_id = created.json()["id"]

    # Book 3 tickets and 2 tickets (total 5 confirmed tickets @ 2999.00 = 14995.00), cancel the 2-ticket booking
    b1 = client.post(f"/api/events/{event_id}/book", json={"tickets": 3}, headers=attendee_headers)
    assert b1.status_code == 201
    b2 = client.post(f"/api/events/{event_id}/book", json={"tickets": 2}, headers=attendee_headers)
    assert b2.status_code == 201
    cancel_b2 = client.post(f"/api/bookings/{b2.json()['id']}/cancel", headers=attendee_headers)
    assert cancel_b2.status_code == 200

    hosted_list = client.get("/api/events/hosted/me", headers=host_headers)
    assert hosted_list.status_code == 200
    item = hosted_list.json()[0]
    assert item["total_seats"] == 100
    assert item["available_seats"] == 97
    assert item["confirmed_bookings_count"] == 1
    assert item["tickets_sold"] == 3
    assert item["total_revenue"] == "8997.00"

    detail = client.get(f"/api/events/hosted/{event_id}", headers=host_headers)
    assert detail.status_code == 200
    detail_body = detail.json()
    assert detail_body["confirmed_bookings_count"] == 1
    assert detail_body["tickets_sold"] == 3
    assert len(detail_body["bookings"]) == 2


def test_user_cannot_retrieve_or_modify_another_users_hosted_event_and_admin_keeps_access(
    client: TestClient,
    create_user,
    admin_headers: dict[str, str],
) -> None:
    owner = create_user(full_name="Owner", email="owner@example.com")
    intruder = create_user(full_name="Intruder", email="intruder@example.com")
    owner_headers = _auth_header_for(owner)
    intruder_headers = _auth_header_for(intruder)

    created = client.post(
        "/api/events/submit",
        json=_sample_host_payload("IDOR-01", "Private Host Event"),
        headers=owner_headers,
    )
    assert created.status_code == 201
    event_id = created.json()["id"]

    # Intruder cannot access private hosted detail or update hosted event or add seats
    assert client.get(f"/api/events/hosted/{event_id}", headers=intruder_headers).status_code == 403

    updated_payload = _sample_host_payload("IDOR-01", "Hijacked Name")
    assert client.put(f"/api/events/hosted/{event_id}", json=updated_payload, headers=intruder_headers).status_code == 403
    assert client.post(
        f"/api/events/hosted/{event_id}/add-seats",
        json={"seats": 10},
        headers=intruder_headers,
    ).status_code == 403

    # Owner CAN update and add seats to their own event
    owner_update = client.put(
        f"/api/events/hosted/{event_id}",
        json=_sample_host_payload("IDOR-01", "Updated Owner Event"),
        headers=owner_headers,
    )
    assert owner_update.status_code == 200
    assert owner_update.json()["name"] == "Updated Owner Event"

    owner_seats = client.post(
        f"/api/events/hosted/{event_id}/add-seats",
        json={"seats": 25},
        headers=owner_headers,
    )
    assert owner_seats.status_code == 200
    assert owner_seats.json()["available_seats"] == 125
    assert owner_seats.json()["total_seats"] == 125

    # Regular users still CANNOT call admin-only /api/events/{id} routes
    assert client.put(f"/api/events/{event_id}", json=updated_payload, headers=owner_headers).status_code == 403
    assert client.delete(f"/api/events/{event_id}", headers=owner_headers).status_code == 403

    # Admin retains platform-wide read & edit permissions
    assert client.get(f"/api/events/hosted/{event_id}", headers=admin_headers).status_code == 200


def test_hosted_event_delete_ownership_and_booking_protection(
    client: TestClient,
    create_user,
    admin_headers: dict[str, str],
) -> None:
    owner = create_user(full_name="Delete Owner", email="delowner@example.com")
    intruder = create_user(full_name="Delete Intruder", email="delintruder@example.com")
    attendee = create_user(full_name="Delete Attendee", email="delattendee@example.com")
    owner_headers = _auth_header_for(owner)
    intruder_headers = _auth_header_for(intruder)
    attendee_headers = _auth_header_for(attendee)

    # Create two events for owner
    unbooked_res = client.post(
        "/api/events/submit",
        json=_sample_host_payload("DEL-EMPTY", "Unbooked Hosted Event"),
        headers=owner_headers,
    )
    assert unbooked_res.status_code == 201
    unbooked_id = unbooked_res.json()["id"]

    booked_res = client.post(
        "/api/events/submit",
        json=_sample_host_payload("DEL-BOOKED", "Booked Hosted Event"),
        headers=owner_headers,
    )
    assert booked_res.status_code == 201
    booked_id = booked_res.json()["id"]

    # Book a ticket on booked_id
    booking = client.post(
        f"/api/events/{booked_id}/book",
        json={"tickets": 2},
        headers=attendee_headers,
    )
    assert booking.status_code == 201

    # Guest cannot delete
    assert client.delete(f"/api/events/hosted/{unbooked_id}").status_code == 401
    # Another user cannot delete
    assert client.delete(f"/api/events/hosted/{unbooked_id}", headers=intruder_headers).status_code == 403
    # Owner cannot delete event with existing bookings
    conflict = client.delete(f"/api/events/hosted/{booked_id}", headers=owner_headers)
    assert conflict.status_code == 409
    assert client.get(f"/api/events/hosted/{booked_id}", headers=owner_headers).status_code == 200

    # Owner CAN delete event with no bookings
    deleted = client.delete(f"/api/events/hosted/{unbooked_id}", headers=owner_headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/events/hosted/{unbooked_id}", headers=owner_headers).status_code == 404

    # Updating booked event price preserves historical booking totals and does not duplicate event
    updated_payload = _sample_host_payload("DEL-BOOKED", "Updated Booked Name")
    updated_payload["ticket_price"] = "4999.00"
    updated_payload["available_seats"] = 98
    updated_payload["ticket_tiers"] = [
        {"name": "General Access", "price": "4999.00", "quantity": 78},
        {"name": "VIP Pass", "price": "5999.00", "quantity": 20},
    ]
    upd = client.put(f"/api/events/hosted/{booked_id}", json=updated_payload, headers=owner_headers)
    assert upd.status_code == 200
    assert upd.json()["id"] == booked_id

    hosted_list = client.get("/api/events/hosted/me", headers=owner_headers).json()
    assert len(hosted_list) == 1
    assert hosted_list[0]["total_revenue"] == "5998.00"
    assert hosted_list[0]["total_seats"] == 100

    # Admin can still use admin endpoints
    admin_create = client.post(
        "/api/events",
        json=_sample_host_payload("ADM-DEL", "Admin Created"),
        headers=admin_headers,
    )
    assert admin_create.status_code == 201
    assert client.delete(f"/api/events/{admin_create.json()['id']}", headers=admin_headers).status_code == 204



def test_invalid_hosted_event_data_is_rejected(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    # End time before start time rejected
    bad_dates = _sample_host_payload("BAD-01")
    bad_dates["end_datetime"] = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    assert client.post("/api/events/submit", json=bad_dates, headers=user_headers).status_code == 422

    # Unsafe image URI scheme rejected
    bad_banner = _sample_host_payload("BAD-02")
    bad_banner["banner_image"] = "javascript:alert(1)"
    assert client.post("/api/events/submit", json=bad_banner, headers=user_headers).status_code == 422

    # Ticket tiers sum mismatch rejected
    bad_tiers = _sample_host_payload("BAD-03")
    bad_tiers["available_seats"] = 500
    assert client.post("/api/events/submit", json=bad_tiers, headers=user_headers).status_code == 422
