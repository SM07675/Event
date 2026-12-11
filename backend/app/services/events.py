"""Event persistence and upcoming event queries."""

import sqlite3
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Event
from app.schemas import EventCreateRequest, EventResponse


class DuplicateEventCodeError(Exception):
    """The event code is already in use."""


def create_event(database: Database, request: EventCreateRequest) -> EventResponse:
    """Insert and return a validated snapshot only after the transaction commits."""
    try:
        with database.session() as session:
            event = Event(**request.model_dump())
            session.add(event)
            session.flush()
            return EventResponse.model_validate(event)
    except IntegrityError as exc:
        if getattr(exc.orig, "sqlite_errorcode", None) == sqlite3.SQLITE_CONSTRAINT_UNIQUE:
            raise DuplicateEventCodeError from exc
        raise


def list_upcoming_events(database: Database) -> list[EventResponse]:
    """Return events that have not started, regardless of seat availability."""
    # SQLite stores UTC without an offset. Compare against the same representation.
    cutoff = datetime.now(timezone.utc).replace(tzinfo=None)
    with database.session() as session:
        events = session.scalars(select(Event).where(Event.date_time > cutoff))
        return [EventResponse.model_validate(event) for event in events]
