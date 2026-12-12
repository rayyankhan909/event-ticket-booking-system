import pytest
from fastapi.testclient import TestClient

from tests.test_bookings import create_sample_event


def test_add_seats_requires_admin(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    event = create_sample_event(client, admin_headers, code="SEAT-01", seats=20)

    assert client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 10}).status_code == 401
    assert (
        client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 10},
            headers=user_headers,
        ).status_code
        == 403
    )


@pytest.mark.parametrize("bad_seats", [0, -10, 2.5, "10", True, False, None])
def test_add_seats_rejects_invalid_seat_quantities(
    client: TestClient,
    admin_headers: dict[str, str],
    bad_seats,
) -> None:
    event = create_sample_event(client, admin_headers, code="SEAT-02", seats=20)

    res = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": bad_seats},
        headers=admin_headers,
    )
    assert res.status_code == 422


def test_admin_can_add_seats_to_existing_event(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    event = create_sample_event(client, admin_headers, code="SEAT-03", seats=20)

    res = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 50},
        headers=admin_headers,
    )
    assert res.status_code == 200
    assert res.json()["available_seats"] == 70

    missing = client.post(
        "/api/events/99999/add-seats",
        json={"seats": 10},
        headers=admin_headers,
    )
    assert missing.status_code == 404


def test_admin_endpoints_list_all_events_and_bookings(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    assert client.get("/api/admin/events", headers=user_headers).status_code == 403
    assert client.get("/api/admin/bookings", headers=user_headers).status_code == 403

    past_event = create_sample_event(client, admin_headers, code="ADM-PAST", seats=10, days_offset=-2)
    future_event = create_sample_event(client, admin_headers, code="ADM-FUT", seats=15, days_offset=4)

    book_res = client.post(
        f"/api/events/{future_event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert book_res.status_code == 201

    all_events = client.get("/api/admin/events", headers=admin_headers)
    assert all_events.status_code == 200
    codes = {e["event_code"] for e in all_events.json()}
    assert codes == {past_event["event_code"], future_event["event_code"]}

    all_bookings = client.get("/api/admin/bookings", headers=admin_headers)
    assert all_bookings.status_code == 200
    bookings = all_bookings.json()
    assert len(bookings) == 1
    assert bookings[0]["ticket_count"] == 2
    assert bookings[0]["user"]["email"] == "regular@example.com"
