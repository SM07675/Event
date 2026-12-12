"""Regression checks for atomic seat additions, rollback, and sold-out re-booking."""

import sqlite3
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import event, select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, Booking, Event
from app.schemas import AddSeatsRequest, BookingResponse, EventCreateRequest, EventResponse, RegistrationRequest
from app.services.events import add_event_seats, create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
PASSWORD = "SeatRegressionTest!2026"


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


def seed_event(database, *, seats=10, price="19.99"):
    return create_event(
        database,
        EventCreateRequest(
            event_code="SEAT-REG",
            name="Concert",
            venue="Main Hall",
            category="Music",
            date_time=datetime.now(timezone.utc) + timedelta(days=2),
            ticket_price=price,
            available_seats=seats,
        ),
    )


def persisted_event(database, event_id):
    with database.session() as session:
        return EventResponse.model_validate(session.get(Event, event_id))


def test_adding_seats_to_sold_out_event_makes_tickets_bookable_again(api_client):
    database = api_client.app.state.database
    sold_out = seed_event(database, seats=0, price="45.00")
    admin = provision_admin(database, RegistrationRequest(email="reg-admin@example.com", password=PASSWORD))
    buyer = register_user(database, RegistrationRequest(email="reg-buyer@example.com", password=PASSWORD))
    settings = JWTSettings.from_environment()
    admin_headers = {"Authorization": f"Bearer {create_access_token(admin.id, settings)}"}
    buyer_headers = {"Authorization": f"Bearer {create_access_token(buyer.id, settings)}"}

    before_add = api_client.post(f"/api/events/{sold_out.id}/book", json={"tickets": 1}, headers=buyer_headers)
    assert before_add.status_code == 409, before_add.text
    assert persisted_event(database, sold_out.id).available_seats == 0

    added = api_client.post(f"/api/events/{sold_out.id}/add-seats", json={"seats": 3}, headers=admin_headers)
    assert added.status_code == 200, added.text
    assert added.json()["available_seats"] == 3

    booked = api_client.post(f"/api/events/{sold_out.id}/book", json={"tickets": 2}, headers=buyer_headers)
    assert booked.status_code == 201, booked.text
    booking = BookingResponse.model_validate(booked.json())
    assert booking.tickets == 2
    assert booking.total_price == Decimal("90.00")
    assert persisted_event(database, sold_out.id).available_seats == 1
    with database.session() as session:
        assert len(session.scalars(select(Booking)).all()) == 1


def test_add_seats_executes_single_atomic_update_statement(database):
    original = seed_event(database, seats=4, price="9999999999.99")
    statements = []

    def record(_connection, _cursor, statement, _parameters, _context, _executemany):
        statements.append(statement)

    event.listen(database.engine, "before_cursor_execute", record)
    try:
        updated = add_event_seats(database, original.id, AddSeatsRequest(seats=6))
    finally:
        event.remove(database.engine, "before_cursor_execute", record)

    statement, = statements
    assert statement.lstrip().upper().startswith("UPDATE ")
    assert updated == original.model_copy(update={"available_seats": 10})
    assert updated.ticket_price == Decimal("9999999999.99")
    assert persisted_event(database, original.id) == updated


def test_failed_add_seats_write_rolls_back_seat_increment(database):
    original = seed_event(database, seats=8)
    with database.engine.begin() as connection:
        # FAIL in an AFTER trigger leaves the UPDATE applied until transaction rollback.
        connection.exec_driver_sql("""
            CREATE TRIGGER reject_add_seats AFTER UPDATE OF available_seats ON events
            BEGIN SELECT RAISE(FAIL, 'test seat addition failure'); END
        """)

    with pytest.raises(IntegrityError) as failure:
        add_event_seats(database, original.id, AddSeatsRequest(seats=12))
    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER
    assert persisted_event(database, original.id) == original

    with database.engine.begin() as connection:
        connection.exec_driver_sql("DROP TRIGGER reject_add_seats")

    retried = add_event_seats(database, original.id, AddSeatsRequest(seats=12))
    assert retried == original.model_copy(update={"available_seats": 20})
    assert persisted_event(database, original.id) == retried
