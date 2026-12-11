"""Environment-configured JWT issuance and verified subject extraction."""

import os
from dataclasses import dataclass, field
from datetime import datetime, timezone

import jwt


MAX_SQLITE_USER_ID = 2**63 - 1


class InvalidTokenError(Exception):
    """The bearer token cannot authenticate a user."""


@dataclass(frozen=True)
class JWTSettings:
    secret_key: str = field(repr=False)
    algorithm: str
    expire_minutes: int

    @classmethod
    def from_environment(cls) -> "JWTSettings":
        secret = os.environ.get("JWT_SECRET_KEY", "")
        if len(secret.encode("utf-8")) < 32 or not secret.strip():
            raise ValueError("JWT_SECRET_KEY must be a nonblank secret of at least 32 bytes")

        algorithm = os.environ.get("JWT_ALGORITHM", "HS256")
        if algorithm != "HS256":
            raise ValueError("JWT_ALGORITHM must be HS256")

        try:
            expire_minutes = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
        except ValueError:
            raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer") from None
        if expire_minutes <= 0:
            raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer")

        return cls(secret_key=secret, algorithm=algorithm, expire_minutes=expire_minutes)


def create_access_token(user_id: int, settings: JWTSettings) -> str:
    issued_at = int(datetime.now(timezone.utc).timestamp())
    claims = {
        "sub": str(user_id),
        "iat": issued_at,
        "exp": issued_at + settings.expire_minutes * 60,
    }
    return jwt.encode(claims, settings.secret_key, algorithm=settings.algorithm)


def decode_access_token(token: str, settings: JWTSettings) -> int:
    """Authenticate a signature, validate temporal claims and return a user ID."""
    try:
        claims = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.algorithm],
            options={"require": ["sub", "iat", "exp"]},
        )
        # SQLite user IDs must be canonical positive, signed-64-bit integers.
        subject = claims["sub"]
        user_id = int(subject)
        if subject != str(user_id) or not 0 < user_id <= MAX_SQLITE_USER_ID:
            raise InvalidTokenError

        issued_at = claims["iat"]
        expires_at = claims["exp"]
        if (
            type(issued_at) is not int
            or type(expires_at) is not int
            or expires_at <= issued_at
        ):
            raise InvalidTokenError
    except (jwt.InvalidTokenError, ValueError, TypeError, OverflowError):
        raise InvalidTokenError from None

    return user_id
