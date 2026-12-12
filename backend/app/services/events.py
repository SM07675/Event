"""Event persistence and upcoming event queries."""

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timezone

from sqlalchemy import Select, delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import Database
from app.event_constraints import MAX_AVAILABLE_SEATS
from app.models import Event
from app.schemas import AddSeatsRequest, EventCreateRequest, EventResponse, EventSearchFilters


class DuplicateEventCodeError(Exception):
    """The event code is already in use."""


class EventNotFoundError(Exception):
    """No event exists with the requested ID."""


class SeatLimitError(Exception):
    """Adding the requested seats would exceed SQLite integer capacity."""


class EventHasBookingsError(Exception):
    """The event has existing bookings and cannot be deleted."""


@contextmanager
def _event_write_session(database: Database) -> Iterator[Session]:
    """Translate unique-code failures after the write transaction rolls back."""
    try:
        with database.session() as session:
            yield session
    except IntegrityError as exc:
        if getattr(exc.orig, "sqlite_errorcode", None) == sqlite3.SQLITE_CONSTRAINT_UNIQUE:
            raise DuplicateEventCodeError from exc
        raise


def create_event(database: Database, request: EventCreateRequest) -> EventResponse:
    """Insert and return a validated snapshot only after the transaction commits."""
    with _event_write_session(database) as session:
        event = Event(**request.model_dump())
        session.add(event)
        session.flush()
        return EventResponse.model_validate(event)


def update_event(database: Database, event_id: int, request: EventCreateRequest) -> EventResponse:
    """Replace writable event fields in a single transactional update."""
    statement = update(Event).where(Event.id == event_id).values(**request.model_dump()).returning(Event)
    with _event_write_session(database) as session:
        event = session.scalars(statement).one_or_none()
        if event is None:
            raise EventNotFoundError
        return EventResponse.model_validate(event)


def add_event_seats(database: Database, event_id: int, request: AddSeatsRequest) -> EventResponse:
    """Atomically increase an event's available seats in a single transactional update."""
    statement = (
        update(Event)
        .where(Event.id == event_id, Event.available_seats <= MAX_AVAILABLE_SEATS - request.seats)
        .values(available_seats=Event.available_seats + request.seats)
        .returning(Event)
    )
    with database.session() as session:
        event = session.scalars(statement).one_or_none()
        if event is None:
            if session.get(Event, event_id) is not None:
                raise SeatLimitError
            raise EventNotFoundError
        return EventResponse.model_validate(event)


def delete_event(database: Database, event_id: int) -> None:
    """Delete the event atomically or raise if it is missing or has bookings."""
    statement = delete(Event).where(Event.id == event_id).returning(Event.id)
    try:
        with database.session() as session:
            if session.scalars(statement).one_or_none() is None:
                raise EventNotFoundError
    except IntegrityError as exc:
        if getattr(exc.orig, "sqlite_errorcode", None) == sqlite3.SQLITE_CONSTRAINT_FOREIGNKEY:
            raise EventHasBookingsError from exc
        raise


def _upcoming_events_statement() -> Select[tuple[Event]]:
    # SQLite stores UTC without an offset. Compare against the same representation.
    cutoff = datetime.now(timezone.utc).replace(tzinfo=None)
    return select(Event).where(Event.date_time > cutoff).order_by(Event.date_time, Event.id)


def _event_responses(database: Database, statement: Select[tuple[Event]]) -> list[EventResponse]:
    with database.session() as session:
        return [EventResponse.model_validate(event) for event in session.scalars(statement)]


def list_upcoming_events(database: Database) -> list[EventResponse]:
    """Return events that have not started, regardless of seat availability."""
    return _event_responses(database, _upcoming_events_statement())


def search_events(database: Database, filters: EventSearchFilters) -> list[EventResponse]:
    """Apply all supplied filters in SQLite, without excluding sold-out events."""
    statement = _upcoming_events_statement()

    for column, value in ((Event.name, filters.name), (Event.venue, filters.venue), (Event.category, filters.category)):
        if value is not None:
            statement = statement.where(column.icontains(value, autoescape=True))

    if filters.start_date is not None:
        statement = statement.where(Event.date_time >= filters.start_date.replace(tzinfo=None))
    if filters.end_date is not None:
        statement = statement.where(Event.date_time <= filters.end_date.replace(tzinfo=None))
    if filters.min_price is not None:
        statement = statement.where(Event.ticket_price >= filters.min_price)
    if filters.max_price is not None:
        statement = statement.where(Event.ticket_price <= filters.max_price)

    return _event_responses(database, statement)
