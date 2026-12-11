
"""Event browsing and administration operations."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from event_ticketing_api.api.dependencies.auth import get_current_user, require_admin
from event_ticketing_api.db.session import get_db
from event_ticketing_api.models.event import Event
from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.bookings import (
    BookingCreate,
    BookingResponse,
    EventBookingCreate,
)
from event_ticketing_api.schemas.events import (
    AddSeatsRequest,
    EventCreate,
    EventResponse,
    EventUpdate,
)
from event_ticketing_api.services.bookings import (
    EventNotBookableError,
    EventNotFoundError,
    create_booking,
)
from event_ticketing_api.services.events import (
    add_event_seats,
    create_event,
    delete_event,
    list_upcoming_events,
    search_upcoming_events,
    update_event,
)

router = APIRouter(prefix="/api/events", tags=["events"])


def _is_event_code_conflict(error: IntegrityError) -> bool:
    """Recognize event-code uniqueness violations from supported databases."""
    constraint = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
    sqlite_message = "UNIQUE constraint failed: events.event_code" in str(error.orig)
    return constraint == "uq_events_event_code" or sqlite_message


def _require_timezone(value: datetime | None, parameter: str) -> None:
    if value is not None and (value.tzinfo is None or value.utcoffset() is None):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{parameter} must include a timezone",
        )


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event_endpoint(
    request: EventCreate,
    db: Session = Depends(get_db),  # noqa: B008
    _admin: User = Depends(require_admin),  # noqa: B008
) -> EventResponse:
    """Create an event; inventory starts at its full capacity."""
    try:
        event = create_event(db, request)
    except IntegrityError as exc:
        db.rollback()
        if not _is_event_code_conflict(exc):
            raise
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code is already in use",
        ) from exc
    return EventResponse.model_validate(event)


@router.get("", response_model=list[EventResponse])
def get_events(
    db: Session = Depends(get_db),  # noqa: B008
    _current_user: User = Depends(get_current_user),  # noqa: B008
) -> list[EventResponse]:
    """List upcoming events for authenticated users."""
    return [EventResponse.model_validate(event) for event in list_upcoming_events(db)]


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = Query(default=None, min_length=1),
    venue: str | None = Query(default=None, min_length=1),
    category: str | None = Query(default=None, min_length=1),
    start_after: datetime | None = None,
    start_before: datetime | None = None,
    min_price: Decimal | None = Query(default=None, ge=0),  # noqa: B008
    max_price: Decimal | None = Query(default=None, ge=0),  # noqa: B008
    db: Session = Depends(get_db),  # noqa: B008
    _current_user: User = Depends(get_current_user),  # noqa: B008
) -> list[EventResponse]:
    """Search upcoming events for authenticated users with supplied filters."""
    _require_timezone(start_after, "start_after")
    _require_timezone(start_before, "start_before")
    if start_after and start_before and start_after > start_before:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start_after must be before or equal to start_before",
        )
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="min_price must be less than or equal to max_price",
        )

    events = search_upcoming_events(
        db,
        name=name,
        venue=venue,
        category=category,
        start_after=start_after,
        start_before=start_before,
        min_price=min_price,
        max_price=max_price,
    )
    return [EventResponse.model_validate(event) for event in events]


@router.put("/{event_id}", response_model=EventResponse)
def update_event_endpoint(
    event_id: UUID,
    request: EventUpdate,
    db: Session = Depends(get_db),  # noqa: B008
    _admin: User = Depends(require_admin),  # noqa: B008
) -> EventResponse:
    """Update event details without changing its seat inventory."""
    try:
        event = update_event(db, event_id, request)
    except IntegrityError as exc:
        db.rollback()
        if not _is_event_code_conflict(exc):
            raise
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code is already in use",
        ) from exc
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )
    return EventResponse.model_validate(event)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event_endpoint(
    event_id: UUID,
    db: Session = Depends(get_db),  # noqa: B008
    _admin: User = Depends(require_admin),  # noqa: B008
) -> Response:
    """Delete an event as an administrator."""
    try:
        deleted = delete_event(db, event_id)
    except IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event cannot be deleted because bookings exist",
        ) from None

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_seats(
    event_id: UUID,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> Event:
    event = add_event_seats(db, event_id, payload.seats)

    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )

    return event


@router.post(
    "/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event(
    event_id: UUID,
    payload: EventBookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingResponse:
    """Book tickets for an upcoming event."""
    request = BookingCreate(
        event_id=event_id,
        tickets=payload.tickets,
    )

    try:
        booking = create_booking(db, current_user, request)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from exc
    except EventNotBookableError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has started or insufficient seats are available",
        ) from exc

    return BookingResponse.model_validate(booking)
