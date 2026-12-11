# Phase 9 - Upcoming event listing GREEN

Date: 2026-12-11. Repository: `D:\EventHub-fresh`, branch `main`.

## Baseline and implementation

Verified committed RED `dbc147c`, including the mandatory AI co-author trailer and actual JUnit evidence: 206 existing passes, 12 expected failures, zero errors/skips. One failure was a missing GET OpenAPI operation; eleven were HTTP 405 because only POST existed. The original RED JUnit SHA-256 remains unchanged.

- `backend/app/services/events.py`: `list_upcoming_events` queries the existing SQLite `Event` table with `Event.date_time > cutoff`, using the full current UTC instant represented as a naive UTC value to match SQLite storage. It returns validated `EventResponse` snapshots before closing the session. Past and already-started events are excluded; available seats are not a filter, so sold-out upcoming events remain visible. A query returning no records yields `[]`.
- `backend/app/routes/events.py`: added `GET /api/events`, with the existing `get_current_user` dependency and `list[EventResponse]` response schema. Both trusted regular account and admin roles can access it, with HTTP 200 and all required details; missing, malformed, expired or incorrectly signed JWTs return the existing generic 401 Bearer challenge. Administrator-only POST behavior is unchanged.

No listing sort order, search/filter, pagination, update, delete or booking functionality was introduced. No new model, authentication system or database configuration was needed. `git diff --exit-code dbc147c -- backend/tests` returned zero, `git diff --check` passed, and `pip check` found no broken requirements.

## Actual test execution

Agent independently runnable subset: **75 passed, 1 warning in 3.08s**, including the former RED OpenAPI assertion. A separate direct isolated SQLite probe verified empty and past-only results, upcoming and sold-out inclusion, and preserved date/pricing details. It is not included in the pytest count. Because of the established Windows asyncio socketpair/TestClient restriction in the agent environment, the developer ran the complete HTTP-enabled suite in normal PowerShell:

```powershell
cd D:\EventHub-fresh\backend
.\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-09-green-full-coverage.xml --junitxml=coverage/phase-09-green-full.xml
```

Actual JUnit timestamp: `2026-12-11T22:40:00.919920+05:30`; duration 11.537 seconds.

| Metric | Actual result |
| --- | ---: |
| Existing tests | 206 passed |
| New listing tests | 12 passed |
| Total | **218 passed** |
| Failures / errors / skipped | 0 / 0 / 0 |

All new tests pass, including both authenticated roles, full date/time exclusion, empty/past-only results, exact event details, sold-out visibility and all unauthorized-token cases. The existing nonfatal Starlette/httpx warning remains.

## Actual backend coverage

| Metric | Measurement |
| --- | ---: |
| Line coverage | **100% (372/372)** |
| Branch coverage | **100% (38/38)** |
| Combined coverage | **100% (410/410)** |

Every application module has 100% measured line and branch coverage; this is not a claim that every possible input or future feature is tested.

- [Actual complete JUnit report](phase-09-green-junit.xml)
- [Actual complete coverage XML](phase-09-green-coverage.xml)

Both XML reports were copied byte-for-byte from the complete generated run and matched source SHA-256 hashes: JUnit `4E445D658B2DECFEAA7EF2126BFC42F3D5DA877CDDBD5848DB1F1EB49B6A244C`; coverage `43CBD191676C12D4CC44987C3A061BEDBC5994AA3993FDE4615396F8E66604F5`.

## Commit boundary and transparency

The GREEN commit scope is the two changed implementation files and three evidence files only. The unrelated frontend lockfile and earlier reverification report remain excluded. The complete original AI conversation exports remain outstanding; no transcripts, test results or Git history were fabricated. Required AI commit trailer: `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`.

Stop after GREEN. No REFACTOR, event search, or Phase 10 work is included.
