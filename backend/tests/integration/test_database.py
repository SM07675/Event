"""RED-phase contracts for the file-backed SQLAlchemy database infrastructure."""

from contextlib import contextmanager
from pathlib import Path
from unittest.mock import Mock

import pytest


pytestmark = pytest.mark.integration


@contextmanager
def open_database(url=None):
    """Exercise the future public database API with a test-only environment."""
    from app.database import Database

    database = Database() if url is None else Database(url)
    try:
        yield database
    finally:
        database.dispose()


def create_probe_table(database):
    """A test-only table, independent of any future business model."""
    from sqlalchemy import text

    with database.session() as session:
        session.execute(
            text("CREATE TABLE probe (id INTEGER PRIMARY KEY, value TEXT NOT NULL UNIQUE)")
        )


def test_connects_to_configured_file_backed_sqlite_database(test_database_path):
    with open_database() as database:
        assert database.engine.dialect.name == "sqlite"
        assert Path(database.engine.url.database).resolve() == test_database_path.resolve()

        with database.engine.connect() as connection:
            assert connection.exec_driver_sql("SELECT 1").scalar_one() == 1

        assert test_database_path.is_file()


def test_explicit_database_url_creates_missing_parent_directories(tmp_path, test_database_path):
    database_path = tmp_path / "nested" / "data" / "eventhub.sqlite3"
    url = f"sqlite:///{database_path.as_posix()}"

    with open_database(url) as database:
        with database.engine.connect() as connection:
            assert connection.exec_driver_sql("SELECT 1").scalar_one() == 1

        assert database_path.is_file()
        assert not test_database_path.exists()


def test_sqlite_foreign_keys_are_enabled_for_database_connections():
    with open_database() as database:
        with database.engine.connect() as connection:
            assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1


def test_committed_data_persists_after_database_is_reopened():
    with open_database() as database:
        from sqlalchemy import text

        create_probe_table(database)
        with database.session() as session:
            session.execute(text("INSERT INTO probe (value) VALUES (:value)"), {"value": "saved"})

    # The first engine has been disposed. A new engine must read the same file.
    with open_database() as reopened_database:
        with reopened_database.session() as session:
            assert session.execute(text("SELECT value FROM probe")).scalar_one() == "saved"


def test_session_is_independent_and_closed_after_normal_exit(monkeypatch):
    with open_database() as database:
        from sqlalchemy import text
        from sqlalchemy.orm import Session

        with database.session() as first_session:
            assert isinstance(first_session, Session)
            assert first_session.get_bind() is database.engine
            close = Mock(wraps=first_session.close)
            monkeypatch.setattr(first_session, "close", close)
            assert first_session.execute(text("SELECT 1")).scalar_one() == 1

        close.assert_called_once_with()

        with database.session() as second_session:
            assert second_session is not first_session
            assert second_session.get_bind() is database.engine


def test_exception_rolls_back_changes_preserves_committed_data_and_closes_session(monkeypatch):
    with open_database() as database:
        from sqlalchemy import text

        create_probe_table(database)
        with database.session() as session:
            session.execute(text("INSERT INTO probe (value) VALUES ('committed')"))

        with pytest.raises(RuntimeError, match="simulated operation failure"):
            with database.session() as session:
                close = Mock(wraps=session.close)
                monkeypatch.setattr(session, "close", close)
                session.execute(text("INSERT INTO probe (value) VALUES ('rollback')"))
                raise RuntimeError("simulated operation failure")

        close.assert_called_once_with()
        with database.session() as session:
            assert session.execute(text("SELECT value FROM probe ORDER BY id")).scalars().all() == [
                "committed"
            ]


def test_constraint_failure_rolls_back_the_entire_transaction():
    with open_database() as database:
        from sqlalchemy import text
        from sqlalchemy.exc import IntegrityError

        create_probe_table(database)

        with pytest.raises(IntegrityError):
            with database.session() as session:
                session.execute(text("INSERT INTO probe (value) VALUES ('duplicate')"))
                session.execute(text("INSERT INTO probe (value) VALUES ('duplicate')"))

        with database.session() as session:
            assert session.execute(text("SELECT COUNT(*) FROM probe")).scalar_one() == 0
