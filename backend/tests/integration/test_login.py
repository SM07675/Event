"""RED contracts for credential-only login; JWT issuance belongs to Phase 6."""

import pytest
from pwdlib import PasswordHash
from sqlalchemy import select

from app.database import Database
from app.models import User


pytestmark = pytest.mark.integration

LOGIN_URL = "/api/auth/login"
REGISTER_URL = "/api/auth/register"
EMAIL = "attendee@example.com"
PASSWORD = "EventHubLogin!2026"
INVALID_CREDENTIALS = {"detail": "Invalid email or password"}


def register_account(api_client, email=EMAIL, password=PASSWORD):
    response = api_client.post(REGISTER_URL, json={"email": email, "password": password})
    assert response.status_code == 201, response.text
    return response.json()


def login(api_client, email=EMAIL, password=PASSWORD):
    return api_client.post(LOGIN_URL, json={"email": email, "password": password})


def stored_password_hash(email):
    database = Database()
    try:
        with database.session() as session:
            return session.scalar(select(User.password_hash).where(User.email == email))
    finally:
        database.dispose()


def assert_safe_login(response, expected_user, password):
    assert response.status_code == 200, response.text
    user = response.json()
    assert user["id"] == expected_user["id"]
    assert user["email"] == expected_user["email"]
    assert user["role"] == expected_user["role"]
    assert "password" not in user
    assert "password_hash" not in user
    assert password not in response.text


def assert_generic_credential_error(response, attempted_password):
    assert response.status_code == 401, response.text
    assert response.json() == INVALID_CREDENTIALS
    assert attempted_password not in response.text


def assert_safe_validation_error(response, payload):
    assert response.status_code == 422, response.text
    password = payload.get("password")
    if password:
        assert str(password) not in response.text
    details = response.json()["detail"]
    assert isinstance(details, list) and details
    for detail in details:
        assert "input" not in detail
        assert "ctx" not in detail


def test_login_endpoint_is_documented_in_openapi():
    from app.main import app

    assert LOGIN_URL in app.openapi()["paths"]
    assert "post" in app.openapi()["paths"][LOGIN_URL]


def test_registered_user_can_log_in_without_exposing_credentials(api_client):
    registered = register_account(api_client)
    response = login(api_client)

    assert_safe_login(response, registered, PASSWORD)
    assert stored_password_hash(EMAIL) not in response.text


@pytest.mark.parametrize("incorrect_password", ["DifferentSecret!2026", "wrong"], ids=["wrong-password", "short-guess"])
def test_incorrect_password_is_rejected(api_client, incorrect_password):
    register_account(api_client)
    assert_generic_credential_error(login(api_client, password=incorrect_password), incorrect_password)


def test_unregistered_email_is_rejected(api_client):
    assert_generic_credential_error(login(api_client, email="unknown@example.com"), PASSWORD)


def test_unknown_email_and_wrong_password_have_identical_error_responses(api_client):
    register_account(api_client)
    incorrect = "DifferentSecret!2026"
    wrong_password = login(api_client, password=incorrect)
    unknown_email = login(api_client, email="unknown@example.com", password=incorrect)

    assert_generic_credential_error(wrong_password, incorrect)
    assert_generic_credential_error(unknown_email, incorrect)
    assert wrong_password.status_code == unknown_email.status_code
    assert wrong_password.json() == unknown_email.json()


@pytest.mark.parametrize(
    "email", ["not-an-email", "missing-domain@", "", 12345],
    ids=["malformed", "missing-domain", "empty", "non-string"],
)
def test_invalid_login_email_is_rejected_without_echoing_password(api_client, email):
    payload = {"email": email, "password": PASSWORD}
    assert_safe_validation_error(api_client.post(LOGIN_URL, json=payload), payload)


@pytest.mark.parametrize(
    "password", ["", 123456789012, "A!b4" * 32 + "x"],
    ids=["empty", "non-string", "above-maximum-length"],
)
def test_invalid_login_password_input_is_rejected_safely(api_client, password):
    payload = {"email": EMAIL, "password": password}
    assert_safe_validation_error(api_client.post(LOGIN_URL, json=payload), payload)


@pytest.mark.parametrize(
    "payload", [{"email": EMAIL}, {"password": PASSWORD}, {}],
    ids=["missing-password", "missing-email", "missing-both"],
)
def test_missing_login_fields_are_rejected_safely(api_client, payload):
    assert_safe_validation_error(api_client.post(LOGIN_URL, json=payload), payload)


@pytest.mark.parametrize("email", [EMAIL.upper(), "Attendee@Example.Com"], ids=["uppercase", "mixed-case"])
def test_login_matches_email_case_insensitively(api_client, email):
    registered = register_account(api_client)
    assert_safe_login(login(api_client, email=email), registered, PASSWORD)


def test_login_verifies_an_independently_persisted_argon2id_hash(api_client):
    # The correct credential is deliberately seeded without the registration
    # endpoint to require verification of the actual persisted Argon2id hash.
    encoded = PasswordHash.recommended().hash(PASSWORD)
    database = Database()
    try:
        with database.session() as session:
            user = User(email=EMAIL, password_hash=encoded, role="user")
            session.add(user)
            session.flush()
            expected = {"id": user.id, "email": user.email, "role": user.role}
    finally:
        database.dispose()

    response = login(api_client)
    assert_safe_login(response, expected, PASSWORD)
    assert encoded not in response.text
    assert PasswordHash.recommended().verify(PASSWORD, stored_password_hash(EMAIL))


def test_stored_password_hash_cannot_be_used_as_a_login_password(api_client):
    registered = register_account(api_client)
    encoded = stored_password_hash(EMAIL)
    assert encoded.startswith("$argon2id$")

    assert_generic_credential_error(login(api_client, password=encoded), encoded)
    assert_safe_login(login(api_client), registered, PASSWORD)


def test_incorrect_login_does_not_change_persisted_credentials(api_client):
    registered = register_account(api_client)
    original_hash = stored_password_hash(EMAIL)
    incorrect = "DifferentSecret!2026"

    assert_generic_credential_error(login(api_client, password=incorrect), incorrect)
    assert stored_password_hash(EMAIL) == original_hash
    assert_safe_login(login(api_client), registered, PASSWORD)


@pytest.mark.parametrize("privilege", [{"role": "admin"}, {"is_admin": True}], ids=["role", "flag"])
def test_login_rejects_client_supplied_privileges(api_client, privilege):
    register_account(api_client)
    payload = {"email": EMAIL, "password": PASSWORD, **privilege}
    assert_safe_validation_error(api_client.post(LOGIN_URL, json=payload), payload)
