from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, field_validator, model_validator

from app.models.payment import PaymentMethod, PaymentStatus
from app.schemas.booking import BookingEventSummary, BookingResponse
from app.schemas.seat import SeatCategory


class DemoPaymentInitiateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_id: Annotated[StrictInt, Field(ge=1)]
    tickets: Annotated[StrictInt, Field(ge=1)] | None = None
    seat_ids: list[Annotated[StrictInt, Field(ge=1)]] | None = Field(default=None, max_length=50)

    @field_validator("seat_ids")
    @classmethod
    def validate_unique_seat_ids(cls, value: list[int] | None) -> list[int] | None:
        if value is not None:
            if not value:
                raise ValueError("seat_ids must not be empty.")
            if len(set(value)) != len(value):
                raise ValueError("Duplicate seat IDs are not allowed.")
        return value

    @model_validator(mode="after")
    def validate_tickets_or_seat_ids(self) -> "DemoPaymentInitiateRequest":
        if self.tickets is None and self.seat_ids is None:
            raise ValueError("Either tickets or seat_ids must be provided.")
        return self


class DemoPaymentConfirmRequest(BaseModel):
    """Safe confirmation payload that explicitly forbids raw card, CVV, or bank credentials."""

    model_config = ConfigDict(extra="forbid")

    payment_method: PaymentMethod
    idempotency_key: str | None = Field(default=None, max_length=100)
    simulate_failure: StrictBool = False

    @field_validator("idempotency_key")
    @classmethod
    def clean_idempotency_key(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class PaymentEventSummary(BookingEventSummary):
    available_seats: int


class PaymentSeatSummary(BaseModel):
    id: int
    section_name: str
    seat_category: SeatCategory
    row_label: str
    seat_number: str
    price: Decimal


class DemoPaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    transaction_id: str
    user_id: int
    event_id: int
    ticket_count: int
    price_per_ticket: Decimal
    total_amount: Decimal
    payment_method: str | None = None
    status: PaymentStatus
    reservation_expires_at: datetime | None = None
    failure_reason: str | None = None
    created_at: datetime
    updated_at: datetime
    event: PaymentEventSummary
    seats: list[PaymentSeatSummary] = Field(default_factory=list)
    booking: BookingResponse | None = None
