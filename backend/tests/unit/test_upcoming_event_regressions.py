"""Deterministic regression checks for the existing upcoming-event query."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import event, update

from app.database import Database
from app.models import Base, Event
from app.schemas import EventCreateRequest
from app.services import events as event_service


pytestmark = pytest.mark.integration
NOW = datetime(2030, 6, 20, 0, 0, 0, 500000, tzinfo=timezone.utc)


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch):
    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return NOW.astimezone(tz) if tz is not None else NOW.replace(tzinfo=None)

    monkeypatch.setattr(event_service, "datetime", FrozenDateTime)


def seed(database, code, instant, seats=50):
    return event_service.create_event(database, EventCreateRequest(
        event_code=code, name=f"Event {code}", venue="City Hall", category="Music",
        date_time=instant, ticket_price=Decimal("125.75"), available_seats=seats,
    ))


def test_listing_excludes_exact_start_and_retains_next_microsecond(database):
    seed(database, "BEFORE", NOW - timedelta(microseconds=1))
    seed(database, "AT-CUTOFF", NOW)
    expected = seed(database, "AFTER", NOW + timedelta(microseconds=1), seats=0)

    assert event_service.list_upcoming_events(database) == [expected]


def test_timezone_offsets_are_compared_as_instants_across_calendar_days(database):
    # The first event's local date is June 20 but its UTC instant is June 19;
    # the second event's local date is yesterday but its UTC instant is future.
    seed(database, "OFFSET-PAST", "2030-06-20T05:29:59+05:30")
    expected = seed(database, "OFFSET-FUTURE", "2030-06-19T19:00:01-05:00")

    actual, = event_service.list_upcoming_events(database)
    assert actual == expected
    assert actual.date_time == datetime(2030, 6, 20, 0, 0, 1, tzinfo=timezone.utc)


def test_listing_uses_one_database_select_with_a_date_range_predicate(database):
    seed(database, "PAST", NOW - timedelta(days=1))
    seed(database, "FUTURE", NOW + timedelta(days=1))
    statements = []

    def record_statement(_conn, _cursor, statement, _parameters, _context, _executemany):
        statements.append(statement)

    event.listen(database.engine, "before_cursor_execute", record_statement)
    try:
        result = event_service.list_upcoming_events(database)
    finally:
        event.remove(database.engine, "before_cursor_execute", record_statement)

    assert len(result) == 1 and result[0].event_code == "FUTURE"
    # The query filters in SQLite rather than loading all events into Python,
    # and creating the response snapshots causes no extra per-event queries.
    assert len(statements) == 1
    sql = " ".join(statements[0].split()).upper()
    assert sql.startswith("SELECT ") and "WHERE EVENTS.DATE_TIME >" in sql


def test_listing_reloads_current_seat_availability_without_mutating_previous_response(database):
    expected = seed(database, "SEAT-SNAPSHOT", NOW + timedelta(hours=1), seats=3)
    first, = event_service.list_upcoming_events(database)
    assert first == expected

    with database.session() as session:
        session.execute(update(Event).where(Event.id == expected.id).values(available_seats=0))

    second, = event_service.list_upcoming_events(database)
    assert second.id == first.id
    assert first.available_seats == 3 and second.available_seats == 0
    assert second.ticket_price == first.ticket_price
