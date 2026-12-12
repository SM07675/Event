"""Phase 24.1 RED contracts for interactive admin setup, preservation of existing data, and RBAC."""

import builtins
import getpass
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from pwdlib import PasswordHash
from sqlalchemy import select

from app import create_admin
from app.database import Database
from app.models import Base, Booking, Event, User
from app.schemas import BookingRequest, EventCreateRequest, RegistrationRequest
from app.services.bookings import book_tickets
from app.services.events import create_event
from app.services.registration import register_user


pytestmark = pytest.mark.integration
PASSWORD = "Phase24Admin!2027"
USER_PASSWORD = "ExistingUser!2027"


def _seed_existing_user_event_booking(database: Database) -> tuple[int, int]:
    """Seed one regular user, one upcoming event, and one booking before admin provisioning."""
    regular = register_user(database, RegistrationRequest(email="existing.user@example.com", password=USER_PASSWORD))
    future_time = datetime.now(timezone.utc) + timedelta(days=30)
    event = create_event(
        database,
        EventCreateRequest(
            event_code="EXIST-241",
            name="Existing Community Concert",
            venue="Town Hall",
            category="Music",
            date_time=future_time,
            ticket_price=Decimal("50.00"),
            available_seats=20,
        ),
    )
    book_tickets(database, regular.id, event.id, BookingRequest(tickets=2))
    return regular.id, event.id


def test_local_command_prompts_for_email_when_omitted_and_preserves_existing_data(
    monkeypatch, capsys
):
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        regular_id, event_id = _seed_existing_user_event_booking(database)
    finally:
        database.dispose()

    answers = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(builtins, "input", lambda _prompt="": "  Root.Admin@Example.Com  ")
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: next(answers))

    assert create_admin.main([]) == 0
    captured = capsys.readouterr()
    assert PASSWORD not in captured.out + captured.err

    # Re-running interactive setup with an existing regular user's email must fail without changing role/credentials.
    dup_answers = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(builtins, "input", lambda _prompt="": "existing.user@example.com")
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: next(dup_answers))
    assert create_admin.main([]) == 1

    verify_db = Database()
    try:
        with verify_db.session() as session:
            users = session.scalars(select(User).order_by(User.id)).all()
            assert [(u.id, u.email, u.role) for u in users] == [
                (regular_id, "existing.user@example.com", "user"),
                (regular_id + 1, "root.admin@example.com", "admin"),
            ]
            assert users[1].password_hash.startswith("$argon2id$")
            assert PasswordHash.recommended().verify(PASSWORD, users[1].password_hash)

            saved_event = session.scalar(select(Event).where(Event.id == event_id))
            assert saved_event is not None
            assert saved_event.available_seats == 18

            bookings = session.scalars(select(Booking)).all()
            assert len(bookings) == 1
            assert bookings[0].user_id == regular_id
            assert bookings[0].tickets == 2
            assert bookings[0].total_price == "100.00"
    finally:
        verify_db.dispose()


def test_local_command_loads_database_url_from_dotenv_when_env_unset(
    monkeypatch, tmp_path
):
    dotenv_db = tmp_path / "dotenv-admin.sqlite3"
    dotenv_file = tmp_path / ".env"
    dotenv_file.write_text(f"DATABASE_URL=sqlite:///{dotenv_db.as_posix()}\n", encoding="utf-8")

    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setattr(create_admin, "DOTENV_PATH", dotenv_file)

    answers = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: next(answers))

    assert create_admin.main(["dotenv.admin@example.com"]) == 0
    assert dotenv_db.exists()

    verify_db = Database(f"sqlite:///{dotenv_db.as_posix()}")
    try:
        with verify_db.session() as session:
            admin = session.scalar(select(User).where(User.email == "dotenv.admin@example.com"))
            assert admin is not None
            assert admin.role == "admin"
    finally:
        verify_db.dispose()


def test_provisioned_admin_and_existing_regular_user_enforce_end_to_end_rbac(
    monkeypatch, api_client
):
    # Pre-seed an existing regular user before admin creation.
    database = api_client.app.state.database
    regular = register_user(database, RegistrationRequest(email="member@example.com", password=USER_PASSWORD))

    answers = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(builtins, "input", lambda _prompt="": "admin.cli@example.com")
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: next(answers))
    assert create_admin.main([]) == 0

    # Regular user logs in and receives 'user' role; cannot access admin endpoints.
    user_login = api_client.post(
        "/api/auth/login", json={"email": "member@example.com", "password": USER_PASSWORD}
    )
    assert user_login.status_code == 200
    assert user_login.json()["role"] == "user"
    user_headers = {"Authorization": f"Bearer {user_login.json()['access_token']}"}

    # Privilege escalation via registration or custom role headers must fail.
    escalation = api_client.post(
        "/api/auth/register",
        json={"email": "hacker@example.com", "password": USER_PASSWORD, "role": "admin"},
    )
    assert escalation.status_code == 422

    # Admin provisioned via CLI logs in and performs admin operations.
    admin_login = api_client.post(
        "/api/auth/login", json={"email": "admin.cli@example.com", "password": PASSWORD}
    )
    assert admin_login.status_code == 200
    assert admin_login.json()["role"] == "admin"
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    future_time = (datetime.now(timezone.utc) + timedelta(days=15)).isoformat()
    created = api_client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "ADMIN-241",
            "name": "Admin Launch Summit",
            "venue": "Civic Hall",
            "category": "Conference",
            "date_time": future_time,
            "ticket_price": "45.00",
            "available_seats": 10,
        },
    )
    assert created.status_code == 201
    event_id = created.json()["id"]

    # Regular user is blocked from admin event/seat management.
    forbidden_create = api_client.post(
        "/api/events",
        headers={**user_headers, "X-Role": "admin"},
        json={
            "event_code": "HACK-1",
            "name": "Blocked Event",
            "venue": "Nowhere",
            "category": "Tech",
            "date_time": future_time,
            "ticket_price": "10.00",
            "available_seats": 5,
        },
    )
    assert forbidden_create.status_code == 403

    forbidden_seats = api_client.post(
        f"/api/events/{event_id}/add-seats",
        headers=user_headers,
        json={"seats": 5},
    )
    assert forbidden_seats.status_code == 403

    # Regular user can still book & view history normally; original user record intact.
    booked = api_client.post(f"/api/events/{event_id}/book", headers=user_headers, json={"tickets": 2})
    assert booked.status_code == 201
    history = api_client.get("/api/bookings/me", headers=user_headers)
    assert history.status_code == 200
    assert len(history.json()) == 1
    assert history.json()[0]["user_id"] == regular.id
