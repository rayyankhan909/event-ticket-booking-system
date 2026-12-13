from dataclasses import dataclass
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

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


@router.post("/submit", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def submit_user_event_endpoint(
    payload: EventCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Event:
    return create_event(db, payload, created_by_user_id=current_user.id)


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
