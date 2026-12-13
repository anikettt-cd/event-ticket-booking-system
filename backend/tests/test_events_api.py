
"""PostgreSQL-backed tests for event browsing and administration."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from event_ticketing_api.models.user import User
from event_ticketing_api.services.auth import create_access_token


def make_event_payload(**overrides: object) -> dict[str, object]:
    """Build a valid event request with an upcoming timezone-aware start."""
    payload: dict[str, object] = {
        "name": "Live Music Night",
        "venue": "City Hall",
        "category": "concert",
        "starts_at": (datetime.now(UTC) + timedelta(days=14)).isoformat(),
        "ticket_price": "42.50",
        "capacity": 120,
    }
    payload.update(overrides)
    return payload


def token_for_role(
    test_session_factory: sessionmaker[Session],
    role: str,
) -> str:
    """Create a user with the requested database role and issue its JWT."""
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


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_admin_creates_event_and_inventory_starts_at_capacity(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")

    response = client.post(
        "/api/events",
        json=make_event_payload(capacity=120),
        headers=auth_headers(token),
    )

    assert response.status_code == 201
    assert response.json()["capacity"] == 120
    assert response.json()["available_seats"] == 120

    event_code = response.json()["event_code"]
    assert event_code.startswith("EVT-")
    assert len(event_code) == 12
    assert all(char in "0123456789ABCDEF" for char in event_code[4:])


def test_only_admins_can_create_events(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    customer_token = token_for_role(test_session_factory, "customer")

    response = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 403


def test_event_creation_requires_authentication(client: TestClient) -> None:
    response = client.post("/api/events", json=make_event_payload())

    assert response.status_code == 401


def test_event_list_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/events")

    assert response.status_code == 401


def test_event_search_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/events/search")

    assert response.status_code == 401


def test_authenticated_event_list_returns_only_upcoming_events_in_start_order(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    admin_token = token_for_role(test_session_factory, "admin")
    customer_token = token_for_role(test_session_factory, "customer")
    now = datetime.now(UTC)

    later = make_event_payload(
        name="Later Show",
        starts_at=(now + timedelta(days=20)).isoformat(),
    )
    earlier = make_event_payload(
        name="Earlier Show",
        starts_at=(now + timedelta(days=5)).isoformat(),
    )
    past = make_event_payload(
        name="Past Show",
        starts_at=(now - timedelta(days=1)).isoformat(),
    )

    created_codes: dict[str, str] = {}

    for payload in (later, past, earlier):
        created = client.post(
            "/api/events",
            json=payload,
            headers=auth_headers(admin_token),
        )
        assert created.status_code == 201
        created_codes[str(payload["name"])] = created.json()["event_code"]

    response = client.get(
        "/api/events",
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 200
    assert [event["event_code"] for event in response.json()] == [
        created_codes["Earlier Show"],
        created_codes["Later Show"],
    ]


def test_authenticated_event_search_combines_text_category_date_and_price_filters(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    admin_token = token_for_role(test_session_factory, "admin")
    customer_token = token_for_role(test_session_factory, "customer")
    start = datetime.now(UTC) + timedelta(days=10)

    matches = make_event_payload(
        name="Jazz in the Park",
        venue="Riverside Park",
        category="concert",
        starts_at=start.isoformat(),
        ticket_price="35.00",
    )
    different_venue = make_event_payload(
        name="Jazz in the Park",
        venue="Town Theatre",
        category="concert",
        starts_at=start.isoformat(),
        ticket_price="35.00",
    )

    matching_event_code = ""

    for payload in (matches, different_venue):
        created = client.post(
            "/api/events",
            json=payload,
            headers=auth_headers(admin_token),
        )
        assert created.status_code == 201

        if payload["venue"] == "Riverside Park":
            matching_event_code = created.json()["event_code"]

    response = client.get(
        "/api/events/search",
        params={
            "name": "jazz",
            "venue": "riverside",
            "category": "concert",
            "start_after": (start - timedelta(days=1)).isoformat(),
            "start_before": (start + timedelta(days=1)).isoformat(),
            "min_price": "30",
            "max_price": "40",
        },
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 200
    assert [event["event_code"] for event in response.json()] == [
        matching_event_code
    ]


def test_backend_generates_unique_event_codes_and_rejects_duplicate_code_on_update(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")
    headers = auth_headers(token)

    first = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=headers,
    )
    second = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=headers,
    )

    assert first.status_code == 201
    assert second.status_code == 201

    first_code = first.json()["event_code"]
    second_code = second.json()["event_code"]

    assert first_code != second_code

    update_payload = make_event_payload(event_code=first_code)
    update_payload.pop("capacity")

    update = client.put(
        f"/api/events/{second.json()['id']}",
        json=update_payload,
        headers=headers,
    )

    assert update.status_code == 409


def test_event_update_preserves_inventory_and_requires_admin(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    admin_token = token_for_role(test_session_factory, "admin")
    customer_token = token_for_role(test_session_factory, "customer")

    created = client.post(
        "/api/events",
        json=make_event_payload(capacity=80),
        headers=auth_headers(admin_token),
    )
    assert created.status_code == 201

    update_payload = make_event_payload(
        event_code=created.json()["event_code"],
        name="Updated Event Name",
    )
    update_payload.pop("capacity")

    forbidden = client.put(
        f"/api/events/{created.json()['id']}",
        json=update_payload,
        headers=auth_headers(customer_token),
    )
    updated = client.put(
        f"/api/events/{created.json()['id']}",
        json=update_payload,
        headers=auth_headers(admin_token),
    )

    assert forbidden.status_code == 403
    assert updated.status_code == 200
    assert updated.json()["name"] == "Updated Event Name"
    assert updated.json()["capacity"] == 80
    assert updated.json()["available_seats"] == 80


def test_admin_deletes_event_and_unknown_event_returns_not_found(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")

    created = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=auth_headers(token),
    )
    assert created.status_code == 201

    deleted = client.delete(
        f"/api/events/{created.json()['id']}",
        headers=auth_headers(token),
    )
    missing = client.delete(
        f"/api/events/{created.json()['id']}",
        headers=auth_headers(token),
    )

    assert deleted.status_code == 204
    assert missing.status_code == 404


def test_admin_cannot_delete_event_with_existing_bookings(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    admin_token = token_for_role(test_session_factory, "admin")
    customer_token = token_for_role(test_session_factory, "customer")

    created = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=auth_headers(admin_token),
    )
    assert created.status_code == 201

    event_id = created.json()["id"]

    booking = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(customer_token),
    )
    assert booking.status_code == 201

    deleted = client.delete(
        f"/api/events/{event_id}",
        headers=auth_headers(admin_token),
    )

    assert deleted.status_code == 409

    events = client.get(
        "/api/events",
        headers=auth_headers(customer_token),
    )
    bookings = client.get(
        "/api/bookings/me",
        headers=auth_headers(customer_token),
    )

    assert any(event["id"] == event_id for event in events.json())
    assert any(item["id"] == booking.json()["id"] for item in bookings.json())


def test_admin_can_add_seats_and_inventory_increases(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")
    headers = auth_headers(token)

    created = client.post(
        "/api/events",
        json=make_event_payload(capacity=100),
        headers=headers,
    )
    assert created.status_code == 201

    event_id = created.json()["id"]

    response = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": 50},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["capacity"] == 150
    assert response.json()["available_seats"] == 150


def test_only_admins_can_add_seats(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    admin_token = token_for_role(test_session_factory, "admin")
    customer_token = token_for_role(test_session_factory, "customer")

    created = client.post(
        "/api/events",
        json=make_event_payload(capacity=100),
        headers=auth_headers(admin_token),
    )
    assert created.status_code == 201

    event_id = created.json()["id"]

    response = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": 50},
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 403


def test_adding_seats_to_unknown_event_returns_not_found(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")

    response = client.post(
        f"/api/events/{uuid4()}/add-seats",
        json={"seats": 50},
        headers=auth_headers(token),
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_adding_invalid_seat_quantities_is_rejected(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")

    created = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=auth_headers(token),
    )
    assert created.status_code == 201

    event_id = created.json()["id"]

    for seats in (0, -1, 1.5, True):
        response = client.post(
            f"/api/events/{event_id}/add-seats",
            json={"seats": seats},
            headers=auth_headers(token),
        )
        assert response.status_code == 422


def test_customer_cannot_delete_event(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    admin_token = token_for_role(test_session_factory, "admin")
    customer_token = token_for_role(test_session_factory, "customer")

    created = client.post(
        "/api/events",
        json=make_event_payload(),
        headers=auth_headers(admin_token),
    )
    assert created.status_code == 201

    response = client.delete(
        f"/api/events/{created.json()['id']}",
        headers=auth_headers(customer_token),
    )

    assert response.status_code == 403


def test_admin_creates_event_with_image_url(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    token = token_for_role(test_session_factory, "admin")
    image_url = "https://example.com/concert-poster.jpg"

    response = client.post(
        "/api/events",
        json=make_event_payload(image_url=image_url),
        headers=auth_headers(token),
    )

    assert response.status_code == 201
    assert response.json()["image_url"] == image_url
