
"""Customer ticket booking endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from event_ticketing_api.api.dependencies.auth import get_current_user
from event_ticketing_api.db.session import get_db
from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.bookings import BookingCreate, BookingResponse
from event_ticketing_api.services.bookings import (
    BookingNotCancellableError,
    BookingNotFoundError,
    EventNotBookableError,
    EventNotFoundError,
    cancel_booking,
    create_booking,
    get_customer_bookings,
)

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.post(
    "",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_booking_endpoint(
    request: BookingCreate,
    db: Session = Depends(get_db),  # noqa: B008
    current_user: User = Depends(get_current_user),  # noqa: B008
) -> BookingResponse:
    """Book tickets for an upcoming event."""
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


@router.get("/me", response_model=list[BookingResponse])
def get_my_bookings(
    db: Session = Depends(get_db),  # noqa: B008
    current_user: User = Depends(get_current_user),  # noqa: B008
) -> list[BookingResponse]:
    """List bookings belonging to the authenticated customer."""
    bookings = get_customer_bookings(db, current_user)
    return [
        BookingResponse.model_validate(booking)
        for booking in bookings
    ]


@router.delete(
    "/{booking_id}",
    response_model=BookingResponse,
)
def cancel_booking_endpoint(
    booking_id: UUID,
    db: Session = Depends(get_db),  # noqa: B008
    current_user: User = Depends(get_current_user),  # noqa: B008
) -> BookingResponse:
    """Cancel a booking belonging to the authenticated customer."""
    try:
        booking = cancel_booking(db, current_user, booking_id)
    except BookingNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        ) from exc
    except BookingNotCancellableError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Booking cannot be cancelled",
        ) from exc

    return BookingResponse.model_validate(booking)
