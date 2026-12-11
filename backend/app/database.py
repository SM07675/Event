"""File-backed SQLite connections and transactional SQLAlchemy sessions."""

import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker


DEFAULT_DATABASE_URL = "sqlite:///./data/eventhub.db"


def _enable_foreign_keys(connection, _connection_record) -> None:
    cursor = connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys = ON")
    finally:
        cursor.close()


class Database:
    """Own a persistent SQLite engine and its independent session factory."""

    def __init__(self, url: str | None = None) -> None:
        database_url = make_url(
            url if url is not None else os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)
        )
        database_file = database_url.database
        if (
            database_url.get_backend_name() != "sqlite"
            or not database_file
            or database_file == ":memory:"
        ):
            raise ValueError("EventHub requires a file-backed SQLite database URL")

        database_path = Path(database_file).expanduser().resolve()
        database_path.parent.mkdir(parents=True, exist_ok=True)

        self.engine = create_engine(database_url.set(database=database_path.as_posix()))
        event.listen(self.engine, "connect", _enable_foreign_keys)
        self._sessions = sessionmaker(bind=self.engine)

    @contextmanager
    def session(self) -> Iterator[Session]:
        """Commit on success, roll back on error, and always close the session."""
        with self._sessions.begin() as session:
            yield session

    def dispose(self) -> None:
        """Release pooled database connections."""
        self.engine.dispose()
