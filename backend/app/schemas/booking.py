from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.models.booking import BookingStatus
from app.models.event import EventCategory
from app.schemas.seat import BookingSeatSummary


class BookingCreateRequest(BaseModel):
    tickets: Annotated[StrictInt, Field(ge=1)] | None = None
    seat_ids: list[Annotated[StrictInt, Field(ge=1)]] | None = Field(default=None, max_length=50)

    @field_validator("seat_ids")
    @classmethod
    def validate_unique_seats(cls, value: list[int] | None) -> list[int] | None:
        if value is not None:
            if not value:
                raise ValueError("seat_ids must not be empty.")
            if len(set(value)) != len(value):
                raise ValueError("Duplicate seat IDs are not allowed.")
        return value

    @model_validator(mode="after")
    def validate_tickets_or_seats(self) -> "BookingCreateRequest":
        if self.tickets is None and self.seat_ids is None:
            raise ValueError("Either tickets or seat_ids must be provided.")
        return self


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
    seating_type: str = "general_admission"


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
    seats: list[BookingSeatSummary] = Field(default_factory=list)


class AdminBookingUserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str


class AdminBookingResponse(BookingResponse):
    user: AdminBookingUserSummary
