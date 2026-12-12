"""FastAPI application entry point."""
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from event_ticketing_api.api.routes.auth import router as auth_router
from event_ticketing_api.api.routes.events import router as events_router
from event_ticketing_api.api.routes.bookings import router as bookings_router
from event_ticketing_api.db.session import engine

app = FastAPI(title="Event Ticket Booking API", version="0.1.0")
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

app = FastAPI(title="Event Ticket Booking API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)