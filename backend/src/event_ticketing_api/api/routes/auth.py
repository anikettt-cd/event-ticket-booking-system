"""Registration endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from event_ticketing_api.api.dependencies.auth import get_current_user
from event_ticketing_api.db.session import get_db
from event_ticketing_api.models.user import User
from event_ticketing_api.schemas.auth import (
    LoginRequest,
    RegistrationRequest,
    TokenResponse,
    UserResponse,
)
from event_ticketing_api.services.auth import (
    authenticate_user,
    create_access_token,
    register_user,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    request: RegistrationRequest,
    db: Session = Depends(get_db),  # noqa: B008
) -> UserResponse:
    """Register a customer without exposing password material."""
    try:
        user = register_user(db, request)
    except IntegrityError as exc:
        db.rollback()
        postgres_constraint = getattr(
            getattr(exc.orig, "diag", None), "constraint_name", None
        )
        sqlite_email_conflict = "UNIQUE constraint failed: users.email" in str(
            exc.orig
        )
        if postgres_constraint != "uq_users_email" and not sqlite_email_conflict:
            raise
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        ) from exc
    return UserResponse.model_validate(user)


@router.post("/login", response_model=TokenResponse)
def login(
    request: LoginRequest,
    db: Session = Depends(get_db),  # noqa: B008
) -> TokenResponse:
    """Verify credentials and return a signed bearer token."""
    user = authenticate_user(db, request)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token, expires_in = create_access_token(user.id)
    return TokenResponse(access_token=token, expires_in=expires_in)


@router.get("/me", response_model=UserResponse)
def read_current_user(
    current_user: User = Depends(get_current_user),  # noqa: B008
) -> UserResponse:
    """Return the authenticated user's safe profile."""
    return UserResponse.model_validate(current_user)
