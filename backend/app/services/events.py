"""Transactional event creation."""

import sqlite3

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
