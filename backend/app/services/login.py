"""Credential verification with generic authentication failures."""

from secrets import token_urlsafe

from pwdlib import PasswordHash
from pwdlib.exceptions import HashVerificationError, UnknownHashError
from sqlalchemy import select

from app.database import Database
from app.models import User
from app.roles import is_valid_role
from app.schemas import AuthenticatedUser, LoginRequest


class InvalidCredentialsError(Exception):
    """The supplied credentials could not be authenticated."""


_password_hasher = PasswordHash.recommended()
# Match the normal Argon2 verification cost even when the email has no account.
# Never use the dummy verification result to authenticate a missing user.
_dummy_password_hash = _password_hasher.hash(token_urlsafe(32))


def _verify_password(password: str, encoded: str) -> bool:
    """Verify a credential without exposing errors from a damaged stored hash."""
    try:
        return _password_hasher.verify(password, encoded)
    except (UnknownHashError, HashVerificationError):
        # Fail closed and retain a comparable verification workload even when
        # the stored hash is unusable. No library error details escape.
        _password_hasher.verify(password, _dummy_password_hash)
        return False


def authenticate_user(database: Database, request: LoginRequest) -> AuthenticatedUser:
    email = str(request.email).casefold()
    password = request.password.get_secret_value()

    with database.session() as session:
        user = session.execute(
            select(User.id, User.email, User.password_hash, User.role).where(User.email == email)
        ).one_or_none()

    encoded = user.password_hash if user is not None else _dummy_password_hash
    verified = _verify_password(password, encoded)

    if not verified or user is None or not is_valid_role(user.role):
        raise InvalidCredentialsError

    return AuthenticatedUser(id=user.id, email=user.email, role=user.role)
