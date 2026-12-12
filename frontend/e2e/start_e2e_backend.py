"""Launch an isolated Uvicorn FastAPI server on a temp SQLite database for E2E tests."""

import os
import shutil
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

temp_dir = Path(tempfile.mkdtemp(prefix="eventhub-e2e-"))
db_path = temp_dir / "eventhub-e2e.sqlite3"

os.environ["DATABASE_URL"] = f"sqlite:///{db_path.as_posix()}"
os.environ.setdefault("JWT_SECRET_KEY", "e2e-isolated-test-secret-key-minimum-32-chars-2026")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("ACCESS_TOKEN_EXPIRE_MINUTES", "30")

from app.database import Database
from app.models import Base
from app.schemas import RegistrationRequest
from app.services.registration import provision_admin
import uvicorn


def seed_initial_admin() -> None:
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        provision_admin(
            database,
            RegistrationRequest(
                email="e2e-admin@example.com",
                password="E2EAdminPassword!2026",
            ),
        )
    finally:
        database.dispose()


if __name__ == "__main__":
    try:
        seed_initial_admin()
        uvicorn.run("app.main:app", host="127.0.0.1", port=8010, log_level="warning")
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)
