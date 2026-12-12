# Phase 11 GREEN — Event updating

## RED baseline

Verified `bae03ba` and its mandatory AI co-author trailer. The committed RED JUnit recorded 257 existing passes and 17 expected update failures. OpenAPI lacked the PUT operation and all 16 HTTP cases received the generic routing 404. The existing tests were preserved. `git diff --exit-code bae03ba -- backend/tests` and `git diff --check` passed.

## Implementation

`PUT /api/events/{event_id}` uses the existing JWT admin dependency and event payload validation. IDs must be positive and fit SQLite's integer range. A successful PUT replaces all seven writable fields and returns HTTP 200 with the stable ID and updated event. A missing event returns 404, another event's code returns 409, and invalid input returns 422. The existing auth dependency handles missing or invalid tokens with 401 and regular accounts with 403.

The service issues one `UPDATE … RETURNING` in the existing SQLAlchemy transaction. SQLite's unique constraint detects duplicate codes without a separate lookup and allows an event to retain its own code. A conflict rolls back before the HTTP response is produced. Rejected-request tests verify the persisted records through a fresh session.

## Complete suite

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
$env:COVERAGE_FILE = '.coverage.phase11'
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-11-green-verified-coverage.xml --junitxml=coverage/phase-11-green-verified.xml
```

Original AI conversation exports remain outstanding for the assessment submission.

**274 passed** (257 existing and 17 update cases), with zero failures, errors, or skips. Pytest reported 40.46 seconds and two existing warnings. JUnit recorded 40.430 seconds and timestamp `2026-12-12T08:26:11.892251+05:30`.

| Coverage | Measured result |
| --- | ---: |
| Lines | 99.77% (436/437) |
| Branches | 98.33% (59/60) |
| Combined | 99.60% (495/497) |

The uncovered path re-raises an update integrity error other than a duplicate-code violation. The archived [JUnit report](phase-11-green-junit.xml) and [coverage XML](phase-11-green-coverage.xml) match the generated artifacts byte for byte.
