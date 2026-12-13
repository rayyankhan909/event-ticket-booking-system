from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient


def seed_events(client: TestClient, admin_headers: dict[str, str]) -> None:
    now = datetime.now(timezone.utc)
    samples = [
        {
            "event_code": "PAST-99",
            "name": "Yesterday Jazz",
            "venue": "Blue Note",
            "category": "concert",
            "event_datetime": (now - timedelta(days=1)).isoformat(),
            "ticket_price": "30.00",
            "available_seats": 40,
        },
        {
            "event_code": "CONC-10",
            "name": "Midnight Jazz Live",
            "venue": "Blue Note Arena",
            "category": "concert",
            "event_datetime": (now + timedelta(days=3)).isoformat(),
            "ticket_price": "45.00",
            "available_seats": 100,
        },
        {
            "event_code": "CONF-20",
            "name": "AI Engineering Summit",
            "venue": "Metro Convention Center",
            "category": "conference",
            "event_datetime": (now + timedelta(days=10)).isoformat(),
            "ticket_price": "150.00",
            "available_seats": 300,
        },
        {
            "event_code": "SPRT-30",
            "name": "City Derby Match",
            "venue": "National Stadium",
            "category": "sports",
            "event_datetime": (now + timedelta(days=20)).isoformat(),
            "ticket_price": "80.00",
            "available_seats": 1000,
        },
    ]
    for item in samples:
        res = client.post("/api/events", json=item, headers=admin_headers)
        assert res.status_code == 201


def test_search_requires_auth(client: TestClient) -> None:
    assert client.get("/api/events/search").status_code == 401


def test_search_by_name_venue_and_category(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    seed_events(client, admin_headers)

    by_name = client.get("/api/events/search?name=jazz", headers=user_headers)
    assert by_name.status_code == 200
    assert [e["event_code"] for e in by_name.json()] == ["CONC-10"]

    by_venue = client.get("/api/events/search?venue=convention", headers=user_headers)
    assert by_venue.status_code == 200
    assert [e["event_code"] for e in by_venue.json()] == ["CONF-20"]

    by_cat = client.get("/api/events/search?category=sports", headers=user_headers)
    assert by_cat.status_code == 200
    assert [e["event_code"] for e in by_cat.json()] == ["SPRT-30"]


def test_search_by_date_range_and_price_range(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    seed_events(client, admin_headers)
    now = datetime.now(timezone.utc)

    by_price = client.get(
        "/api/events/search?min_price=50&max_price=160",
        headers=user_headers,
    )
    assert by_price.status_code == 200
    assert [e["event_code"] for e in by_price.json()] == ["CONF-20", "SPRT-30"]

    start = (now + timedelta(days=5)).isoformat()
    end = (now + timedelta(days=15)).isoformat()
    by_date = client.get(
        "/api/events/search",
        params={"start_date": start, "end_date": end},
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["event_code"] for e in by_date.json()] == ["CONF-20"]

    target_day = (now + timedelta(days=3)).date().isoformat()
    by_day_only = client.get(
        "/api/events/search",
        params={"start_date": target_day, "end_date": target_day},
        headers=user_headers,
    )
    assert by_day_only.status_code == 200
    assert [e["event_code"] for e in by_day_only.json()] == ["CONC-10"]


def test_search_rejects_invalid_ranges(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    bad_price = client.get(
        "/api/events/search?min_price=100&max_price=20",
        headers=user_headers,
    )
    assert bad_price.status_code == 422

    now = datetime.now(timezone.utc)
    bad_date = client.get(
        "/api/events/search",
        params={
            "start_date": (now + timedelta(days=10)).isoformat(),
            "end_date": (now + timedelta(days=2)).isoformat(),
        },
        headers=user_headers,
    )
    assert bad_date.status_code == 422


def test_search_filters_by_event_city_and_public_city(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    now = datetime.now(timezone.utc)
    events_payload = [
        {
            "event_code": "MUM-C1",
            "name": "Wankhede Night Match",
            "venue": "Wankhede Stadium",
            "city": "Mumbai",
            "category": "sports",
            "event_datetime": (now + timedelta(days=4)).isoformat(),
            "ticket_price": "999.00",
            "available_seats": 50,
        },
        {
            "event_code": "BLR-C2",
            "name": "Tech Conference",
            "venue": "Bangalore International Exhibition Centre",
            "city": "Bengaluru",
            "category": "conference",
            "event_datetime": (now + timedelta(days=6)).isoformat(),
            "ticket_price": "1499.00",
            "available_seats": 80,
        },
    ]
    for item in events_payload:
        res = client.post("/api/events", json=item, headers=admin_headers)
        assert res.status_code == 201

    by_city_param = client.get("/api/public/events?city=Mumbai")
    assert by_city_param.status_code == 200
    assert [e["event_code"] for e in by_city_param.json()] == ["MUM-C1"]

    by_q_city = client.get("/api/events/search?q=Mumbai", headers=user_headers)
    assert by_q_city.status_code == 200
    assert [e["event_code"] for e in by_q_city.json()] == ["MUM-C1"]

    by_bengaluru = client.get("/api/public/events?city=Bengaluru")
    assert by_bengaluru.status_code == 200
    assert [e["event_code"] for e in by_bengaluru.json()] == ["BLR-C2"]
