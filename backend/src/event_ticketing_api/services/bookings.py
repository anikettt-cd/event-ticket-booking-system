
"""Business operations for customer ticket bookings."""

from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from event_ticketing_api.models.booking import Booking
from event_ticketing_api.models.event import Event
from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.bookings import BookingCreate


class EventNotFoundError(Exception):
    """Raised when a requested event does not exist."""


class EventNotBookableError(Exception):
    """Raised when an event has started or lacks sufficient inventory."""


def create_booking(
    db: Session,
    customer: User,
    request: BookingCreate,
) -> Booking:
    """Reserve inventory and create a booking in one transaction.

    The conditional UPDATE prevents concurrent requests from overselling.
    The inventory decrement and booking insert commit or roll back together.
    """
    try:
        inventory_result = db.execute(
            update(Event)
            .where(
                Event.id == request.event_id,
                Event.available_seats >= request.tickets,
                Event.starts_at > func.statement_timestamp(),
            )
            .values(
                available_seats=Event.available_seats - request.tickets,
            )
            .returning(Event.id, Event.ticket_price)
            .execution_options(synchronize_session=False)
        ).one_or_none()

        if inventory_result is None:
            event_state = db.execute(
                select(
                    Event.id,
                    Event.starts_at,
                    Event.available_seats,
                ).where(Event.id == request.event_id)
            ).one_or_none()

            db.rollback()

            if event_state is None:
                raise EventNotFoundError

            raise EventNotBookableError

        event_id, ticket_price = inventory_result
        unit_price = Decimal(ticket_price)
        total_price = unit_price * request.tickets

        booking = Booking(
            user_id=customer.id,
            event_id=event_id,
            tickets=request.tickets,
            ticket_price_at_booking=unit_price,
            total_price=total_price,
            status="confirmed",
        )

        db.add(booking)
        db.flush()
        db.commit()
        db.refresh(booking)

        return booking

    except Exception:
        db.rollback()
        raise

def get_customer_bookings(
    db: Session,
    customer: User,
) -> list[Booking]:
    """Return bookings belonging only to the authenticated customer."""
    return list(
        db.scalars(
            select(Booking)
            .where(Booking.user_id == customer.id)
            .order_by(Booking.created_at.desc(), Booking.id.desc())
        ).all()
    )


class BookingNotFoundError(Exception):
    """Raised when a booking does not belong to the requesting customer."""


class BookingNotCancellableError(Exception):
    """Raised when a booking is already cancelled or its event has started."""

def cancel_booking(
    db: Session,
    customer: User,
    booking_id: UUID,
) -> Booking:
    """Cancel a customer's booking and restore inventory atomically."""
    try:
        cancellation_result = db.execute(
            update(Booking)
            .where(
                Booking.id == booking_id,
                Booking.user_id == customer.id,
                Booking.status == "confirmed",
                Booking.event_id == Event.id,
                Event.starts_at > func.statement_timestamp(),
            )
            .values(
                status="cancelled",
                cancelled_at=func.statement_timestamp(),
            )
            .returning(Booking.event_id, Booking.tickets)
            .execution_options(synchronize_session=False)
        ).one_or_none()

        if cancellation_result is None:
            existing_booking = db.execute(
                select(Booking.status, Event.starts_at)
                .join(Event, Booking.event_id == Event.id)
                .where(
                    Booking.id == booking_id,
                    Booking.user_id == customer.id,
                )
            ).one_or_none()

            db.rollback()

            if existing_booking is None:
                raise BookingNotFoundError

            raise BookingNotCancellableError

        event_id, tickets = cancellation_result

        db.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(
                available_seats=Event.available_seats + tickets,
            )
            .execution_options(synchronize_session=False)
        )

        db.commit()

        booking = db.get(Booking, booking_id)
        if booking is None:
            raise RuntimeError("Cancelled booking could not be reloaded")

        return booking

    except Exception:
        db.rollback()
        raise
