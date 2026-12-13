from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.models.event import Event


def _headers(user) -> dict[str, str]:
    token = create_access_token(subject=str(user.id), role=user.role)
    return {"Authorization": f"Bearer {token}"}


def _assigned_payload(
    *,
    code: str = "SEAT-01",
    sections: list[dict] | None = None,
    available_seats: int | None = None,
) -> dict:
    default_sections = sections or [
        {
            "name": "VIP Section",
            "category": "vip",
            "rows": ["A", "B"],
            "seats_per_row": 2,
            "price": "2999.00",
        },
        {
            "name": "Standard Section",
            "category": "standard",
            "rows": ["C"],
            "seats_per_row": 3,
            "price": "1499.00",
        },
    ]
    total = (
        available_seats
        if available_seats is not None
        else sum(len(sec["rows"]) * sec["seats_per_row"] for sec in default_sections)
    )
    return {
        "event_code": code,
        "name": "Sunburn Arena Assigned",
        "venue": "Rounded Arena, Goa",
        "city": "Goa",
        "category": "concert",
        "event_datetime": (datetime.now(timezone.utc) + timedelta(days=10)).isoformat(),
        "ticket_price": "1499.00",
        "available_seats": total,
        "seating_type": "assigned",
        "seating_sections": default_sections,
    }


def test_assigned_seating_creation_validation_and_generation(
    client: TestClient,
    create_user,
) -> None:
    host = create_user(full_name="Host User", email="host.seat@example.com")
    headers = _headers(host)

    # Create assigned seating event: 4 VIP seats + 3 Standard seats = 7 seats
    res = client.post("/api/events/submit", json=_assigned_payload(), headers=headers)
    assert res.status_code == 201
    event = res.json()
    assert event["seating_type"] == "assigned"
    assert event["available_seats"] == 7
    assert event["total_seats"] == 7

    seat_map_res = client.get(f"/api/public/events/{event['id']}/seats")
    assert seat_map_res.status_code == 200
    seat_map = seat_map_res.json()
    assert seat_map["seating_type"] == "assigned"
    assert len(seat_map["seats"]) == 7
    assert seat_map["availability"]["total_seats"] == 7
    assert seat_map["availability"]["available_seats"] == 7
    assert seat_map["availability"]["availability_percentage"] == 100

    # Unique seat locations check (reject duplicate section+row)
    dup_row_payload = _assigned_payload(
        code="SEAT-BAD-DUP",
        sections=[
            {"name": "VIP", "category": "vip", "rows": ["A", "A"], "seats_per_row": 2, "price": "1000.00"}
        ],
    )
    assert client.post("/api/events/submit", json=dup_row_payload, headers=headers).status_code == 422

    # Mismatched available_seats vs generated seat total must fail
    mismatch_payload = _assigned_payload(code="SEAT-BAD-CNT", available_seats=99)
    assert client.post("/api/events/submit", json=mismatch_payload, headers=headers).status_code == 422


def test_seat_reservation_expiry_concurrency_and_release(
    client: TestClient,
    create_user,
    db_session: Session,
) -> None:
    host = create_user(full_name="Host", email="host.res@example.com")
    user_a = create_user(full_name="User A", email="usera.res@example.com")
    user_b = create_user(full_name="User B", email="userb.res@example.com")

    event = client.post("/api/events/submit", json=_assigned_payload(code="RES-01"), headers=_headers(host)).json()
    seats = client.get(f"/api/public/events/{event['id']}/seats").json()["seats"]
    target_ids = [seats[0]["id"], seats[1]["id"]]

    # Unauthenticated reservation rejected
    assert (
        client.post(f"/api/events/{event['id']}/seats/reserve", json={"seat_ids": target_ids}).status_code
        == 401
    )

    # User A reserves 2 seats
    res_a = client.post(
        f"/api/events/{event['id']}/seats/reserve",
        json={"seat_ids": target_ids},
        headers=_headers(user_a),
    )
    assert res_a.status_code == 200
    data_a = res_a.json()
    assert Decimal(str(data_a["total_amount"])) == Decimal("5998.00")
    assert len(data_a["seats"]) == 2
    assert all(s["status"] == "RESERVED" for s in data_a["seats"])

    # User B cannot reserve already held seat
    res_b = client.post(
        f"/api/events/{event['id']}/seats/reserve",
        json={"seat_ids": [target_ids[0]]},
        headers=_headers(user_b),
    )
    assert res_b.status_code == 409

    # Seat map availability reflects 5 available, 2 reserved
    map_mid = client.get(f"/api/public/events/{event['id']}/seats").json()
    assert map_mid["availability"]["available_seats"] == 5
    assert map_mid["availability"]["reserved_seats"] == 2

    # Concurrent reservation race on another seat (seats[2]): exactly 1 succeeds
    third_seat_id = seats[2]["id"]

    def _try_reserve(hdrs):
        return client.post(
            f"/api/events/{event['id']}/seats/reserve",
            json={"seat_ids": [third_seat_id]},
            headers=hdrs,
        ).status_code

    user_c = create_user(full_name="User C", email="userc.res@example.com")
    user_d = create_user(full_name="User D", email="userd.res@example.com")
    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(_try_reserve, [_headers(user_c), _headers(user_d)]))
    assert sorted(statuses) == [200, 409]

    # Simulate reservation expiry by rolling reserved_until back in DB
    from app.models.seat import EventSeat

    db_session.execute(
        EventSeat.__table__.update()
        .where(EventSeat.id.in_(target_ids))
        .values(reserved_until=datetime.now(timezone.utc) - timedelta(minutes=2))
    )
    db_session.commit()

    # After expiry, User B can reserve the released seats cleanly
    res_b_after = client.post(
        f"/api/events/{event['id']}/seats/reserve",
        json={"seat_ids": target_ids},
        headers=_headers(user_b),
    )
    assert res_b_after.status_code == 200

    # User B explicitly cancels reservation
    rel = client.delete(f"/api/events/{event['id']}/seats/reserve", headers=_headers(user_b))
    assert rel.status_code == 200
    map_after_rel = client.get(f"/api/public/events/{event['id']}/seats").json()
    assert map_after_rel["availability"]["reserved_seats"] == 1


def test_assigned_seating_payment_confirmation_pdf_and_cancellation_consistency(
    client: TestClient,
    create_user,
) -> None:
    host = create_user(full_name="Host", email="host.e2e@example.com")
    buyer = create_user(full_name="Suhail Buyer", email="buyer.e2e@example.com")
    buyer_headers = _headers(buyer)

    event = client.post("/api/events/submit", json=_assigned_payload(code="E2E-SEAT"), headers=_headers(host)).json()
    seats = client.get(f"/api/public/events/{event['id']}/seats").json()["seats"]
    vip_seat = seats[0]
    std_seat = seats[-1]

    # Assigned seating events MUST NOT skip seat selection
    assert (
        client.post(
            "/api/payments/demo/initiate",
            json={"event_id": event["id"], "tickets": 2},
            headers=buyer_headers,
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=buyer_headers,
        ).status_code
        == 422
    )

    # Reserve seats via demo payment initiation -> total must equal 2999 + 1499 = 4498
    init_res = client.post(
        "/api/payments/demo/initiate",
        json={"event_id": event["id"], "seat_ids": [vip_seat["id"], std_seat["id"]]},
        headers=buyer_headers,
    )
    assert init_res.status_code == 201
    session = init_res.json()
    assert Decimal(str(session["total_amount"])) == Decimal("4498.00")
    assert len(session["seats"]) == 2

    # Confirm payment
    confirm_res = client.post(
        f"/api/payments/demo/{session['transaction_id']}/confirm",
        json={"payment_method": "upi", "idempotency_key": "seat-idem-1"},
        headers=buyer_headers,
    )
    assert confirm_res.status_code == 200
    confirmed = confirm_res.json()
    booking = confirmed["booking"]
    assert booking["status"] == "CONFIRMED"
    assert Decimal(str(booking["total_amount"])) == Decimal("4498.00")
    assert len(booking["seats"]) == 2
    seat_labels = {(s["section_name"], s["row_label"], s["seat_number"]) for s in booking["seats"]}
    assert seat_labels == {
        (vip_seat["section_name"], vip_seat["row_label"], vip_seat["seat_number"]),
        (std_seat["section_name"], std_seat["row_label"], std_seat["seat_number"]),
    }

    # Verify availability shows 2 booked, 5 available
    map_booked = client.get(f"/api/public/events/{event['id']}/seats").json()
    assert map_booked["availability"]["booked_seats"] == 2
    assert map_booked["availability"]["available_seats"] == 5

    # Verify My Bookings returns exact assigned seats & PDF generates cleanly
    mine = client.get("/api/bookings/me", headers=buyer_headers).json()
    assert len(mine[0]["seats"]) == 2
    pdf_res = client.get(f"/api/bookings/{booking['id']}/ticket.pdf", headers=buyer_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-")

    # Host analytics includes booked seat assignments
    hosted_detail = client.get(f"/api/events/hosted/{event['id']}", headers=_headers(host)).json()
    assert len(hosted_detail["bookings"][0]["seats"]) == 2

    # Cancel booking -> seats become AVAILABLE again and availability goes back to 7
    cancel_res = client.post(f"/api/bookings/{booking['id']}/cancel", headers=buyer_headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    map_after_cancel = client.get(f"/api/public/events/{event['id']}/seats").json()
    assert map_after_cancel["availability"]["booked_seats"] == 0
    assert map_after_cancel["availability"]["available_seats"] == 7


def test_edit_event_protects_booked_and_reserved_seats(
    client: TestClient,
    create_user,
) -> None:
    host = create_user(full_name="Host", email="host.edit@example.com")
    buyer = create_user(full_name="Buyer", email="buyer.edit@example.com")

    event = client.post("/api/events/submit", json=_assigned_payload(code="EDIT-PROT"), headers=_headers(host)).json()
    seats = client.get(f"/api/public/events/{event['id']}/seats").json()["seats"]

    # Buyer books seat 0
    init_res = client.post(
        "/api/payments/demo/initiate",
        json={"event_id": event["id"], "seat_ids": [seats[0]["id"]]},
        headers=_headers(buyer),
    ).json()
    assert (
        client.post(
            f"/api/payments/demo/{init_res['transaction_id']}/confirm",
            json={"payment_method": "card"},
            headers=_headers(buyer),
        ).status_code
        == 200
    )

    # Host cannot switch seating_type back to general_admission once booked seats exist
    bad_edit = {
        "event_code": "EDIT-PROT",
        "name": "Updated Name",
        "venue": "Rounded Arena, Goa",
        "category": "concert",
        "event_datetime": event["event_datetime"],
        "ticket_price": "1499.00",
        "available_seats": 6,
        "seating_type": "general_admission",
    }
    assert client.put(f"/api/events/hosted/{event['id']}", json=bad_edit, headers=_headers(host)).status_code == 409

    # Host cannot remove/shrink booked seat section
    shrink_edit = {
        "event_code": "EDIT-PROT",
        "name": "Updated Name",
        "venue": "Rounded Arena, Goa",
        "category": "concert",
        "event_datetime": event["event_datetime"],
        "ticket_price": "1499.00",
        "available_seats": 3,
        "seating_type": "assigned",
        "seating_sections": [
            {"name": "Standard Section", "category": "standard", "rows": ["C"], "seats_per_row": 3, "price": "1499.00"}
        ],
    }
    assert client.put(f"/api/events/hosted/{event['id']}", json=shrink_edit, headers=_headers(host)).status_code == 409
