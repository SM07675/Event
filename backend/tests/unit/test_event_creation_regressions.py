"""Regression coverage for the event creation GREEN contracts and database invariants."""

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from decimal import Decimal
from threading import Barrier

import pytest
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, Event
from app.schemas import EventCreateRequest
from app.services.events import DuplicateEventCodeError, create_event


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


def event_request(**changes):
    payload = {
        "event_code": "REGRESSION-001",
        "name": "Engineering Conference",
        "venue": "Convention Centre",
        "category": "Technology",
        "date_time": "2030-06-20T14:30:00+05:30",
        "ticket_price": "125.75",
        "available_seats": 50,
    }
    return EventCreateRequest(**{**payload, **changes})


@pytest.mark.integration
def test_unexpected_database_constraint_failure_propagates_and_rolls_back(database):
    # A real SQLite trigger failure is distinct from the event code UNIQUE constraint.
    with database.engine.begin() as connection:
        connection.exec_driver_sql("""
            CREATE TRIGGER reject_test_event BEFORE INSERT ON events
            WHEN NEW.event_code = 'BLOCKED'
            BEGIN
                SELECT RAISE(ABORT, 'test constraint failure');
            END
        """)

    with pytest.raises(IntegrityError) as failure:
        create_event(database, event_request(event_code="BLOCKED"))

    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER
    with database.session() as session:
        assert session.scalars(select(Event)).all() == []

    event = create_event(database, event_request())
    with database.session() as session:
        assert session.scalars(select(Event.id)).all() == [event.id]


@pytest.mark.integration
def test_concurrent_duplicate_creation_commits_exactly_one_event(database):
    start = Barrier(2, timeout=10)

    def attempt():
        request = event_request()
        start.wait()
        try:
            return create_event(database, request)
        except DuplicateEventCodeError:
            return None

    with ThreadPoolExecutor(max_workers=2) as executor:
        attempts = [executor.submit(attempt) for _ in range(2)]
        results = [attempt.result(timeout=15) for attempt in attempts]

    created, = [result for result in results if result is not None]
    assert results.count(None) == 1
    with database.session() as session:
        stored, = session.scalars(select(Event)).all()
        assert stored.id == created.id
        assert stored.event_code == created.event_code


@pytest.mark.integration
@pytest.mark.parametrize("changes", [{"ticket_price": Decimal("-0.01")}, {"available_seats": -1}], ids=["price", "seats"])
def test_database_rejects_negative_values_even_when_schema_is_bypassed(database, changes):
    event = Event(**{**event_request().model_dump(), **changes})
    with pytest.raises(IntegrityError) as failure:
        with database.session() as session:
            session.add(event)
            session.flush()

    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_CHECK
    with database.session() as session:
        assert session.scalars(select(Event)).all() == []


@pytest.mark.integration
@pytest.mark.parametrize("price", ["0.01", "9999999999.99"], ids=["one-cent", "maximum-price"])
def test_ticket_price_keeps_cent_precision_through_storage(database, price):
    event = create_event(database, event_request(ticket_price=price))
    with database.session() as session:
        assert session.scalar(select(Event.ticket_price)) == Decimal(price)
    assert event.ticket_price == Decimal(price)


@pytest.mark.unit
@pytest.mark.parametrize(("field", "value"), [
    ("ticket_price", "1.001"), ("ticket_price", "10000000000.00"),
    ("available_seats", 2**63), ("available_seats", "50"),
    ("date_time", "2030-06-20"), ("date_time", 1900000000),
], ids=["sub-cent", "price-overflow", "seat-overflow", "string-seats", "date-only", "numeric-timestamp"])
def test_event_schema_rejects_values_outside_existing_contract(field, value):
    with pytest.raises(ValidationError) as failure:
        event_request(**{field: value})
    assert failure.value.errors()[0]["loc"] == (field,)


@pytest.mark.integration
@pytest.mark.parametrize("value", ["2030-06-20T14:30:00+05:30", "2030-06-20T09:00:00"], ids=["offset", "offset-free"])
def test_event_date_time_is_normalized_to_utc_before_persistence(database, value):
    event = create_event(database, event_request(date_time=value))
    expected = datetime(2030, 6, 20, 9, tzinfo=timezone.utc)
    assert event.date_time == expected
    with database.session() as session:
        assert session.scalar(select(Event.date_time)).replace(tzinfo=timezone.utc) == expected


@pytest.mark.integration
def test_maximum_sqlite_integer_seat_count_is_persisted(database):
    maximum = 2**63 - 1
    event = create_event(database, event_request(available_seats=maximum))
    assert event.available_seats == maximum
    with database.session() as session:
        assert session.scalar(select(Event.available_seats)) == maximum
