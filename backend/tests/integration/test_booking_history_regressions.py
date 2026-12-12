"""Regression checks for booking-history scope, response, and query count."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import event

from app.models import Booking
from app.schemas import BookingRequest, EventCreateRequest, RegistrationRequest
from app.services.bookings import book_tickets, list_user_bookings
from app.services.events import create_event, update_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration


def register(database, email, *, admin=False):
    provision = provision_admin if admin else register_user
    return provision(database, RegistrationRequest(email=email, password="HistoryRegression!2026"))


def seed_event(database):
    payload = EventCreateRequest(event_code="HISTORY-REG", name="Concert", venue="Hall", category="Music",
                                 date_time=datetime.now(timezone.utc) + timedelta(days=1),
                                 ticket_price="19.99", available_seats=10)
    return create_event(database, payload), payload


@pytest.mark.parametrize("admin", [False, True], ids=["user", "admin"])
def test_history_ignores_other_account_selector_and_returns_nested_event(api_client, admin):
    database = api_client.app.state.database
    owner = register(database, "owner@example.com", admin=admin)
    other = register(database, "other@example.com")
    saved_event, payload = seed_event(database)
    own = book_tickets(database, owner.id, saved_event.id, BookingRequest(tickets=2))
    book_tickets(database, other.id, saved_event.id, BookingRequest(tickets=1))
    updated = update_event(database, saved_event.id, EventCreateRequest(**{
        **payload.model_dump(), "ticket_price": "30.10", "available_seats": 7,
    }))

    token = create_access_token(owner.id, JWTSettings.from_environment())
    response = api_client.get("/api/bookings/me", params={"user_id": other.id},
                              headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200, response.text
    item, = response.json()
    assert item == {**own.model_dump(mode="json"), "event": updated.model_dump(mode="json")}
    assert Decimal(item["total_price"]) == Decimal("39.98")
    assert Decimal(item["event"]["ticket_price"]) == Decimal("30.10")


def test_history_loads_owned_rows_and_events_with_one_select_and_stable_ties(api_client):
    database = api_client.app.state.database
    owner = register(database, "owner@example.com")
    other = register(database, "other@example.com")
    saved_event, _ = seed_event(database)
    first = book_tickets(database, owner.id, saved_event.id, BookingRequest(tickets=1))
    second = book_tickets(database, owner.id, saved_event.id, BookingRequest(tickets=2))
    book_tickets(database, other.id, saved_event.id, BookingRequest(tickets=1))
    tied = datetime(2030, 6, 20, 12, 0, 0, 123456)
    with database.session() as session:
        session.get(Booking, first.id).booked_at = tied
        session.get(Booking, second.id).booked_at = tied

    statements = []

    def record(_connection, _cursor, statement, parameters, _context, _executemany):
        statements.append((statement, parameters))

    event.listen(database.engine, "before_cursor_execute", record)
    try:
        results = list_user_bookings(database, owner.id)
    finally:
        event.remove(database.engine, "before_cursor_execute", record)

    assert [item.id for item in results] == [second.id, first.id]
    assert all(item.booked_at == tied.replace(tzinfo=timezone.utc) for item in results)
    assert all(item.event.id == saved_event.id for item in results)
    (statement, parameters), = statements
    sql = " ".join(statement.upper().split())
    assert sql.startswith("SELECT ") and "JOIN EVENTS" in sql and "WHERE BOOKINGS.USER_ID = ?" in sql
    assert parameters == (owner.id,)
