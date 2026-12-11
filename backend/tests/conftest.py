"""Shared test-only fixtures. Application database wiring begins in Phase 3."""

from secrets import token_urlsafe

import pytest


@pytest.fixture
def test_database_path(tmp_path):
    """Provide a unique, absolute SQLite file location for every test."""
    return tmp_path / "eventhub-test.sqlite3"


@pytest.fixture(autouse=True)
def isolated_environment(monkeypatch, test_database_path):
    """Replace future app settings for each test and restore them on teardown."""
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{test_database_path.as_posix()}")
    monkeypatch.setenv("JWT_SECRET_KEY", token_urlsafe(32))
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")


@pytest.fixture
def api_client():
    """Run FastAPI in-process without opening a network port."""
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        yield client
