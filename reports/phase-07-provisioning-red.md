# Phase 7 - supplemental trusted admin provisioning RED

Date: 2026-12-11

Repository: `D:\EventHub-fresh`. The committed Phase 7 authorization RED (`b6b5a7e`) contains 16 expected failures and 122 prior passes. The developer additionally requested secure admin provisioning during GREEN. To preserve test-before-implementation, this separate supplemental RED records the local-only provisioning contract before any production source is changed.

The trusted provisioning service must create a new canonical-email admin account with an Argon2id password hash; it must never silently elevate an existing regular user or overwrite existing admin credentials. The offline `python -m app.create_admin <email>` command must prompt for password and confirmation without placing them in command-line arguments/output, reject invalid inputs or mismatches, and refuse to continue if the terminal cannot hide input. No public admin-assignment operation is introduced.

Actual focused run, using the project virtual environment:

```powershell
.\.venv\Scripts\python.exe -m pytest tests/unit/test_admin_provisioning.py -q --tb=short --junitxml=coverage/phase-07-provisioning-red.xml
```

Result: **8 failed in 0.95s**, exit 1; zero setup errors/skips. Three failures explicitly identify the missing `provision_admin` service, and five identify the missing `app.create_admin` local command. No production source changes occurred (`git diff --exit-code b6b5a7e -- app tests` returned 0 for previously tracked files). The complete preceding 138-case authorization RED evidence remains intact; this is the focused supplemental run, not a claim of another complete suite run.

The [actual JUnit report](phase-07-provisioning-red-junit.xml) was copied byte-for-byte and SHA-256 equality verified. Commit these three files separately with `Co-authored-by: ChatGPT <AI@users.noreply.github.com>` before implementing authorization/provisioning GREEN. The unrelated frontend lockfile and earlier reverification report remain excluded.
