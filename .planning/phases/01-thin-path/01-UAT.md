---
status: testing
phase: 01-thin-path
source: [01-VERIFICATION.md]
started: 2026-11-27T22:50:00Z
updated: 2026-11-28T00:00:00Z
---

## Current Test

number: 1
name: Open the console in a normal (non-headless) browser against a cluster started with `fish scripts/cluster/up_cluster.fish`
expected: |
  Helsinki streets and buildings on the basemap, vehicles drawn as dots that shift position between
  looks a few seconds apart, the attribution line "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"
  readable in a corner of the map, and the table below listing the same vehicles.
awaiting: user response

## Tests

### 1. Open the console page in a normal browser against the one-command cluster
expected: See "Current Test" above; full wording in 01-VERIFICATION.md `human_verification`.
result: issue (2026-11-28, user, in a normal browser). The look differs from the deck.gl trips example: our basemap is the light OpenFreeMap liberty style with blue dots, the example is dark with grey 3D buildings and orange trails. The motion is not smooth: dots jump once a second, and the user wants the map to feel like watching the buses move in near real time. Plan 01-20 answers both.

### 2. Cold-start the cluster once with `fish scripts/cluster/up_cluster.fish`
expected: Exit 0; six pods 1/1 Running (console-server, hfp-feed-ingest, hsl-dual-0, hsl-entity-operator, schema-registry, strimzi-cluster-operator); the script ends with `console: http://127.0.0.1:18473`; the health endpoint answers. Verified by the verifier only from SUMMARY claims (five cold starts, 381 s to 552 s), not re-run.
result: [pending]

### 3. Set `git config core.hooksPath .githooks`, or record that the hook is deliberately left off
expected: A commit touching code runs `fish scripts/checks/gate.fish --fast` before it lands; a commit touching only `.planning/` skips it.
result: [pending]

### 4. Run `/gsd-secure-phase 1`, or record why it is waived
expected: A 01-SECURITY.md verifying the T-01-* threat mitigations, with no open finding at or above `security_block_on: high`.
result: [pending]

### 5. Accept or reject the SPIKE-02 deviations
expected: A recorded decision that partitions=1 and retention 2 days stand on a judgment, not on a measured pick (no partition count held lag under 10 s at 1.5x the rate; recording was 14:55-15:55 Helsinki, not 08:00; 6 of 12 cells ran).
result: [pending]

### 6. Decide whether the VER-05 negative-to-positive test ratio of the console layers is acceptable for Phase 1
expected: Either an accepted note that about 3:1 is held for ingest and the check scripts and is under that for console-server and console-client, or added tests.
result: [pending]

### 7. Decide whether the remaining VER-05 gap is acceptable for Phase 1: an undeserializable Kafka record is skipped and the next record still arrives (VALIDATION G1)
expected: Either an accepted note that this stays untested in Phase 1, or a poison-pill case added to tests/e2e (produce foreign bytes, then a valid record, assert the valid one arrives), or a seam in VehiclePositionConsumer. Supersedes the VER-05 wording of test 6; test 4 is satisfied by 01-SECURITY.md (status verified, threats_open 0) per the 2026-11-28 re-verification.
result: [pending]

### 8. SERVE-10, the view of the trails: watch the map for a minute in a normal browser on a machine with a real GPU
expected: The map is tilted over extruded 3D buildings at zoom 14, each vehicle dot has a trail behind it that tapers from a dark head to a faint tail and follows the streets, and the trails keep moving. Fading, trail geometry and the dot at the head are not asserted by any test (01-VERIFICATION.md, `PRESENT_BEHAVIOR_UNVERIFIED`). Test 4 is satisfied by 01-SECURITY.md (verified, `threats_open: 0`, re-run 2026-11-28 for T-01-46 to T-01-50).
result: issue (2026-11-28, user). Seen in a normal browser: the dots jump instead of flowing (see test 1). The user also asked whether the frontend keeps too much history: the store is capped at 120 points and 120 s per vehicle, but a vehicle that stops reporting is never removed. Plan 01-20 answers both.

## Summary

total: 8
passed: 0
issues: 0
pending: 8
skipped: 0
blocked: 0

## Gaps
