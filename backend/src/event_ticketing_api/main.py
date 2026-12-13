
"""FastAPI application entry point."""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from event_ticketing_api.api.routes.auth import router as auth_router
from event_ticketing_api.api.routes.bookings import router as bookings_router
from event_ticketing_api.api.routes.events import router as events_router
from event_ticketing_api.db.session import engine
from event_ticketing_api.core.config import get_settings

app = FastAPI(title="Event Ticket Booking API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Check that the API can reach PostgreSQL."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=503,
            detail="Database connection is unavailable",
        ) from exc

    return {"status": "ok", "database": "connected"}
