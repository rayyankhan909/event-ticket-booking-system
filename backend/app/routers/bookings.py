from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.booking import Booking
from app.models.user import User
from app.schemas.booking import BookingCreateRequest, BookingResponse
from app.services.booking_service import cancel_booking, create_booking, list_user_bookings

router = APIRouter(prefix="/api", tags=["Bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets_endpoint(
    event_id: int,
    payload: BookingCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Booking:
    return create_booking(
        db,
        user_id=current_user.id,
        event_id=event_id,
        ticket_count=payload.tickets,
    )


@router.get(
    "/bookings/me",
    response_model=list[BookingResponse],
    status_code=status.HTTP_200_OK,
)
def list_my_bookings_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Booking]:
    return list_user_bookings(db, user_id=current_user.id)


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
)
def cancel_booking_endpoint(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Booking:
    return cancel_booking(db, booking_id=booking_id, user_id=current_user.id)
