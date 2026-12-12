# Phase 12 RED — Admin event deletion

Verified Phase 11 RED `bae03ba`, GREEN `d5d6e52`, and REFACTOR `0ae5a89`, including their AI co-author trailers. Phase 11's final report records 276 passing tests and 100% measured line and branch coverage.

`backend/tests/integration/test_event_deletion.py` adds 12 cases. They cover the OpenAPI operation, a successful admin DELETE returning 204 with an empty body, a missing event returning 404, repeated deletion returning 404 after the first successful delete, five invalid ID forms returning 422, and access rejection for regular users or missing/invalid JWTs. The successful case checks that both events are visible in the existing listing and search before deletion, and that only the unaffected event remains visible afterward. A fresh SQLAlchemy session also verifies removal from SQLite. Rejection cases compare stored records to their original values.

## Complete backend suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest -q --tb=short --junitxml=coverage/phase-12-red-full.xml
```

**288 collected, 276 passed, 12 expected failures, zero errors and zero skips.** Pytest reported 39.99 seconds and two existing warnings. JUnit recorded 39.941 seconds at `2026-12-12T08:32:26.681350+05:30`.

One test failed because OpenAPI lacked the DELETE operation. The other 11 received HTTP 405 because the path supports PUT and has no DELETE handler. The repeat-deletion case failed on its first request. Pre-deletion listing/search checks and rejection-case database snapshots passed before their failing response assertions. Every failure was in the new deletion module.

The archived [JUnit report](phase-12-red-junit.xml) matches the generated XML byte for byte. `git diff --check` and `git diff --exit-code 0ae5a89 -- backend/app backend/tests` passed. The RED scope is the new test module and two evidence files. Original AI conversation exports remain outstanding for submission.
