"""Phase 9 RED contracts for authenticated upcoming event listing."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from secrets import token_urlsafe

import jwt
import pytest

from app.schemas import EventCreateRequest, RegistrationRequest
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
EVENT_URL = "/api/events"
PASSWORD = "UpcomingEventsTest!2026"


@pytest.fixture
def now():
    return datetime.now(timezone.utc).replace(microsecond=0)


@pytest.fixture
def account_headers(api_client):
    def headers(role="user"):
        provision = provision_admin if role == "admin" else register_user
        account = provision(
            api_client.app.state.database,
            RegistrationRequest(email=f"listing-{role}@example.com", password=PASSWORD),
        )
        token = create_access_token(account.id, JWTSettings.from_environment())
        return {"Authorization": f"Bearer {token}"}

    return headers


@pytest.fixture
def seed_event(api_client):
    def seed(code, date_time, **changes):
        request = EventCreateRequest(
            **{
                "event_code": code,
                "name": f"Event {code}",
                "venue": "Convention Centre",
                "category": "Technology",
                "date_time": date_time,
                "ticket_price": Decimal("125.75"),
                "available_seats": 50,
                **changes,
            }
        )
        return create_event(api_client.app.state.database, request)

    return seed


def get_events(api_client, headers):
    response = api_client.get(EVENT_URL, headers=headers)
    assert response.status_code == 200, response.text
    events = response.json()
    assert isinstance(events, list)
    return events


def assert_unauthorized(response):
    assert response.status_code == 401, response.text
    assert response.json() == {"detail": "Invalid or missing authentication token"}
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"


def test_upcoming_event_listing_is_documented_in_openapi():
    from app.main import app

    assert "get" in app.openapi()["paths"].get(EVENT_URL, {}), "GET /api/events is not implemented"


@pytest.mark.parametrize("role", ["user", "admin"])
def test_authenticated_accounts_can_retrieve_upcoming_events(api_client, account_headers, seed_event, now, role):
    first = seed_event("UPCOMING-1", now + timedelta(days=2))
    second = seed_event("UPCOMING-2", now + timedelta(days=10))

    events = get_events(api_client, account_headers(role))
    assert len(events) == 2
    assert {event["id"] for event in events} == {first.id, second.id}


def test_upcoming_listing_excludes_past_events_using_full_datetime(api_client, account_headers, seed_event, now):
    past = seed_event("PAST-1", now - timedelta(days=3))
    recently_started = seed_event("PAST-2", now - timedelta(minutes=15))
    shortly_upcoming = seed_event("FUTURE-1", now + timedelta(minutes=15))
    later = seed_event("FUTURE-2", now + timedelta(days=2))

    events = get_events(api_client, account_headers())
    identifiers = {event["id"] for event in events}
    assert identifiers == {shortly_upcoming.id, later.id}
    assert past.id not in identifiers and recently_started.id not in identifiers
    assert len(events) == 2


def test_event_listing_returns_empty_array_when_database_has_no_events(api_client, account_headers):
    assert get_events(api_client, account_headers()) == []


def test_event_listing_returns_empty_array_when_all_events_are_past(api_client, account_headers, seed_event, now):
    seed_event("PAST-ONLY", now - timedelta(days=1))
    assert get_events(api_client, account_headers()) == []


def test_event_listing_returns_all_required_details(api_client, account_headers, seed_event, now):
    expected = seed_event(
        "DETAILS-1", now + timedelta(days=1), name="Music Festival", venue="City Arena",
        category="Music", ticket_price=Decimal("499.99"), available_seats=37,
    )
    actual, = get_events(api_client, account_headers())

    assert actual["id"] == expected.id
    for field in ("event_code", "name", "venue", "category", "available_seats"):
        assert actual[field] == getattr(expected, field)
    assert Decimal(str(actual["ticket_price"])) == expected.ticket_price
    assert datetime.fromisoformat(actual["date_time"]) == expected.date_time


def test_sold_out_upcoming_events_are_still_listed(api_client, account_headers, seed_event, now):
    sold_out = seed_event("SOLD-OUT", now + timedelta(days=1), available_seats=0)
    available = seed_event("AVAILABLE", now + timedelta(days=2), available_seats=5)

    events = get_events(api_client, account_headers())
    assert {event["id"]: event["available_seats"] for event in events} == {sold_out.id: 0, available.id: 5}


def test_upcoming_listing_requires_authentication(api_client):
    assert_unauthorized(api_client.get(EVENT_URL))


@pytest.mark.parametrize("kind", ["malformed", "expired", "wrong-signature"], ids=str)
def test_upcoming_listing_rejects_invalid_jwt(api_client, account_headers, kind, now):
    # Use an actual persisted identity so rejection of expired/wrong-key tokens
    # cannot be attributed to a nonexistent account.
    valid_token = account_headers()["Authorization"].removeprefix("Bearer ")
    settings = JWTSettings.from_environment()
    claims = jwt.decode(valid_token, settings.secret_key, algorithms=[settings.algorithm])
    if kind == "malformed":
        token = "not-a-jwt"
    elif kind == "expired":
        claims["iat"] = int((now - timedelta(minutes=10)).timestamp())
        claims["exp"] = int((now - timedelta(minutes=1)).timestamp())
        token = jwt.encode(claims, settings.secret_key, algorithm=settings.algorithm)
    else:
        token = jwt.encode(claims, token_urlsafe(32), algorithm=settings.algorithm)

    assert_unauthorized(api_client.get(EVENT_URL, headers={"Authorization": f"Bearer {token}"}))
