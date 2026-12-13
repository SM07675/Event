"""Persistent database connections and transactional SQLAlchemy sessions."""

import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.models import Base

DEFAULT_DATABASE_URL = "sqlite:///./data/eventhub.db"


def _enable_foreign_keys(connection, _connection_record) -> None:
    cursor = connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys = ON")
    finally:
        cursor.close()


def is_unique_violation(error: IntegrityError) -> bool:
    return (
        getattr(error.orig, "sqlite_errorcode", None) == sqlite3.SQLITE_CONSTRAINT_UNIQUE
        or getattr(error.orig, "sqlstate", None) == "23505"
    )


def is_foreign_key_violation(error: IntegrityError) -> bool:
    return (
        getattr(error.orig, "sqlite_errorcode", None) == sqlite3.SQLITE_CONSTRAINT_FOREIGNKEY
        or getattr(error.orig, "sqlstate", None) == "23503"
    )


class Database:
    """Own a persistent database engine and its independent session factory."""

    def __init__(self, url: str | None = None) -> None:
        configured_url = url if url is not None else os.environ.get("DATABASE_URL")
        on_vercel = os.environ.get("VERCEL") == "1"
        if on_vercel and not configured_url:
            raise ValueError("Set DATABASE_URL to the hosted PostgreSQL database URL on Vercel")

        database_url = make_url(configured_url if configured_url is not None else DEFAULT_DATABASE_URL)
        backend = database_url.get_backend_name()
        if backend in ("postgresql", "postgres"):
            self.engine = create_engine(database_url.set(drivername="postgresql+psycopg"), pool_pre_ping=True)
        else:
            database_file = database_url.database
            if backend != "sqlite" or not database_file or database_file == ":memory:":
                raise ValueError("EventHub requires a file-backed SQLite database URL or a PostgreSQL database URL")
            if on_vercel:
                raise ValueError("Use PostgreSQL for persistent EventHub data on Vercel")

            database_path = Path(database_file).expanduser().resolve()
            database_path.parent.mkdir(parents=True, exist_ok=True)
            self.engine = create_engine(database_url.set(database=database_path.as_posix()))
            event.listen(self.engine, "connect", _enable_foreign_keys)
        self._sessions = sessionmaker(bind=self.engine)

    def initialize(self) -> None:
        with self.engine.begin() as connection:
            if connection.dialect.name == "postgresql":
                # Serialize table creation when multiple function instances start together.
                connection.execute(text("SELECT pg_advisory_xact_lock(8020375510)"))
            Base.metadata.create_all(connection)

    @contextmanager
    def session(self) -> Iterator[Session]:
        """Commit on success, roll back on error, and always close the session."""
        with self._sessions.begin() as session:
            yield session

    def dispose(self) -> None:
        """Release pooled database connections."""
        self.engine.dispose()
