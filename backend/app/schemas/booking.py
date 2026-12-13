from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from app.models.booking import BookingStatus
from app.models.event import EventCategory


class BookingCreateRequest(BaseModel):
    tickets: Annotated[StrictInt, Field(ge=1)]


class BookingEventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: EventCategory
    event_datetime: datetime
    end_datetime: datetime | None = None
    ticket_price: Decimal
    banner_image: str | None = None
    city: str | None = None


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_reference: str
    user_id: int
    event_id: int
    ticket_count: int
    price_per_ticket: Decimal
    total_amount: Decimal
    status: BookingStatus
    booked_at: datetime
    cancelled_at: datetime | None = None
    event: BookingEventSummary


class AdminBookingUserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str


class AdminBookingResponse(BookingResponse):
    user: AdminBookingUserSummary
