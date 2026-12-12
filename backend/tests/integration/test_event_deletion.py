"""Phase 12 acceptance tests for administrator event deletion."""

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
    fields = dict(venue="Main Hall", category="Music", ticket_price="15.25", available_seats=5,
                  date_time=datetime.now(timezone.utc) + timedelta(days=3))
    return tuple(create_event(database, EventCreateRequest(event_code=code, name=name, **fields))
                 for code, name in [("TARGET", "Concert North"), ("SURVIVOR", "Concert South")])


@pytest.fixture
def auth_headers(api_client):
    def headers(role):
        provision = provision_admin if role == "admin" else register_user
        account = provision(api_client.app.state.database, RegistrationRequest(
            email=f"delete-{role}@example.com", password="EventDeleteTest!2026",
        ))
        token = create_access_token(account.id, JWTSettings.from_environment())
        return {"Authorization": f"Bearer {token}"}
    return headers


def snapshots(api_client):
    with api_client.app.state.database.session() as session:
        return {row.id: EventResponse.model_validate(row) for row in session.scalars(select(Event))}


def event_ids(response):
    assert response.status_code == 200, response.text
    return {row["id"] for row in response.json()}


def delete(api_client, event_id, headers):
    return api_client.delete(f"{EVENTS_URL}/{event_id}", headers=headers)


def test_delete_operation_is_documented_in_openapi():
    from app.main import app

    assert any(path.startswith(f"{EVENTS_URL}/{{") and "delete" in operations
               for path, operations in app.openapi()["paths"].items()), "DELETE /api/events/:id is not implemented"


def test_admin_delete_removes_only_target_from_storage_listing_and_search(api_client, stored_events, auth_headers):
    target, survivor = stored_events
    admin = auth_headers("admin")
    reader = auth_headers("user")

    def listing():
        return event_ids(api_client.get(EVENTS_URL, headers=reader))

    def search():
        return event_ids(api_client.get(f"{EVENTS_URL}/search", params={"name": "concert"}, headers=reader))

    assert listing() == search() == {target.id, survivor.id}
    response = delete(api_client, target.id, admin)
    assert response.status_code == 204, response.text
    assert response.content == b""
    assert snapshots(api_client) == {survivor.id: survivor}
    assert listing() == search() == {survivor.id}


def test_missing_event_returns_404_without_changing_records(api_client, stored_events, auth_headers):
    target, survivor = stored_events
    response = delete(api_client, survivor.id + 1, auth_headers("admin"))
    assert snapshots(api_client) == {target.id: target, survivor.id: survivor}
    assert response.status_code == 404, response.text


def test_repeated_deletion_returns_404_and_preserves_other_events(api_client, stored_events, auth_headers):
    target, survivor = stored_events
    admin = auth_headers("admin")
    first = delete(api_client, target.id, admin)
    assert first.status_code == 204, first.text
    second = delete(api_client, target.id, admin)
    assert snapshots(api_client) == {survivor.id: survivor}
    assert second.status_code == 404, second.text


@pytest.mark.parametrize("event_id", ["abc", "1.5", "0", "-1", str(2**63)],
                         ids=["text", "fractional", "zero", "negative", "sqlite-overflow"])
def test_invalid_id_is_rejected_without_changing_records(api_client, stored_events, auth_headers, event_id):
    target, survivor = stored_events
    response = delete(api_client, event_id, auth_headers("admin"))
    assert snapshots(api_client) == {target.id: target, survivor.id: survivor}
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("access", ["user", "missing", "invalid"])
def test_unauthorized_deletion_preserves_events(api_client, stored_events, auth_headers, access):
    target, survivor = stored_events
    headers = auth_headers("user") if access == "user" else {}
    if access == "invalid":
        headers = {"Authorization": "Bearer invalid-token"}
    response = delete(api_client, target.id, headers)
    assert snapshots(api_client) == {target.id: target, survivor.id: survivor}
    assert response.status_code == (403 if access == "user" else 401), response.text
    if access != "user":
        assert response.headers.get("www-authenticate", "").casefold() == "bearer"
