"""Regression coverage for rollback after SQLite applies a deletion."""

import sqlite3

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, Event
from app.schemas import EventCreateRequest, EventResponse
from app.services.events import create_event, delete_event


@pytest.mark.integration
def test_failed_delete_restores_target_and_preserves_unrelated_record():
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        fields = dict(name="Concert", venue="Hall", category="Music", date_time="2030-06-20T12:00:00Z",
                      ticket_price="15.25", available_seats=5)
        target = create_event(database, EventCreateRequest(event_code="TARGET", **fields))
        survivor = create_event(database, EventCreateRequest(event_code="SURVIVOR", **fields))

        def snapshots():
            with database.session() as session:
                return {row.id: EventResponse.model_validate(row) for row in session.scalars(select(Event))}

        with database.engine.begin() as connection:
            # FAIL in an AFTER trigger leaves the deletion applied until rollback.
            connection.exec_driver_sql("""
                CREATE TRIGGER reject_test_delete AFTER DELETE ON events
                WHEN OLD.event_code = 'TARGET'
                BEGIN SELECT RAISE(FAIL, 'test deletion rejection'); END
            """)

        with pytest.raises(IntegrityError) as failure:
            delete_event(database, target.id)
        assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER
        assert snapshots() == {target.id: target, survivor.id: survivor}

        with database.engine.begin() as connection:
            connection.exec_driver_sql("DROP TRIGGER reject_test_delete")
        delete_event(database, target.id)
        assert snapshots() == {survivor.id: survivor}
    finally:
        database.dispose()
