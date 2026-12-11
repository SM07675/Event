"""Phase 8 RED: administrator-only event creation against the real API."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import text

from app.database import Database
from app.schemas import RegistrationRequest
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
EVENT_URL = "/api/events"
PASSWORD = "EventCreationTest!2026"


@pytest.fixture
def event_payload():
    return {
        "event_code": "TECH-2027-001",
        "name": "Technology Conference",
        "venue": "Convention Centre",
        "category": "Technology",
        "date_time": (datetime.now(timezone.utc) + timedelta(days=30)).replace(microsecond=0).isoformat(),
        "ticket_price": 499.50,
        "available_seats": 100,
    }


def authorization(account):
    token = create_access_token(account.id, JWTSettings.from_environment())
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(api_client):
    # Trusted local provisioning, not a public role assignment or dependency override.
    account = provision_admin(
        api_client.app.state.database,
        RegistrationRequest(email="event-admin@example.com", password=PASSWORD),
    )
    return authorization(account)


@pytest.fixture
def user_headers(api_client):
    account = register_user(
        api_client.app.state.database,
        RegistrationRequest(email="event-user@example.com", password=PASSWORD),
    )
    return authorization(account)


def create_event(api_client, headers, payload):
    response = api_client.post(EVENT_URL, json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def persisted_events(code):
    """Read committed data through an independent file-backed SQLite engine."""
    database = Database()
    try:
        with database.session() as session:
            rows = session.execute(
                text("SELECT * FROM events WHERE event_code = :code"), {"code": code}
            ).mappings().all()
            return [dict(row) for row in rows]
    finally:
        database.dispose()


def utc_datetime(value):
    value = datetime.fromisoformat(str(value))
    return value.replace(tzinfo=value.tzinfo or timezone.utc).astimezone(timezone.utc)


def assert_event_matches(event, payload):
    assert type(event["id"]) is int and event["id"] > 0
    for field in ("event_code", "name", "venue", "category", "available_seats"):
        assert event[field] == payload[field]
    assert utc_datetime(event["date_time"]) == utc_datetime(payload["date_time"])
    assert Decimal(str(event["ticket_price"])) == Decimal(str(payload["ticket_price"]))


def test_event_creation_endpoint_is_documented_in_openapi():
    from app.main import app

    assert "post" in app.openapi()["paths"].get(EVENT_URL, {}), "POST /api/events is not implemented"


def test_admin_creates_event_with_all_fields_and_persists_it(api_client, admin_headers, event_payload):
    event = create_event(api_client, admin_headers, event_payload)
    assert_event_matches(event, event_payload)
    stored, = persisted_events(event_payload["event_code"])
    assert_event_matches(stored, event_payload)
    assert stored["id"] == event["id"]


def test_distinct_events_receive_unique_server_generated_ids(api_client, admin_headers, event_payload):
    first = create_event(api_client, admin_headers, event_payload)
    second_payload = {**event_payload, "event_code": "TECH-2027-002"}
    second = create_event(api_client, admin_headers, second_payload)
    assert first["id"] != second["id"]
    assert_event_matches(second, second_payload)


def test_duplicate_event_code_is_conflict_and_original_is_unchanged(api_client, admin_headers, event_payload):
    original = create_event(api_client, admin_headers, event_payload)
    response = api_client.post(
        EVENT_URL, headers=admin_headers, json={**event_payload, "name": "Replacement", "ticket_price": 1}
    )
    assert response.status_code == 409, response.text
    assert "code" in response.text.lower()
    stored, = persisted_events(event_payload["event_code"])
    assert stored["id"] == original["id"]
    assert_event_matches(stored, event_payload)


@pytest.mark.parametrize("field", [
    "event_code", "name", "venue", "category", "date_time", "ticket_price", "available_seats",
])
def test_required_event_fields_cannot_be_omitted(api_client, admin_headers, event_payload, field):
    payload = {key: value for key, value in event_payload.items() if key != field}
    response = api_client.post(EVENT_URL, headers=admin_headers, json=payload)
    assert response.status_code == 422, response.text
    assert persisted_events(event_payload["event_code"]) == []


@pytest.mark.parametrize(("field", "value"), [
    ("event_code", "   "), ("name", ""), ("venue", "   "), ("category", ""),
    ("name", 123), ("category", None), ("date_time", "not-a-date"),
    ("date_time", "2027-02-30T10:00:00Z"), ("date_time", None),
    ("ticket_price", -0.01), ("ticket_price", "not-a-price"), ("ticket_price", True),
    ("ticket_price", "NaN"), ("ticket_price", "Infinity"),
    ("available_seats", -1), ("available_seats", 1.5), ("available_seats", True),
    ("available_seats", "many"), ("available_seats", None),
], ids=[
    "blank-code", "empty-name", "blank-venue", "empty-category", "numeric-name", "null-category",
    "malformed-datetime", "impossible-calendar-date", "null-datetime", "negative-price",
    "invalid-price", "boolean-price", "nan-price", "infinite-price", "negative-seats",
    "fractional-seats", "boolean-seats", "invalid-seats", "null-seats",
])
def test_invalid_event_input_is_rejected_without_persistence(api_client, admin_headers, event_payload, field, value):
    response = api_client.post(EVENT_URL, headers=admin_headers, json={**event_payload, field: value})
    assert response.status_code == 422, response.text
    assert persisted_events(event_payload["event_code"]) == []


@pytest.mark.parametrize(("price", "seats"), [(0, 100), (499.50, 0)], ids=["free-event", "sold-out-event"])
def test_nonnegative_boundaries_are_accepted(api_client, admin_headers, event_payload, price, seats):
    payload = {**event_payload, "ticket_price": price, "available_seats": seats}
    assert_event_matches(create_event(api_client, admin_headers, payload), payload)


def test_client_cannot_supply_event_id(api_client, admin_headers, event_payload):
    response = api_client.post(EVENT_URL, headers=admin_headers, json={**event_payload, "id": 1})
    assert response.status_code == 422, response.text
    assert persisted_events(event_payload["event_code"]) == []


def test_regular_user_cannot_create_event(api_client, user_headers, event_payload):
    response = api_client.post(EVENT_URL, headers=user_headers, json=event_payload)
    assert response.status_code == 403, response.text
    assert response.json() == {"detail": "Insufficient permissions"}
    assert "www-authenticate" not in response.headers
    assert persisted_events(event_payload["event_code"]) == []


def test_regular_user_cannot_escalate_using_role_header(api_client, user_headers, event_payload):
    response = api_client.post(EVENT_URL, headers={**user_headers, "X-Role": "admin"}, json=event_payload)
    assert response.status_code == 403, response.text
    assert persisted_events(event_payload["event_code"]) == []


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer invalid-token"}], ids=["missing", "invalid"])
def test_unauthenticated_event_creation_is_rejected(api_client, event_payload, headers):
    response = api_client.post(EVENT_URL, json=event_payload, headers=headers)
    assert response.status_code == 401, response.text
    assert response.json() == {"detail": "Invalid or missing authentication token"}
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"
    assert persisted_events(event_payload["event_code"]) == []
