"""Regression coverage for credential verification and enumeration mitigation."""

from unittest.mock import Mock

import pytest
from pwdlib import PasswordHash
from pwdlib.exceptions import HashVerificationError, UnknownHashError
from sqlalchemy import select

from app.database import Database
from app.models import Base, User
from app.schemas import LoginRequest, RegistrationRequest
from app.services import login as login_service
from app.services.login import InvalidCredentialsError, authenticate_user
from app.services.registration import register_user


PASSWORD = "LoginRegression!2026"
UNKNOWN_HASH = "not-a-recognized-password-hash"
MALFORMED_ARGON2_HASH = "$argon2id$v=19$m=65536,t=3,p=4$invalid$invalid"


@pytest.fixture
def login_database():
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        yield database
    finally:
        database.dispose()


@pytest.mark.integration
@pytest.mark.parametrize(
    ("encoded", "expected_error"),
    [(UNKNOWN_HASH, UnknownHashError), (MALFORMED_ARGON2_HASH, HashVerificationError)],
    ids=["unrecognized-hash", "malformed-argon2id"],
)
def test_damaged_stored_hash_fails_closed_with_dummy_verification(
    login_database, monkeypatch, encoded, expected_error
):
    database = login_database
    with database.session() as session:
        session.add(User(email="damaged@example.com", password_hash=encoded, role="user"))

    # Demonstrate that the real hasher raises the intended library exception.
    with pytest.raises(expected_error):
        PasswordHash.recommended().verify(PASSWORD, encoded)

    verify = Mock(wraps=login_service._password_hasher.verify)
    monkeypatch.setattr(login_service._password_hasher, "verify", verify)
    with pytest.raises(InvalidCredentialsError) as failure:
        authenticate_user(database, LoginRequest(email="damaged@example.com", password=PASSWORD))

    assert [call.args[1] for call in verify.call_args_list] == [
        encoded, login_service._dummy_password_hash,
    ]
    assert PASSWORD not in str(failure.value)
    assert encoded not in str(failure.value)
    with database.session() as session:
        assert session.scalar(select(User.password_hash)) == encoded


@pytest.mark.integration
def test_missing_account_and_wrong_password_both_perform_argon2_verification(login_database, monkeypatch):
    database = login_database
    register_user(database, RegistrationRequest(email="known@example.com", password=PASSWORD))
    with database.session() as session:
        stored_hash = session.scalar(select(User.password_hash))

    verify = Mock(wraps=login_service._password_hasher.verify)
    monkeypatch.setattr(login_service._password_hasher, "verify", verify)
    for email in ("known@example.com", "unknown@example.com"):
        with pytest.raises(InvalidCredentialsError):
            authenticate_user(database, LoginRequest(email=email, password="WrongSecret!2026"))

    # Observing the real verification calls is deterministic, unlike a timing
    # threshold that varies with scheduling, hardware and database state.
    assert [call.args[1] for call in verify.call_args_list] == [
        stored_hash, login_service._dummy_password_hash,
    ]


@pytest.mark.integration
def test_successful_dummy_verification_cannot_authenticate_missing_user(login_database, monkeypatch):
    verify = Mock(return_value=True)
    monkeypatch.setattr(login_service._password_hasher, "verify", verify)

    with pytest.raises(InvalidCredentialsError):
        authenticate_user(login_database, LoginRequest(email="unknown@example.com", password=PASSWORD))

    verify.assert_called_once_with(PASSWORD, login_service._dummy_password_hash)


@pytest.mark.integration
def test_registration_and_login_agree_on_canonical_email(login_database):
    registered = register_user(
        login_database, RegistrationRequest(email="Attendee@Example.Com", password=PASSWORD)
    )
    authenticated = authenticate_user(
        login_database, LoginRequest(email="ATTENDEE@EXAMPLE.COM", password=PASSWORD)
    )

    assert authenticated.id == registered.id
    assert authenticated.email == registered.email == "attendee@example.com"
    assert authenticated.role == "user"
    assert PASSWORD not in authenticated.model_dump_json()
