from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.schemas.booking import AdminBookingResponse
from app.schemas.event import EventResponse
from app.services.booking_service import list_all_bookings
from app.services.event_service import list_all_events

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/events", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def admin_list_all_events_endpoint(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> list[Event]:
    return list_all_events(db)


@router.get("/bookings", response_model=list[AdminBookingResponse], status_code=status.HTTP_200_OK)
def admin_list_all_bookings_endpoint(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> list[Booking]:
    return list_all_bookings(db)
