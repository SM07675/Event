"""Phase 11 acceptance tests for administrator event replacement."""

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.models import Event
from app.schemas import EventCreateRequest, EventResponse, RegistrationRequest
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
EVENTS_URL = "/api/events"


@pytest.fixture
def stored_events(api_client):
    database = api_client.app.state.database
    start = datetime.now(timezone.utc) + timedelta(days=3)
    original = dict(event_code="FIRST", name="Original", venue="Main Hall", category="Music",
                    date_time=start.isoformat(), ticket_price="100.25", available_seats=30)
    target = create_event(database, EventCreateRequest(**original))
    other = create_event(database, EventCreateRequest(**{**original, "event_code": "SECOND"}))
    replacement = dict(event_code="UPDATED", name="Updated", venue="West Hall", category="Arts",
                       date_time=(start + timedelta(days=2)).isoformat(), ticket_price="225.50", available_seats=0)
    return target, other, replacement


@pytest.fixture
def auth_headers(api_client):
    def headers(role):
        provision = provision_admin if role == "admin" else register_user
        account = provision(api_client.app.state.database, RegistrationRequest(
            email=f"update-{role}@example.com", password="EventUpdateTest!2026",
        ))
        token = create_access_token(account.id, JWTSettings.from_environment())
        return {"Authorization": f"Bearer {token}"}
    return headers


def snapshots(api_client):
    with api_client.app.state.database.session() as session:
        return {row.id: EventResponse.model_validate(row) for row in session.scalars(select(Event))}


def update(api_client, event_id, payload, headers):
    return api_client.put(f"{EVENTS_URL}/{event_id}", json=payload, headers=headers)


def test_update_operation_is_documented_in_openapi():
    from app.main import app

    paths = app.openapi()["paths"]
    assert any(path.startswith(f"{EVENTS_URL}/{{") and "put" in operations
               for path, operations in paths.items()), "PUT /api/events/:id is not implemented"


@pytest.mark.parametrize("retain_code", [False, True], ids=["all-fields", "retains-own-code"])
def test_admin_updates_event_in_place(api_client, stored_events, auth_headers, retain_code):
    target, other, replacement = stored_events
    if retain_code:
        replacement = {**replacement, "event_code": target.event_code}
    response = update(api_client, target.id, replacement, auth_headers("admin"))
    assert response.status_code == 200, response.text
    expected = EventResponse(id=target.id, **replacement)
    assert EventResponse.model_validate(response.json()) == expected
    assert snapshots(api_client) == {target.id: expected, other.id: other}


def test_duplicate_code_rejected_without_changing_either_event(api_client, stored_events, auth_headers):
    target, other, replacement = stored_events
    response = update(api_client, target.id, {**replacement, "event_code": other.event_code}, auth_headers("admin"))
    assert snapshots(api_client) == {target.id: target, other.id: other}
    assert response.status_code == 409, response.text


def test_unknown_event_id_returns_event_not_found_without_creating_row(api_client, stored_events, auth_headers):
    target, other, replacement = stored_events
    response = update(api_client, other.id + 1, replacement, auth_headers("admin"))
    assert snapshots(api_client) == {target.id: target, other.id: other}
    assert response.status_code == 404, response.text
    assert "event" in response.json()["detail"].lower(), response.text


@pytest.mark.parametrize(("field", "value"), [
    ("ticket_price", -0.01), ("ticket_price", "NaN"), ("ticket_price", "1.001"),
    ("available_seats", -1), ("available_seats", 1.5), ("available_seats", True),
    ("date_time", "not-a-date"), ("date_time", "2030-02-30T00:00:00Z"), ("date_time", "2030-01-01"),
], ids=["negative-price", "nonfinite-price", "sub-cent", "negative-seats", "fractional-seats",
        "boolean-seats", "malformed-date", "impossible-date", "date-only"])
def test_invalid_update_leaves_database_unchanged(api_client, stored_events, auth_headers, field, value):
    target, other, replacement = stored_events
    response = update(api_client, target.id, {**replacement, field: value}, auth_headers("admin"))
    assert snapshots(api_client) == {target.id: target, other.id: other}
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("access", ["user", "missing", "invalid"])
def test_unauthorized_update_leaves_database_unchanged(api_client, stored_events, auth_headers, access):
    target, other, replacement = stored_events
    headers = auth_headers("user") if access == "user" else {}
    if access == "invalid":
        headers = {"Authorization": "Bearer invalid-token"}
    response = update(api_client, target.id, replacement, headers)
    assert snapshots(api_client) == {target.id: target, other.id: other}
    assert response.status_code == (403 if access == "user" else 401), response.text
    if access != "user":
        assert response.headers.get("www-authenticate", "").casefold() == "bearer"
