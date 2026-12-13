from datetime import datetime, timedelta, timezone
from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.security import create_access_token

PNG_HEADER = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"


def _headers(user) -> dict[str, str]:
    token = create_access_token(subject=str(user.id), role=user.role)
    return {"Authorization": f"Bearer {token}"}


def test_event_banner_upload_validation_storage_serving_and_event_lifecycle(
    client: TestClient,
    create_user,
) -> None:
    host = create_user(full_name="Image Host", email="imghost@example.com")
    headers = _headers(host)

    # Unauthenticated upload must fail with 401
    unauth = client.post(
        "/api/events/upload-banner",
        files={"file": ("banner.png", BytesIO(PNG_HEADER), "image/png")},
    )
    assert unauth.status_code == 401

    # Non-image content must be rejected with 422
    bad_file = client.post(
        "/api/events/upload-banner",
        files={"file": ("evil.txt", BytesIO(b"not an image"), "text/plain")},
        headers=headers,
    )
    assert bad_file.status_code == 422

    # Valid PNG upload saves file under uploads/events/ and serves via /uploads/...
    upload_res = client.post(
        "/api/events/upload-banner",
        files={"file": ("poster.png", BytesIO(PNG_HEADER), "image/png")},
        headers=headers,
    )
    assert upload_res.status_code == 201
    uploaded_url = upload_res.json()["url"]
    assert uploaded_url.startswith("/uploads/events/")
    assert uploaded_url.endswith(".png")

    # Verify uploaded file is actually served over HTTP
    served = client.get(uploaded_url)
    assert served.status_code == 200
    assert served.content == PNG_HEADER

    # Clean up uploaded test file at end even if assertions succeed
    settings = get_settings()
    saved_path = Path(settings.uploads_path) / "events" / Path(uploaded_url).name
    assert saved_path.exists()

    try:
        # Host creates event using uploaded image URL
        create_res = client.post(
            "/api/events/submit",
            json={
                "event_code": "IMG-01",
                "name": "Uploaded Poster Night",
                "venue": "Main Arena, Mumbai",
                "category": "concert",
                "event_datetime": (datetime.now(timezone.utc) + timedelta(days=10)).isoformat(),
                "ticket_price": "999.00",
                "available_seats": 50,
                "banner_image": uploaded_url,
            },
            headers=headers,
        )
        assert create_res.status_code == 201
        created = create_res.json()
        assert created["banner_image"] == uploaded_url

        # Public homepage listing returns exact banner_image
        public_list = client.get("/api/public/events").json()
        matched = next(item for item in public_list if item["id"] == created["id"])
        assert matched["banner_image"] == uploaded_url

        # Editing banner_image updates DB record cleanly
        update_res = client.put(
            f"/api/events/hosted/{created['id']}",
            json={
                "event_code": "IMG-01",
                "name": "Uploaded Poster Night",
                "venue": "Main Arena, Mumbai",
                "category": "concert",
                "event_datetime": created["event_datetime"],
                "ticket_price": "999.00",
                "available_seats": 50,
                "banner_image": "/images/categories/festivals.png",
            },
            headers=headers,
        )
        assert update_res.status_code == 200
        assert update_res.json()["banner_image"] == "/images/categories/festivals.png"
    finally:
        if saved_path.exists():
            saved_path.unlink()
