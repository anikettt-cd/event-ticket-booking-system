"""Event inventory model."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from event_ticketing_api.db.session import Base


class Event(Base):
    """An event with a finite quantity of tickets available for booking."""

    __tablename__ = "events"
    __table_args__ = (
        UniqueConstraint("event_code", name="uq_events_event_code"),
        CheckConstraint("ticket_price >= 0", name="ck_events_ticket_price_non_negative"),
        CheckConstraint("capacity >= 0", name="ck_events_capacity_non_negative"),
        CheckConstraint(
            "available_seats >= 0",
            name="ck_events_available_seats_non_negative",
        ),
        CheckConstraint(
            "available_seats <= capacity",
            name="ck_events_available_le_capacity",
        ),
        Index("ix_events_starts_at", "starts_at"),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
        server_default=func.gen_random_uuid(),
    )
    event_code: Mapped[str] = mapped_column(String(40), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    venue: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    available_seats: Mapped[int] = mapped_column(Integer, nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
