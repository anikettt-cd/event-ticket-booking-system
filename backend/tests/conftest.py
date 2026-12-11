"""Route application imports to the dedicated test database."""

import os
from collections.abc import Generator, Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from event_ticketing_api.core.config import get_settings

settings = get_settings()
os.environ["DATABASE_URL"] = settings.test_database_url.get_secret_value()
get_settings.cache_clear()

from event_ticketing_api.db.session import engine, get_db
from event_ticketing_api.main import app


@pytest.fixture
def test_session_factory() -> Iterator[sessionmaker[Session]]:
    """Share one PostgreSQL transaction and roll back all test writes."""
    connection = engine.connect()
    transaction = connection.begin()
    factory = sessionmaker(
        bind=connection,
        autoflush=False,
        autocommit=False,
        join_transaction_mode="create_savepoint",
    )
    try:
        yield factory
    finally:
        transaction.rollback()
        connection.close()


@pytest.fixture
def client(
    test_session_factory: sessionmaker[Session],
) -> Generator[TestClient, None, None]:
    """Use the test transaction for API requests."""

    def override_get_db() -> Generator[Session, None, None]:
        with test_session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
