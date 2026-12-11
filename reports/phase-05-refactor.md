# Phase 5 - credential-only login REFACTOR verification

Date: 2026-12-11

Repository: `D:\EventHub-fresh`, branch `main`. Verified the genuine login RED commit `0c3c8b1` and GREEN commit `7eaf0f7`, including the mandatory AI co-authorship trailers. The committed GREEN JUnit and coverage evidence records 68 passes, no errors or skips, 136/139 lines and 6/6 branches covered. No other repository was accessed.

## Review and behavior-preserving improvement

The uncovered GREEN lines 36, 38 and 39 in `backend/app/services/login.py` handle unknown or damaged stored password hashes. Extracted the verification and fail-closed fallback into the narrowly scoped `_verify_password` helper, keeping the database query, normalized email, dummy Argon2id verification, result check, and public API behavior unchanged. The service still verifies the actual persisted credential, never returns a hash or password, and refuses authentication for a missing user regardless of the dummy verification result.

Registration and login already use the same `casefold()` normalization and pwdlib-recommended Argon2 configuration; those behaviors were retained rather than adding unnecessary abstraction. The dummy-verification workload mitigates a quick missing-account response but does not guarantee constant-time authentication. No token issuance, JWT or new application feature was introduced.

Added seven regression cases in separate test files, protecting existing behavior:

| Regression case | Actual full-suite result |
| --- | --- |
| Real unrecognized hash raises `UnknownHashError`, falls back to dummy verification and rejects login without exposing or changing the stored hash | Passed |
| Real malformed Argon2id hash raises `HashVerificationError`, falls back to dummy verification and rejects login | Passed |
| Incorrect password and absent account both perform a real Argon2 verification with the expected stored/dummy hash | Passed |
| Even an artificially successful dummy comparison cannot authenticate a missing user | Passed |
| Registration and login agree on canonical email with mixed-case input | Passed |
| Unrecognized-hash HTTP failure is indistinguishable from an unknown account and exposes no credentials | Passed |
| Malformed-Argon2id HTTP failure is indistinguishable from an unknown account and exposes no credentials | Passed |

All five new service regressions passed against GREEN before refactoring (`5 passed in 1.10s`, exit 0). The two HTTP regressions verify the existing generic-error response without altering the route. The work preserves behavior, so no artificial RED cycle was created. `git diff --exit-code 7eaf0f7 -- backend/tests` returned exit 0 for all original tracked tests. No existing test was removed, weakened, or skipped.

## Actual executions

The agent ran the 26 runnable database, service, schema and direct OpenAPI cases after the refactor, recording `26 passed in 2.04s`, exit 0, with 100% login-module coverage. The full HTTP-enabled suite was run by the developer in normal PowerShell because this restricted agent environment has the previously demonstrated Windows asyncio socketpair issue with TestClient:

```powershell
.\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-05-refactor-full-coverage.xml --junitxml=coverage/phase-05-refactor-full.xml
```

The actual JUnit XML was parsed from disk. Timestamp: `2026-12-11T19:13:45.481621+05:30`. Recorded duration: 4.198 seconds. All 68 previous tests and all seven new regressions passed.

| Metric | Actual result |
| --- | ---: |
| Collected | 75 |
| Passed | **75** |
| Failures | 0 |
| Errors | 0 |
| Skipped | 0 |
| Line coverage | **100% (141/141)** |
| Branch coverage | **100% (6/6)** |
| Combined coverage | **100% (147/147)** |
| Login service line/branch coverage | **100%** |

The previously uncovered exception handling is now covered by meaningful actual-library regressions. Coverage is not a claim of exhaustive security assurance or constant-time performance.

The original generated XML files were copied byte-for-byte into `reports/`. SHA-256 equality was verified:

- [Complete actual JUnit report](phase-05-refactor-junit.xml)
- [Complete actual coverage XML](phase-05-refactor-coverage.xml)
- [Phase 5 GREEN evidence](phase-05-green.md)

## Commit scope and assessment transparency

Only `backend/app/services/login.py`, the two new security regression test files, this report and the original measurement XML files belong to the REFACTOR commit. The frontend lockfile and earlier reverification report are intentionally separate. The complete original AI conversation archive remains outstanding. Required trailer:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Phase 5 verification is complete; record and verify the actual REFACTOR commit before Phase 6. No JWT or other later functionality has begun.
