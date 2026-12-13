"""Dependencies for authenticated and role-restricted routes."""

from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from event_ticketing_api.core.config import get_settings
from event_ticketing_api.db.session import get_db
from event_ticketing_api.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized_credentials() -> HTTPException:
    """Build the consistent response for rejected bearer credentials."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing authentication credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate a bearer token and load its current user from PostgreSQL."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized_credentials()

    settings = get_settings()
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "iat", "exp"]},
        )
        user_id = UUID(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError) as exc:
        raise _unauthorized_credentials() from exc

    user = db.get(User, user_id)
    if user is None:
        raise _unauthorized_credentials()
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Allow only users whose current database role is admin."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return current_user

def require_customer(current_user: User = Depends(get_current_user)) -> User:
    """Allow only customer accounts to book tickets."""
    if current_user.role != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrators cannot book tickets",
        )
    return current_user