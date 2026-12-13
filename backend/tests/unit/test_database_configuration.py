"""Regression coverage for the persistent database configuration contract."""

from pathlib import Path

import pytest

from app.database import Database


@pytest.mark.unit
@pytest.mark.parametrize(
    "url",
    ["sqlite://", "sqlite:///", "sqlite:///:memory:", "mysql://localhost/eventhub"],
    ids=["missing-file", "empty-file", "in-memory", "unsupported-driver"],
)
def test_database_rejects_nonpersistent_or_unsupported_urls(url):
    with pytest.raises(ValueError, match="file-backed SQLite"):
        Database(url)


@pytest.mark.integration
def test_database_default_is_persistent_when_environment_is_unset(monkeypatch, tmp_path):
    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.chdir(tmp_path)
    expected_path = tmp_path / "data" / "eventhub.db"

    database = Database()
    try:
        assert Path(database.engine.url.database).resolve() == expected_path.resolve()
        with database.engine.connect() as connection:
            assert connection.exec_driver_sql("SELECT 1").scalar_one() == 1
        assert expected_path.is_file()
    finally:
        database.dispose()
