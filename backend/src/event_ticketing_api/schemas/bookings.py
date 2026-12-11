
"""Request and response schemas for ticket bookings."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class EventBookingCreate(BaseModel):
    """Request to book tickets for the event identified in the URL."""

    model_config = ConfigDict(extra="forbid")

    tickets: Annotated[int, Field(strict=True, ge=1)]

class BookingCreate(BaseModel):
    """Request to reserve tickets for an event."""

    event_id: UUID
    tickets: Annotated[int, Field(strict=True, ge=1)]


class BookingResponse(BaseModel):
    """Public representation of a customer's booking."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    tickets: int
    ticket_price_at_booking: Decimal
    total_price: Decimal
    status: str
    created_at: datetime
    cancelled_at: datetime | None
