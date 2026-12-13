"""Tests for database configuration and request-scoped sessions."""

import pytest

from event_ticketing_api.core.config import Settings
from event_ticketing_api.db import session as database
from pydantic import SecretStr


def test_settings_keep_database_url_and_token_secret_secret() -> None:
    settings = Settings(
        _env_file=None,
        database_url="postgresql+psycopg://ticket_booking_app:dev-pass@127.0.0.1:5432/ticket_booking_dev",
        test_database_url="postgresql+psycopg://ticket_booking_app:test-pass@127.0.0.1:5432/ticket_booking_test",
        jwt_secret_key="test-only-secret-with-at-least-32-characters",
    )

    assert settings.database_url.get_secret_value().endswith("/ticket_booking_dev")
    assert settings.test_database_url.get_secret_value().endswith(
        "/ticket_booking_test"
    )
    assert str(settings.jwt_secret_key) == "**********"


def test_engine_uses_psycopg_postgresql_driver() -> None:
    assert database.engine.url.drivername == "postgresql+psycopg"
    assert database.engine.url.database == "ticket_booking_test"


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

def test_engine_converts_render_postgresql_url_to_psycopg() -> None:
    engine = database.create_database_engine(
        SecretStr(
            "postgresql://ticket_booking_app:dev-pass@localhost:5432/ticket_booking_dev"
        )
    )

    assert engine.url.drivername == "postgresql+psycopg"
    assert engine.url.database == "ticket_booking_dev"

    engine.dispose()