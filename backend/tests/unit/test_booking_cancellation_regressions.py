"""SQLite rollback and boundary checks for cancelling a booking."""

import sqlite3
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, Booking, Event
from app.schemas import BookingRequest, BookingResponse, EventCreateRequest, RegistrationRequest
from app.services import bookings
from app.services.events import create_event
from app.services.registration import register_user


pytestmark = pytest.mark.integration


@pytest.fixture
def reservation():
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        user = register_user(database, RegistrationRequest(
            email="cancel-regression@example.com", password="CancelRegression!2026",
        ))
        event = create_event(database, EventCreateRequest(
            event_code="CANCEL-REG", name="Concert", venue="Hall", category="Music",
            date_time=datetime.now(timezone.utc) + timedelta(days=1), ticket_price="19.99", available_seats=10,
        ))
        booking = bookings.book_tickets(database, user.id, event.id, BookingRequest(tickets=3))
        yield database, booking
    finally:
        database.dispose()


def persisted(database, booking):
    with database.session() as session:
        return (BookingResponse.model_validate(session.get(Booking, booking.id)),
                session.get(Event, booking.event_id).available_seats)


def test_seat_write_failure_rolls_back_cancellation_and_restoration(reservation):
    database, booking = reservation
    with database.engine.begin() as connection:
        # FAIL leaves completed writes in the transaction until rollback.
        connection.exec_driver_sql("""
            CREATE TRIGGER reject_restoration AFTER UPDATE OF available_seats ON events
            BEGIN SELECT RAISE(FAIL, 'test restoration failure'); END
        """)

    with pytest.raises(IntegrityError) as failure:
        bookings.cancel_booking(database, booking.user_id, booking.id)
    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER
    assert persisted(database, booking) == (booking, 7)

    with database.engine.begin() as connection:
        connection.exec_driver_sql("DROP TRIGGER reject_restoration")
    cancelled = bookings.cancel_booking(database, booking.user_id, booking.id)
    assert cancelled == booking.model_copy(update={"status": "cancelled"})
    assert persisted(database, booking) == (cancelled, 10)


@pytest.mark.parametrize("microseconds", [-1, 0], ids=["just-before-start", "exact-start"])
def test_cancellation_start_boundary(reservation, monkeypatch, microseconds):
    database, booking = reservation
    start = datetime(2030, 6, 20, 12, 0, 0, 123456, tzinfo=timezone.utc)
    with database.session() as session:
        session.get(Event, booking.event_id).date_time = start.replace(tzinfo=None)
    current = start + timedelta(microseconds=microseconds)

    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return current.astimezone(tz) if tz is not None else current.replace(tzinfo=None)

    monkeypatch.setattr(bookings, "datetime", FrozenDateTime)
    if microseconds == 0:
        with pytest.raises(bookings.BookingCancellationConflict):
            bookings.cancel_booking(database, booking.user_id, booking.id)
        assert persisted(database, booking) == (booking, 7)
    else:
        cancelled = bookings.cancel_booking(database, booking.user_id, booking.id)
        assert cancelled == booking.model_copy(update={"status": "cancelled"})
        assert persisted(database, booking) == (cancelled, 10)


def test_seat_overflow_rejection_preserves_original_state(reservation):
    database, booking = reservation
    max_seats = 2**63 - 1
    with database.session() as session:
        session.get(Event, booking.event_id).available_seats = max_seats

    with pytest.raises(bookings.BookingCancellationConflict):
        bookings.cancel_booking(database, booking.user_id, booking.id)
    assert persisted(database, booking) == (booking, max_seats)
