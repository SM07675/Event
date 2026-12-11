"""Phase 7 RED contracts using an isolated, test-only administrator route."""

import os
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Annotated

import jwt
import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.testclient import TestClient
from pwdlib import PasswordHash
from sqlalchemy import update

from app import dependencies
from app.database import Database
from app.models import User
from app.schemas import AuthenticatedUser


pytestmark = pytest.mark.integration

ADMIN_URL = "/test-only/admin"
REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"
ME_URL = "/api/auth/me"
PASSWORD = "RoleSecurity!2026"
USER_EMAIL = "regular@example.com"
ADMIN_EMAIL = "administrator@example.com"
FORBIDDEN = {"detail": "Insufficient permissions"}
UNAUTHORIZED = {"detail": "Invalid or missing authentication token"}


def admin_dependency():
    guard = getattr(dependencies, "require_admin", None)
    assert callable(guard), "The reusable require_admin authorization dependency is not implemented"
    return guard


@contextmanager
def role_client():
    """Mount an administrator-only probe in a fresh test app, never in production."""
    guard = admin_dependency()
    from app.main import lifespan, validation_error_handler
    from app.routes.auth import router as auth_router

    application = FastAPI(lifespan=lifespan)
    application.include_router(auth_router)
    application.add_exception_handler(RequestValidationError, validation_error_handler)

    @application.get(ADMIN_URL, response_model=AuthenticatedUser)
    def admin_probe(user: Annotated[AuthenticatedUser, Depends(guard)]):
        return user

    with TestClient(application) as client:
        yield client


def register(client, email=USER_EMAIL):
    response = client.post(REGISTER_URL, json={"email": email, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return response.json()


def seed_user(email, role):
    """Trusted test setup, not an application endpoint or public role assignment."""
    database = Database()
    try:
        with database.session() as session:
            user = User(email=email, password_hash=PasswordHash.recommended().hash(PASSWORD), role=role)
            session.add(user)
            session.flush()
            return {"id": user.id, "email": user.email, "role": user.role}
    finally:
        database.dispose()


def login_token(client, email):
    response = client.post(LOGIN_URL, json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def sign_token(user_id, **extra):
    now = int(datetime.now(timezone.utc).timestamp())
    claims = {"sub": str(user_id), "iat": now, "exp": now + 600, **extra}
    return jwt.encode(claims, os.environ["JWT_SECRET_KEY"], algorithm="HS256")


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def assert_forbidden(response):
    assert response.status_code == 403, response.text
    assert response.json() == FORBIDDEN
    assert "www-authenticate" not in response.headers


def assert_unauthorized(response):
    assert response.status_code == 401, response.text
    assert response.json() == UNAUTHORIZED
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"


def test_admin_dependency_allows_authenticated_admin():
    user = AuthenticatedUser(id=1, email=ADMIN_EMAIL, role="admin")
    assert admin_dependency()(user) == user


def test_admin_dependency_rejects_authenticated_regular_user():
    user = AuthenticatedUser(id=1, email=USER_EMAIL, role="user")
    guard = admin_dependency()
    with pytest.raises(HTTPException) as failure:
        guard(user)
    assert failure.value.status_code == 403
    assert failure.value.detail == FORBIDDEN["detail"]


def test_regular_user_can_access_identity_but_not_admin_route():
    with role_client() as client:
        account = register(client)
        headers = bearer(login_token(client, USER_EMAIL))
        identity = client.get(ME_URL, headers=headers)
        assert identity.status_code == 200
        assert identity.json() == account
        assert_forbidden(client.get(ADMIN_URL, headers=headers))


def test_authenticated_admin_can_access_admin_route():
    with role_client() as client:
        administrator = seed_user(ADMIN_EMAIL, "admin")
        headers = bearer(login_token(client, ADMIN_EMAIL))
        response = client.get(ADMIN_URL, headers=headers)

        assert response.status_code == 200, response.text
        assert response.json() == administrator
        assert PASSWORD not in response.text
        assert "password_hash" not in response.json()


def test_admin_route_requires_authentication():
    with role_client() as client:
        assert_unauthorized(client.get(ADMIN_URL))


@pytest.mark.parametrize("header", ["Bearer not-a-jwt", "Basic dGVzdA=="], ids=["invalid-token", "wrong-scheme"])
def test_admin_route_rejects_invalid_authentication(header):
    with role_client() as client:
        assert_unauthorized(client.get(ADMIN_URL, headers={"Authorization": header}))


def test_admin_route_rejects_token_for_nonexistent_user():
    with role_client() as client:
        assert_unauthorized(client.get(ADMIN_URL, headers=bearer(sign_token(999999))))


@pytest.mark.parametrize("role", ["owner", "ADMIN", ""], ids=["unknown", "wrong-case", "empty"])
def test_invalid_persisted_roles_fail_closed(role):
    with role_client() as client:
        account = seed_user("invalid-role@example.com", role)
        token = sign_token(account["id"])
        response = client.get(ADMIN_URL, headers=bearer(token))

        assert_forbidden(response)
        assert token not in response.text


def test_signed_admin_role_claim_does_not_override_regular_database_role():
    with role_client() as client:
        account = register(client)
        token = sign_token(account["id"], role="admin")
        assert_forbidden(client.get(ADMIN_URL, headers=bearer(token)))


def test_client_role_headers_and_query_parameters_cannot_grant_admin_access():
    with role_client() as client:
        register(client)
        headers = {**bearer(login_token(client, USER_EMAIL)), "X-Role": "admin", "X-Admin": "true"}
        assert_forbidden(client.get(f"{ADMIN_URL}?role=admin", headers=headers))


@pytest.mark.parametrize("privilege", [{"role": "admin"}, {"is_admin": True}], ids=["role", "admin-flag"])
def test_public_registration_and_login_cannot_escalate_privileges(privilege):
    with role_client() as client:
        payload = {"email": USER_EMAIL, "password": PASSWORD, **privilege}
        assert client.post(REGISTER_URL, json=payload).status_code == 422
        account = register(client)
        assert account["role"] == "user"
        assert client.post(LOGIN_URL, json=payload).status_code == 422
        assert_forbidden(client.get(ADMIN_URL, headers=bearer(login_token(client, USER_EMAIL))))


def test_demotion_revokes_admin_access_for_existing_token():
    with role_client() as client:
        administrator = seed_user(ADMIN_EMAIL, "admin")
        headers = bearer(login_token(client, ADMIN_EMAIL))
        assert client.get(ADMIN_URL, headers=headers).status_code == 200

        database = Database()
        try:
            with database.session() as session:
                session.execute(update(User).where(User.id == administrator["id"]).values(role="user"))
        finally:
            database.dispose()

        assert_forbidden(client.get(ADMIN_URL, headers=headers))
        identity = client.get(ME_URL, headers=headers)
        assert identity.status_code == 200
        assert identity.json()["role"] == "user"
