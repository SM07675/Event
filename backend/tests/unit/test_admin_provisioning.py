"""RED contracts for trusted, local-only administrator provisioning."""

import getpass
import importlib
import importlib.util

import pytest
from pwdlib import PasswordHash
from sqlalchemy import select

from app.database import Database
from app.models import Base, User
from app.schemas import RegistrationRequest
from app.services import registration
from app.services.registration import DuplicateEmailError, register_user


pytestmark = pytest.mark.integration
PASSWORD = "ProvisionAdmin!2026"


def provisioner():
    service = getattr(registration, "provision_admin", None)
    assert callable(service), "Trusted admin provisioning service is not implemented"
    return service


def admin_cli():
    assert importlib.util.find_spec("app.create_admin") is not None, "Local admin provisioning command is not implemented"
    return importlib.import_module("app.create_admin")


@pytest.fixture
def database():
    db = Database()
    try:
        Base.metadata.create_all(db.engine)
        yield db
    finally:
        db.dispose()


def request(email):
    return RegistrationRequest(email=email, password=PASSWORD)


def test_provision_admin_creates_persisted_admin_with_argon2_hash(database):
    account = provisioner()(database, request("Admin@Example.Com"))
    assert account.email == "admin@example.com"
    assert account.role == "admin"
    assert PASSWORD not in account.model_dump_json()
    with database.session() as session:
        user = session.scalar(select(User).where(User.id == account.id))
        assert user.role == "admin"
        assert user.password_hash.startswith("$argon2id$")
        assert PasswordHash.recommended().verify(PASSWORD, user.password_hash)


def test_provisioning_never_promotes_existing_regular_account(database):
    provision = provisioner()
    existing = register_user(database, request("existing@example.com"))
    with database.session() as session:
        original_hash = session.scalar(select(User.password_hash).where(User.id == existing.id))

    with pytest.raises(DuplicateEmailError):
        provision(database, request("EXISTING@EXAMPLE.COM"))

    with database.session() as session:
        users = session.scalars(select(User)).all()
        assert len(users) == 1
        assert users[0].role == "user"
        assert users[0].password_hash == original_hash


def test_provisioning_duplicate_admin_does_not_change_existing_credentials(database):
    provision = provisioner()
    account = provision(database, request("admin@example.com"))
    with database.session() as session:
        original_hash = session.scalar(select(User.password_hash).where(User.id == account.id))

    with pytest.raises(DuplicateEmailError):
        provision(database, RegistrationRequest(email="ADMIN@EXAMPLE.COM", password="DifferentAdmin!2026"))

    with database.session() as session:
        users = session.scalars(select(User)).all()
        assert len(users) == 1
        assert users[0].role == "admin"
        assert users[0].password_hash == original_hash


def prompt_passwords(monkeypatch, values):
    answers = iter(values)
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: next(answers))


def test_local_command_prompts_for_password_and_creates_admin(monkeypatch, capsys):
    command = admin_cli()
    prompt_passwords(monkeypatch, [PASSWORD, PASSWORD])
    assert command.main(["admin@example.com"]) == 0
    output = capsys.readouterr()
    assert PASSWORD not in output.out + output.err
    assert "$argon2id$" not in output.out + output.err
    database = Database()
    try:
        with database.session() as session:
            user = session.scalar(select(User).where(User.email == "admin@example.com"))
            assert user.role == "admin"
            assert PasswordHash.recommended().verify(PASSWORD, user.password_hash)
    finally:
        database.dispose()


def test_local_command_rejects_mismatched_passwords(monkeypatch, capsys, test_database_path):
    command = admin_cli()
    prompt_passwords(monkeypatch, [PASSWORD, "DifferentAdmin!2026"])
    assert command.main(["admin@example.com"]) != 0
    output = capsys.readouterr()
    assert PASSWORD not in output.out + output.err
    assert not test_database_path.exists()


@pytest.mark.parametrize(
    ("email", "password"), [("bad-email", PASSWORD), ("admin@example.com", "short")],
    ids=["invalid-email", "weak-password"],
)
def test_local_command_rejects_invalid_credentials_without_echoing_them(
    monkeypatch, capsys, test_database_path, email, password
):
    command = admin_cli()
    prompt_passwords(monkeypatch, [password, password])
    assert command.main([email]) != 0
    output = capsys.readouterr()
    assert password not in output.out + output.err
    assert not test_database_path.exists()


def test_local_command_fails_closed_if_password_cannot_be_hidden(monkeypatch, capsys, test_database_path):
    command = admin_cli()

    def insecure_terminal(_prompt):
        raise getpass.GetPassWarning("Terminal cannot hide input")

    monkeypatch.setattr(getpass, "getpass", insecure_terminal)
    assert command.main(["admin@example.com"]) != 0
    assert not test_database_path.exists()
    assert "$argon2id$" not in capsys.readouterr().err
