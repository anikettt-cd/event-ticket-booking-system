"""Registration endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from event_ticketing_api.db.session import get_db
from event_ticketing_api.schemas.auth import RegistrationRequest, UserResponse
from event_ticketing_api.services.auth import register_user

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
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        ) from exc
    return UserResponse.model_validate(user)
