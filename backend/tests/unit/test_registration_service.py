"""Regression coverage for registration's persistence and error boundaries."""

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Base, User
from app.schemas import RegistrationRequest
from app.services.registration import DuplicateEmailError, register_user


PASSWORD = "RegistrationTest!2026"


@pytest.fixture
def registration_database():
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        yield database
    finally:
        database.dispose()


def registration_request(email):
    return RegistrationRequest(email=email, password=PASSWORD)


@pytest.mark.integration
def test_non_unique_integrity_error_propagates_and_transaction_rolls_back(registration_database):
    database = registration_database
    # An actual SQLite constraint failure, not a mocked duplicate-email exception.
    with database.engine.begin() as connection:
        connection.exec_driver_sql(
            """
            CREATE TRIGGER reject_blocked_registration BEFORE INSERT ON users
            WHEN NEW.email = 'blocked@example.com'
            BEGIN
                SELECT RAISE(ABORT, 'test constraint failure');
            END
            """
        )

    with pytest.raises(IntegrityError) as failure:
        register_user(database, registration_request("blocked@example.com"))

    assert failure.value.orig.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_TRIGGER
    with database.session() as session:
        assert session.scalars(select(User)).all() == []

    # Closing the failed transaction leaves later registrations operational.
    user = register_user(database, registration_request("allowed@example.com"))
    assert user.email == "allowed@example.com"
    with database.session() as session:
        assert session.scalars(select(User.email)).all() == ["allowed@example.com"]


@pytest.mark.integration
def test_concurrent_case_insensitive_duplicate_registration_creates_one_user(registration_database):
    database = registration_database
    start = Barrier(2, timeout=10)

    def attempt(email):
        payload = registration_request(email)
        start.wait()
        try:
            user = register_user(database, payload)
            return "created", user.email
        except DuplicateEmailError:
            return "duplicate", email.casefold()

    with ThreadPoolExecutor(max_workers=2) as executor:
        attempts = [executor.submit(attempt, email) for email in ("race@example.com", "RACE@EXAMPLE.COM")]
        results = [attempt.result(timeout=15) for attempt in attempts]

    assert sorted(outcome for outcome, _ in results) == ["created", "duplicate"]
    assert {email for _, email in results} == {"race@example.com"}
    with database.session() as session:
        users = session.scalars(select(User)).all()
        assert len(users) == 1
        assert users[0].email == "race@example.com"
        assert users[0].role == "user"


@pytest.mark.unit
def test_maximum_password_length_is_accepted_without_exposing_the_secret():
    password = "A!b4" * 32
    request = RegistrationRequest(email="attendee@example.com", password=password)

    assert len(request.password.get_secret_value()) == 128
    assert password not in repr(request)


@pytest.mark.unit
def test_password_above_maximum_length_is_rejected():
    with pytest.raises(ValidationError) as failure:
        RegistrationRequest(email="attendee@example.com", password="A!b4" * 32 + "x")

    assert failure.value.errors()[0]["loc"] == ("password",)
