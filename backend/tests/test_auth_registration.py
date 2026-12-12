"""Acceptance tests for customer registration."""

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

import jwt
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from event_ticketing_api.core.config import get_settings
from event_ticketing_api.services.auth import password_hash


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


def test_initial_admin_can_be_created_with_a_hashed_password(
    test_session_factory,
) -> None:
    from event_ticketing_api.services.auth import create_initial_admin

    with test_session_factory() as db:
        admin = create_initial_admin(
            db,
            email="admin@example.com",
            password="secure-admin-password",
        )

        assert admin.email == "admin@example.com"
        assert admin.role == "admin"
        assert admin.password_hash != "secure-admin-password"
        assert password_hash.verify(
            "secure-admin-password",
            admin.password_hash,
        )

def test_initial_admin_cannot_be_created_twice(
    test_session_factory,
) -> None:
    from event_ticketing_api.services.auth import create_initial_admin

    with test_session_factory() as db:
        create_initial_admin(
            db,
            email="admin@example.com",
            password="secure-admin-password",
        )

        with pytest.raises(
            ValueError,
            match="An administrator account already exists",
        ):
            create_initial_admin(
                db,
                email="another-admin@example.com",
                password="another-secure-password",
            )


def test_initial_admin_does_not_promote_an_existing_customer(
    test_session_factory,
) -> None:
    from event_ticketing_api.schemas.auth import RegistrationRequest
    from event_ticketing_api.services.auth import create_initial_admin, register_user

    with test_session_factory() as db:
        customer = register_user(
            db,
            RegistrationRequest(
                email="customer@example.com",
                password="customer-password",
            ),
        )

        with pytest.raises(ValueError, match="Email is already registered"):
            create_initial_admin(
                db,
                email=customer.email,
                password="secure-admin-password",
            )

        assert customer.role == "customer"

@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("invalid-email", "secure-admin-password"),
        ("admin@example.com", "short"),
    ],
)
def test_initial_admin_rejects_invalid_credentials(
    test_session_factory,
    email: str,
    password: str,
) -> None:
    from pydantic import ValidationError

    from event_ticketing_api.services.auth import create_initial_admin

    with test_session_factory() as db, pytest.raises(ValidationError):
        create_initial_admin(
            db,
            email=email,
            password=password,
        )


@pytest.mark.parametrize(
    "missing_claim",
    ["sub", "exp", "iat"],
)
def test_auth_me_rejects_tokens_missing_required_claims(
    client: TestClient,
    missing_claim: str,
) -> None:
    registration = client.post(
        "/api/auth/register",
        json={
            "email": "alice@example.com",
            "password": "correct-horse-1",
        },
    )
    assert registration.status_code == 201

    settings = get_settings()
    now = datetime.now(UTC)
    claims = {
        "sub": registration.json()["id"],
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    claims.pop(missing_claim)

    token = jwt.encode(
        claims,
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
