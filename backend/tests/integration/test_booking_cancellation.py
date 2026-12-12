"""Phase 15 acceptance tests for owner-only cancellation and seat restoration."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import pytest
from sqlalchemy import select

from app.models import Booking, Event
from app.schemas import BookingRequest, BookingResponse, EventCreateRequest, RegistrationRequest
from app.services.bookings import book_tickets
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
BOOKINGS_URL = "/api/bookings"


@pytest.fixture
def database(api_client):
    return api_client.app.state.database


@pytest.fixture
def account(database):
    def create(email, *, admin=False):
        provision = provision_admin if admin else register_user
        user = provision(database, RegistrationRequest(email=email, password="CancelBookingTest!2026"))
        token = create_access_token(user.id, JWTSettings.from_environment())
        return user.id, {"Authorization": f"Bearer {token}"}
    return create


@pytest.fixture
def reserve(database):
    event = create_event(database, EventCreateRequest(
        event_code="CANCEL-TEST", name="Concert", venue="Hall", category="Music",
        date_time=datetime.now(timezone.utc) + timedelta(days=2), ticket_price="19.99", available_seats=10,
    ))

    def make_booking(user_id, tickets=3):
        return book_tickets(database, user_id, event.id, BookingRequest(tickets=tickets))
    return make_booking


def snapshots(database):
    with database.session() as session:
        seats = dict(session.execute(select(Event.id, Event.available_seats)).tuples().all())
        bookings = {row.id: BookingResponse.model_validate(row) for row in session.scalars(select(Booking))}
        return seats, bookings


def cancel(api_client, booking_id, headers):
    return api_client.post(f"{BOOKINGS_URL}/{booking_id}/cancel", headers=headers)


def assert_booking_not_found(response):
    assert response.status_code == 404, response.text
    assert "booking" in response.json()["detail"].lower(), response.text


def test_cancellation_operation_is_documented_in_openapi():
    from app.main import app

    assert any(path.startswith(f"{BOOKINGS_URL}/{{") and path.endswith("}/cancel") and "post" in operations
               for path, operations in app.openapi()["paths"].items()), "POST /api/bookings/:id/cancel is not implemented"


@pytest.mark.parametrize("admin", [False, True], ids=["user-owner", "admin-owner"])
def test_owner_cancels_and_restores_exact_seats_without_touching_other_booking(
    api_client, database, account, reserve, admin,
):
    owner_id, headers = account("owner@example.com", admin=admin)
    other_id, _ = account("other@example.com")
    target = reserve(owner_id, tickets=3)
    other = reserve(other_id, tickets=2)
    before_seats, _ = snapshots(database)

    response = cancel(api_client, target.id, headers)
    assert response.status_code == 200, response.text
    expected = target.model_copy(update={"status": "cancelled"})
    assert BookingResponse.model_validate(response.json()) == expected
    assert snapshots(database) == ({target.event_id: before_seats[target.event_id] + target.tickets},
                                   {target.id: expected, other.id: other})


@pytest.mark.parametrize("admin", [False, True], ids=["regular-nonowner", "admin-nonowner"])
def test_nonowner_cannot_cancel_or_discover_booking(api_client, database, account, reserve, admin):
    owner_id, _ = account("owner@example.com")
    _, headers = account("other@example.com", admin=admin)
    target = reserve(owner_id)
    before = snapshots(database)

    foreign = cancel(api_client, target.id, headers)
    missing = cancel(api_client, target.id + 1, headers)
    assert snapshots(database) == before
    assert_booking_not_found(foreign)
    assert_booking_not_found(missing)
    assert foreign.json() == missing.json()


def test_unknown_booking_id_does_not_change_existing_records(api_client, database, account, reserve):
    owner_id, headers = account("owner@example.com")
    target = reserve(owner_id)
    before = snapshots(database)
    response = cancel(api_client, target.id + 1, headers)
    assert snapshots(database) == before
    assert_booking_not_found(response)


def test_repeat_cancellation_does_not_restore_seats_twice(api_client, database, account, reserve):
    owner_id, headers = account("owner@example.com")
    target = reserve(owner_id)
    first = cancel(api_client, target.id, headers)
    assert first.status_code == 200, first.text
    saved = snapshots(database)
    assert saved == ({target.event_id: 10}, {target.id: target.model_copy(update={"status": "cancelled"})})

    second = cancel(api_client, target.id, headers)
    assert snapshots(database) == saved
    assert second.status_code == 409, second.text


def test_after_start_cancellation_keeps_booking_and_seats_unchanged(api_client, database, account, reserve):
    owner_id, headers = account("owner@example.com")
    target = reserve(owner_id)
    with database.session() as session:
        # The event was initially in the future, so its reservation is genuine.
        session.get(Event, target.event_id).date_time = datetime.now(timezone.utc) - timedelta(seconds=1)
    before = snapshots(database)

    response = cancel(api_client, target.id, headers)
    assert snapshots(database) == before
    assert response.status_code == 409, response.text


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer invalid-token"}], ids=["missing", "invalid"])
def test_cancellation_requires_authentication(api_client, database, account, reserve, headers):
    owner_id, _ = account("owner@example.com")
    target = reserve(owner_id)
    before = snapshots(database)

    response = cancel(api_client, target.id, headers)
    assert snapshots(database) == before
    assert response.status_code == 401, response.text
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"


def test_concurrent_cancellations_restore_seats_only_once(api_client, database, account, reserve):
    owner_id, headers = account("owner@example.com")
    target = reserve(owner_id, tickets=4)
    start = Barrier(2, timeout=10)

    def attempt():
        start.wait()
        return cancel(api_client, target.id, headers)

    with ThreadPoolExecutor(max_workers=2) as executor:
        attempts = [executor.submit(attempt) for _ in range(2)]
        responses = [request.result(timeout=20) for request in attempts]

    assert sorted(response.status_code for response in responses) == [200, 409]
    assert snapshots(database) == ({target.event_id: 10},
                                   {target.id: target.model_copy(update={"status": "cancelled"})})
