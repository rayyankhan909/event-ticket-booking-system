from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.models.event import EventCategory


def ensure_utc_datetime(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class EventPayloadBase(BaseModel):
    event_code: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=200)
    venue: str = Field(..., min_length=1, max_length=200)
    category: EventCategory
    event_datetime: datetime
    ticket_price: Decimal = Field(..., ge=Decimal("0.00"), decimal_places=2, max_digits=10)
    available_seats: Annotated[StrictInt, Field(ge=0)]

    @field_validator("event_code", "name", "venue")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field must not be blank.")
        return stripped

    @field_validator("event_datetime")
    @classmethod
    def normalize_datetime(cls, value: datetime) -> datetime:
        return ensure_utc_datetime(value)


class EventCreateRequest(EventPayloadBase):
    pass


class EventUpdateRequest(EventPayloadBase):
    pass


class AddSeatsRequest(BaseModel):
    seats: Annotated[StrictInt, Field(ge=1)]


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: EventCategory
    event_datetime: datetime
    ticket_price: Decimal
    available_seats: int
    created_by_user_id: int | None = None
    created_at: datetime
    updated_at: datetime
