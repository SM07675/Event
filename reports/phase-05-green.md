# Phase 5 - credential-only login GREEN verification

Date: 2026-12-11

Repository: `D:\EventHub-fresh`, branch `main`. Verified genuine RED commit `0c3c8b1` (`test(auth): specify failing credential-only login contracts (Red)`) before implementing login. Its committed JUnit evidence records 23 expected missing-feature failures and 45 previous passes. The complete Phase 4 RED/GREEN/REFACTOR history is retained, including the mandatory AI co-authorship trailers.

## Implementation

- `backend/app/schemas.py`: `LoginRequest` validates the email and nonempty password up to 128 characters, uses `SecretStr`, and rejects extra input including client-controlled privilege fields. `AuthenticatedUser` contains only id, email and server-owned role.
- `backend/app/services/login.py`: normalizes email consistently with registration, selects the persisted identity and Argon2id hash from SQLite, and verifies the password using pwdlib. No password or hash is returned. Missing accounts perform a dummy Argon2id verification to avoid a quick missing-account path; the dummy result cannot authenticate a missing user. A malformed/unrecognized stored hash fails closed and also performs dummy verification. This mitigates, but does not claim to eliminate, timing-based enumeration.
- `backend/app/routes/auth.py`: public `POST /api/auth/login` returns 200 with safe identity after valid verification. Wrong passwords and absent accounts return the same HTTP 401 and `{"detail": "Invalid email or password"}`. Invalid/missing fields return 422 using the existing credential-redacting validation handler.

Login does not modify stored credentials. No JWT issuance, token validation, protected endpoints or Phase 6 functionality was introduced. `git diff --exit-code 0c3c8b1 -- backend/tests` returned exit 0, confirming every original RED and prior test is unchanged. The existing requirements remain sufficient; `pip check` returned no broken requirements.

## Actual test verification

The agent ran the 21 independently runnable database, registration service/schema and direct OpenAPI cases: `21 passed in 1.18s`, exit 0. An isolated direct service probe additionally verified successful login, wrong password, unknown account and damaged-hash rejection; that probe is not included in the pytest counts or measured suite coverage.

The developer executed the actual complete HTTP-enabled suite in normal PowerShell, where the previously established Windows asyncio socketpair restriction does not block TestClient:

```powershell
.\.venv\Scripts\python.exe -m pytest -v --cov=app --cov-report=term-missing --cov-report=xml:coverage/phase-05-green-full-coverage.xml --junitxml=coverage/phase-05-green-full.xml
```

The original JUnit report was parsed from disk at timestamp `2026-12-11T19:07:40.566796+05:30`, duration 3.732 seconds. Actual result:

| Metric | Actual result |
| --- | ---: |
| Existing tests | 45 passed |
| Login tests | 23 passed |
| **Total** | **68 passed** |
| Failures | 0 |
| Errors | 0 |
| Skipped | 0 |

All RED login cases now pass, including successful login, incorrect/unknown credentials, indistinguishable error responses, invalid/missing inputs, case-insensitive email lookup, independently persisted Argon2id verification, rejection of a stored hash as a password, failed-login credential integrity, and privilege injection rejection.

## Actual coverage

| Metric | Measurement |
| --- | ---: |
| Line coverage | **97.84% (136/139)** |
| Branch coverage | **100% (6/6)** |
| Combined coverage | **97.93% (142/145), rounded to 98%** |
| Login service line coverage | 87.5% |

The uncovered lines are the defensive malformed/unrecognized-hash exception handling in `services/login.py` (36, 38, 39). The direct probe verified the unrecognized-hash path separately; no new test or coverage changes were added during GREEN. A separately authorized refactor can add formal regression tests for those conditions.

- [Complete actual JUnit report](phase-05-green-junit.xml)
- [Complete actual coverage XML](phase-05-green-coverage.xml)
- [Original RED verification](phase-05-red.md)

Both XML artifacts were copied byte-for-byte from the generated reports, with SHA-256 equality verified.

## GREEN commit scope

Only the login service, schema and route changes and the three GREEN evidence files belong to this commit. Keep the unrelated frontend npm lockfile and earlier reverification document separate. The original AI conversation archive remains outstanding. Required AI co-authorship trailer:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

GREEN verification is complete. No Phase 5 REFACTOR, JWT authentication or Phase 6 work has started.
