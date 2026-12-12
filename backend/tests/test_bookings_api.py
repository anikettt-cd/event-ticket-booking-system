
"""PostgreSQL-backed tests for customer ticket bookings."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from event_ticketing_api.models.event import Event
from event_ticketing_api.models.user import User
from event_ticketing_api.services.auth import create_access_token


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def token_for_role(
    test_session_factory: sessionmaker[Session],
    role: str,
) -> str:
    user_id = uuid4()
    user = User(
        id=user_id,
        email=f"{role}-{uuid4().hex}@example.com",
        password_hash="test-only-hash",
        role=role,
    )

    with test_session_factory() as session:
        session.add(user)
        session.commit()

    token, _ = create_access_token(user_id)
    return token


def create_event(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    capacity: int = 5,
) -> dict:
    admin_token = token_for_role(test_session_factory, "admin")

    response = client.post(
        "/api/events",
        json={
            "event_code": f"EVT-{uuid4().hex[:8].upper()}",
            "name": "Live Music Night",
            "venue": "City Hall",
            "category": "concert",
            "starts_at": (
                datetime.now(UTC) + timedelta(days=14)
            ).isoformat(),
            "ticket_price": "42.50",
            "capacity": capacity,
        },
        headers=auth_headers(admin_token),
    )

    assert response.status_code == 201
    return response.json()


def test_booking_requires_authentication(client: TestClient) -> None:
    response = client.post(
        f"/api/events/{uuid4()}/book",
        json={"tickets": 1},
    )

    assert response.status_code == 401


def test_booking_unknown_event_returns_not_found(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    customer_token = token_for_role(test_session_factory, "customer")

    response = client.post(
        f"/api/events/{uuid4()}/book",
        json={"tickets": 1},
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_customer_can_book_tickets_and_inventory_decreases(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)
    customer_token = token_for_role(test_session_factory, "customer")

    response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 201

    booking = response.json()
    assert booking["event_id"] == event["id"]
    assert booking["tickets"] == 2
    assert Decimal(booking["ticket_price_at_booking"]) == Decimal("42.50")
    assert Decimal(booking["total_price"]) == Decimal("85.00")
    assert booking["status"] == "confirmed"

    admin_token = token_for_role(test_session_factory, "admin")
    price_update = client.put(
        f"/api/events/{event['id']}",
        json={
            "event_code": event["event_code"],
            "name": event["name"],
            "venue": event["venue"],
            "category": event["category"],
            "starts_at": event["starts_at"],
            "ticket_price": "60.00",
        },
        headers=auth_headers(admin_token),
    )

    assert price_update.status_code == 200

    booking_history = client.get(
        "/api/bookings/me",
        headers=auth_headers(customer_token),
    )

    assert booking_history.status_code == 200
    saved_booking = next(
        item for item in booking_history.json() if item["id"] == booking["id"]
    )
    assert Decimal(saved_booking["ticket_price_at_booking"]) == Decimal("42.50")
    assert Decimal(saved_booking["total_price"]) == Decimal("85.00")

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 3


def test_booking_rejects_quantity_above_available_inventory(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=1)
    customer_token = token_for_role(test_session_factory, "customer")

    response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 409

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 1


@pytest.mark.parametrize("tickets", [0, -1, 1.5, True])
def test_booking_rejects_invalid_ticket_quantity(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    tickets: float | bool,
) -> None:
    customer_token = token_for_role(test_session_factory, "customer")

    response = client.post(
        f"/api/events/{uuid4()}/book",
        json={"tickets": tickets},
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 422


def test_customer_can_view_only_their_own_bookings(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)

    first_customer = token_for_role(test_session_factory, "customer")
    second_customer = token_for_role(test_session_factory, "customer")

    first_booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(first_customer),
    )
    second_booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=auth_headers(second_customer),
    )

    assert first_booking.status_code == 201
    assert second_booking.status_code == 201

    response = client.get(
        "/api/bookings/me",
        headers=auth_headers(first_customer),
    )

    assert response.status_code == 200

    bookings = response.json()
    assert len(bookings) == 1
    assert bookings[0]["id"] == first_booking.json()["id"]
    assert bookings[0]["event_id"] == event["id"]
    assert bookings[0]["tickets"] == 2


def test_customer_can_cancel_booking_and_inventory_is_restored(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)
    customer_token = token_for_role(test_session_factory, "customer")

    booking_response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(customer_token),
    )

    assert booking_response.status_code == 201
    booking = booking_response.json()

    response = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 200

    cancelled_booking = response.json()
    assert cancelled_booking["id"] == booking["id"]
    assert cancelled_booking["status"] == "cancelled"
    assert cancelled_booking["cancelled_at"] is not None

    history_response = client.get(
        "/api/bookings/me",
        headers=auth_headers(customer_token),
    )

    assert history_response.status_code == 200
    history = history_response.json()
    saved_booking = next(
        item for item in history if item["id"] == booking["id"]
    )
    assert saved_booking["status"] == "cancelled"

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 5


def test_customer_cannot_cancel_another_customers_booking(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)

    booking_owner = token_for_role(test_session_factory, "customer")
    another_customer = token_for_role(test_session_factory, "customer")

    booking_response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(booking_owner),
    )

    assert booking_response.status_code == 201
    booking = booking_response.json()

    response = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_headers(another_customer),
    )

    assert response.status_code == 404

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 3


def test_customer_cannot_cancel_unknown_booking(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    customer_token = token_for_role(test_session_factory, "customer")

    response = client.post(
        f"/api/bookings/{uuid4()}/cancel",
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"


def test_customer_cannot_cancel_the_same_booking_twice(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)
    customer_token = token_for_role(test_session_factory, "customer")

    booking_response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(customer_token),
    )

    assert booking_response.status_code == 201
    booking = booking_response.json()

    first_response = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_headers(customer_token),
    )
    assert first_response.status_code == 200

    second_response = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_headers(customer_token),
    )
    assert second_response.status_code == 409

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 5


def test_customer_cannot_book_an_event_that_has_started(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)
    customer_token = token_for_role(test_session_factory, "customer")

    with test_session_factory() as session:
        past_event = session.get(Event, event["id"])
        assert past_event is not None

        past_event.starts_at = datetime.now(UTC) - timedelta(minutes=1)
        session.commit()

    response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 409

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 5


def test_customer_cannot_cancel_booking_after_event_has_started(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=5)
    customer_token = token_for_role(test_session_factory, "customer")

    booking_response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=auth_headers(customer_token),
    )

    assert booking_response.status_code == 201
    booking = booking_response.json()

    with test_session_factory() as session:
        started_event = session.get(Event, event["id"])
        assert started_event is not None

        started_event.starts_at = datetime.now(UTC) - timedelta(minutes=1)
        session.commit()

    response = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 409

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 3


def test_booking_exactly_remaining_seats_sells_out_event(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    event = create_event(client, test_session_factory, capacity=3)
    customer_token = token_for_role(test_session_factory, "customer")

    booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=auth_headers(customer_token),
    )

    assert booking.status_code == 201

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 0

    another_booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=auth_headers(customer_token),
    )

    assert another_booking.status_code == 409

    with test_session_factory() as session:
        updated_event = session.get(Event, event["id"])

        assert updated_event is not None
        assert updated_event.available_seats == 0
