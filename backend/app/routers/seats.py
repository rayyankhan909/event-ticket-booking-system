from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, get_optional_current_user
from app.models.user import User
from app.schemas.seat import (
    EventSeatMapResponse,
    SeatReservationRequest,
    SeatReservationResponse,
)
from app.services.seat_service import (
    get_event_seat_map,
    release_user_reservations,
    reserve_seats_for_user,
)

router = APIRouter(prefix="/api", tags=["Seats"])


@router.get(
    "/public/events/{event_id}/seats",
    response_model=EventSeatMapResponse,
    status_code=status.HTTP_200_OK,
)
def get_public_event_seats_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
) -> dict:
    return get_event_seat_map(
        db,
        event_id=event_id,
        current_user_id=current_user.id if current_user else None,
    )


@router.get(
    "/events/{event_id}/seats",
    response_model=EventSeatMapResponse,
    status_code=status.HTTP_200_OK,
)
def get_event_seats_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return get_event_seat_map(
        db,
        event_id=event_id,
        current_user_id=current_user.id,
    )


@router.post(
    "/events/{event_id}/seats/reserve",
    response_model=SeatReservationResponse,
    status_code=status.HTTP_200_OK,
)
def reserve_event_seats_endpoint(
    event_id: int,
    payload: SeatReservationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return reserve_seats_for_user(
        db,
        event_id=event_id,
        user_id=current_user.id,
        seat_ids=payload.seat_ids,
        commit=True,
    )


@router.delete(
    "/events/{event_id}/seats/reserve",
    response_model=EventSeatMapResponse,
    status_code=status.HTTP_200_OK,
)
def release_event_seats_endpoint(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return release_user_reservations(
        db,
        event_id=event_id,
        user_id=current_user.id,
    )
