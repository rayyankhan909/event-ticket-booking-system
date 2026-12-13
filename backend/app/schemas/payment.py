from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, field_validator

from app.models.payment import PaymentMethod, PaymentStatus
from app.schemas.booking import BookingEventSummary, BookingResponse


class DemoPaymentInitiateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_id: Annotated[StrictInt, Field(ge=1)]
    tickets: Annotated[StrictInt, Field(ge=1)]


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
    failure_reason: str | None = None
    created_at: datetime
    updated_at: datetime
    event: PaymentEventSummary
    booking: BookingResponse | None = None
