"""Create an administrator from a trusted local terminal, not an HTTP route."""

import argparse
import getpass
import sys
import warnings

from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError

from app.database import Database
from app.models import Base
from app.schemas import RegistrationRequest
from app.services.registration import DuplicateEmailError, provision_admin


def _persist_admin(request: RegistrationRequest) -> None:
    """Own the local database lifecycle, including failed provisioning attempts."""
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        provision_admin(database, request)
    finally:
        database.dispose()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Provision a new EventHub administrator locally.")
    parser.add_argument("email", help="Email of the new administrator")
    args, extras = parser.parse_known_args(argv)
    if extras:
        print("Only an email argument is accepted; enter the password interactively.", file=sys.stderr)
        return 1

    try:
        with warnings.catch_warnings():
            # getpass can otherwise fall back to echoed input on some terminals.
            warnings.simplefilter("error", getpass.GetPassWarning)
            password = getpass.getpass("Administrator password: ")
            confirmation = getpass.getpass("Confirm password: ")
    except (getpass.GetPassWarning, EOFError, KeyboardInterrupt):
        print("Password entry cancelled or unavailable in a secure terminal.", file=sys.stderr)
        return 1

    if password != confirmation:
        print("Passwords do not match.", file=sys.stderr)
        return 1

    try:
        request = RegistrationRequest(email=args.email, password=password)
    except ValidationError:
        print("Invalid administrator email or password. Use a valid email and 12–128 characters.", file=sys.stderr)
        return 1

    try:
        _persist_admin(request)
    except DuplicateEmailError:
        print("Account already exists; no role or password was changed.", file=sys.stderr)
        return 1
    except (SQLAlchemyError, OSError, ValueError):
        print("Could not provision administrator account.", file=sys.stderr)
        return 1

    print("Administrator account created.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
