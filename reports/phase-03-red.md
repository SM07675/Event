# Phase 3 - database RED verification

Date: 2026-12-11

## Scope and baseline

The assessment requires persistent storage and genuine RED-GREEN-REFACTOR development. Phase 3 is limited to database infrastructure; no registration, login, events, bookings, or other business functionality is introduced.

The Phase 1 and Phase 2 files were inspected. The repository is still on `main` with no commits or configured Git author identity. The backend virtual environment contains only pip; the available system Python has Pytest 9.1.1, but not FastAPI, SQLAlchemy or pytest-cov. A baseline staging retry failed with exit 128 and `Permission denied` creating `.git/index.lock`. The dependency installation retry failed with exit 1; the separate PyPI DNS check failed with `getaddrinfo` error 11001. These are pre-existing environmental blockers, not test assertions.

## RED tests written before implementation

Added `backend/tests/integration/test_database.py`. It defines the proposed public contract for `app.database.Database`: a file-backed SQLAlchemy engine, a context-managed session that commits on success and rolls back on exceptions, and explicit disposal. All tests use the existing per-test temporary SQLite path fixture, not development data. The probe table belongs only to the tests; no application model or schema has been introduced.

| Test | Contract | Actual RED outcome |
| --- | --- | --- |
| `test_connects_to_configured_file_backed_sqlite_database` | SQLite engine uses the configured file and executes a query | Failed: missing `app.database` |
| `test_explicit_database_url_creates_missing_parent_directories` | Explicit URL takes priority and nested database directories are created | Failed: missing `app.database` |
| `test_sqlite_foreign_keys_are_enabled_for_database_connections` | SQLite foreign key enforcement is enabled | Failed: missing `app.database` |
| `test_committed_data_persists_after_database_is_reopened` | Committed records survive engine disposal and reopening | Failed: missing `app.database` |
| `test_session_is_independent_and_closed_after_normal_exit` | Independent SQLAlchemy sessions are bound to the engine and closed after successful use | Failed: missing `app.database` |
| `test_exception_rolls_back_changes_preserves_committed_data_and_closes_session` | An exception propagates, its transaction is rolled back, previous data remains and session closes | Failed: missing `app.database` |
| `test_constraint_failure_rolls_back_the_entire_transaction` | An integrity error rolls back all writes in the failed transaction | Failed: missing `app.database` |

## Actual executions

System Python 3.14.6 and Pytest 9.1.1 were used because the project's dependencies could not be installed. From `backend/`, the following command was executed:

```powershell
python -m pytest tests/integration/test_database.py -v --junitxml=coverage/phase-03-red.xml
```

Actual result:

```text
7 failed in 0.74s
```

Exit code: 1. All seven failures were individually verified in the generated JUnit XML as `ModuleNotFoundError: No module named 'app.database'`. No cases were skipped and no setup errors were recorded. This is a genuine missing-implementation RED result, not an intentional failing assertion or fabricated output. It confirms that the new contract is not implemented; the assertions that require installed SQLAlchemy have not yet been reached.

Full backend baseline command:

```powershell
python -m pytest -q --tb=short --junitxml=coverage/phase-03-red-full.xml
```

Actual result:

```text
7 failed, 3 passed, 1 error in 0.65s
```

Exit code: 1. The seven new database tests failed for the same missing-module reason, the three existing fixture cases passed, and the previously known API smoke setup error remained (`ModuleNotFoundError: No module named 'fastapi'`). The generated XML was parsed: 11 tests, 7 failures, 1 error, 0 skipped. Python syntax compilation of the new test file passed (exit 0). The original machine-generated JUnit reports remain locally in the ignored `backend/coverage/` directory. Frontend tests and coverage were not re-run because no frontend code changed and the dependencies remain unavailable.

## RED commit gate

After verifying the RED failure, `git add -- backend/tests/integration/test_database.py` was attempted. It failed (exit 128):

```text
fatal: Unable to create 'D:/EventHub-fresh/.git/index.lock': Permission denied
```

`git log` confirmed no commits on `main`. No commit hash exists for Phase 3 or any earlier phase. Normal Git metadata writes and a genuine author identity must be restored; also install `backend/requirements-dev.txt` and the frontend dependencies to unblock runtime verification.

When Git is writable, first commit the actual Phase 1-2 baseline files without the new Phase 3 test or this report, using the current real timestamp and the required AI trailer. Their content was intentionally left unchanged in Phase 3, so the baseline and RED changes can be staged separately. Then rerun the RED suite and stage only the RED test and actual report. The intended RED commit message is:

```text
test(database): define failing SQLite persistence and session contracts

Verify the missing database module with file-backed connectivity,
foreign-key enforcement, persistence, session lifecycle and rollback tests.


Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Preserve the two empty lines before the trailer (for example `git commit --cleanup=verbatim -F <message-file>`). Do not backdate commits or fabricate a RED-GREEN history. The AI conversation share request failed again; the original conversation archive remains outstanding and this report is not a replacement for it.

## Exit status

RED tests authored and executed; RED commit blocked. In accordance with the required TDD sequence, `backend/app/database.py` has not been created, and no GREEN implementation or REFACTOR work has begun. This is an interrupted Phase 3, not a successful completion. Resume only after recording the genuine RED commit and restoring dependencies so the complete suites can be run.
