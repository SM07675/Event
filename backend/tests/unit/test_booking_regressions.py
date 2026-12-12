"""SQLite rollback and boundary regressions for confirmed bookings."""

import sqlite3
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, Booking, Event
from app.schemas import BookingRequest, EventCreateRequest, RegistrationRequest
from app.services import bookings
from app.services.events import create_event
from app.services.registration import register_user


pytestmark = pytest.mark.integration


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


def customer_id(database):
    return register_user(database, RegistrationRequest(
        email="booking-regression@example.com", password="BookingRegression!2026",
    )).id


def seed(database, *, price="19.99", seats=5, starts=None):
    return create_event(database, EventCreateRequest(
        event_code="REGRESSION", name="Concert", venue="Hall", category="Music",
        date_time=starts or datetime.now(timezone.utc) + timedelta(days=1),
        ticket_price=price, available_seats=seats,
    ))


def test_failed_booking_insert_rolls_back_deduction_and_booking_row(database):
    event = seed(database)
    user_id = customer_id(database)
    with database.engine.begin() as connection:
        # FAIL preserves changes already made in this transaction until rollback.
        connection.exec_driver_sql("""
            CREATE TRIGGER reject_booking AFTER INSERT ON bookings
            BEGIN SELECT RAISE(FAIL, 'test booking rejection'); END
        """)

    request = BookingRequest(tickets=2)
    with pytest.raises(IntegrityError) as failure:
        bookings.book_tickets(database, user_id, event.id, request)
    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER

    with database.session() as session:
        assert session.get(Event, event.id).available_seats == 5
        assert session.scalars(select(Booking.id)).all() == []
    with database.engine.begin() as connection:
        connection.exec_driver_sql("DROP TRIGGER reject_booking")

    confirmed = bookings.book_tickets(database, user_id, event.id, request)
    with database.session() as session:
        assert session.get(Event, event.id).available_seats == 3
        assert session.scalars(select(Booking.id)).all() == [confirmed.id]


@pytest.mark.parametrize(("price", "unit_cents", "count"), [
    ("0.00", 0, 1), ("9999999999.99", 999999999999, 2**63 - 1),
], ids=["free-event", "maximum-price-and-count"])
def test_booking_total_preserves_exact_cents_at_supported_boundaries(database, price, unit_cents, count):
    event = seed(database, price=price, seats=count)
    result = bookings.book_tickets(database, customer_id(database), event.id, BookingRequest(tickets=count))
    whole, cents = divmod(unit_cents * count, 100)
    expected = f"{whole}.{cents:02d}"

    assert result.total_price == Decimal(expected)
    with database.session() as session:
        assert session.get(Booking, result.id).total_price == expected
        assert session.get(Event, event.id).available_seats == 0


def test_event_cannot_be_booked_at_its_exact_start_time(database, monkeypatch):
    starts = datetime(2030, 6, 20, 12, 0, 0, 123456, tzinfo=timezone.utc)
    event = seed(database, starts=starts)
    user_id = customer_id(database)

    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return starts.astimezone(tz) if tz is not None else starts.replace(tzinfo=None)

    monkeypatch.setattr(bookings, "datetime", FrozenDateTime)
    with pytest.raises(bookings.EventUnavailableError):
        bookings.book_tickets(database, user_id, event.id, BookingRequest(tickets=1))

    with database.session() as session:
        assert session.get(Event, event.id).available_seats == 5
        assert session.scalars(select(Booking.id)).all() == []
