---
status: complete
phase: 02-feed-emulator-and-test-restructure
source: [02-VERIFICATION.md]
started: 2026-12-05T12:00:00Z
updated: 2026-12-05T18:00:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Manual map check in test mode and after leaving it
expected: Two vehicles with short trails near central Helsinki and no live traffic; after leaving, the live HSL vehicles are back
result: pass. User verdict 2026-12-05 ("approved") on the two screenshots, taken after the console-server restart.

### 2. Restore after a failing and an interrupted stack run
expected: Non-zero exit, no mosquitto Deployment afterwards, the ingest names mqtt.hsl.fi
result: pass. Observed 2026-12-05.

### 3. Lock, health, enter and leave, port-forward
expected: Healthy in test mode, second run refused, no listener on 18883 afterwards, live feed back
result: pass. Observed 2026-12-05; see 02-VERIFICATION.md for what "healthy" did not cover.

### 4. Full-depth test review of the two later test files
expected: No unaccepted FAIL finding
result: pass. No FAIL.

### 5. First gate run on GitHub and branch protection
expected: gate green; no required check still named thin-path-e2e
result: pass. Run 47546980651 at 785153f: attempt 1 failed (the Avro Gradle plugin 1.9.1 was not resolved on the runner; cause unknown), attempt 2 passed on the same commit, full and images steps. main has no branch protection.

## Summary

total: 5
passed: 5
issues: 0
pending: 0
skipped: 0
blocked: 0
