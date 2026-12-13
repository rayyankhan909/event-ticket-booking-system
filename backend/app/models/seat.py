from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class SeatingType(str, Enum):
    GENERAL_ADMISSION = "general_admission"
    ASSIGNED = "assigned"


class SeatCategory(str, Enum):
    VIP = "vip"
    STANDARD = "standard"
    ECONOMICAL = "economical"


class SeatStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    RESERVED = "RESERVED"
    BOOKED = "BOOKED"


class EventSeat(Base):
    """Individual configurable, reservable, and bookable seat for an assigned-seating event."""

    __tablename__ = "event_seats"
    __table_args__ = (
        CheckConstraint(
            "seat_category IN ('vip', 'standard', 'economical')",
            name="ck_event_seats_category",
        ),
        CheckConstraint("price >= 0", name="ck_event_seats_price_non_negative"),
        CheckConstraint(
            "status IN ('AVAILABLE', 'RESERVED', 'BOOKED')",
            name="ck_event_seats_status",
        ),
        UniqueConstraint(
            "event_id",
            "section_name",
            "row_label",
            "seat_number",
            name="uq_event_seat_location",
        ),
        Index("ix_event_seats_availability", "event_id", "status", "reserved_until"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("events.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    section_name: Mapped[str] = mapped_column(String(80), nullable=False)
    seat_category: Mapped[str] = mapped_column(String(30), nullable=False)
    row_label: Mapped[str] = mapped_column(String(16), nullable=False)
    seat_number: Mapped[str] = mapped_column(String(16), nullable=False)
    seat_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=SeatStatus.AVAILABLE.value,
        server_default=SeatStatus.AVAILABLE.value,
    )
    reserved_by_user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    reserved_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        index=True,
    )
    booking_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("bookings.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    event = relationship("Event")


class BookingSeat(Base):
    """Immutable historical snapshot of an assigned seat linked to a booking."""

    __tablename__ = "booking_seats"
    __table_args__ = (
        CheckConstraint(
            "seat_category IN ('vip', 'standard', 'economical')",
            name="ck_booking_seats_category",
        ),
        CheckConstraint("price_at_booking >= 0", name="ck_booking_seats_price_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("bookings.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("events.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    event_seat_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("event_seats.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    section_name: Mapped[str] = mapped_column(String(80), nullable=False)
    seat_category: Mapped[str] = mapped_column(String(30), nullable=False)
    row_label: Mapped[str] = mapped_column(String(16), nullable=False)
    seat_number: Mapped[str] = mapped_column(String(16), nullable=False)
    price_at_booking: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)

    booking = relationship("Booking", back_populates="seats")
