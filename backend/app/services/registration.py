"""Registration service with password hashing and atomic email uniqueness."""

import sqlite3

from pwdlib import PasswordHash
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import User
from app.schemas import RegisteredUser, RegistrationRequest


class DuplicateEmailError(Exception):
    """The normalized email is already registered."""


_password_hasher = PasswordHash.recommended()


def register_user(database: Database, request: RegistrationRequest) -> RegisteredUser:
    email = str(request.email).casefold()
    password_hash = _password_hasher.hash(request.password.get_secret_value())

    try:
        with database.session() as session:
            user = User(email=email, password_hash=password_hash, role="user")
            session.add(user)
            session.flush()
            result = RegisteredUser(id=user.id, email=user.email, role="user")
    except IntegrityError as exc:
        # Only a uniqueness violation is an email conflict; unexpected
        # integrity failures must remain visible as database errors.
        constraint_code = getattr(exc.orig, "sqlite_errorcode", None)
        if constraint_code == sqlite3.SQLITE_CONSTRAINT_UNIQUE:
            raise DuplicateEmailError from exc
        raise

    return result
