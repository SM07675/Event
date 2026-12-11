"""Regression coverage for JWT claim and signing-configuration boundaries."""

from datetime import datetime, timezone
from secrets import token_urlsafe

import jwt
import pytest

from app.services.tokens import InvalidTokenError, JWTSettings, decode_access_token


pytestmark = pytest.mark.unit


@pytest.fixture
def jwt_settings():
    return JWTSettings.from_environment()


def valid_claims():
    now = int(datetime.now(timezone.utc).timestamp())
    return {"sub": "1", "iat": now - 60, "exp": now + 600}


def sign(claims, settings):
    return jwt.encode(claims, settings.secret_key, algorithm=settings.algorithm)


@pytest.mark.parametrize(
    ("claim", "representation"),
    [("iat", "string"), ("iat", "float"), ("iat", "boolean"), ("exp", "string"), ("exp", "float")],
    ids=["string-iat", "float-iat", "boolean-iat", "string-exp", "float-exp"],
)
def test_signed_coercible_noninteger_timestamp_is_rejected(jwt_settings, claim, representation):
    claims = valid_claims()
    if representation == "string":
        claims[claim] = str(claims[claim])
    elif representation == "float":
        claims[claim] = float(claims[claim])
    else:
        claims[claim] = True
    token = sign(claims, jwt_settings)

    # These tokens really are signed correctly and accepted by PyJWT's numeric
    # coercion; our stricter integer-claim guard must still fail closed.
    decoded = jwt.decode(token, jwt_settings.secret_key, algorithms=["HS256"])
    assert type(decoded[claim]) is not int
    with pytest.raises(InvalidTokenError):
        decode_access_token(token, jwt_settings)


def test_token_expiring_at_current_second_is_rejected(jwt_settings):
    now = int(datetime.now(timezone.utc).timestamp())
    token = sign({"sub": "1", "iat": now - 60, "exp": now}, jwt_settings)
    with pytest.raises(InvalidTokenError):
        decode_access_token(token, jwt_settings)


def test_token_with_reversed_temporal_claims_is_rejected(jwt_settings):
    now = int(datetime.now(timezone.utc).timestamp())
    token = sign({"sub": "1", "iat": now - 30, "exp": now - 60}, jwt_settings)
    with pytest.raises(InvalidTokenError):
        decode_access_token(token, jwt_settings)


@pytest.mark.parametrize("subject", ["01", "+1", str(2**63)], ids=["leading-zero", "explicit-sign", "sqlite-overflow"])
def test_signed_noncanonical_or_out_of_range_subject_is_rejected(jwt_settings, subject):
    claims = valid_claims()
    claims["sub"] = subject
    with pytest.raises(InvalidTokenError):
        decode_access_token(sign(claims, jwt_settings), jwt_settings)


@pytest.mark.parametrize("secret", [" " * 32, "a" * 31], ids=["blank-at-minimum-length", "below-minimum-length"])
def test_signing_key_boundary_fails_without_echoing_secret(monkeypatch, secret):
    monkeypatch.setenv("JWT_SECRET_KEY", secret)
    with pytest.raises(ValueError, match="JWT_SECRET_KEY") as failure:
        JWTSettings.from_environment()
    assert secret not in str(failure.value)


def test_settings_keep_secret_out_of_representation_and_use_safe_defaults(monkeypatch):
    secret = token_urlsafe(32)
    monkeypatch.setenv("JWT_SECRET_KEY", secret)
    monkeypatch.delenv("JWT_ALGORITHM")
    monkeypatch.delenv("ACCESS_TOKEN_EXPIRE_MINUTES")

    settings = JWTSettings.from_environment()
    assert settings.secret_key == secret
    assert settings.algorithm == "HS256"
    assert settings.expire_minutes == 30
    assert secret not in repr(settings)
