from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.booking import Booking
from app.models.user import User
from app.schemas.booking import BookingCreateRequest, BookingResponse
from app.services.booking_service import (
    cancel_booking,
    create_booking,
    get_owned_confirmed_booking,
    list_user_bookings,
)
from app.services.ticket_service import generate_booking_qr_svg, generate_ticket_pdf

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
        seat_ids=payload.seat_ids,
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


@router.get("/bookings/{booking_id}/qr", status_code=status.HTTP_200_OK)
def get_booking_qr_endpoint(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    booking = get_owned_confirmed_booking(db, booking_id=booking_id, user_id=current_user.id)
    svg_bytes = generate_booking_qr_svg(booking)
    return Response(content=svg_bytes, media_type="image/svg+xml")


@router.get("/bookings/{booking_id}/ticket.pdf", status_code=status.HTTP_200_OK)
def download_booking_ticket_pdf_endpoint(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    booking = get_owned_confirmed_booking(db, booking_id=booking_id, user_id=current_user.id)
    pdf_bytes = generate_ticket_pdf(booking)
    headers = {
        "Content-Disposition": f'attachment; filename="OnShow-Ticket-{booking.booking_reference}.pdf"'
    }
    return Response(content=pdf_bytes, media_type="application/pdf", headers=headers)
