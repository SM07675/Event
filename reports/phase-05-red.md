# Phase 5 - user login RED verification

Date: 2026-12-11

Repository: `D:\EventHub-fresh`, branch `main`. Phase 4 RED `0974b2d`, GREEN `8e14613`, and REFACTOR `9928afa` were verified with the mandatory AI co-authorship trailers. The committed Phase 4 JUnit report verifies 45 passes, no failures, errors or skips, and 100% application coverage. No previously tracked application source or test has changed in Phase 5 RED.

## Login acceptance contract

The assessment requires public `POST /api/auth/login` and token-based authentication. Phase 5 focuses on credential verification only; JWT issuance is deliberately reserved for Phase 6. The chosen contract is a 200 response with safe public identity (`id`, canonical email and server-owned role) after successful verification; no password or hash is returned. Both an unknown email and incorrect password return the same 401 status and `{"detail": "Invalid email or password"}`. Malformed or missing fields return 422 without echoing credentials. Login accepts nonempty password strings up to the existing 128-character upper bound (short incorrect guesses are credential failures, not an account-existence hint). Unexpected role or admin inputs are rejected.

New test file: `backend/tests/integration/test_login.py`.

| Contract | Cases |
| --- | ---: |
| Login documented in OpenAPI | 1 |
| Successful login and safe public identity | 1 |
| Wrong and short incorrect passwords | 2 |
| Unregistered email | 1 |
| Identical unknown-account and incorrect-password errors | 1 |
| Invalid email and credential redaction | 4 |
| Invalid password type, absence or excessive length | 3 |
| Missing login fields and safe errors | 3 |
| Case-insensitive email matching | 2 |
| Verification of independently persisted Argon2id hash | 1 |
| Reject a stored hash used as a password | 1 |
| Incorrect attempt does not change persisted credentials | 1 |
| Reject client-supplied administrator privileges | 2 |
| **Total** | **23** |

## Actual executions to date

- Pytest collected all 23 login cases successfully (exit 0).
- Direct OpenAPI check: **1 failed in 1.08s**, exit 1. The actual assertion was `'/api/auth/login' in app.openapi()['paths']`; registration is present, login is absent. This is an expected missing-feature RED failure, not a dependency error.
- Existing runnable subset: **20 passed in 1.19s**, exit 0, comprising the previously verified database, service, schema and direct registration OpenAPI checks.
- A complete agent suite attempt was bounded to 12 seconds. Faulthandler showed Windows asyncio waiting inside `socket.py` `_fallback_socketpair` / `accept` while Starlette TestClient created its blocking portal. This matches the earlier restricted execution environment blocker. The timed-out attempt is **not** a complete test result or a claim that the 22 HTTP login cases failed.
- `git diff --exit-code 9928afa -- app tests` (from `backend/`) returned exit 0 for all previously tracked code and tests. Login and JWT implementation remain absent.

The developer ran the actual complete HTTP-enabled suite in normal local PowerShell:

```powershell
cd D:\EventHub-fresh\backend
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-05-red-full.xml
```

The original JUnit XML was inspected at timestamp `2026-12-11T19:04:36.569231+05:30`, duration 2.917 seconds. Actual result: **68 collected, 45 existing passes, 23 expected login RED failures, 0 errors, 0 skips**. All 22 HTTP failures were actual 404 responses where the tests expected 200, 401, or 422. The remaining failure is the absent OpenAPI path. All 45 earlier tests passed; no existing test failed. This establishes missing-feature RED evidence, not successful verification of the future login behavior. The [complete original JUnit XML](phase-05-red-junit.xml) was copied byte-for-byte, with SHA-256 equality verified.

The RED commit scope is the login tests, this report, and its original JUnit evidence. The frontend lockfile, earlier unrelated reverification report, and outstanding original AI conversation archive remain separate. Do not implement credential verification or JWT until the actual RED run and required AI-attributed commit are recorded. Required trailer:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```
