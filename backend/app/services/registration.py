"""Registration service with password hashing and atomic email uniqueness."""

import sqlite3
from typing import Literal

from pwdlib import PasswordHash
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import User
from app.schemas import AuthenticatedUser, RegisteredUser, RegistrationRequest


class DuplicateEmailError(Exception):
    """The normalized email is already registered."""


_password_hasher = PasswordHash.recommended()


def _create_user(
    database: Database, request: RegistrationRequest, *, role: Literal["user", "admin"]
) -> AuthenticatedUser:
    email = str(request.email).casefold()
    password_hash = _password_hasher.hash(request.password.get_secret_value())

    try:
        with database.session() as session:
            user = User(email=email, password_hash=password_hash, role=role)
            session.add(user)
            session.flush()
            result = AuthenticatedUser(id=user.id, email=user.email, role=role)
    except IntegrityError as exc:
        # Only a uniqueness violation is an email conflict; unexpected
        # integrity failures must remain visible as database errors.
        constraint_code = getattr(exc.orig, "sqlite_errorcode", None)
        if constraint_code == sqlite3.SQLITE_CONSTRAINT_UNIQUE:
            raise DuplicateEmailError from exc
        raise

    return result


def register_user(database: Database, request: RegistrationRequest) -> RegisteredUser:
    """Public registration always assigns the regular-user role."""
    user = _create_user(database, request, role="user")
    return RegisteredUser(id=user.id, email=user.email, role="user")


def provision_admin(database: Database, request: RegistrationRequest) -> AuthenticatedUser:
    """Trusted offline provisioning; never elevate or overwrite an existing account."""
    return _create_user(database, request, role="admin")
