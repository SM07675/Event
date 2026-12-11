"""Regression tests for existing trusted-role and administrator CLI behavior."""

import getpass
import runpy
import sys

import pytest
from pwdlib import PasswordHash
from sqlalchemy import select

from app import create_admin
from app.database import Database
from app.models import Base, User
from app.schemas import LoginRequest, RegistrationRequest
from app.services.login import InvalidCredentialsError, authenticate_user
from app.services.registration import provision_admin, register_user


pytestmark = pytest.mark.integration
PASSWORD = "AdminRegression!2026"
EMAIL = "admin-regression@example.com"


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


def confirm_password(monkeypatch):
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: PASSWORD)


def test_cli_rejects_password_arguments_before_prompting(monkeypatch, capsys, test_database_path):
    def unexpected_prompt(_prompt):
        pytest.fail("Command-line passwords must be rejected before prompting")

    monkeypatch.setattr(getpass, "getpass", unexpected_prompt)
    assert create_admin.main([EMAIL, "--password", PASSWORD]) == 1
    output = capsys.readouterr()
    assert "enter the password interactively" in output.err
    assert PASSWORD not in output.out + output.err
    assert not test_database_path.exists()


@pytest.mark.parametrize("role", ["user", "admin"])
def test_cli_duplicate_preserves_existing_role_and_password(database, monkeypatch, capsys, role):
    provision = register_user if role == "user" else provision_admin
    account = provision(database, RegistrationRequest(email=EMAIL, password="OriginalSecret!2026"))
    with database.session() as session:
        original_hash = session.scalar(select(User.password_hash).where(User.id == account.id))

    confirm_password(monkeypatch)
    assert create_admin.main([EMAIL.upper()]) == 1
    output = capsys.readouterr()
    assert "Account already exists; no role or password was changed." in output.err
    assert PASSWORD not in output.out + output.err
    assert original_hash not in output.out + output.err
    with database.session() as session:
        users = session.scalars(select(User)).all()
        assert len(users) == 1
        assert (users[0].id, users[0].role, users[0].password_hash) == (
            account.id, role, original_hash
        )


def test_cli_handles_real_database_open_failure_without_leaking_details(monkeypatch, capsys, tmp_path):
    # SQLite cannot open a directory as a database file.
    directory = tmp_path / "private-database-location"
    directory.mkdir()
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{directory.as_posix()}")
    confirm_password(monkeypatch)

    assert create_admin.main([EMAIL]) == 1
    output = capsys.readouterr()
    assert output.err.strip() == "Could not provision administrator account."
    assert not output.out
    assert PASSWORD not in output.err
    assert directory.name not in output.err


def test_cli_module_entrypoint_provisions_admin(monkeypatch, capsys, test_database_path):
    confirm_password(monkeypatch)
    monkeypatch.setattr(sys, "argv", ["app.create_admin", EMAIL])

    with pytest.raises(SystemExit) as exit_status:
        runpy.run_path(create_admin.__file__, run_name="__main__")

    assert exit_status.value.code == 0
    output = capsys.readouterr()
    assert "Administrator account created." in output.out
    assert PASSWORD not in output.out + output.err
    assert test_database_path.exists()
    database = Database()
    try:
        with database.session() as session:
            account = session.scalar(select(User).where(User.email == EMAIL))
            assert account.role == "admin"
            assert PasswordHash.recommended().verify(PASSWORD, account.password_hash)
    finally:
        database.dispose()


@pytest.mark.parametrize("role", ["owner", "ADMIN", ""], ids=["unknown", "wrong-case", "empty"])
def test_login_rejects_invalid_stored_role_even_with_correct_password(database, role):
    with database.session() as session:
        session.add(User(email=EMAIL, password_hash=PasswordHash.recommended().hash(PASSWORD), role=role))

    with pytest.raises(InvalidCredentialsError) as failure:
        authenticate_user(database, LoginRequest(email=EMAIL, password=PASSWORD))

    assert str(failure.value) == ""
