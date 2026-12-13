"""Event API request and response schemas."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

EventCode = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)
]
EventName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
EventVenue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
EventCategory = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)
]



class EventDetails(BaseModel):
    """Fields that describe an event, excluding its seat inventory."""

    model_config = ConfigDict(extra="forbid")

    name: EventName
    venue: EventVenue
    category: EventCategory
    starts_at: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    image_url: str | None = Field(default=None, max_length=2048)

    @field_validator("starts_at")
    @classmethod
    def require_timezone_aware_start(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("starts_at must include a timezone")
        return value


class EventCreate(EventDetails):
    """Create an event with its initial seat capacity."""

    capacity: int = Field(ge=0)


class EventUpdate(EventDetails):
    """Update event details without changing seat inventory."""

    event_code: EventCode



class EventResponse(BaseModel):
    """Public event representation."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    capacity: int
    available_seats: int
    created_at: datetime
    image_url: str | None

class AddSeatsRequest(BaseModel):
    """Request to increase an event's seat capacity."""

    model_config = ConfigDict(extra="forbid")

    seats: Annotated[int, Field(strict=True, ge=1)]
