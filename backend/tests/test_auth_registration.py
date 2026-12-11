"""Acceptance tests for customer registration."""

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from event_ticketing_api.db.session import Base, get_db
from event_ticketing_api.main import app


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    """Use an isolated SQLite database for registration API behavior tests."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(engine)

    def override_get_db() -> Generator[Session, None, None]:
        with TestingSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(engine)
        engine.dispose()


def test_register_creates_customer_and_does_not_return_password(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/auth/register",
        json={"email": "  Alice@Example.com ", "password": "correct-horse-1"},
    )

    assert response.status_code == 201
    assert response.json()["email"] == "alice@example.com"
    assert response.json()["role"] == "customer"
    assert "password" not in response.json()
    assert "password_hash" not in response.json()


def test_register_rejects_an_already_registered_email(client: TestClient) -> None:
    payload = {"email": "alice@example.com", "password": "correct-horse-1"}
    first_response = client.post("/api/auth/register", json=payload)
    duplicate_response = client.post("/api/auth/register", json=payload)

    assert first_response.status_code == 201
    assert duplicate_response.status_code == 409
    assert duplicate_response.json()["detail"] == "Email is already registered"


@pytest.mark.parametrize(
    ("payload", "field"),
    [
        ({"email": "not-an-email", "password": "correct-horse-1"}, "email"),
        ({"email": "alice@example.com", "password": "short"}, "password"),
    ],
)
def test_register_rejects_invalid_email_or_short_password(
    client: TestClient,
    payload: dict[str, str],
    field: str,
) -> None:
    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 422
    assert any(field in str(error) for error in response.json()["detail"])


def test_register_does_not_allow_the_client_to_assign_an_admin_role(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "email": "alice@example.com",
            "password": "correct-horse-1",
            "role": "admin",
        },
    )

    assert response.status_code == 201
    assert response.json()["role"] == "customer"
