# Phase 15 RED — Booking cancellation

Verified Phase 14 RED `12bd9ed`, GREEN `58f324b`, and REFACTOR `e6e408f`, including their mandatory AI co-authorship trailers. Phase 14 REFACTOR recorded 327 passing backend tests and 100% measured line and branch coverage.

The eleven tests in `backend/tests/integration/test_booking_cancellation.py` exercise `POST /api/bookings/:id/cancel` with signed JWTs and file-backed SQLite. Owner cancellation returns the booking with only its status changed, restores exactly the booked seats, and preserves an unrelated booking. A non-owner, including an admin, receives the same booking-specific 404 as a nonexistent ID. The endpoint must reject repeat requests and bookings for started events with 409, and reject missing or invalid credentials with 401. Fresh database sessions verify that rejected requests preserve booking status and available seats. Two simultaneous cancellation attempts must produce one success, one conflict, and one restoration.

## Full suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --tb=short --junitxml=coverage/phase-15-red-full.xml
```

**338 collected, 327 existing passed, 11 expected failures, zero errors and zero skips.** Pytest reported 51.81 seconds and two existing warnings. JUnit recorded 51.748 seconds at `2026-12-12T09:01:45.214205+05:30`.

One case failed because OpenAPI lacked the cancellation operation. The other ten received the routing 404, including both concurrent attempts. The missing-ID and ownership assertions rejected the generic response because it lacked the booking-specific error. Every failure came from the new cancellation module. Existing application files and tests were unchanged, as confirmed by `git diff --exit-code e6e408f -- backend/app backend/tests` and `git diff --check`. The archived [JUnit report](phase-15-red-junit.xml) matches the generated XML byte for byte. Original AI conversation exports remain outstanding for submission.
