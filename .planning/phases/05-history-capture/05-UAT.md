---
status: complete
phase: 05-history-capture
source: [05-VERIFICATION.md]
started: 2026-12-16T00:00:00Z
updated: 2026-12-16T00:00:00Z
---

## Current Test

[testing complete]

## Tests

The answers are the user's: the reply `1` to the verifier's three open items on 2026-12-15, and `go` on 2026-12-16
to a message whose recommended options were "accept all for this phase, test the backoff in Phase 05.1" and
"confirm all". `skipped` means accepted and not observed.

### 1. Orphan file removal
expected: A file no snapshot names is gone after the upkeep
result: skipped
reason: "Deferred follow-up: accepted 2026-12-15 as an open row in WINDOWS.md; not observed"

### 2. The first scheduled upkeep at a day's size beside the live path
expected: The Job completes, the live p95 stays near 3 to 5 s, no OOM kill
result: skipped
reason: "Deferred follow-up: accepted 2026-12-15, WINDOWS.md row 17; not observed"

### 3. The flag and the stream in the user's own browser
expected: The ingest names mqtt.hsl.fi then mosquitto, the open page resumes, nonprod:run refuses while the flag is on
result: skipped
reason: "Deferred follow-up: accepted 2026-12-15 as an open row in WINDOWS.md; not done"

### 4. Registry retry backoff
expected: A test of the doubling and reset, or a recorded acceptance
result: skipped
reason: "Deferred follow-up: accepted 2026-12-16; the test is Phase 05.1 criterion 7"

### 5. Judgment-tier prohibitions of plans 05-01, 05-09, 05-15, 05-16 and 05-18
expected: The user confirms each held
result: pass

### 6. Prohibitions no check enforces (05-05, 05-06, 05-07)
expected: The user accepts each as unenforced, or asks for a check
result: skipped
reason: "Deferred follow-up: accepted as unenforced 2026-12-16, open row in WINDOWS.md"

### 7. The readings of plan 05-06
expected: The readings match the plan's acceptance criteria
result: pass
note: HEAD answers 308 where the criterion says 301; a GET answers 301

### 8. The readings of plan 05-14
expected: The readings match the plan's acceptance criteria
result: pass

### 9. The readings of plan 05-18
expected: The readings match the plan's acceptance criteria
result: pass
note: The two blocked services refuse the connection where the plan expected a timeout

### 10. The rest of review finding CR-01
expected: A recorded acceptance, or the cases added
result: skipped
reason: "Deferred follow-up: accepted 2026-12-16, open row in WINDOWS.md"

## Summary

total: 10
passed: 4
issues: 0
pending: 0
skipped: 6
blocked: 0

## Gaps

[none]
