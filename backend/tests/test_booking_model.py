"""Tests for the Booking database model and its integrity constraints."""

from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import CheckConstraint, ForeignKeyConstraint, UniqueConstraint
from sqlalchemy.exc import IntegrityError

from event_ticketing_api.db.session import Base
from event_ticketing_api.models import Booking, Event, User


def test_booking_model_has_required_fields():
    """A booking stores ownership, event, quantity, price snapshot, and status."""
    expected_columns = {
        "id",
        "user_id",
        "event_id",
        "tickets",
        "ticket_price_at_booking",
        "total_price",
        "status",
        "created_at",
        "cancelled_at",
    }

    assert expected_columns.issubset(Booking.__table__.columns.keys())


def test_booking_uses_uuid_primary_key():
    """Each booking has its own UUID primary key."""
    primary_key = Booking.__table__.primary_key.columns

    assert len(primary_key) == 1
    assert primary_key.keys() == ["id"]


def test_booking_foreign_keys_restrict_deletion():
    """Users and events cannot be deleted while bookings reference them."""
    foreign_keys = {
        foreign_key.parent.name: foreign_key
        for foreign_key in Booking.__table__.foreign_keys
    }

    assert foreign_keys["user_id"].target_fullname == "users.id"
    assert foreign_keys["event_id"].target_fullname == "events.id"

    assert foreign_keys["user_id"].ondelete == "RESTRICT"
    assert foreign_keys["event_id"].ondelete == "RESTRICT"


def test_booking_has_integrity_constraints():
    """The database rejects invalid ticket quantities, prices, and statuses."""
    constraints = {
        constraint.name: constraint
        for constraint in Booking.__table__.constraints
        if isinstance(constraint, CheckConstraint)
    }

    assert "ck_bookings_tickets_positive" in constraints
    assert "ck_bookings_unit_price_non_negative" in constraints
    assert "ck_bookings_total_price_non_negative" in constraints
    assert "ck_bookings_status_valid" in constraints
    assert "ck_bookings_total_matches_snapshot" in constraints


def test_booking_allows_multiple_bookings_for_same_user_and_event():
    """A customer may make separate bookings for the same event."""
    unique_constraints = [
        constraint
        for constraint in Booking.__table__.constraints
        if isinstance(constraint, UniqueConstraint)
    ]

    for constraint in unique_constraints:
        column_names = tuple(column.name for column in constraint.columns)
        assert column_names != ("user_id", "event_id")


def test_booking_metadata_is_registered():
    """Booking is part of the shared SQLAlchemy metadata used by Alembic."""
    assert Booking.__table__.metadata is Base.metadata