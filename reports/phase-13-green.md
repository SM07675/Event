# Phase 13 GREEN — Ticket booking

Verified RED `3a71143` and its AI co-author trailer. The archived JUnit report recorded 289 existing passes and 21 expected missing-route failures with no errors or skips.

`POST /api/events/{event_id}/book` validates a strict positive ticket count and takes the customer identity from the existing JWT dependency. The service conditionally deducts seats for an upcoming event with sufficient availability and reads the price from the same `UPDATE … RETURNING` statement. It then inserts the confirmed booking within that transaction. Failed insertion rolls back the seat deduction. Missing events return 404 and started events or insufficient seats return 409. Invalid payloads and unauthenticated requests use the existing 422 and 401 responses.

The persisted record includes the authenticated user, event, ticket count, historical total, UTC timestamp, and confirmed status. The price total is calculated with decimal arithmetic and stored as decimal text to avoid rounding large totals through SQLite floating-point storage. Foreign keys preserve the references for booking history. SQLite rejects deletion of an event with existing bookings. A dedicated HTTP conflict response for that deletion case is outside these RED contracts.

## Complete backend suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-13-green-full-coverage.xml --junitxml=coverage/phase-13-green-full.xml
```

**310 passed**, including all 21 unchanged booking cases, with zero failures, errors, or skips. Pytest reported 46.23 seconds and two existing warnings. JUnit recorded 46.179 seconds at `2026-12-12T08:45:09.196603+05:30`. Coverage reached **100% of lines (505/505)** and **100% of branches (64/64)**.

The archived [JUnit report](phase-13-green-junit.xml) and [coverage XML](phase-13-green-coverage.xml) match their generated sources byte for byte. `git diff --check` and `git diff --exit-code 3a71143 -- backend/tests` passed. Original AI conversation exports remain outstanding for submission.
