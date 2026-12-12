# Phase 15 REFACTOR — Booking cancellation

Verified RED `2e8cd4c` and GREEN `31a0629`, including their mandatory AI co-author trailers. GREEN recorded 338 passing tests and 100% measured line and branch coverage. There were no uncovered paths.

Cancellation now delegates the guarded seat increment to a named service helper, with the same SQLAlchemy session and transaction. The seat count limit is shared between request validation and restoration. The service still claims only a confirmed booking owned by the caller, then checks the event cutoff after the SQLite writer lock is held. Successful cancellation remains two guarded writes with no additional reads. Existing endpoint tests confirm ownership checks, no admin bypass, exact seat restoration, preserved historical totals, and one successful cancellation when two requests compete.

Four regressions passed against unchanged GREEN code in 1.94 seconds. A real SQLite AFTER UPDATE trigger forced a failure after seat restoration. A fresh session verified rollback of both booking status and seat count, then a retry succeeded. The remaining cases verify cancellation one microsecond before start, rejection at exact start, and rejection when restoring seats would exceed SQLite's integer range. These are checks of existing behavior.

## Complete backend suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-15-refactor-full-coverage.xml --junitxml=coverage/phase-15-refactor-full.xml
```

**342 passed**, including the 338 existing tests, with zero failures, errors, or skips. Pytest reported 45.55 seconds and two existing warnings. JUnit recorded 45.466 seconds at `2026-12-12T09:08:19.200117+05:30`.

Coverage remained **100% of lines (552/552)** and **100% of branches (70/70)**. `git diff --check` and `git diff --exit-code 31a0629 -- backend/tests` passed. The archived [JUnit report](phase-15-refactor-junit.xml) and [coverage XML](phase-15-refactor-coverage.xml) match their generated sources byte for byte. Original AI conversation exports remain outstanding for submission.
