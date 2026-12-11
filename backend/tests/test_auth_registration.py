"""Acceptance tests for customer registration."""

from collections.abc import Generator
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

import jwt
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from event_ticketing_api.core.config import get_settings
from event_ticketing_api.db.session import engine, get_db
from event_ticketing_api.main import app


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    """Run API requests against PostgreSQL and roll back each test's data."""
    connection = engine.connect()
    transaction = connection.begin()
    TestingSession = sessionmaker(
        bind=connection,
        autoflush=False,
        autocommit=False,
        join_transaction_mode="create_savepoint",
    )

    def override_get_db() -> Generator[Session, None, None]:
        with TestingSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        transaction.rollback()
        connection.close()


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


def test_login_returns_a_signed_bearer_token_for_a_registered_user(
    client: TestClient,
) -> None:
    registration = client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "correct-horse-1"},
    )

    response = client.post(
        "/api/auth/login",
        json={"email": "  ALICE@example.com ", "password": "correct-horse-1"},
    )

    assert registration.status_code == 201
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["expires_in"] == 30 * 60
    assert isinstance(response.json()["access_token"], str)

    settings = get_settings()
    claims = jwt.decode(
        response.json()["access_token"],
        settings.jwt_secret_key.get_secret_value(),
        algorithms=[settings.jwt_algorithm],
    )
    assert claims["sub"] == registration.json()["id"]
    assert claims["exp"] > claims["iat"]


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("alice@example.com", "wrong-password"),
        ("unknown@example.com", "correct-horse-1"),
    ],
)
def test_login_uses_the_same_error_for_unknown_email_and_wrong_password(
    client: TestClient,
    email: str,
    password: str,
) -> None:
    client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "correct-horse-1"},
    )

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect email or password"


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "bad-email", "password": "correct-horse-1"},
        {"email": "alice@example.com", "password": ""},
    ],
)
def test_login_rejects_malformed_credentials(
    client: TestClient,
    payload: dict[str, str],
) -> None:
    response = client.post("/api/auth/login", json=payload)

    assert response.status_code == 422


def test_auth_me_requires_a_bearer_token(client: TestClient) -> None:
    response = client.get("/api/auth/me")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_auth_me_returns_the_safe_profile_for_a_valid_token(
    client: TestClient,
) -> None:
    registration = client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "correct-horse-1"},
    )
    login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "correct-horse-1"},
    )

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "id": registration.json()["id"],
        "email": "alice@example.com",
        "role": "customer",
    }
    assert "password_hash" not in response.json()


@pytest.mark.parametrize("token", ["not-a-jwt", ""])
def test_auth_me_rejects_invalid_bearer_tokens(
    client: TestClient,
    token: str,
) -> None:
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401


def test_auth_me_rejects_an_expired_token(client: TestClient) -> None:
    settings = get_settings()
    now = datetime.now(UTC)
    token = jwt.encode(
        {"sub": str(uuid4()), "iat": now - timedelta(minutes=2), "exp": now - timedelta(minutes=1)},
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401


def test_admin_guard_rejects_customers_and_accepts_admins() -> None:
    from event_ticketing_api.api.dependencies.auth import require_admin

    customer = SimpleNamespace(role="customer")
    admin = SimpleNamespace(role="admin")

    with pytest.raises(HTTPException) as error:
        require_admin(customer)

    assert error.value.status_code == 403
    assert require_admin(admin) is admin
