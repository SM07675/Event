"""HTTP regression coverage for strict JWT validation and live identity."""

import os
from datetime import datetime, timezone

import jwt
import pytest
from sqlalchemy import delete

from app.database import Database
from app.models import User


pytestmark = pytest.mark.integration
PASSWORD = "JwtSecurityTest!2026"
ERROR = {"detail": "Invalid or missing authentication token"}


def register(client, email):
    response = client.post("/api/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return response.json()


def login_token(client, email):
    response = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def signed_claims(user_id, **extra):
    now = int(datetime.now(timezone.utc).timestamp())
    claims = {"sub": str(user_id), "iat": now, "exp": now + 600, **extra}
    return jwt.encode(claims, os.environ["JWT_SECRET_KEY"], algorithm="HS256")


def get_identity(client, token):
    return client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})


def assert_generic_authentication_error(response, token):
    assert response.status_code == 401
    assert response.json() == ERROR
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"
    assert token not in response.text


def test_signed_noninteger_timestamp_returns_generic_authentication_error(api_client):
    account = register(api_client, "jwt-claims@example.com")
    expiration = str(int(datetime.now(timezone.utc).timestamp()) + 600)
    token = signed_claims(account["id"], exp=expiration)

    assert_generic_authentication_error(get_identity(api_client, token), token)


def test_deleted_subject_is_not_reassigned_to_new_account(api_client):
    first_email = "deleted@example.com"
    first = register(api_client, first_email)
    previous_token = login_token(api_client, first_email)
    database = Database()
    try:
        with database.session() as session:
            session.execute(delete(User).where(User.id == first["id"]))
    finally:
        database.dispose()

    replacement_email = "replacement@example.com"
    replacement = register(api_client, replacement_email)
    assert replacement["id"] != first["id"]
    assert_generic_authentication_error(get_identity(api_client, previous_token), previous_token)
    response = get_identity(api_client, login_token(api_client, replacement_email))
    assert response.status_code == 200
    assert response.json() == replacement


def test_protected_identity_ignores_identity_claims_not_from_database(api_client):
    account = register(api_client, "actual@example.com")
    token = signed_claims(account["id"], email="spoofed@example.com", role="admin")

    response = get_identity(api_client, token)
    assert response.status_code == 200
    assert response.json() == account
    assert "spoofed@example.com" not in response.text
