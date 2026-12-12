# Phase 16 RED — Admin seat management

Verified Phase 15 RED `2e8cd4c`, GREEN `31a0629`, and REFACTOR `b8368d2`, including their mandatory AI co-author trailers. Baseline execution against `b8368d2` recorded 342 passing backend tests and 100% measured line (552/552) and branch (70/70) coverage.

The 33 new test cases in `backend/tests/integration/test_admin_seat_management.py` specify `POST /api/events/:id/add-seats` using signed JWTs and file-backed SQLite:

- **API conventions & documented decisions:** Follows existing mutation-endpoint conventions (`PUT /api/events/:id` and `POST /api/bookings/:id/cancel`) by returning HTTP `200 OK` with the updated `EventResponse`. Validates `seats` as a strict positive integer (`>= 1`, `<= 2**63 - 1`, `extra="forbid"`), validates `event_id` with the existing `EventId` path range (`1..2**63 - 1`), returns event-specific `404` (`"Event not found"`) for nonexistent IDs, `403` for non-admin users, and `401` with `WWW-Authenticate: Bearer` for missing/invalid/expired JWTs. No unrequested business restrictions (such as blocking seat additions on past events) are added.
- **Success & persistence:** Covers OpenAPI registration, adding multiple seats (`50`), adding exactly `1` seat, adding seats to a sold-out event (`0` seats), repeated additions accumulating (`5 -> 15 -> 40`), SQLite persistence verified via an independent `Database()` connection, and preserving unrelated events as well as existing confirmed/cancelled `Booking` records and `total_price` values.
- **Validation & error isolation:** Rejects `0`, negative counts (`-1`, `-50`), fractional (`1.5`) and whole floats (`2.0`), numeric and non-numeric strings (`"10"`, `"ten"`), booleans (`True`, `False`), `None`, arrays (`[5]`), missing `seats` (`{}`), extra fields, SQLite overflow (`2**63`), nonexistent event IDs, and invalid event IDs (`"abc"`, `"1.5"`, `"0"`, `"-1"`, `str(2**63)`), asserting in every case that `available_seats` remains unchanged.
- **Authorization & concurrency:** Rejects regular users (with and without spoofed role headers) with `403`, rejects missing/invalid/expired JWTs with `401`, and exercises concurrent seat additions (4 threads) as well as mixed concurrent seat additions and ticket bookings (4 threads) via `ThreadPoolExecutor` and `Barrier` to verify zero lost updates and exact booking totals.

## Full suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --tb=short --junitxml=coverage/phase-16-red-full.xml
```

**375 collected, 342 existing passed, 33 expected failures, zero errors and zero skips.** Pytest reported 56.19 seconds and two existing warnings. JUnit recorded 55.699 seconds at `2026-12-12T09:15:39.663468+05:30`.

One test failed because OpenAPI lacked `POST /api/events/:id/add-seats`. The other 32 test cases received FastAPI's routing `404 {"detail":"Not Found"}` because the route is not yet implemented; the nonexistent-event test explicitly requires `"event"` in `detail` so it also fails as expected during RED. Every failure came from `backend/tests/integration/test_admin_seat_management.py`. Tracked application and test files remain unchanged from `b8368d2` (`git diff --exit-code b8368d2 -- backend/app backend/tests` and `git diff --check` exited 0). The archived [JUnit report](phase-16-red-junit.xml) matches `backend/coverage/phase-16-red-full.xml` byte for byte. Pre-existing untracked files (`frontend/package-lock.json` and `reports/phase-02-03-reverification.md`) remain untouched, and original AI conversation exports in `prompts/` remain outstanding for submission.
