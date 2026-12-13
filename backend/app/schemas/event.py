from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.models.event import EventCategory
from app.models.seat import SeatingType
from app.schemas.seat import BookingSeatSummary, SeatAvailabilitySummary, SeatingSectionConfig


def ensure_utc_datetime(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


class TicketTierSchema(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    price: Decimal = Field(..., ge=Decimal("0.00"), decimal_places=2, max_digits=10)
    quantity: Annotated[StrictInt, Field(ge=1)]

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Ticket tier name must not be blank.")
        return stripped


class EventPayloadBase(BaseModel):
    event_code: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=200)
    venue: str = Field(..., min_length=1, max_length=200)
    category: EventCategory
    event_datetime: datetime
    end_datetime: datetime | None = None
    ticket_price: Decimal = Field(..., ge=Decimal("0.00"), decimal_places=2, max_digits=10)
    available_seats: Annotated[StrictInt, Field(ge=0)]
    description: str | None = Field(default=None, max_length=5000)
    banner_image: str | None = Field(default=None, max_length=2_000_000)
    artists: list[str] | None = Field(default=None, max_length=50)
    venue_type: str | None = Field(default=None, max_length=30)
    full_address: str | None = Field(default=None, max_length=300)
    city: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    pin_code: str | None = Field(default=None, max_length=20)
    organizer_name: str | None = Field(default=None, max_length=150)
    contact_email: str | None = Field(default=None, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=30)
    cancellation_policy: str | None = Field(default=None, max_length=120)
    ticket_tiers: list[TicketTierSchema] | None = Field(default=None, max_length=20)
    seating_type: SeatingType = SeatingType.GENERAL_ADMISSION
    seating_sections: list[SeatingSectionConfig] | None = Field(default=None, max_length=12)

    @field_validator("event_code", "name", "venue")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field must not be blank.")
        return stripped

    @field_validator(
        "description",
        "full_address",
        "city",
        "state",
        "pin_code",
        "organizer_name",
        "contact_phone",
        "cancellation_policy",
    )
    @classmethod
    def clean_optional_strings(cls, value: str | None) -> str | None:
        return _strip_optional(value)

    @field_validator("venue_type")
    @classmethod
    def validate_venue_type(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        normalized = cleaned.lower()
        if normalized not in {"physical", "online"}:
            raise ValueError("Venue type must be either 'physical' or 'online'.")
        return normalized

    @field_validator("contact_email")
    @classmethod
    def validate_contact_email(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Contact email must be a valid email address.")
        return cleaned.lower()

    @field_validator("banner_image")
    @classmethod
    def validate_banner_image(cls, value: str | None) -> str | None:
        cleaned = _strip_optional(value)
        if cleaned is None:
            return None
        allowed_prefixes = ("/images/", "/uploads/", "https://", "http://", "data:image/")
        if not cleaned.startswith(allowed_prefixes):
            raise ValueError(
                "Banner image must be an image URL, local /images/ or /uploads/ path, or image data URL."
            )
        return cleaned

    @field_validator("artists")
    @classmethod
    def clean_artists(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned = [item.strip() for item in value if isinstance(item, str) and item.strip()]
        for name in cleaned:
            if len(name) > 100:
                raise ValueError("Artist name cannot exceed 100 characters.")
        return cleaned

    @field_validator("event_datetime")
    @classmethod
    def normalize_datetime(cls, value: datetime) -> datetime:
        return ensure_utc_datetime(value)

    @field_validator("end_datetime")
    @classmethod
    def normalize_end_datetime(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        return ensure_utc_datetime(value)

    @model_validator(mode="after")
    def validate_dates_and_tiers(self) -> "EventPayloadBase":
        if self.end_datetime is not None and self.end_datetime < self.event_datetime:
            raise ValueError("End date and time cannot be earlier than the start date and time.")
        if self.seating_type == SeatingType.ASSIGNED:
            if not self.seating_sections:
                raise ValueError("Assigned seating events must define at least one seating section.")
            section_names: set[str] = set()
            for section in self.seating_sections:
                sec_key = section.name.lower()
                if sec_key in section_names:
                    raise ValueError(f"Duplicate seating section name '{section.name}'.")
                section_names.add(sec_key)
        elif self.ticket_tiers:
            tier_total = sum(tier.quantity for tier in self.ticket_tiers)
            if tier_total != self.available_seats:
                raise ValueError(
                    "Total quantity across ticket tiers must match available seats."
                )
        return self


class EventCreateRequest(EventPayloadBase):
    @model_validator(mode="after")
    def validate_assigned_capacity_on_create(self) -> "EventCreateRequest":
        if self.seating_type == SeatingType.ASSIGNED and self.seating_sections:
            generated_total = sum(
                len(section.rows) * section.seats_per_row for section in self.seating_sections
            )
            if generated_total != self.available_seats:
                raise ValueError(
                    f"Available seats ({self.available_seats}) must equal total generated seats ({generated_total})."
                )
        return self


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
    end_datetime: datetime | None = None
    ticket_price: Decimal
    available_seats: int
    total_seats: int
    description: str | None = None
    banner_image: str | None = None
    artists: list[str] | None = None
    venue_type: str | None = None
    full_address: str | None = None
    city: str | None = None
    state: str | None = None
    pin_code: str | None = None
    organizer_name: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    cancellation_policy: str | None = None
    ticket_tiers: list[dict] | None = None
    seating_type: str = "general_admission"
    seating_sections: list[dict] | None = None
    created_by_user_id: int | None = None
    created_at: datetime
    updated_at: datetime


class HostedEventSummaryResponse(EventResponse):
    confirmed_bookings_count: int = 0
    tickets_sold: int = 0
    total_revenue: Decimal = Decimal("0.00")


class HostedBookingRecordResponse(BaseModel):
    id: int
    attendee_name: str
    ticket_count: int
    price_per_ticket: Decimal
    total_amount: Decimal
    status: str
    booked_at: datetime
    cancelled_at: datetime | None = None
    seats: list[BookingSeatSummary] = Field(default_factory=list)


class HostedEventDetailResponse(HostedEventSummaryResponse):
    bookings: list[HostedBookingRecordResponse] = Field(default_factory=list)
    seat_availability: SeatAvailabilitySummary | None = None
