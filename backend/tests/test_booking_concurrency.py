
"""Concurrency tests using independent PostgreSQL transactions."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from threading import Event as ThreadEvent
from time import sleep
from uuid import uuid4

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, sessionmaker

from event_ticketing_api.models.booking import Booking
from event_ticketing_api.models.event import Event
from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.bookings import BookingCreate
from event_ticketing_api.services.bookings import (
    BookingNotCancellableError,
    EventNotBookableError,
    cancel_booking,
    create_booking,
)


def test_simultaneous_bookings_cannot_oversell_last_seat(
    independent_session_factory: sessionmaker[Session],
) -> None:
    """Only one concurrent customer can reserve the final available seat."""
    event_id = uuid4()
    customer_ids = [uuid4(), uuid4()]

    with independent_session_factory() as session:
        session.add(
            Event(
                id=event_id,
                event_code=f"EVT-{uuid4().hex[:8].upper()}",
                name="Concurrency Test Event",
                venue="Test Venue",
                category="test",
                starts_at=datetime.now(UTC) + timedelta(days=7),
                ticket_price=50,
                capacity=1,
                available_seats=1,
            )
        )
        session.add_all(
            [
                User(
                    id=customer_id,
                    email=f"{customer_id}@example.com",
                    password_hash="test-only-hash",
                    role="customer",
                )
                for customer_id in customer_ids
            ]
        )
        session.commit()

    barrier = Barrier(2)

    def attempt_booking(customer_id: object) -> bool:
        with independent_session_factory() as session:
            customer = session.get(User, customer_id)
            assert customer is not None

            barrier.wait(timeout=10)

            try:
                create_booking(
                    session,
                    customer,
                    BookingCreate(event_id=event_id, tickets=1),
                )
                return True
            except EventNotBookableError:
                return False

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(attempt_booking, customer_ids))

        assert results.count(True) == 1
        assert results.count(False) == 1

        with independent_session_factory() as session:
            event = session.get(Event, event_id)
            booking_count = session.scalar(
                select(func.count())
                .select_from(Booking)
                .where(Booking.event_id == event_id)
            )

            assert event is not None
            assert event.available_seats == 0
            assert booking_count == 1

    finally:
        with independent_session_factory() as session:
            session.execute(
                delete(Booking).where(Booking.event_id == event_id)
            )
            session.execute(delete(Event).where(Event.id == event_id))
            session.execute(
                delete(User).where(User.id.in_(customer_ids))
            )
            session.commit()


def test_simultaneous_cancellations_restore_inventory_once(
    independent_session_factory: sessionmaker[Session],
) -> None:
    """Concurrent cancellation requests must restore inventory only once."""
    event_id = uuid4()
    customer_id = uuid4()

    with independent_session_factory() as session:
        event = Event(
            id=event_id,
            event_code=f"EVT-{uuid4().hex[:8].upper()}",
            name="Concurrent Cancellation Event",
            venue="Test Venue",
            category="test",
            starts_at=datetime.now(UTC) + timedelta(days=7),
            ticket_price=50,
            capacity=1,
            available_seats=0,
        )
        customer = User(
            id=customer_id,
            email=f"{customer_id}@example.com",
            password_hash="test-only-hash",
            role="customer",
        )
        booking = Booking(
            user_id=customer_id,
            event_id=event_id,
            tickets=1,
            ticket_price_at_booking=50,
            total_price=50,
            status="confirmed",
        )
        session.add_all([event, customer])
        session.flush()

        session.add(booking)
        session.commit()
        booking_id = booking.id

    barrier = Barrier(2)

    def attempt_cancellation(_: int) -> bool:
        with independent_session_factory() as session:
            customer = session.get(User, customer_id)
            assert customer is not None

            barrier.wait(timeout=10)

            try:
                cancel_booking(session, customer, booking_id)
                return True
            except BookingNotCancellableError:
                return False

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(attempt_cancellation, range(2)))

        assert results.count(True) == 1
        assert results.count(False) == 1

        with independent_session_factory() as session:
            event = session.get(Event, event_id)
            booking = session.get(Booking, booking_id)

            assert event is not None
            assert booking is not None
            assert booking.status == "cancelled"
            assert event.available_seats == 1

    finally:
        with independent_session_factory() as session:
            session.execute(
                delete(Booking).where(Booking.event_id == event_id)
            )
            session.execute(delete(Event).where(Event.id == event_id))
            session.execute(delete(User).where(User.id == customer_id))
            session.commit()


def test_simultaneous_booking_and_cancellation_preserve_inventory(
    independent_session_factory: sessionmaker[Session],
) -> None:
    """A new booking and cancellation must not lose inventory updates."""
    event_id = uuid4()
    customer_ids = [uuid4(), uuid4()]

    with independent_session_factory() as session:
        event = Event(
            id=event_id,
            event_code=f"EVT-{uuid4().hex[:8].upper()}",
            name="Booking Cancellation Race Event",
            venue="Test Venue",
            category="test",
            starts_at=datetime.now(UTC) + timedelta(days=7),
            ticket_price=50,
            capacity=2,
            available_seats=1,
        )
        customers = [
            User(
                id=customer_id,
                email=f"{customer_id}@example.com",
                password_hash="test-only-hash",
                role="customer",
            )
            for customer_id in customer_ids
        ]
        session.add_all([event, *customers])
        session.flush()

        existing_booking = Booking(
            user_id=customer_ids[0],
            event_id=event_id,
            tickets=1,
            ticket_price_at_booking=50,
            total_price=50,
            status="confirmed",
        )
        session.add(existing_booking)
        session.commit()
        existing_booking_id = existing_booking.id

    barrier = Barrier(2)

    def attempt_new_booking() -> bool:
        with independent_session_factory() as session:
            customer = session.get(User, customer_ids[1])
            assert customer is not None
            barrier.wait(timeout=10)

            try:
                create_booking(
                    session,
                    customer,
                    BookingCreate(event_id=event_id, tickets=1),
                )
                return True
            except EventNotBookableError:
                return False

    def attempt_existing_cancellation() -> bool:
        with independent_session_factory() as session:
            customer = session.get(User, customer_ids[0])
            assert customer is not None
            barrier.wait(timeout=10)

            try:
                cancel_booking(session, customer, existing_booking_id)
                return True
            except BookingNotCancellableError:
                return False

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            booking_future = executor.submit(attempt_new_booking)
            cancellation_future = executor.submit(
                attempt_existing_cancellation
            )

            assert booking_future.result(timeout=15) is True
            assert cancellation_future.result(timeout=15) is True

        with independent_session_factory() as session:
            event = session.get(Event, event_id)
            bookings = session.scalars(
                select(Booking).where(Booking.event_id == event_id)
            ).all()

            assert event is not None
            assert event.available_seats == 1
            assert len(bookings) == 2
            assert sum(
                booking.status == "confirmed" for booking in bookings
            ) == 1
            assert sum(
                booking.status == "cancelled" for booking in bookings
            ) == 1

    finally:
        with independent_session_factory() as session:
            session.execute(
                delete(Booking).where(Booking.event_id == event_id)
            )
            session.execute(delete(Event).where(Event.id == event_id))
            session.execute(
                delete(User).where(User.id.in_(customer_ids))
            )
            session.commit()


def test_cancellation_respects_concurrent_event_rescheduling(
    independent_session_factory: sessionmaker[Session],
) -> None:
    """Cancellation must respect a reschedule committed before its event lock."""
    event_id = uuid4()
    customer_id = uuid4()

    with independent_session_factory() as session:
        event = Event(
            id=event_id,
            event_code=f"EVT-{uuid4().hex[:8].upper()}",
            name="Rescheduling Race Event",
            venue="Test Venue",
            category="test",
            starts_at=datetime.now(UTC) + timedelta(days=7),
            ticket_price=50,
            capacity=1,
            available_seats=0,
        )
        customer = User(
            id=customer_id,
            email=f"{customer_id}@example.com",
            password_hash="test-only-hash",
            role="customer",
        )
        session.add_all([event, customer])
        session.flush()

        booking = Booking(
            user_id=customer_id,
            event_id=event_id,
            tickets=1,
            ticket_price_at_booking=50,
            total_price=50,
            status="confirmed",
        )
        session.add(booking)
        session.commit()
        booking_id = booking.id

    reschedule_locked = ThreadEvent()
    release_reschedule = ThreadEvent()
    cancellation_started = ThreadEvent()

    def reschedule_event() -> None:
        with independent_session_factory() as session:
            event = session.execute(
                select(Event)
                .where(Event.id == event_id)
                .with_for_update()
            ).scalar_one()

            event.starts_at = datetime.now(UTC) - timedelta(minutes=1)
            session.flush()
            reschedule_locked.set()

            assert release_reschedule.wait(timeout=10)
            session.commit()

    def attempt_cancellation() -> bool:
        with independent_session_factory() as session:
            customer = session.get(User, customer_id)
            assert customer is not None

            assert reschedule_locked.wait(timeout=10)
            cancellation_started.set()

            try:
                cancel_booking(session, customer, booking_id)
                return True
            except BookingNotCancellableError:
                return False

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            reschedule_future = executor.submit(reschedule_event)
            cancellation_future = executor.submit(attempt_cancellation)

            assert cancellation_started.wait(timeout=10)

            # Scheduling aid: give cancellation a chance to request the lock.
            sleep(0.2)
            release_reschedule.set()

            reschedule_future.result(timeout=10)
            assert cancellation_future.result(timeout=10) is False

        with independent_session_factory() as session:
            event = session.get(Event, event_id)
            booking = session.get(Booking, booking_id)

            assert event is not None
            assert booking is not None
            assert event.starts_at < datetime.now(UTC)
            assert booking.status == "confirmed"
            assert event.available_seats == 0

    finally:
        release_reschedule.set()
        with independent_session_factory() as session:
            session.execute(
                delete(Booking).where(Booking.event_id == event_id)
            )
            session.execute(delete(Event).where(Event.id == event_id))
            session.execute(delete(User).where(User.id == customer_id))
            session.commit()
