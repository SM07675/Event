"""RED contracts for public user registration and persistent credentials."""

import pytest
from pwdlib import PasswordHash
from sqlalchemy import text

from app.database import Database


pytestmark = pytest.mark.integration

REGISTER_URL = "/api/auth/register"
EMAIL = "attendee@example.com"
PASSWORD = "EventHubTest!2026"


def register(api_client, email=EMAIL, password=PASSWORD):
    response = api_client.post(REGISTER_URL, json={"email": email, "password": password})
    assert response.status_code == 201, response.text
    return response.json()


def read_persisted_user(email):
    """Read the actual SQLite file using an independent, newly opened engine."""
    database = Database()
    try:
        with database.session() as session:
            row = session.execute(
                text("SELECT id, email, password_hash, role FROM users WHERE email = :email"),
                {"email": email},
            ).mappings().one()
            return dict(row)
    finally:
        database.dispose()


def test_registration_endpoint_is_documented_in_openapi():
    from app.main import app

    assert REGISTER_URL in app.openapi()["paths"]
    assert "post" in app.openapi()["paths"][REGISTER_URL]


def test_successful_registration_returns_safe_public_user(api_client):
    user = register(api_client)

    assert user["id"]
    assert user["email"] == EMAIL
    assert user["role"] == "user"
    assert "password" not in user
    assert "password_hash" not in user


@pytest.mark.parametrize("duplicate_email", [EMAIL, EMAIL.upper()], ids=["exact", "different-case"])
def test_duplicate_email_is_rejected(api_client, duplicate_email):
    register(api_client)

    response = api_client.post(
        REGISTER_URL, json={"email": duplicate_email, "password": "AnotherPassword!2026"}
    )

    assert response.status_code == 409, response.text
    assert "email" in response.text.lower()
    database = Database()
    try:
        with database.session() as session:
            assert session.execute(text("SELECT COUNT(*) FROM users")).scalar_one() == 1
    finally:
        database.dispose()


@pytest.mark.parametrize("email", ["not-an-email", "missing-domain@", "@example.com", ""], ids=[
    "malformed", "missing-domain", "missing-local-part", "empty",
])
def test_invalid_email_is_rejected(api_client, email):
    response = api_client.post(REGISTER_URL, json={"email": email, "password": PASSWORD})
    assert response.status_code == 422, response.text


@pytest.mark.parametrize(
    "payload",
    [{"email": EMAIL}, {"password": PASSWORD}, {}],
    ids=["missing-password", "missing-email", "missing-both"],
)
def test_missing_registration_fields_are_rejected(api_client, payload):
    response = api_client.post(REGISTER_URL, json=payload)
    assert response.status_code == 422, response.text


@pytest.mark.parametrize(
    "password", ["", "short", "12345678", "Almost12!Ab"],
    ids=["empty", "short", "eight-digit-password", "eleven-character-boundary"],
)
def test_weak_password_is_rejected(api_client, password):
    response = api_client.post(REGISTER_URL, json={"email": EMAIL, "password": password})
    assert response.status_code == 422, response.text


def test_twelve_character_password_is_accepted(api_client):
    user = register(api_client, password="Strong12!AbC")
    assert user["email"] == EMAIL


@pytest.mark.parametrize(
    "payload",
    [{"email": 12345, "password": PASSWORD}, {"email": EMAIL, "password": 123456789012}],
    ids=["non-string-email", "non-string-password"],
)
def test_invalid_input_types_are_rejected(api_client, payload):
    response = api_client.post(REGISTER_URL, json=payload)
    assert response.status_code == 422, response.text


def test_passwords_are_securely_hashed_and_individually_salted(api_client):
    register(api_client)
    second_email = "second@example.com"
    register(api_client, email=second_email)

    first_hash = read_persisted_user(EMAIL)["password_hash"]
    second_hash = read_persisted_user(second_email)["password_hash"]
    verifier = PasswordHash.recommended()

    for password_hash in (first_hash, second_hash):
        assert password_hash != PASSWORD
        assert password_hash.startswith("$argon2id$")
        assert verifier.verify(PASSWORD, password_hash)
        assert not verifier.verify("incorrect-password", password_hash)
    assert first_hash != second_hash


def test_registered_user_persists_in_file_backed_database(api_client, test_database_path):
    user = register(api_client)

    assert test_database_path.is_file()
    stored = read_persisted_user(EMAIL)
    assert str(stored["id"]) == str(user["id"])
    assert stored["email"] == EMAIL
    assert stored["role"] == "user"


@pytest.mark.parametrize("privilege", [{"role": "admin"}, {"is_admin": True}], ids=["role", "flag"])
def test_public_registration_cannot_assign_administrator_privileges(api_client, privilege):
    response = api_client.post(
        REGISTER_URL,
        json={"email": EMAIL, "password": PASSWORD, **privilege},
    )

    assert response.status_code == 422, response.text
    # A subsequent legitimate request must be able to create this account as a normal user.
    user = register(api_client)
    assert user["role"] == "user"
    assert read_persisted_user(EMAIL)["role"] == "user"
