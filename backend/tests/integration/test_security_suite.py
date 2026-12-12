"""Phase 22 RED: cross-system security verification for auth, RBAC, IDOR, SQLi, and XSS payloads."""

from datetime import datetime, timedelta, timezone

import jwt
import pytest
from sqlalchemy import select

from app.models import Event, User
from app.schemas import EventCreateRequest, RegistrationRequest
from app.services.bookings import book_tickets
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration

STRONG_PASSWORD = "SecuritySuite!2026"


@pytest.fixture
def seed_security_world(api_client):
    database = api_client.app.state.database
    settings = JWTSettings.from_environment()

    admin = provision_admin(database, RegistrationRequest(email="sec-admin@example.com", password=STRONG_PASSWORD))
    user_a = register_user(database, RegistrationRequest(email="sec-a@example.com", password=STRONG_PASSWORD))
    user_b = register_user(database, RegistrationRequest(email="sec-b@example.com", password=STRONG_PASSWORD))

    event = create_event(
        database,
        EventCreateRequest(
            event_code="SEC-100",
            name="Security Showcase",
            venue="Vault Hall",
            category="Conference",
            date_time=datetime.now(timezone.utc) + timedelta(days=7),
            ticket_price="45.00",
            available_seats=20,
        ),
    )

    from app.schemas import BookingRequest

    booking_a = book_tickets(database, user_a.id, event.id, BookingRequest(tickets=2))

    return {
        "database": database,
        "settings": settings,
        "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id, settings)}"},
        "user_a": user_a,
        "user_a_headers": {"Authorization": f"Bearer {create_access_token(user_a.id, settings)}"},
        "user_b": user_b,
        "user_b_headers": {"Authorization": f"Bearer {create_access_token(user_b.id, settings)}"},
        "event": event,
        "booking_a": booking_a,
    }


def test_all_protected_endpoints_reject_unauthenticated_requests(api_client, seed_security_world):
    event_id = seed_security_world["event"].id
    booking_id = seed_security_world["booking_a"].id

    protected_calls = [
        ("GET", "/api/auth/me", None),
        ("GET", "/api/events", None),
        ("GET", "/api/events/search", None),
        ("POST", "/api/events", {"event_code": "NOAUTH"}),
        ("PUT", f"/api/events/{event_id}", {"event_code": "NOAUTH"}),
        ("DELETE", f"/api/events/{event_id}", None),
        ("POST", f"/api/events/{event_id}/add-seats", {"seats": 5}),
        ("POST", f"/api/events/{event_id}/book", {"tickets": 1}),
        ("GET", "/api/bookings/me", None),
        ("POST", f"/api/bookings/{booking_id}/cancel", None),
    ]

    for method, path, payload in protected_calls:
        res = api_client.request(method, path, json=payload)
        assert res.status_code == 401, f"{method} {path} unexpectedly returned {res.status_code}"


def test_manipulated_expired_and_untrusted_jwt_tokens_fail_closed(api_client, seed_security_world):
    settings = seed_security_world["settings"]
    admin_id = seed_security_world["user_a"].id
    now = datetime.now(timezone.utc)

    expired = jwt.encode(
        {"sub": str(admin_id), "iat": now - timedelta(hours=2), "exp": now - timedelta(minutes=1)},
        settings.secret_key,
        algorithm=settings.algorithm,
    )
    wrong_secret = jwt.encode(
        {"sub": str(admin_id), "iat": now, "exp": now + timedelta(minutes=30)},
        "completely-different-secret-value-for-testing",
        algorithm=settings.algorithm,
    )
    unsigned = jwt.encode({"sub": str(admin_id)}, "", algorithm="none")

    for bad_token in (expired, wrong_secret, unsigned, "not.a.jwt", "Bearer.extra.dots.here"):
        res = api_client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_token}"})
        assert res.status_code == 401, res.text


def test_privilege_escalation_role_enforcement_and_no_secret_exposure(api_client, seed_security_world):
    event = seed_security_world["event"]
    user_a_headers = seed_security_world["user_a_headers"]
    database = seed_security_world["database"]

    # Regular users are blocked with 403 from every admin write endpoint
    admin_calls = [
        ("POST", "/api/events", {
            "event_code": "ESC-1",
            "name": "Hacked",
            "venue": "V",
            "category": "Music",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "ticket_price": "10.00",
            "available_seats": 10,
        }),
        ("PUT", f"/api/events/{event.id}", {
            "event_code": "SEC-100",
            "name": "Tampered",
            "venue": "V",
            "category": "Music",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "ticket_price": "1.00",
            "available_seats": 10,
        }),
        ("DELETE", f"/api/events/{event.id}", None),
        ("POST", f"/api/events/{event.id}/add-seats", {"seats": 50}),
    ]
    for method, path, body in admin_calls:
        res = api_client.request(method, path, headers=user_a_headers, json=body)
        assert res.status_code == 403, f"Regular user allowed {method} {path}: {res.status_code}"

    # Reject role escalation field on public registration
    esc_reg = api_client.post(
        "/api/auth/register",
        json={"email": "escalate@example.com", "password": STRONG_PASSWORD, "role": "admin"},
    )
    assert esc_reg.status_code == 422, esc_reg.text

    # Confirm password hashing uses Argon2id and responses never contain password hashes
    with database.session() as session:
        user_row = session.scalar(select(User).where(User.email == "sec-a@example.com"))
        assert user_row.password_hash.startswith("$argon2id$")

    login_res = api_client.post("/api/auth/login", json={"email": "sec-a@example.com", "password": STRONG_PASSWORD})
    assert login_res.status_code == 200
    assert "password" not in login_res.text.lower()
    assert "argon2" not in login_res.text.lower()


def test_idor_isolation_for_booking_history_and_cancellation(api_client, seed_security_world):
    booking_a = seed_security_world["booking_a"]
    user_b_headers = seed_security_world["user_b_headers"]
    user_a_headers = seed_security_world["user_a_headers"]

    b_history = api_client.get("/api/bookings/me", headers=user_b_headers)
    assert b_history.status_code == 200
    assert b_history.json() == []

    idor_cancel = api_client.post(f"/api/bookings/{booking_a.id}/cancel", headers=user_b_headers)
    assert idor_cancel.status_code == 404, idor_cancel.text

    a_history = api_client.get("/api/bookings/me", headers=user_a_headers)
    assert a_history.json()[0]["status"] == "confirmed"


def test_sql_injection_and_malicious_payloads_do_not_bypass_filters_or_drop_tables(api_client, seed_security_world):
    admin_headers = seed_security_world["admin_headers"]
    user_a_headers = seed_security_world["user_a_headers"]
    database = seed_security_world["database"]

    sqli_queries = [
        "' OR '1'='1",
        "'; DROP TABLE events; --",
        "%' OR 1=1 --",
        "%",
    ]
    for payload in sqli_queries:
        res = api_client.get("/api/events/search", headers=user_a_headers, params={"name": payload})
        assert res.status_code == 200, res.text
        assert res.json() == []

    # Table remains intact
    with database.session() as session:
        assert session.scalar(select(Event.id)) == seed_security_world["event"].id

    # SQLi on login rejects cleanly with 401/422
    sqli_login = api_client.post(
        "/api/auth/login",
        json={"email": "sec-a@example.com' OR '1'='1", "password": "anything"},
    )
    assert sqli_login.status_code in (401, 422), sqli_login.text

    # XSS text payload stored verbatim without execution; event listing still returns JSON safely
    xss_res = api_client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "XSS-SAFE",
            "name": "<script>alert('xss')</script>Night",
            "venue": "<img src=x onerror=alert(1)>",
            "category": "Arts",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=9)).isoformat(),
            "ticket_price": "19.00",
            "available_seats": 10,
        },
    )
    assert xss_res.status_code == 201, xss_res.text
    assert xss_res.json()["name"] == "<script>alert('xss')</script>Night"
