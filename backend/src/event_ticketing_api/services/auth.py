"""Authentication-related business operations."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from pwdlib import PasswordHash
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from event_ticketing_api.core.config import get_settings
from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.auth import LoginRequest, RegistrationRequest

password_hash = PasswordHash.recommended()
_DUMMY_PASSWORD_HASH = password_hash.hash("not-a-real-user-password")


def register_user(db: Session, request: RegistrationRequest) -> User:
    """Create a customer account with a one-way password hash."""
    user = User(
        email=str(request.email),
        password_hash=password_hash.hash(request.password),
        role="customer",
    )
    db.add(user)
    db.flush()
    db.refresh(user)
    db.commit()
    return user


def authenticate_user(db: Session, request: LoginRequest) -> User | None:
    """Verify credentials, including a dummy hash check for unknown emails."""
    user = db.scalar(select(User).where(User.email == str(request.email)))
    stored_hash = user.password_hash if user is not None else _DUMMY_PASSWORD_HASH
    password_is_valid = password_hash.verify(request.password, stored_hash)
    if user is None or not password_is_valid:
        return None
    return user


def create_access_token(user_id: UUID) -> tuple[str, int]:
    """Sign an access token containing the user's stable identifier."""
    settings = get_settings()
    expires_in = settings.access_token_expire_minutes * 60
    issued_at = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iat": issued_at,
        "exp": issued_at + timedelta(seconds=expires_in),
    }
    token = jwt.encode(
        payload,
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )
    return token, expires_in


def create_initial_admin(
    db: Session,
    email: str,
    password: str,
) -> User:
    """Create the first administrator account only."""
    request = RegistrationRequest(email=email, password=password)

    db.execute(text("SELECT pg_advisory_xact_lock(741852, 963)"))

    existing_admin = db.scalar(
        select(User).where(User.role == "admin")
    )
    if existing_admin is not None:
        raise ValueError("An administrator account already exists")

    existing_user = db.scalar(
        select(User).where(User.email == str(request.email))
    )
    if existing_user is not None:
        raise ValueError("Email is already registered")

    admin = User(
        email=str(request.email),
        password_hash=password_hash.hash(request.password),
        role="admin",
    )
    db.add(admin)
    db.flush()
    db.refresh(admin)
    db.commit()
    return admin