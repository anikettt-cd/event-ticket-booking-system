"""Schema-level tests for the event model."""

from sqlalchemy import CheckConstraint, UniqueConstraint

from event_ticketing_api.models.event import Event


def test_event_has_required_fields_and_timezone_aware_start() -> None:
    columns = Event.__table__.c

    assert {"id", "event_code", "name", "venue", "category"} <= set(
        columns.keys()
    )
    assert "starts_at" in columns
    assert columns.starts_at.type.timezone is True
    assert columns.ticket_price.type.precision == 10
    assert columns.ticket_price.type.scale == 2
    assert {"capacity", "available_seats", "created_at"} <= set(columns.keys())


def test_event_code_is_unique() -> None:
    unique_constraints = {
        constraint.name
        for constraint in Event.__table__.constraints
        if isinstance(constraint, UniqueConstraint)
    }

    assert "uq_events_event_code" in unique_constraints


def test_event_seat_and_price_invariants_are_database_constraints() -> None:
    checks = {
        constraint.name: str(constraint.sqltext)
        for constraint in Event.__table__.constraints
        if isinstance(constraint, CheckConstraint)
    }

    assert "ck_events_ticket_price_non_negative" in checks
    assert "ck_events_capacity_non_negative" in checks
    assert "ck_events_available_seats_non_negative" in checks
    assert "ck_events_available_le_capacity" in checks
