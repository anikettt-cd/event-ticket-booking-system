"""Authentication-related business operations."""

from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.auth import RegistrationRequest

password_hash = PasswordHash.recommended()


def register_user(db: Session, request: RegistrationRequest) -> User:
    """Create a customer account with a one-way password hash."""
    user = User(
        email=str(request.email),
        password_hash=password_hash.hash(request.password),
        role="customer",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
