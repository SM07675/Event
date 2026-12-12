"""Regression tests for update rollback and SQLite precision."""

import sqlite3
from decimal import Decimal

import pytest
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, Event
from app.schemas import EventCreateRequest, EventResponse
from app.services.events import create_event, update_event


pytestmark = pytest.mark.integration


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


def payload(**changes):
    fields = dict(event_code="ROLLBACK-TEST", name="Original", venue="Hall", category="Music",
                  date_time="2030-06-20T12:00:00Z", ticket_price="100.25", available_seats=12)
    return EventCreateRequest(**{**fields, **changes})


def persisted(database, event_id):
    with database.session() as session:
        return EventResponse.model_validate(session.get(Event, event_id))


def test_nonunique_integrity_error_rolls_back_an_already_applied_update(database):
    original = create_event(database, payload())
    with database.engine.begin() as connection:
        # FAIL in an AFTER trigger leaves the statement's changes in the transaction.
        connection.exec_driver_sql("""
            CREATE TRIGGER reject_test_update AFTER UPDATE ON events
            WHEN NEW.name = 'Blocked'
            BEGIN SELECT RAISE(FAIL, 'test update rejection'); END
        """)

    with pytest.raises(IntegrityError) as failure:
        update_event(database, original.id, payload(name="Blocked", ticket_price="225.51", available_seats=0))

    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER
    assert persisted(database, original.id) == original
    updated = update_event(database, original.id, payload(name="Allowed"))
    assert persisted(database, original.id) == updated


def test_update_preserves_maximum_price_precision_in_one_statement(database):
    original = create_event(database, payload())
    statements = []

    def record(_connection, _cursor, statement, _parameters, _context, _executemany):
        statements.append(statement)

    event.listen(database.engine, "before_cursor_execute", record)
    try:
        updated = update_event(database, original.id, payload(ticket_price="9999999999.99"))
    finally:
        event.remove(database.engine, "before_cursor_execute", record)

    statement, = statements
    assert statement.lstrip().upper().startswith("UPDATE ")
    assert updated.id == original.id and updated.event_code == original.event_code
    assert updated.ticket_price == Decimal("9999999999.99")
    assert persisted(database, original.id) == updated
