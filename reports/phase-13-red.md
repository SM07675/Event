# Phase 13 RED — Ticket booking

Verified Phase 12 RED `c163972`, GREEN `a5b4076`, and REFACTOR `aac54a6`, including their AI co-author trailers. The committed Phase 12 report records 289 passing tests and 100% measured line and branch coverage.

The 21 new tests target `POST /api/events/:id/book` using signed JWTs and file-backed SQLite. The successful booking contract uses a strict positive integer `tickets` input and a 201 response backed by a confirmed record with `id`, `user_id`, `event_id`, `tickets`, `total_price`, `booked_at`, and `status`. Rejection tests require 422 for invalid input, 409 for events past their start time or without enough seats, 404 for missing events, and 401 for missing or invalid credentials. They verify that seats and booking records are unaffected. The suite also checks the rounding-sensitive total, persistence, price preservation after an event update, and two simultaneous requests competing for the last seat.

## Complete backend suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --tb=short --junitxml=coverage/phase-13-red-full.xml
```

**310 collected, 289 existing passed, 21 expected failures, zero errors and zero skips.** Pytest reported 42.98 seconds and two existing warnings. JUnit recorded 42.922 seconds at `2026-12-12T08:41:49.739966+05:30`.

One case failed because OpenAPI lacked the booking method. The other 20 received the routing 404, including both concurrent requests. An initial full run revealed that the missing-event test accepted the generic routing 404. The assertion was strengthened to require an event-specific error, and the complete suite was rerun before archiving the RED evidence.

The [JUnit report](phase-13-red-junit.xml) matches the generated XML byte for byte. `git diff --check` and `git diff --exit-code aac54a6 -- backend/app backend/tests` passed. The new tests and these two reports are the RED scope. Original AI conversation exports remain outstanding for submission.
