from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient


def seed_public_sample_events(client: TestClient, admin_headers: dict[str, str]) -> None:
    now = datetime.now(timezone.utc)
    samples = [
        {
            "event_code": "PUB-PAST",
            "name": "Past Show",
            "venue": "Mumbai Dome",
            "category": "concert",
            "event_datetime": (now - timedelta(days=2)).isoformat(),
            "ticket_price": "500.00",
            "available_seats": 20,
        },
        {
            "event_code": "PUB-MUM",
            "name": "Arijit Singh Live in Mumbai",
            "venue": "DY Patil Stadium, Mumbai",
            "category": "concert",
            "event_datetime": (now + timedelta(days=5)).isoformat(),
            "ticket_price": "1499.00",
            "available_seats": 200,
        },
        {
            "event_code": "PUB-DEL",
            "name": "Zakir Khan Live",
            "venue": "Siri Fort Auditorium, New Delhi",
            "category": "theatre",
            "event_datetime": (now + timedelta(days=9)).isoformat(),
            "ticket_price": "799.00",
            "available_seats": 120,
        },
    ]
    for payload in samples:
        res = client.post("/api/events", json=payload, headers=admin_headers)
        assert res.status_code == 201


def test_public_events_lists_only_upcoming_without_auth(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    seed_public_sample_events(client, admin_headers)

    res = client.get("/api/public/events")
    assert res.status_code == 200
    codes = [e["event_code"] for e in res.json()]
    assert codes == ["PUB-MUM", "PUB-DEL"]


def test_public_events_supports_unified_q_category_and_date_filters(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    seed_public_sample_events(client, admin_headers)

    by_city_q = client.get("/api/public/events?q=New%20Delhi")
    assert by_city_q.status_code == 200
    assert [e["event_code"] for e in by_city_q.json()] == ["PUB-DEL"]

    by_name_q = client.get("/api/public/events?q=Arijit")
    assert by_name_q.status_code == 200
    assert [e["event_code"] for e in by_name_q.json()] == ["PUB-MUM"]

    by_category = client.get("/api/public/events?category=theatre")
    assert by_category.status_code == 200
    assert [e["event_code"] for e in by_category.json()] == ["PUB-DEL"]

    bad_range = client.get("/api/public/events?min_price=500&max_price=100")
    assert bad_range.status_code == 422


def test_protected_events_and_search_remain_protected_and_support_q(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    seed_public_sample_events(client, admin_headers)

    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search?q=Mumbai").status_code == 401

    res = client.get("/api/events/search?q=Mumbai", headers=user_headers)
    assert res.status_code == 200
    assert [e["event_code"] for e in res.json()] == ["PUB-MUM"]


def test_public_event_detail_accessible_without_auth(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    seed_public_sample_events(client, admin_headers)
    events = client.get("/api/public/events").json()
    first_id = events[0]["id"]

    detail = client.get(f"/api/public/events/{first_id}")
    assert detail.status_code == 200
    assert detail.json()["event_code"] == "PUB-MUM"

    assert client.get("/api/public/events/99999").status_code == 404


def test_regular_user_can_submit_event_and_appears_in_public_listings(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    payload = {
        "event_code": "USER-EVT-01",
        "name": "Indie Acoustic Evening",
        "venue": "Bandra Amphitheatre, Mumbai",
        "category": "concert",
        "event_datetime": (datetime.now(timezone.utc) + timedelta(days=6)).isoformat(),
        "ticket_price": "499.00",
        "available_seats": 75,
    }

    assert client.post("/api/events/submit", json=payload).status_code == 401
    # Existing admin-only endpoint remains protected
    assert client.post("/api/events", json=payload, headers=user_headers).status_code == 403

    created = client.post("/api/events/submit", json=payload, headers=user_headers)
    assert created.status_code == 201
    body = created.json()
    assert body["event_code"] == "USER-EVT-01"
    assert body["created_by_user_id"] is not None

    me = client.get("/api/auth/me", headers=user_headers).json()
    assert body["created_by_user_id"] == me["id"]

    public_list = client.get("/api/public/events").json()
    assert any(e["event_code"] == "USER-EVT-01" for e in public_list)

    # Duplicate code rejected
    assert client.post("/api/events/submit", json=payload, headers=user_headers).status_code == 409
