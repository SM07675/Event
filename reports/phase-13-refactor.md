# Phase 13 REFACTOR — Ticket booking

Verified RED `3a71143` and GREEN `c289a06` with their mandatory AI co-author trailers. GREEN recorded 310 passing tests and 100% measured line and branch coverage. No uncovered lines or branches required investigation.

The booking service now derives decimal precision and scale from the event price settings. The rejection path selects only the event ID to distinguish a missing event from an unavailable one. The successful path retains its conditional seat update and confirmed booking insert in one transaction. Strict ticket validation and JWT-derived ownership remain covered by the original HTTP tests, including two concurrent attempts for one seat, insufficient and sold-out cases, past events, and historical price preservation.

Four regression cases passed on unchanged GREEN code in 1.88 seconds. A real SQLite AFTER INSERT trigger forces failure after the seat deduction and insert. A fresh session verifies that both writes roll back, then a retry confirms the transaction can succeed. Other cases verify exact persisted totals for a free booking and the maximum supported price and ticket count, and reject an event at the exact UTC start time without writing seats or bookings. These cases exercise existing behavior.

The start comparison uses the UTC timestamp captured when the booking attempt begins. The foreign key still protects booking history and prevents deletion of booked events. The existing DELETE handler does not map that database constraint to an HTTP conflict.

## Full suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-13-refactor-full-coverage.xml --junitxml=coverage/phase-13-refactor-full.xml
```

**314 passed** (310 existing and four regressions), with zero failures, errors, or skips. Pytest reported 47.67 seconds and two existing warnings. JUnit recorded 47.587 seconds at `2026-12-12T08:48:41.088442+05:30`.

Coverage remained **100% of lines (507/507)** and **100% of branches (64/64)**. `git diff --check` and `git diff --exit-code c289a06 -- backend/tests` passed. The archived [JUnit report](phase-13-refactor-junit.xml) and [coverage XML](phase-13-refactor-coverage.xml) match their generated sources byte for byte. Original AI conversation exports remain outstanding for submission.
