# Phase 11 RED — Event updating

Verified Phase 10 RED `c1dad9b`, GREEN `9b007ec`, and REFACTOR `57a59dd`, including the mandatory AI co-author trailers. The Phase 10 refactor recorded 257 backend passes and 100% measured line and branch coverage. This run reconfirmed all 257 existing cases pass.

`backend/tests/integration/test_event_update.py` adds 17 cases for `PUT /api/events/:id`. The cases check OpenAPI registration, administrator updates of all seven writable fields with a stable ID, retention of the target's existing code, duplicate-code conflict, missing IDs, invalid price/seat/date values, and regular-user or missing/invalid JWT access. Rejection cases read both stored event records through a fresh SQLAlchemy session and verify their values remain intact. The HTTP tests use persisted users, signed JWTs, and per-test SQLite databases.

## Actual complete suite

```powershell
cd D:\EventHub-fresh\backend
.\.venv\Scripts\python.exe -m pytest -q --tb=short --junitxml=coverage/phase-11-red-full.xml
```

The run collected **274 tests** and recorded **257 passed, 17 expected failures, zero errors and zero skips**. Pytest reported 30.83 seconds and two existing warnings. JUnit recorded 30.780 seconds and timestamp `2026-12-12T08:22:33.654720+05:30`.

One test failed because OpenAPI lacked the PUT operation. All 16 HTTP cases returned the generic routing 404. The nonexistent-ID case checks for an event-specific error, so the generic routing 404 failed that assertion as intended. All rejection snapshots passed before their response assertions. Every failure came from the new update module.

The [JUnit report](phase-11-red-junit.xml) matches the generated XML byte for byte. `git diff --exit-code 57a59dd -- backend/app backend/tests` and `git diff --check` passed. The RED scope consists of the new test module and these two reports. Original AI conversation exports remain outstanding for submission.
