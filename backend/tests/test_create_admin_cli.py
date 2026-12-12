# backend/tests/test_create_admin_cli.py.
import pytest
from sqlalchemy import select

from event_ticketing_api.models.user import User
from event_ticketing_api.scripts.create_admin import main

PASSWORD = "secure-admin-password"


def _feed(monkeypatch, email, password, confirm=None):
    answers = iter([password, password if confirm is None else confirm])
    monkeypatch.setattr("builtins.input", lambda _prompt: email)
    monkeypatch.setattr(
        "event_ticketing_api.scripts.create_admin.getpass",
        lambda _prompt: next(answers),
    )


def _admins(factory):
    with factory() as db:
        return db.scalars(select(User).where(User.role == "admin")).all()


def test_cli_creates_the_admin_and_returns_zero(test_session_factory, monkeypatch):
    _feed(monkeypatch, "admin@example.com", PASSWORD)

    assert main(session_factory=test_session_factory) == 0
    assert [a.email for a in _admins(test_session_factory)] == ["admin@example.com"]


def test_cli_rejects_mismatched_passwords(test_session_factory, monkeypatch):
    _feed(monkeypatch, "admin@example.com", PASSWORD, confirm="different-password")

    assert main(session_factory=test_session_factory) == 1
    assert _admins(test_session_factory) == []


def test_cli_rejects_a_second_admin_with_a_non_zero_exit(test_session_factory, monkeypatch):
    _feed(monkeypatch, "admin@example.com", PASSWORD)
    main(session_factory=test_session_factory)

    _feed(monkeypatch, "second@example.com", PASSWORD)
    assert main(session_factory=test_session_factory) == 1
    assert len(_admins(test_session_factory)) == 1


@pytest.mark.parametrize("bad_password", ["short", "x" * 129])
def test_cli_never_echoes_the_password_on_validation_errors(
    test_session_factory, monkeypatch, capsys, bad_password
):
    _feed(monkeypatch, "admin@example.com", bad_password)

    assert main(session_factory=test_session_factory) == 1

    captured = capsys.readouterr()
    assert bad_password not in captured.out + captured.err
    assert "password" in captured.err.lower()
    assert _admins(test_session_factory) == []