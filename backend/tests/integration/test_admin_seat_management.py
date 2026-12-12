"""Phase 16 RED acceptance tests for administrator seat management."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from threading import Barrier

import jwt
import pytest
from sqlalchemy import select

from app.database import Database
from app.models import Booking, Event
from app.schemas import BookingRequest, BookingResponse, EventCreateRequest, EventResponse, RegistrationRequest
from app.services.bookings import book_tickets, cancel_booking
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
EVENTS_URL = "/api/events"
PASSWORD = "SeatManagementTest!2026"


@pytest.fixture
def database(api_client):
    return api_client.app.state.database


@pytest.fixture
def account(database):
    def create(email, *, admin=False):
        provision = provision_admin if admin else register_user
        user = provision(database, RegistrationRequest(email=email, password=PASSWORD))
        token = create_access_token(user.id, JWTSettings.from_environment())
        return user, {"Authorization": f"Bearer {token}"}
    return create


def event_details(**changes):
    fields = dict(
        event_code="SEATS-001",
        name="Concert",
        venue="Main Hall",
        category="Music",
        date_time=datetime.now(timezone.utc) + timedelta(days=5),
        ticket_price="24.50",
        available_seats=10,
    )
    return EventCreateRequest(**{**fields, **changes})


def add_seats(api_client, event_id, payload, headers):
    return api_client.post(f"{EVENTS_URL}/{event_id}/add-seats", json=payload, headers=headers)


def seat_counts(database):
    with database.session() as session:
        return dict(session.execute(select(Event.id, Event.available_seats)).tuples().all())


def event_snapshots(database):
    with database.session() as session:
        return {row.id: EventResponse.model_validate(row) for row in session.scalars(select(Event))}


def bookings_snapshot(database):
    with database.session() as session:
        return {row.id: BookingResponse.model_validate(row) for row in session.scalars(select(Booking))}


def assert_event_not_found(response):
    assert response.status_code == 404, response.text
    assert "event" in response.json()["detail"].lower(), response.text


def test_add_seats_operation_is_documented_in_openapi():
    from app.main import app

    assert any(
        path.startswith(f"{EVENTS_URL}/{{") and path.endswith("}/add-seats") and "post" in operations
        for path, operations in app.openapi()["paths"].items()
    ), "POST /api/events/:id/add-seats is not implemented"


def test_admin_adds_multiple_seats_and_persists_changes_in_sqlite(api_client, database, account):
    target = create_event(database, event_details(available_seats=10))
    other = create_event(database, event_details(event_code="SEATS-OTHER", available_seats=7))
    _, admin_headers = account("seat-admin@example.com", admin=True)

    response = add_seats(api_client, target.id, {"seats": 50}, admin_headers)

    assert response.status_code == 200, response.text
    expected = target.model_copy(update={"available_seats": 60})
    assert EventResponse.model_validate(response.json()) == expected

    # Verify committed persistence via an independent SQLite engine connection.
    fresh_db = Database()
    try:
        assert event_snapshots(fresh_db) == {target.id: expected, other.id: other}
    finally:
        fresh_db.dispose()


def test_admin_adds_exactly_one_seat(api_client, database, account):
    target = create_event(database, event_details(available_seats=4))
    _, admin_headers = account("seat-admin-one@example.com", admin=True)

    response = add_seats(api_client, target.id, {"seats": 1}, admin_headers)

    assert response.status_code == 200, response.text
    expected = target.model_copy(update={"available_seats": 5})
    assert EventResponse.model_validate(response.json()) == expected
    assert seat_counts(database) == {target.id: 5}


def test_admin_adds_seats_to_sold_out_event(api_client, database, account):
    target = create_event(database, event_details(available_seats=0))
    _, admin_headers = account("seat-admin-soldout@example.com", admin=True)

    response = add_seats(api_client, target.id, {"seats": 25}, admin_headers)

    assert response.status_code == 200, response.text
    expected = target.model_copy(update={"available_seats": 25})
    assert EventResponse.model_validate(response.json()) == expected
    assert seat_counts(database) == {target.id: 25}


def test_repeated_seat_additions_accumulate_correctly(api_client, database, account):
    target = create_event(database, event_details(available_seats=5))
    _, admin_headers = account("seat-admin-repeat@example.com", admin=True)

    first = add_seats(api_client, target.id, {"seats": 10}, admin_headers)
    assert first.status_code == 200, first.text
    assert first.json()["available_seats"] == 15

    second = add_seats(api_client, target.id, {"seats": 25}, admin_headers)
    assert second.status_code == 200, second.text
    assert second.json()["available_seats"] == 40
    assert seat_counts(database) == {target.id: 40}


def test_adding_seats_preserves_existing_bookings_and_total_prices(api_client, database, account):
    target = create_event(database, event_details(ticket_price="19.99", available_seats=10))
    user, _ = account("seat-buyer@example.com")
    _, admin_headers = account("seat-admin-bookings@example.com", admin=True)

    confirmed = book_tickets(database, user.id, target.id, BookingRequest(tickets=3))
    to_cancel = book_tickets(database, user.id, target.id, BookingRequest(tickets=2))
    cancelled = cancel_booking(database, user.id, to_cancel.id)
    before_bookings = bookings_snapshot(database)
    assert before_bookings == {confirmed.id: confirmed, cancelled.id: cancelled}

    response = add_seats(api_client, target.id, {"seats": 30}, admin_headers)

    assert response.status_code == 200, response.text
    assert response.json()["available_seats"] == 37
    assert seat_counts(database) == {target.id: 37}
    after_bookings = bookings_snapshot(database)
    assert after_bookings == before_bookings
    assert after_bookings[confirmed.id].total_price == Decimal("59.97")
    assert after_bookings[cancelled.id].total_price == Decimal("39.98")


@pytest.mark.parametrize(
    "payload",
    [
        {"seats": 0},
        {"seats": -1},
        {"seats": -50},
        {"seats": 1.5},
        {"seats": 2.0},
        {"seats": "10"},
        {"seats": "ten"},
        {"seats": True},
        {"seats": False},
        {"seats": None},
        {"seats": [5]},
        {},
        {"seats": 5, "available_seats": 999},
        {"seats": 2**63},
    ],
    ids=[
        "zero",
        "negative-one",
        "negative-many",
        "fractional",
        "whole-float",
        "numeric-string",
        "word-string",
        "boolean-true",
        "boolean-false",
        "null",
        "array",
        "missing-seats",
        "extra-field",
        "sqlite-overflow",
    ],
)
def test_invalid_seat_payload_is_rejected_without_changing_seats(api_client, database, account, payload):
    target = create_event(database, event_details(available_seats=12))
    _, admin_headers = account("seat-admin-invalid@example.com", admin=True)

    response = add_seats(api_client, target.id, payload, admin_headers)

    assert seat_counts(database) == {target.id: 12}
    assert response.status_code == 422, response.text


def test_nonexistent_event_id_returns_event_not_found_without_changing_seats(api_client, database, account):
    existing = create_event(database, event_details(available_seats=15))
    _, admin_headers = account("seat-admin-missing@example.com", admin=True)

    response = add_seats(api_client, existing.id + 1, {"seats": 20}, admin_headers)

    assert seat_counts(database) == {existing.id: 15}
    assert_event_not_found(response)


@pytest.mark.parametrize(
    "event_id",
    ["abc", "1.5", "0", "-1", str(2**63)],
    ids=["text", "fractional", "zero", "negative", "sqlite-overflow"],
)
def test_invalid_event_id_is_rejected_without_changing_seats(api_client, database, account, event_id):
    existing = create_event(database, event_details(available_seats=15))
    _, admin_headers = account("seat-admin-bad-id@example.com", admin=True)

    response = add_seats(api_client, event_id, {"seats": 10}, admin_headers)

    assert seat_counts(database) == {existing.id: 15}
    assert response.status_code == 422, response.text


@pytest.mark.parametrize(
    "extra_headers",
    [{}, {"X-Role": "admin", "X-Admin": "true"}],
    ids=["regular-user", "spoofed-role-headers"],
)
def test_regular_user_cannot_add_seats_and_leaves_count_unchanged(
    api_client, database, account, extra_headers
):
    target = create_event(database, event_details(available_seats=12))
    _, user_headers = account("seat-regular@example.com", admin=False)

    response = add_seats(api_client, target.id, {"seats": 10}, {**user_headers, **extra_headers})

    assert seat_counts(database) == {target.id: 12}
    assert response.status_code == 403, response.text
    assert response.json() == {"detail": "Insufficient permissions"}
    assert "www-authenticate" not in response.headers


@pytest.mark.parametrize("credential", ["missing", "invalid", "expired"])
def test_unauthenticated_invalid_and_expired_jwt_are_rejected(api_client, database, account, credential):
    target = create_event(database, event_details(available_seats=12))
    admin_user, _ = account("seat-admin-auth@example.com", admin=True)
    headers = {}
    if credential == "invalid":
        headers = {"Authorization": "Bearer invalid-token"}
    elif credential == "expired":
        settings = JWTSettings.from_environment()
        now = int(datetime.now(timezone.utc).timestamp())
        expired_token = jwt.encode(
            {"sub": str(admin_user.id), "iat": now - 120, "exp": now - 60},
            settings.secret_key,
            algorithm=settings.algorithm,
        )
        headers = {"Authorization": f"Bearer {expired_token}"}

    response = add_seats(api_client, target.id, {"seats": 10}, headers)

    assert seat_counts(database) == {target.id: 12}
    assert response.status_code == 401, response.text
    assert response.json() == {"detail": "Invalid or missing authentication token"}
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"


def test_concurrent_seat_additions_do_not_lose_updates(api_client, database, account):
    target = create_event(database, event_details(available_seats=10))
    _, admin_headers = account("seat-admin-concurrent@example.com", admin=True)
    increments = [5, 10, 15, 20]
    start = Barrier(len(increments), timeout=10)

    def attempt(amount):
        start.wait()
        return add_seats(api_client, target.id, {"seats": amount}, admin_headers)

    with ThreadPoolExecutor(max_workers=len(increments)) as executor:
        futures = [executor.submit(attempt, amount) for amount in increments]
        responses = [future.result(timeout=20) for future in futures]

    assert [response.status_code for response in responses] == [200] * len(increments)
    assert seat_counts(database) == {target.id: 10 + sum(increments)}


def test_concurrent_seat_additions_and_ticket_bookings_maintain_consistency(api_client, database, account):
    target = create_event(database, event_details(ticket_price="12.50", available_seats=5))
    _, admin_headers = account("seat-admin-mixed@example.com", admin=True)
    buyer_one, buyer_one_headers = account("seat-buyer-one@example.com")
    buyer_two, buyer_two_headers = account("seat-buyer-two@example.com")

    add_amounts = [10, 15]
    book_requests = [(buyer_one.id, buyer_one_headers, 2), (buyer_two.id, buyer_two_headers, 3)]
    start = Barrier(len(add_amounts) + len(book_requests), timeout=10)

    def run_add(amount):
        start.wait()
        return ("add", amount, add_seats(api_client, target.id, {"seats": amount}, admin_headers))

    def run_book(user_id, headers, tickets):
        start.wait()
        return ("book", (user_id, tickets), api_client.post(
            f"{EVENTS_URL}/{target.id}/book", json={"tickets": tickets}, headers=headers
        ))

    with ThreadPoolExecutor(max_workers=len(add_amounts) + len(book_requests)) as executor:
        futures = [executor.submit(run_add, amount) for amount in add_amounts] + [
            executor.submit(run_book, uid, hdrs, qty) for uid, hdrs, qty in book_requests
        ]
        results = [future.result(timeout=20) for future in futures]

    add_responses = [res for kind, _, res in results if kind == "add"]
    book_results = [(meta, res) for kind, meta, res in results if kind == "book"]

    assert [res.status_code for res in add_responses] == [200, 200]
    assert [res.status_code for _, res in book_results] == [201, 201]

    expected_seats = 5 + sum(add_amounts) - sum(qty for _, qty in [meta for meta, _ in book_results])
    assert seat_counts(database) == {target.id: expected_seats}

    saved_bookings = bookings_snapshot(database)
    assert len(saved_bookings) == len(book_results)
    for (uid, qty), res in book_results:
        saved = saved_bookings[res.json()["id"]]
        assert saved.user_id == uid
        assert saved.event_id == target.id
        assert saved.tickets == qty
        assert saved.status == "confirmed"
        assert saved.total_price == Decimal("12.50") * qty


def test_capacity_limit_is_inclusive_and_overflow_leaves_seats_unchanged(api_client, database, account):
    limit = 2**63 - 1
    target = create_event(database, event_details(available_seats=limit - 1))
    _, headers = account("limit@example.com", admin=True)

    assert add_seats(api_client, target.id, {"seats": 1}, headers).status_code == 200
    assert add_seats(api_client, target.id, {"seats": 1}, headers).status_code == 409
    assert seat_counts(database) == {target.id: limit}


@pytest.mark.parametrize("instant", ["0001-01-01T00:00:00+01:00", "9999-12-31T23:59:59-01:00"])
def test_unrepresentable_event_time_is_rejected_without_writes(api_client, database, account, instant):
    _, headers = account("dates@example.com", admin=True)
    payload = event_details().model_dump(mode="json")
    payload["date_time"] = instant

    assert api_client.post(EVENTS_URL, json=payload, headers=headers).status_code == 422
    assert event_snapshots(database) == {}
