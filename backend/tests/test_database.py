"""Tests for database configuration and request-scoped sessions."""

import pytest

from event_ticketing_api import database
from event_ticketing_api.config import Settings


def test_settings_keep_database_url_and_token_secret_secret() -> None:
    settings = Settings(
        _env_file=None,
        database_url="postgresql+psycopg:///event_ticketing_test",
        jwt_secret_key="test-only-secret",
    )

    assert settings.database_url.get_secret_value() == (
        "postgresql+psycopg:///event_ticketing_test"
    )
    assert str(settings.jwt_secret_key) == "**********"


def test_engine_uses_psycopg_postgresql_driver() -> None:
    assert database.engine.url.drivername == "postgresql+psycopg"
    assert database.engine.url.database == "event_ticketing_test"


def test_get_db_closes_the_session_after_use(monkeypatch: pytest.MonkeyPatch) -> None:
    class FakeSession:
        closed = False

        def close(self) -> None:
            self.closed = True

    session = FakeSession()
    monkeypatch.setattr(database, "SessionLocal", lambda: session)

    dependency = database.get_db()
    assert next(dependency) is session
    with pytest.raises(StopIteration):
        next(dependency)

    assert session.closed
