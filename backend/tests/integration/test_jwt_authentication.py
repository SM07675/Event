"""Phase 6 RED contracts for signed bearer tokens and authenticated access."""

import base64
import json
import os
from datetime import datetime, timezone
from secrets import token_urlsafe

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.database import Database
from app.models import User


pytestmark = pytest.mark.integration

REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"
ME_URL = "/api/auth/me"
EMAIL = "jwt-attendee@example.com"
PASSWORD = "EventHubJWT!2026"
TOKEN_ERROR = {"detail": "Invalid or missing authentication token"}


def create_account(client):
    response = client.post(REGISTER_URL, json={"email": EMAIL, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return response.json()


def login_with_token(client):
    response = client.post(LOGIN_URL, json={"email": EMAIL, "password": PASSWORD})
    assert response.status_code == 200, response.text
    body = response.json()
    assert "access_token" in body, "Successful login must issue an access token"
    assert isinstance(body["access_token"], str) and body["access_token"]
    assert body["token_type"] == "bearer"
    return body


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def assert_authentication_error(response):
    assert response.status_code == 401, response.text
    assert response.json() == TOKEN_ERROR
    assert response.headers.get("www-authenticate", "").casefold() == "bearer"


def token_claims(user_id):
    now = int(datetime.now(timezone.utc).timestamp())
    return {"sub": str(user_id), "iat": now, "exp": now + 1800}


def sign_claims(claims, key=None, algorithm="HS256"):
    return jwt.encode(claims, os.environ["JWT_SECRET_KEY"] if key is None else key, algorithm=algorithm)


def decode_logged_in_token(token):
    return jwt.decode(
        token,
        os.environ["JWT_SECRET_KEY"],
        algorithms=["HS256"],
        options={"require": ["sub", "iat", "exp"]},
    )


def test_protected_identity_endpoint_is_documented_in_openapi():
    from app.main import app

    assert ME_URL in app.openapi()["paths"]
    assert "get" in app.openapi()["paths"][ME_URL]


def test_successful_login_issues_signed_token_without_sensitive_claims(api_client):
    account = create_account(api_client)
    body = login_with_token(api_client)
    token = body["access_token"]

    # Preserve Phase 5's public identity response while extending it with a token.
    assert {key: body[key] for key in ("id", "email", "role")} == account
    assert "password" not in body and "password_hash" not in body
    assert PASSWORD not in body["access_token"]
    assert jwt.get_unverified_header(token)["alg"] == "HS256"

    claims = decode_logged_in_token(token)
    assert set(claims) == {"sub", "iat", "exp"}
    assert claims["sub"] == str(account["id"])
    assert isinstance(claims["iat"], int) and isinstance(claims["exp"], int)
    assert claims["exp"] - claims["iat"] == 30 * 60
    assert claims["iat"] <= int(datetime.now(timezone.utc).timestamp()) < claims["exp"]

    with pytest.raises(jwt.InvalidSignatureError):
        jwt.decode(token, token_urlsafe(32), algorithms=["HS256"])


def test_login_respects_configured_token_lifetime(monkeypatch):
    from app.main import app

    monkeypatch.setenv("ACCESS_TOKEN_EXPIRE_MINUTES", "7")
    with TestClient(app) as client:
        create_account(client)
        claims = decode_logged_in_token(login_with_token(client)["access_token"])

    assert claims["exp"] - claims["iat"] == 7 * 60


def test_valid_bearer_token_authenticates_protected_identity_endpoint(api_client):
    account = create_account(api_client)
    token = login_with_token(api_client)["access_token"]

    response = api_client.get(ME_URL, headers=bearer(token))

    assert response.status_code == 200, response.text
    assert response.json() == account
    assert PASSWORD not in response.text
    assert "password_hash" not in response.json()


def test_protected_endpoint_requires_bearer_token(api_client):
    assert_authentication_error(api_client.get(ME_URL))


@pytest.mark.parametrize(
    "header", ["Bearer not-a-jwt", "Basic dGVzdA==", "Bearer"],
    ids=["malformed-token", "wrong-authentication-scheme", "missing-bearer-value"],
)
def test_invalid_authorization_headers_are_rejected(api_client, header):
    assert_authentication_error(api_client.get(ME_URL, headers={"Authorization": header}))


@pytest.mark.parametrize("segment", ["payload", "signature"])
def test_tampered_token_is_rejected(api_client, segment):
    account = create_account(api_client)
    token = login_with_token(api_client)["access_token"]
    header, payload, signature = token.split(".")
    if segment == "payload":
        claims = decode_logged_in_token(token)
        claims["sub"] = str(account["id"] + 1)
        payload = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()
    else:
        signature = ("A" if signature[0] != "A" else "B") + signature[1:]
    tampered = ".".join((header, payload, signature))

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(tampered)))


def test_expired_correctly_signed_token_is_rejected(api_client):
    account = create_account(api_client)
    now = int(datetime.now(timezone.utc).timestamp())
    expired = sign_claims({"sub": str(account["id"]), "iat": now - 120, "exp": now - 60})

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(expired)))


def test_token_signed_with_different_secret_is_rejected(api_client):
    account = create_account(api_client)
    foreign_token = sign_claims(token_claims(account["id"]), key=token_urlsafe(32))

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(foreign_token)))


@pytest.mark.parametrize("algorithm", ["none", "HS384"], ids=["unsigned", "unexpected-algorithm"])
def test_unsigned_or_unapproved_algorithm_tokens_are_rejected(api_client, algorithm):
    account = create_account(api_client)
    token = sign_claims(
        token_claims(account["id"]), key="" if algorithm == "none" else None, algorithm=algorithm
    )

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(token)))


@pytest.mark.parametrize("missing_claim", ["sub", "iat", "exp"])
def test_signed_tokens_must_contain_required_claims(api_client, missing_claim):
    account = create_account(api_client)
    claims = token_claims(account["id"])
    del claims[missing_claim]

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(sign_claims(claims))))


@pytest.mark.parametrize(
    "subject", ["not-a-user-id", "0", "999999999", 1],
    ids=["non-numeric", "zero", "nonexistent-user", "non-string"],
)
def test_invalid_or_unknown_token_subject_is_rejected(api_client, subject):
    claims = token_claims(1)
    claims["sub"] = subject

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(sign_claims(claims))))


def test_token_issued_in_the_future_is_rejected(api_client):
    account = create_account(api_client)
    now = int(datetime.now(timezone.utc).timestamp())
    token = sign_claims({"sub": str(account["id"]), "iat": now + 300, "exp": now + 2100})

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(token)))


def test_deleted_user_cannot_use_previously_issued_token(api_client):
    account = create_account(api_client)
    token = login_with_token(api_client)["access_token"]
    database = Database()
    try:
        with database.session() as session:
            session.execute(delete(User).where(User.id == account["id"]))
    finally:
        database.dispose()

    assert_authentication_error(api_client.get(ME_URL, headers=bearer(token)))


def test_rotating_environment_signing_key_invalidates_old_tokens(monkeypatch):
    from app.main import app

    with TestClient(app) as first_client:
        create_account(first_client)
        previous_token = login_with_token(first_client)["access_token"]

    monkeypatch.setenv("JWT_SECRET_KEY", token_urlsafe(32))
    with TestClient(app) as second_client:
        assert_authentication_error(second_client.get(ME_URL, headers=bearer(previous_token)))
        current_token = login_with_token(second_client)["access_token"]
        decode_logged_in_token(current_token)
        assert second_client.get(ME_URL, headers=bearer(current_token)).status_code == 200


@pytest.mark.parametrize("secret", [None, "", "too-short"], ids=["missing", "blank", "weak"])
def test_application_rejects_missing_or_weak_jwt_secret(monkeypatch, tmp_path, secret):
    from app.main import app

    # Ensure the test cannot pick up an unrelated developer .env file.
    monkeypatch.chdir(tmp_path)
    if secret is None:
        monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    else:
        monkeypatch.setenv("JWT_SECRET_KEY", secret)

    with pytest.raises(ValueError, match="JWT_SECRET_KEY") as failure:
        with TestClient(app):
            pass
    if secret:
        assert secret not in str(failure.value)


def test_application_rejects_unsigned_algorithm_configuration(monkeypatch):
    from app.main import app

    monkeypatch.setenv("JWT_ALGORITHM", "none")
    with pytest.raises(ValueError, match="JWT_ALGORITHM"):
        with TestClient(app):
            pass


@pytest.mark.parametrize("minutes", ["0", "-1", "not-an-int"], ids=["zero", "negative", "non-integer"])
def test_application_rejects_invalid_token_lifetime_configuration(monkeypatch, minutes):
    from app.main import app

    monkeypatch.setenv("ACCESS_TOKEN_EXPIRE_MINUTES", minutes)
    with pytest.raises(ValueError, match="ACCESS_TOKEN_EXPIRE_MINUTES"):
        with TestClient(app):
            pass
