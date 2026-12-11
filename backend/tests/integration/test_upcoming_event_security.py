"""Regression checks that the listing uses the current database identity."""

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import delete, update

from app.models import User
from app.schemas import EventCreateRequest, RegistrationRequest
from app.services.events import create_event
from app.services.registration import register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration


@pytest.mark.parametrize("change", ["deleted", "unknown-role"], ids=["deleted-account", "invalid-role"])
def test_listing_denies_stale_or_invalid_database_identity(api_client, change):
    database = api_client.app.state.database
    account = register_user(database, RegistrationRequest(
        email="listing-regression@example.com", password="ListingRegression!2026",
    ))
    create_event(database, EventCreateRequest(
        event_code="HIDDEN-1", name="Upcoming Event", venue="Hall", category="Music",
        date_time=datetime.now(timezone.utc) + timedelta(days=1), ticket_price=100, available_seats=0,
    ))
    token = create_access_token(account.id, JWTSettings.from_environment())
    headers = {"Authorization": f"Bearer {token}"}
    before = api_client.get("/api/events", headers=headers)
    assert before.status_code == 200 and len(before.json()) == 1

    with database.session() as session:
        if change == "deleted":
            session.execute(delete(User).where(User.id == account.id))
        else:
            session.execute(update(User).where(User.id == account.id).values(role="owner"))

    response = api_client.get("/api/events", headers=headers)
    if change == "deleted":
        assert response.status_code == 401
        assert response.json() == {"detail": "Invalid or missing authentication token"}
        assert response.headers.get("www-authenticate", "").casefold() == "bearer"
    else:
        assert response.status_code == 403
        assert response.json() == {"detail": "Insufficient permissions"}
    assert "HIDDEN-1" not in response.text
