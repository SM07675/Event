# Phase 16 GREEN — Admin seat management

Verified RED `c54771f` and its mandatory AI co-author trailer (`Gemini (Antigravity) <AI@users.noreply.github.com>`). Its JUnit report records 342 existing passes, one absent OpenAPI operation, and 32 HTTP 404 failures caused by the missing route.

`POST /api/events/{event_id}/add-seats` requires an authenticated administrator via `require_admin` (`401` with `WWW-Authenticate: Bearer` for missing/invalid/expired JWTs; `403` for non-admin accounts), validates `event_id` (`1 <= id <= 2**63 - 1`), and validates `AddSeatsRequest` with `extra="forbid"` and a strict positive integer `seats` (`1 <= seats <= 2**63 - 1`).

The service function `add_event_seats` executes a single atomic `UPDATE events SET available_seats = available_seats + :seats WHERE id = :event_id RETURNING ...` inside `database.session()`. SQLite serializes concurrent updates under its writer lock so concurrent seat additions and ticket bookings do not lose updates, existing `bookings` rows and historical `total_price` values remain untouched, and a missing `event_id` raises `EventNotFoundError` (`404` `"Event not found"`) without modifying any rows.

## Complete backend suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-16-green-full-coverage.xml --junitxml=coverage/phase-16-green-full.xml
```

**375 passed**, including all 33 unchanged admin seat management cases, with zero failures, errors, or skips. Pytest reported 58.56 seconds and two existing warnings. JUnit recorded 58.172 seconds at `2026-12-12T09:19:40.553165+05:30`.

Coverage reached **100% of lines (568/568)** and **100% of branches (72/72)**. `git diff --check` and `git diff --exit-code c54771f -- backend/tests` passed. The archived [JUnit report](phase-16-green-junit.xml) and [coverage XML](phase-16-green-coverage.xml) match their generated sources byte for byte. Original AI conversation exports in `prompts/` remain outstanding for submission.
