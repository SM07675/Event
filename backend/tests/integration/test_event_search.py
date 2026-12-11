"""Phase 10 RED acceptance tests for authenticated upcoming event search."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.schemas import EventCreateRequest, RegistrationRequest
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration
SEARCH_URL = "/api/events/search"


@pytest.fixture
def account_headers(api_client):
    def headers(role="user"):
        provision = provision_admin if role == "admin" else register_user
        account = provision(api_client.app.state.database, RegistrationRequest(
            email=f"search-{role}@example.com", password="SearchEventTest!2026",
        ))
        token = create_access_token(account.id, JWTSettings.from_environment())
        return {"Authorization": f"Bearer {token}"}
    return headers


@pytest.fixture
def catalogue(api_client):
    start = datetime.now(timezone.utc).replace(hour=12, minute=0, second=0, microsecond=0) + timedelta(days=5)
    specs = [
        ("A", "Jazz Night", "City Arena", "Music", start, "100.00", 20),
        ("B", "Jazz Workshop", "Community Hall", "Music", start + timedelta(days=1), "200.00", 0),
        ("C", "Tech Expo", "City Arena", "Technology", start + timedelta(days=2), "300.00", 30),
        ("D", "Free Art Show", "Gallery", "Art", start + timedelta(days=3), "0.00", 10),
        ("PAST", "Jazz Night", "City Arena", "Music", start - timedelta(days=10), "100.00", 20),
    ]
    return {code: create_event(api_client.app.state.database, EventCreateRequest(
        event_code=code, name=name, venue=venue, category=category, date_time=instant,
        ticket_price=Decimal(price), available_seats=seats,
    )) for code, name, venue, category, instant, price, seats in specs}


def search(api_client, headers, **filters):
    response = api_client.get(SEARCH_URL, params=filters, headers=headers)
    assert response.status_code == 200, response.text
    events = response.json()
    assert isinstance(events, list)
    return events


def assert_codes(events, expected):
    assert len(events) == len(expected)
    assert {event["event_code"] for event in events} == set(expected)


def test_search_endpoint_is_documented_in_openapi():
    from app.main import app
    assert "get" in app.openapi()["paths"].get(SEARCH_URL, {}), "GET /api/events/search is not implemented"


@pytest.mark.parametrize("role", ["user", "admin"])
def test_authenticated_roles_can_search(api_client, account_headers, catalogue, role):
    assert_codes(search(api_client, account_headers(role), name="Jazz"), ["A", "B"])


@pytest.mark.parametrize(("field", "value", "expected"), [
    ("name", "jAz", ["A", "B"]),
    ("venue", "cItY", ["A", "C"]),
    ("category", "mUs", ["A", "B"]),
    ("category", "TECHNOLOGY", ["C"]),
], ids=["partial-name", "partial-venue", "partial-category", "case-insensitive-category"])
def test_text_filters_match_partially_and_case_insensitively(api_client, account_headers, catalogue, field, value, expected):
    assert_codes(search(api_client, account_headers(), **{field: value}), expected)


def test_date_range_includes_both_exact_datetime_boundaries(api_client, account_headers, catalogue):
    assert_codes(search(api_client, account_headers(), start_date=catalogue["A"].date_time.isoformat(),
                        end_date=catalogue["B"].date_time.isoformat()), ["A", "B"])


def test_single_date_range_bound_is_supported(api_client, account_headers, catalogue):
    assert_codes(search(api_client, account_headers(), start_date=catalogue["C"].date_time.isoformat()), ["C", "D"])


@pytest.mark.parametrize(("minimum", "maximum", "expected"), [
    ("100.00", "200.00", ["A", "B"]), ("200.00", "200.00", ["B"]), ("0", "0", ["D"]),
], ids=["inclusive-price-range", "equal-price-bounds", "free-event"])
def test_price_range_boundaries(api_client, account_headers, catalogue, minimum, maximum, expected):
    assert_codes(search(api_client, account_headers(), min_price=minimum, max_price=maximum), expected)


def test_single_price_bound_is_supported(api_client, account_headers, catalogue):
    assert_codes(search(api_client, account_headers(), max_price="100.00"), ["A", "D"])


def test_combined_filters_use_and_and_return_complete_sold_out_event(api_client, account_headers, catalogue):
    actual, = search(api_client, account_headers(), name="jazz", venue="hall", category="music",
                     start_date=catalogue["A"].date_time.isoformat(), end_date=catalogue["C"].date_time.isoformat(),
                     min_price="100", max_price="200")
    expected = catalogue["B"]
    assert actual["id"] == expected.id
    for field in ("event_code", "name", "venue", "category", "available_seats"):
        assert actual[field] == getattr(expected, field)
    assert actual["available_seats"] == 0
    assert Decimal(str(actual["ticket_price"])) == expected.ticket_price
    assert datetime.fromisoformat(actual["date_time"]) == expected.date_time


def test_search_without_filters_returns_only_upcoming_events(api_client, account_headers, catalogue):
    assert_codes(search(api_client, account_headers()), ["A", "B", "C", "D"])


@pytest.mark.parametrize("filters", [{"name": "no matching event"}, {"name": "Jazz", "category": "Art"}],
                         ids=["no-match", "conflicting-filters"])
def test_no_matching_events_returns_empty_array(api_client, account_headers, catalogue, filters):
    assert search(api_client, account_headers(), **filters) == []


def test_search_empty_database_returns_empty_array(api_client, account_headers):
    assert search(api_client, account_headers(), name="Jazz") == []


def test_reversed_date_range_is_rejected(api_client, account_headers, catalogue):
    response = api_client.get(SEARCH_URL, headers=account_headers(), params={
        "start_date": catalogue["C"].date_time.isoformat(), "end_date": catalogue["A"].date_time.isoformat(),
    })
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("filters", [
    {"start_date": "not-a-date"}, {"end_date": "2030-02-30T00:00:00Z"},
    {"min_price": "200", "max_price": "100"}, {"min_price": "-0.01"},
    {"max_price": "-1"}, {"min_price": "NaN"}, {"max_price": "Infinity"}, {"min_price": "abc"},
], ids=["bad-start", "bad-end", "reversed-price", "negative-min", "negative-max", "nan", "infinite", "nonnumeric"])
def test_invalid_search_ranges_are_rejected(api_client, account_headers, filters):
    response = api_client.get(SEARCH_URL, headers=account_headers(), params=filters)
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer invalid-token"}], ids=["missing", "invalid"])
def test_search_requires_valid_jwt(api_client, catalogue, headers):
    response = api_client.get(SEARCH_URL, headers=headers, params={"name": "Jazz"})
    assert response.status_code == 401, response.text
    assert response.json() == {"detail": "Invalid or missing authentication token"}
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"
