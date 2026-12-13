from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.models.seat import SeatCategory, SeatStatus, SeatingType


class SeatingSectionConfig(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    category: SeatCategory
    rows: list[str] = Field(..., min_length=1, max_length=30)
    seats_per_row: Annotated[StrictInt, Field(ge=1, le=200)]
    price: Decimal = Field(..., ge=Decimal("0.00"), decimal_places=2, max_digits=10)

    @field_validator("name")
    @classmethod
    def clean_section_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Section name cannot be blank.")
        return stripped

    @field_validator("rows")
    @classmethod
    def clean_and_validate_rows(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if isinstance(item, str) and item.strip()]
        if not cleaned or len(cleaned) != len(value):
            raise ValueError("All row labels must be non-empty strings.")
        seen: set[str] = set()
        for row in cleaned:
            lowered = row.lower()
            if lowered in seen:
                raise ValueError(f"Duplicate row label '{row}' in section.")
            seen.add(lowered)
        return cleaned


class EventSeatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    section_name: str
    seat_category: SeatCategory
    row_label: str
    seat_number: str
    seat_order: int
    price: Decimal
    status: SeatStatus
    reserved_until: datetime | None = None
    reserved_by_me: bool = False


class CategoryAvailabilitySummary(BaseModel):
    category: SeatCategory
    total_seats: int
    available_seats: int
    reserved_seats: int
    booked_seats: int
    availability_percentage: int


class SeatAvailabilitySummary(BaseModel):
    total_seats: int
    available_seats: int
    reserved_seats: int
    booked_seats: int
    availability_percentage: int
    categories: list[CategoryAvailabilitySummary] = Field(default_factory=list)


class EventSeatMapResponse(BaseModel):
    event_id: int
    seating_type: SeatingType
    seats: list[EventSeatResponse]
    availability: SeatAvailabilitySummary


class SeatReservationRequest(BaseModel):
    seat_ids: list[Annotated[StrictInt, Field(ge=1)]] = Field(..., min_length=1, max_length=50)

    @field_validator("seat_ids")
    @classmethod
    def validate_unique_seat_ids(cls, value: list[int]) -> list[int]:
        if len(set(value)) != len(value):
            raise ValueError("Duplicate seat IDs are not allowed.")
        return value


class SeatReservationResponse(BaseModel):
    event_id: int
    reservation_expires_at: datetime
    seats: list[EventSeatResponse]
    total_amount: Decimal
    availability: SeatAvailabilitySummary


class BookingSeatSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    section_name: str
    seat_category: SeatCategory
    row_label: str
    seat_number: str
    price_at_booking: Decimal
