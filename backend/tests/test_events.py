from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient


def future_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def past_iso(days: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def test_create_event_requires_admin(client: TestClient, user_headers: dict[str, str]) -> None:
    payload = {
        "event_code": "CONC-001",
        "name": "Summer Rock Fest",
        "venue": "National Stadium",
        "category": "concert",
        "event_datetime": future_iso(),
        "ticket_price": "49.99",
        "available_seats": 100,
    }

    unauth = client.post("/api/events", json=payload)
    assert unauth.status_code == 401

    forbidden = client.post("/api/events", json=payload, headers=user_headers)
    assert forbidden.status_code == 403


def test_admin_can_create_event_and_validates_category(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    payload = {
        "event_code": "TECH-2026",
        "name": "PyCon Summit",
        "venue": "Grand Convention Hall",
        "category": "conference",
        "event_datetime": future_iso(10),
        "ticket_price": "120.50",
        "available_seats": 250,
    }

    res = client.post("/api/events", json=payload, headers=admin_headers)
    assert res.status_code == 201
    data = res.json()
    assert data["event_code"] == "TECH-2026"
    assert data["category"] == "conference"
    assert data["available_seats"] == 250

    bad_cat = client.post(
        "/api/events",
        json={**payload, "event_code": "BAD-CAT", "category": "workshop"},
        headers=admin_headers,
    )
    assert bad_cat.status_code == 422


def test_duplicate_event_code_rejected_on_create_and_update(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    base_payload = {
        "event_code": "EVT-100",
        "name": "Championship Finals",
        "venue": "City Arena",
        "category": "sports",
        "event_datetime": future_iso(7),
        "ticket_price": "75.00",
        "available_seats": 500,
    }
    first = client.post("/api/events", json=base_payload, headers=admin_headers)
    assert first.status_code == 201

    dup = client.post(
        "/api/events",
        json={**base_payload, "event_code": "evt-100", "name": "Other Event"},
        headers=admin_headers,
    )
    assert dup.status_code == 409

    second = client.post(
        "/api/events",
        json={**base_payload, "event_code": "EVT-200", "name": "Theatre Night"},
        headers=admin_headers,
    )
    assert second.status_code == 201
    second_id = second.json()["id"]

    dup_update = client.put(
        f"/api/events/{second_id}",
        json={**base_payload, "event_code": "EVT-100", "category": "theatre"},
        headers=admin_headers,
    )
    assert dup_update.status_code == 409


def test_list_upcoming_events_excludes_past_events_and_requires_auth(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    assert client.get("/api/events").status_code == 401

    assert client.post(
        "/api/events",
        json={
            "event_code": "PAST-01",
            "name": "Past Concert",
            "venue": "Old Hall",
            "category": "concert",
            "event_datetime": past_iso(3),
            "ticket_price": "25.00",
            "available_seats": 50,
        },
        headers=admin_headers,
    ).status_code == 201
    assert client.post(
        "/api/events",
        json={
            "event_code": "UP-02",
            "name": "Later Show",
            "venue": "Opera House",
            "category": "theatre",
            "event_datetime": future_iso(12),
            "ticket_price": "60.00",
            "available_seats": 80,
        },
        headers=admin_headers,
    ).status_code == 201
    assert client.post(
        "/api/events",
        json={
            "event_code": "UP-01",
            "name": "Sooner Match",
            "venue": "Main Stadium",
            "category": "sports",
            "event_datetime": future_iso(3),
            "ticket_price": "40.00",
            "available_seats": 120,
        },
        headers=admin_headers,
    ).status_code == 201

    res = client.get("/api/events", headers=user_headers)
    assert res.status_code == 200
    events = res.json()
    assert [e["event_code"] for e in events] == ["UP-01", "UP-02"]


def test_get_update_and_delete_event(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    created = client.post(
        "/api/events",
        json={
            "event_code": "THEA-01",
            "name": "Hamlet",
            "venue": "Royal Theatre",
            "category": "theatre",
            "event_datetime": future_iso(6),
            "ticket_price": "55.00",
            "available_seats": 90,
        },
        headers=admin_headers,
    )
    event_id = created.json()["id"]

    detail = client.get(f"/api/events/{event_id}", headers=user_headers)
    assert detail.status_code == 200
    assert detail.json()["name"] == "Hamlet"

    missing = client.get("/api/events/99999", headers=user_headers)
    assert missing.status_code == 404

    updated = client.put(
        f"/api/events/{event_id}",
        json={
            "event_code": "THEA-01",
            "name": "Hamlet Extended",
            "venue": "Royal Theatre Main Stage",
            "category": "theatre",
            "event_datetime": future_iso(8),
            "ticket_price": "65.00",
            "available_seats": 110,
        },
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Hamlet Extended"
    assert updated.json()["available_seats"] == 110

    user_del = client.delete(f"/api/events/{event_id}", headers=user_headers)
    assert user_del.status_code == 403

    admin_del = client.delete(f"/api/events/{event_id}", headers=admin_headers)
    assert admin_del.status_code == 204
    assert client.get(f"/api/events/{event_id}", headers=user_headers).status_code == 404
