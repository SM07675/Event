"""Phase 14 acceptance tests for account-scoped booking history."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import jwt
import pytest

from app.models import Booking
from app.schemas import BookingRequest, EventCreateRequest, RegistrationRequest
from app.services.bookings import book_tickets
from app.services.events import create_event, update_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
HISTORY_URL = "/api/bookings/me"


@pytest.fixture
def account(api_client):
    def create(email, *, admin=False):
        provision = provision_admin if admin else register_user
        user = provision(api_client.app.state.database, RegistrationRequest(
            email=email, password="BookingHistoryTest!2026",
        ))
        token = create_access_token(user.id, JWTSettings.from_environment())
        return user.id, {"Authorization": f"Bearer {token}"}
    return create


@pytest.fixture
def event_details():
    return EventCreateRequest(
        event_code="HISTORY", name="Concert", venue="Hall", category="Music",
        date_time=datetime.now(timezone.utc) + timedelta(days=3),
        ticket_price="19.99", available_seats=20,
    )


@pytest.fixture
def reserve(api_client, event_details):
    database = api_client.app.state.database
    event = create_event(database, event_details)

    def make_booking(user_id, tickets=1):
        return book_tickets(database, user_id, event.id, BookingRequest(tickets=tickets))
    return make_booking


def history(api_client, headers):
    response = api_client.get(HISTORY_URL, headers=headers)
    assert response.status_code == 200, response.text
    result = response.json()
    assert isinstance(result, list)
    return result


def test_booking_history_operation_is_documented_in_openapi():
    from app.main import app

    assert "get" in app.openapi()["paths"].get(HISTORY_URL, {}), "GET /api/bookings/me is not implemented"


def test_history_returns_saved_booking_details(api_client, account, reserve):
    user_id, headers = account("reader@example.com")
    expected = reserve(user_id, tickets=3)

    item, = history(api_client, headers)
    for field in ("id", "user_id", "event_id", "tickets", "status"):
        assert item[field] == getattr(expected, field)
    assert item["status"] == "confirmed"
    assert Decimal(str(item["total_price"])) == Decimal("59.97")
    assert datetime.fromisoformat(item["booked_at"]) == expected.booked_at


@pytest.mark.parametrize("admin", [False, True], ids=["regular-user", "admin"])
def test_history_returns_multiple_own_bookings_and_excludes_other_users(api_client, account, reserve, admin):
    user_id, headers = account("reader@example.com", admin=admin)
    other_id, _ = account("other@example.com")
    first = reserve(user_id)
    reserve(other_id, tickets=2)
    second = reserve(user_id, tickets=3)

    items = history(api_client, headers)
    assert len(items) == 2
    assert {item["id"] for item in items} == {first.id, second.id}
    assert {item["user_id"] for item in items} == {user_id}


def test_history_is_empty_when_only_other_users_have_booked(api_client, account, reserve):
    _, headers = account("reader@example.com")
    other_id, _ = account("other@example.com")
    reserve(other_id)
    assert history(api_client, headers) == []


def test_history_includes_confirmed_and_cancelled_own_bookings(api_client, account, reserve):
    user_id, headers = account("reader@example.com")
    confirmed = reserve(user_id)
    cancelled = reserve(user_id)
    # Seed a persisted status for history without requiring the Phase 15 endpoint.
    with api_client.app.state.database.session() as session:
        session.get(Booking, cancelled.id).status = "cancelled"

    items = history(api_client, headers)
    assert len(items) == 2
    assert {item["id"]: item["status"] for item in items} == {
        confirmed.id: "confirmed", cancelled.id: "cancelled",
    }


def test_history_returns_original_total_after_event_price_changes(api_client, account, reserve, event_details):
    user_id, headers = account("reader@example.com")
    original = reserve(user_id, tickets=2)
    database = api_client.app.state.database
    update_event(database, original.event_id, EventCreateRequest(**{
        **event_details.model_dump(), "ticket_price": "30.10", "available_seats": 18,
    }))
    later = reserve(user_id, tickets=2)

    items = history(api_client, headers)
    assert len(items) == 2
    assert {item["id"]: Decimal(str(item["total_price"])) for item in items} == {
        original.id: Decimal("39.98"), later.id: Decimal("60.20"),
    }


@pytest.mark.parametrize("credential", ["missing", "invalid", "expired"])
def test_history_rejects_missing_invalid_and_expired_jwt(api_client, account, reserve, credential):
    user_id, _ = account("reader@example.com")
    reserve(user_id)
    headers = {}
    if credential == "invalid":
        headers = {"Authorization": "Bearer invalid-token"}
    elif credential == "expired":
        settings = JWTSettings.from_environment()
        now = int(datetime.now(timezone.utc).timestamp())
        token = jwt.encode({"sub": str(user_id), "iat": now - 120, "exp": now - 60},
                           settings.secret_key, algorithm=settings.algorithm)
        headers = {"Authorization": f"Bearer {token}"}

    response = api_client.get(HISTORY_URL, headers=headers)
    assert response.status_code == 401, response.text
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"
