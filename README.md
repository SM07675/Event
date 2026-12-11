# EventHub

EventHub is a planned full-stack Event Ticket Booking System for the Incubyte TDD Kata assessment. Users will browse upcoming events, book tickets and manage their bookings; administrators will manage events and seat availability. The application will enforce the assessment's authentication, authorization, booking, and cancellation rules using persistent storage.

## Current development status

**Phase 2 - testing infrastructure (configured, partially verified).** The repository contains the initial FastAPI and React/Vite/Tailwind development shells, dependency declarations, configuration examples, and isolated backend/frontend test infrastructure. No authentication, application database connection, event or booking business logic, business UI or end-to-end tests have been implemented.

See [Phase 1 setup verification](reports/phase-01-setup.md) and [Phase 2 test infrastructure verification](reports/phase-02-setup.md) for the actual command results and outstanding blockers. Three backend fixture test cases passed using system Pytest; one in-process API smoke test could not start because FastAPI was unavailable. Dependency installation, frontend tests, coverage, Git commit creation and the original AI conversation archive remain incomplete in the restricted development environment.

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | Python 3.12+ (local interpreter: 3.14), FastAPI, Uvicorn |
| Persistence (planned) | SQLite, SQLAlchemy |
| Authentication (planned) | JWT (PyJWT), Argon2 password hashing (pwdlib) |
| Frontend | HTML5, CSS3, React, Vite, Tailwind CSS |
| Testing | Pytest, pytest-cov, HTTPX, Vitest, React Testing Library, jsdom, V8 coverage |
| Version control | Git |

## Project structure

```text
EventHub-fresh/
|-- backend/                 # FastAPI entry point and backend environment
|   |-- app/
|   |-- tests/               # Unit/integration tests and shared fixtures
|   |-- pytest.ini
|   |-- .coveragerc
|   |-- .env.example
|   |-- requirements.txt
|   `-- requirements-dev.txt
|-- frontend/                # React/Vite/Tailwind development shell
|   |-- src/
|   |-- tests/               # Unit/integration directories and test helpers
|   |-- .env.example
|   |-- index.html
|   |-- package.json
|   |-- vitest.config.js
|   `-- vite.config.js
|-- docs/                    # Assessment requirement traceability
|-- prompts/                 # Original AI conversation exports or share links
|-- reports/                 # Genuine test and coverage reports
|-- screenshots/             # Genuine screenshots of completed features
`-- README.md
```

Routes, services, schemas, models and application database access will be introduced incrementally when their corresponding phases require them.

## Local development setup

Prerequisites: Python 3.12 or newer, Node.js 22.12 or newer, npm, and Git. Commands below use Windows PowerShell from the project root; use two terminals for the servers.

### Backend

```powershell
cd backend
python -m venv .venv
```

Use the virtual environment interpreter directly (activation is unnecessary):

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000/docs> for the FastAPI development documentation. There are no business endpoints yet. The sample environment file documents future configuration; no database or JWT settings are loaded in this phase. When implementing authentication, generate a strong random secret locally and keep it in the ignored `.env` file, never in a commit.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open <http://127.0.0.1:5173> for the setup shell. Run `npm run build` to build production assets. Use `npm ci` instead of `npm install` when the generated lockfile is present. The frontend does not yet make API calls.

## Run tests and coverage

### Backend (from `backend/`)

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m pytest -m unit
.\.venv\Scripts\python.exe -m pytest -m integration
.\.venv\Scripts\python.exe -m pytest --cov=app --cov-report=term-missing --cov-report=html:coverage/html --cov-report=xml:coverage/coverage.xml --junitxml=coverage/junit.xml
```

See [backend testing](backend/tests/README.md) for the reusable fixtures and test isolation policy.

### Frontend (from `frontend/`)

```powershell
npm install
npm test
npm run test:watch
npm run test:coverage
```

See [frontend testing](frontend/tests/README.md) for DOM cleanup and coverage configuration. Generated coverage and test artifacts are local/ignored; verified assessment reports are retained in `reports/`. No coverage percentage is claimed until the coverage commands actually succeed.

## Assessment requirements

See [assessment requirements and traceability](docs/assessment-requirements.md) for the eleven required endpoints, business rules and submission requirements. The assessment PDF is the authoritative specification.

## Test-driven development workflow

1. RED: add meaningful tests for the next feature; execute them and verify their expected failures; commit the tests.
2. GREEN: implement only enough functionality to pass; run all available tests and commit the implementation separately.
3. REFACTOR: where justified, improve design without changing behavior; rerun the suite and commit the refactoring separately.

Do not invent test results, commit times or history. Stop after each development phase for review. Infrastructure smoke checks verify the test setup; they are not claimed as RED/GREEN evidence of business features. See [reports](reports/README.md) for the evidence policy.

## Screenshots

Final application screenshots are not yet available. They will be captured from the working application in later UI phases and stored in [`screenshots/`](screenshots/README.md).

## My AI Usage

**Tool used:** ChatGPT (Codex).

**How it was used in Phase 1:** ChatGPT inspected the fresh repository, read the assessment's four-page specification, proposed the incremental setup, generated the initial environment/dependency declarations and development shells, and drafted the requirements traceability and documentation. No business functionality or test results were produced in Phase 1.

**How it was used in Phase 2:** ChatGPT configured Pytest and Vitest/React Testing Library, wrote test-only environment and rendering fixtures, extracted the unchanged frontend setup shell into a testable component, executed the available tests, and documented the actual passing cases, dependency errors and unverified coverage. No business functionality or end-to-end testing was introduced.

**Workflow reflection:** AI assistance is useful for turning requirements into an actionable checklist and reducing repetitive configuration work. It does not establish that the code is correct: dependency installation, execution, and future behavior must be verified using actual commands and tests. The developer should independently review and be able to explain the implementation and AI contributions during the assessment interview. Update this section with the developer's own reflection as development proceeds.

**Transparency:** Every AI-assisted commit must end with two blank lines followed by `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`, following the assessment's exact trailer template. Preserve every AI conversation in [`prompts/`](prompts/README.md) as an original export or a public share link; an index alone does not satisfy the requirement.

## Submission

After implementation, test execution and final audit, submit either the public repository URL or a verified Git bundle as specified in the assessment. Do not reuse an older kata repository or alter Git history to simulate TDD.
