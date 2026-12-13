"""SQLAlchemy engine, session factory, and declarative model base."""

from collections.abc import Generator

from pydantic import SecretStr

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.engine import make_url

from event_ticketing_api.core.config import get_settings

def create_database_engine(database_url: SecretStr) -> Engine:
    """Create a PostgreSQL engine without exposing the URL in application logs."""
    url = make_url(database_url.get_secret_value())

    if url.drivername == "postgresql":
        url = url.set(drivername="postgresql+psycopg")

    return create_engine(url, pool_pre_ping=True)

settings = get_settings()
engine = create_database_engine(settings.database_url)
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Base class for SQLAlchemy models."""


def get_db() -> Generator[Session, None, None]:
    """Yield one database session per request and always close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()