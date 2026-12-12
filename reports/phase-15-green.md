# Phase 15 GREEN — Booking cancellation

Verified RED `2e8cd4c` and its mandatory AI co-author trailer. Its JUnit report records 327 existing passes, one absent OpenAPI operation, and ten HTTP 404 failures caused by the missing route.

`POST /api/bookings/{booking_id}/cancel` takes its owner ID from the verified JWT. No role bypass exists. A single conditional `UPDATE … RETURNING` claims a confirmed booking belonging to the caller. A second request cannot claim a cancelled booking. Missing and foreign IDs return the same booking-specific 404.

After acquiring the SQLite writer lock, the transaction checks the event start cutoff and restores the booked quantity through a guarded increment. The guard also rejects a result outside SQLite's integer range. If restoration cannot complete, the transaction rolls back the status update. The endpoint returns the saved booking with cancelled status and leaves its other fields, including price and timestamp, intact. Repeated cancellations and started events return 409. Invalid or missing JWTs return 401 through the existing dependency.

## Complete backend suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-15-green-full-coverage.xml --junitxml=coverage/phase-15-green-full.xml
```

**338 passed**, including the eleven unchanged cancellation cases, with zero failures, errors, or skips. Pytest reported 52.89 seconds and two existing warnings. JUnit recorded 52.844 seconds at `2026-12-12T09:04:46.484559+05:30`.

Coverage reached **100% of lines (548/548)** and **100% of branches (70/70)**. `git diff --check` and `git diff --exit-code 2e8cd4c -- backend/tests` passed. The archived [JUnit report](phase-15-green-junit.xml) and [coverage XML](phase-15-green-coverage.xml) match their generated sources byte for byte. Original AI conversation exports remain outstanding for submission.
