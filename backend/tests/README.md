# Backend testing

- `unit/`: fixture isolation checks and future isolated domain/service tests.
- `integration/`: in-process FastAPI `TestClient` checks and future isolated SQLite integration tests.
- `conftest.py`: function-scoped temporary database paths, automatic environment overrides restored by Pytest, and a context-managed API client.

Phase 2 verifies only testing infrastructure and the existing API shell. It does not implement database setup, authentication or other business behavior. When Phase 3 adds SQLAlchemy, extend the client fixture with a per-test engine/session and explicit lifecycle/dependency overrides. No test may use the development database or a real secret.

Run from `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m pytest -m unit
.\.venv\Scripts\python.exe -m pytest -m integration
.\.venv\Scripts\python.exe -m pytest --cov=app --cov-report=term-missing --cov-report=html:coverage/html --cov-report=xml:coverage/coverage.xml --junitxml=coverage/junit.xml
```

Branch coverage includes application code under `app/`, rather than counting tests as covered business code. Generated local artifacts are ignored; retain genuine assessment test reports separately in the root `reports/` directory.
