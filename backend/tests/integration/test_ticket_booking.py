"""Phase 13 acceptance tests for authenticated ticket reservations."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from threading import Barrier

import pytest
from sqlalchemy import MetaData, Table, inspect, select

from app.models import Event
from app.schemas import EventCreateRequest, RegistrationRequest
from app.services.events import create_event, update_event
from app.services.registration import register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
EVENTS_URL = "/api/events"


@pytest.fixture
def database(api_client):
    return api_client.app.state.database


@pytest.fixture
def attendee(database):
    def create(email):
        account = register_user(database, RegistrationRequest(email=email, password="TicketBookingTest!2026"))
        token = create_access_token(account.id, JWTSettings.from_environment())
        return account, {"Authorization": f"Bearer {token}"}
    return create


def event_details(**changes):
    fields = dict(event_code="BOOKABLE", name="Concert", venue="Hall", category="Music",
                  date_time=datetime.now(timezone.utc) + timedelta(days=3), ticket_price="19.99", available_seats=5)
    return EventCreateRequest(**{**fields, **changes})


def bookings(database):
    # During RED the schema may not exist yet. The response assertions still
    # require a real booking and the success cases check the persisted rows.
    with database.session() as session:
        connection = session.connection()
        if not inspect(connection).has_table("bookings"):
            return []
        table = Table("bookings", MetaData(), autoload_with=connection)
        return session.execute(select(table)).mappings().all()


def seat_counts(database):
    with database.session() as session:
        return dict(session.execute(select(Event.id, Event.available_seats)).tuples().all())


def book(api_client, event_id, payload, headers):
    return api_client.post(f"{EVENTS_URL}/{event_id}/book", json=payload, headers=headers)


def as_utc(value):
    timestamp = datetime.fromisoformat(value) if isinstance(value, str) else value
    return timestamp.replace(tzinfo=timestamp.tzinfo or timezone.utc).astimezone(timezone.utc)


def assert_booking(record, user_id, event_id, tickets, total):
    assert type(record["id"]) is int and record["id"] > 0
    assert (record["user_id"], record["event_id"], record["tickets"]) == (user_id, event_id, tickets)
    assert Decimal(str(record["total_price"])) == Decimal(total)
    assert record["status"] == "confirmed"


def test_booking_operation_is_documented_in_openapi():
    from app.main import app

    assert any(path.startswith(f"{EVENTS_URL}/{{") and path.endswith("}/book") and "post" in operations
               for path, operations in app.openapi()["paths"].items()), "POST /api/events/:id/book is not implemented"


def test_booking_deducts_seats_and_persists_confirmed_price_and_timestamp(api_client, database, attendee):
    event = create_event(database, event_details())
    other = create_event(database, event_details(event_code="OTHER"))
    user, headers = attendee("buyer@example.com")
    before = datetime.now(timezone.utc)
    response = book(api_client, event.id, {"tickets": 3}, headers)
    after = datetime.now(timezone.utc)

    assert response.status_code == 201, response.text
    assert seat_counts(database) == {event.id: 2, other.id: 5}
    stored, = bookings(database)
    body = response.json()
    for record in (body, stored):
        assert_booking(record, user.id, event.id, 3, "59.97")
        assert before <= as_utc(record["booked_at"]) <= after
    assert body["id"] == stored["id"]
    assert as_utc(body["booked_at"]) == as_utc(stored["booked_at"])


def test_booking_keeps_original_total_when_event_price_changes(api_client, database, attendee):
    details = event_details()
    event = create_event(database, details)
    user, headers = attendee("buyer@example.com")
    first = book(api_client, event.id, {"tickets": 2}, headers)
    assert first.status_code == 201, first.text

    update_event(database, event.id, EventCreateRequest(**{
        **details.model_dump(), "ticket_price": "30.10", "available_seats": 3,
    }))
    second = book(api_client, event.id, {"tickets": 1}, headers)
    assert second.status_code == 201, second.text

    rows = {row["id"]: row for row in bookings(database)}
    assert len(rows) == 2
    assert_booking(rows[first.json()["id"]], user.id, event.id, 2, "39.98")
    assert_booking(rows[second.json()["id"]], user.id, event.id, 1, "30.10")
    assert seat_counts(database) == {event.id: 2}


@pytest.mark.parametrize("payload", [
    {"tickets": 0}, {"tickets": -1}, {"tickets": 1.5}, {"tickets": 2.0}, {"tickets": "2"},
    {"tickets": True}, {"tickets": None}, {"tickets": [2]}, {"tickets": 2**63}, {},
    {"tickets": 1, "user_id": 999, "total_price": "0", "status": "confirmed"},
], ids=["zero", "negative", "fractional", "float", "numeric-string", "boolean", "null", "array",
        "sqlite-overflow", "missing", "client-owned-booking-fields"])
def test_invalid_booking_leaves_no_side_effects(api_client, database, attendee, payload):
    event = create_event(database, event_details())
    _, headers = attendee("buyer@example.com")
    response = book(api_client, event.id, payload, headers)

    assert seat_counts(database) == {event.id: 5}
    assert bookings(database) == []
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("scenario", ["insufficient", "sold-out", "past", "missing"])
def test_unbookable_event_leaves_no_side_effects(api_client, database, attendee, scenario):
    seats = 0 if scenario == "sold-out" else 5
    details = event_details(available_seats=seats)
    if scenario == "past":
        details = event_details(date_time=datetime.now(timezone.utc) - timedelta(minutes=1))
    event = create_event(database, details)
    _, headers = attendee("buyer@example.com")
    event_id = event.id + 1 if scenario == "missing" else event.id
    response = book(api_client, event_id, {"tickets": 6 if scenario == "insufficient" else 1}, headers)

    assert seat_counts(database) == {event.id: seats}
    assert bookings(database) == []
    assert response.status_code == (404 if scenario == "missing" else 409), response.text
    if scenario == "missing":
        assert "event" in response.json()["detail"].lower(), response.text


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer invalid-token"}], ids=["missing", "invalid"])
def test_booking_requires_jwt_and_leaves_no_side_effects(api_client, database, headers):
    event = create_event(database, event_details())
    response = book(api_client, event.id, {"tickets": 1}, headers)

    assert seat_counts(database) == {event.id: 5}
    assert bookings(database) == []
    assert response.status_code == 401, response.text
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"


def test_concurrent_bookings_cannot_oversell_the_last_seat(api_client, database, attendee):
    event = create_event(database, event_details(available_seats=1))
    users = [attendee("first@example.com"), attendee("second@example.com")]
    start = Barrier(2, timeout=10)

    def attempt(user_and_headers):
        account, headers = user_and_headers
        start.wait()
        return account.id, book(api_client, event.id, {"tickets": 1}, headers)

    with ThreadPoolExecutor(max_workers=2) as executor:
        attempts = [executor.submit(attempt, user) for user in users]
        results = [attempt.result(timeout=20) for attempt in attempts]

    assert sorted(response.status_code for _, response in results) == [201, 409]
    winner_id, success = next((uid, response) for uid, response in results if response.status_code == 201)
    stored, = bookings(database)
    assert_booking(stored, winner_id, event.id, 1, "19.99")
    assert stored["id"] == success.json()["id"]
    assert seat_counts(database) == {event.id: 0}
