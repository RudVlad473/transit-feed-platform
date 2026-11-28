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
result: [pending]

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

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps
