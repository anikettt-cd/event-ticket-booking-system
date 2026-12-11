"""Tests for the PostgreSQL readiness endpoint."""

from typing import Self

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from event_ticketing_api import main


class FakeConnection:
    def __enter__(self) -> Self:
        return self

    def __exit__(self, *args: object) -> None:
        return None

    def execute(self, statement: object) -> None:
        assert str(statement) == "SELECT 1"


class ConnectedEngine:
    def connect(self) -> FakeConnection:
        return FakeConnection()


class DisconnectedEngine:
    def connect(self) -> None:
        raise SQLAlchemyError("database unavailable")


def test_health_reports_database_connection(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "engine", ConnectedEngine())

    assert main.health_check() == {"status": "ok", "database": "connected"}


def test_health_returns_service_unavailable_when_database_is_down(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(main, "engine", DisconnectedEngine())

    with pytest.raises(HTTPException) as error:
        main.health_check()

    assert error.value.status_code == 503
    assert error.value.detail == "Database connection is unavailable"
