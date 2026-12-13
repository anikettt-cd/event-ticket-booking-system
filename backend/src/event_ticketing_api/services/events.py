"""Event browsing and administration operations."""

from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import Select, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from event_ticketing_api.models.event import Event
from event_ticketing_api.schemas.events import EventCreate, EventUpdate


def create_event(db: Session, request: EventCreate) -> Event:
    """Create an event with all seats initially available."""
    event = Event(
        **request.model_dump(),
        event_code=f"EVT-{uuid4().hex[:8].upper()}",
        available_seats=request.capacity,
    )
    db.add(event)
    db.flush()
    db.refresh(event)
    db.commit()
    return event

def list_upcoming_events(db: Session) -> list[Event]:
    """Return future events in start-time order."""
    statement = (
        select(Event)
        .where(Event.starts_at > datetime.now(UTC))
        .order_by(Event.starts_at.asc(), Event.id.asc())
    )
    return list(db.scalars(statement).all())


def search_upcoming_events(
    db: Session,
    *,
    name: str | None,
    venue: str | None,
    category: str | None,
    start_after: datetime | None,
    start_before: datetime | None,
    min_price: Decimal | None,
    max_price: Decimal | None,
) -> list[Event]:
    """Apply all supplied search filters to upcoming events."""
    statement: Select[tuple[Event]] = select(Event).where(
        Event.starts_at > datetime.now(UTC)
    )
    if name:
        statement = statement.where(Event.name.ilike(f"%{name.strip()}%"))
    if venue:
        statement = statement.where(Event.venue.ilike(f"%{venue.strip()}%"))
    if category:
        statement = statement.where(Event.category.ilike(category.strip()))
    if start_after:
        statement = statement.where(Event.starts_at >= start_after)
    if start_before:
        statement = statement.where(Event.starts_at <= start_before)
    if min_price is not None:
        statement = statement.where(Event.ticket_price >= min_price)
    if max_price is not None:
        statement = statement.where(Event.ticket_price <= max_price)
    statement = statement.order_by(Event.starts_at.asc(), Event.id.asc())
    return list(db.scalars(statement).all())


def update_event(
    db: Session,
    event_id: UUID,
    request: EventUpdate,
) -> Event | None:
    """Update descriptive fields while preserving seat inventory."""
    event = db.get(Event, event_id)
    if event is None:
        return None
    for field, value in request.model_dump().items():
        setattr(event, field, value)
    db.flush()
    db.refresh(event)
    db.commit()
    return event


def delete_event(db: Session, event_id: UUID) -> bool:
    """Delete an event, returning whether it existed.

    Raise IntegrityError when existing records prevent deletion.
    """
    event = db.get(Event, event_id)
    if event is None:
        return False

    try:
        db.delete(event)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise

    return True

def add_event_seats(db: Session, event_id: UUID, seats: int) -> Event | None:
    """Increase event capacity and available inventory atomically."""
    try:
        event = db.scalars(
            update(Event)
            .where(Event.id == event_id)
            .values(
                capacity=Event.capacity + seats,
                available_seats=Event.available_seats + seats,
            )
            .returning(Event)
            .execution_options(synchronize_session=False)
        ).one_or_none()

        if event is None:
            return None

        db.commit()
        return event

    except Exception:
        db.rollback()
        raise
