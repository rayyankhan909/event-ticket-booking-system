from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.models.event import Event, EventCategory
from app.models.user import User
from app.schemas.event import (
    AddSeatsRequest,
    EventCreateRequest,
    EventResponse,
    EventUpdateRequest,
    HostedEventDetailResponse,
    HostedEventSummaryResponse,
)
from app.services.event_service import (
    add_seats_for_hosted_event,
    add_seats_to_event,
    create_event,
    delete_event,
    delete_hosted_event,
    get_event_by_id,
    get_hosted_event_detail,
    list_hosted_events_for_user,
    list_upcoming_events,
    update_event,
    update_hosted_event,
)
from app.services.search_service import search_upcoming_events

router = APIRouter(prefix="/api/events", tags=["Events"])
public_router = APIRouter(prefix="/api/public", tags=["Public"])


@dataclass
class EventSearchParams:
    q: str | None = Query(default=None)
    name: str | None = Query(default=None)
    venue: str | None = Query(default=None)
    city: str | None = Query(default=None)
    category: EventCategory | None = Query(default=None)
    start_date: str | None = Query(default=None)
    end_date: str | None = Query(default=None)
    min_price: Decimal | None = Query(default=None, ge=Decimal("0.00"))
    max_price: Decimal | None = Query(default=None, ge=Decimal("0.00"))


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event_endpoint(
    payload: EventCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> Event:
    return create_event(db, payload, created_by_user_id=admin.id)


MAX_BANNER_UPLOAD_BYTES = 5 * 1024 * 1024
ALLOWED_BANNER_CONTENT_TYPES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
}


def _detect_image_extension(content: bytes, content_type: str | None) -> str | None:
    """Verify image magic bytes and return a normalized safe extension."""
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if content.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if content.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "webp"
    return None


@router.post("/submit", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def submit_user_event_endpoint(
    payload: EventCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Event:
    return create_event(db, payload, created_by_user_id=current_user.id)


@router.post("/upload-banner", status_code=status.HTTP_201_CREATED)
async def upload_event_banner_endpoint(
    file: UploadFile = File(...),
    _current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Validate and store a host-uploaded event banner image locally."""
    content_type = (file.content_type or "").lower()
    if content_type and content_type not in ALLOWED_BANNER_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Unsupported image format. Upload PNG, JPG, WEBP, or GIF.",
        )

    content = await file.read(MAX_BANNER_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded image file is empty.",
        )
    if len(content) > MAX_BANNER_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Image size must not exceed 5 MB.",
        )

    detected_ext = _detect_image_extension(content, content_type)
    if detected_ext is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid image file. Upload a valid PNG, JPG, WEBP, or GIF image.",
        )

    events_upload_dir: Path = get_settings().uploads_path / "events"
    events_upload_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}.{detected_ext}"
    destination = events_upload_dir / filename
    destination.write_bytes(content)

    return {
        "url": f"/uploads/events/{filename}",
        "filename": filename,
    }


@router.get("", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def list_upcoming_events_endpoint(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[Event]:
    return list_upcoming_events(db)


@router.get("/search", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def search_events_endpoint(
    filters: EventSearchParams = Depends(),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[Event]:
    return search_upcoming_events(
        db,
        q=filters.q,
        name=filters.name,
        venue=filters.venue,
        city=filters.city,
        category=filters.category,
        start_date=filters.start_date,
        end_date=filters.end_date,
        min_price=filters.min_price,
        max_price=filters.max_price,
    )


@router.get(
    "/hosted/me",
    response_model=list[HostedEventSummaryResponse],
    status_code=status.HTTP_200_OK,
)
def list_my_hosted_events_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    return list_hosted_events_for_user(db, current_user.id)


@router.get(
    "/hosted/{event_id}",
    response_model=HostedEventDetailResponse,
    status_code=status.HTTP_200_OK,
)
def get_my_hosted_event_detail_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return get_hosted_event_detail(db, event_id, current_user)


@router.put(
    "/hosted/{event_id}",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
)
def update_my_hosted_event_endpoint(
    event_id: int,
    payload: EventUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Event:
    return update_hosted_event(db, event_id, payload, current_user)


@router.post(
    "/hosted/{event_id}/add-seats",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
)
def add_seats_to_my_hosted_event_endpoint(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Event:
    return add_seats_for_hosted_event(db, event_id, payload.seats, current_user)


@router.delete("/hosted/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_hosted_event_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    delete_hosted_event(db, event_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@public_router.get("/events", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def list_public_upcoming_events_endpoint(
    filters: EventSearchParams = Depends(),
    db: Session = Depends(get_db),
) -> list[Event]:
    return search_upcoming_events(
        db,
        q=filters.q,
        name=filters.name,
        venue=filters.venue,
        city=filters.city,
        category=filters.category,
        start_date=filters.start_date,
        end_date=filters.end_date,
        min_price=filters.min_price,
        max_price=filters.max_price,
    )


@public_router.get("/events/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
def get_public_event_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
) -> Event:
    return get_event_by_id(db, event_id)


@router.get("/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
def get_event_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> Event:
    return get_event_by_id(db, event_id)


@router.put("/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
def update_event_endpoint(
    event_id: int,
    payload: EventUpdateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> Event:
    return update_event(db, event_id, payload)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> Response:
    delete_event(db, event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/add-seats", response_model=EventResponse, status_code=status.HTTP_200_OK)
def add_seats_endpoint(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> Event:
    return add_seats_to_event(db, event_id, payload.seats)
