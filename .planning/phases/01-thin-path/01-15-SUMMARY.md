---
phase: 01-thin-path
plan: 15
subsystem: infra
tags: [kafka, strimzi, kafkatopic, schema-registry, compatibility, one-way-door]
requires:
  - phase: 01-thin-path
    provides: the cluster and registry manifests (01-08), the recorded names, key and schemas (01-07), the end-to-end stack (01-12), the gate (01-14)
provides:
  - hfp.vehicle-position.v1 created by a KafkaTopic manifest with 1 partition, retention.ms 172800000 and retention.bytes 81500000000
  - contracts/event-log.json with the decision recorded (partitions, retention_days, retention_bytes, and a decision object)
  - scripts/checks/check_event_log_registry.py, a fast-gate step that fails when a manifest drifts from the record
  - manage_schema_registry.py register-all and check-compat, run by the cluster start and by the end-to-end stack setup
affects: [01-16, 01-17, phase 2 topics, phase 4 drill topic, phase 5 SPIKE-04]
actuals:
  tokens: 13973
  tasks: 3
  commits: 3
plan_head_before: 4ce2896401db449f17da061c3a8c2487270749a8
plan_head_after: ac3032d562f657e99e8d7c9505ca9faeb62bdbe0
tech-stack:
  added: []
  patterns: [one recorded decision rendered into manifests and held by a static check, a registry check that asks the registry itself, a baseline schema taken from a git ref]
key-files:
  created:
    - deploy/base/kafka/topics.yaml
    - scripts/checks/check_event_log_registry.py
    - scripts/checks/tests/test_check_event_log_registry.py
  modified:
    - contracts/event-log.json
    - deploy/base/kafka/kustomization.yaml
    - deploy/base/kafka/nodepool.yaml
    - scripts/cluster/manage_schema_registry.py
    - scripts/cluster/up_cluster.fish
    - scripts/checks/gate.fish
    - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java
    - .github/workflows/thin-path-e2e.yml
key-decisions:
  - "hfp.vehicle-position.v1 has 1 partition: a judgment by the user, not a measured pick (C-019 found no count that held the maximum lag under 10 s at 1.5 times; one partition held at 5 and 10 times; more partitions did not help). Cost: one processor thread per group, and adding partitions later moves every Vehicle's key."
  - "Retention is 2 days (retention.ms 172800000) plus retention.bytes 81500000000, the per-partition cap for one partition from the C-019 table, for a VPS with 8 GB memory and 256 GB disk. Long-term history goes to Iceberg on SeaweedFS in Release 2, which is deferred."
  - "The Kafka volume is 82Gi: 256 GB minus 168.4 GB of stated reserves for everything but Kafka, rounded up (arithmetic in nodepool.yaml)."
requirements-completed: [EVT-01, EVT-03, EVT-05, EVT-06]
duration: 32min
completed: 2026-11-27
status: complete
---

# Phase 1 Plan 15: Partitions, retention, topic and subject compatibility Summary

The partition count (1) and retention (2 days, 81.5 GB cap) of `hfp.vehicle-position.v1` are recorded once in `contracts/event-log.json`, rendered into a KafkaTopic manifest and an 82Gi Kafka volume, and held by a gate check; both registry subjects get an explicit `BACKWARD_TRANSITIVE` mode from the cluster start and the end-to-end stack setup, each shown to fail on a violation.

## Checkpoint (task 1)

Task 1 is the plan's blocking human decision. It was answered before this run by the user's recorded decision, so no checkpoint was returned: `option: custom`, `partitions=1`, `retention_days=2`, `retention.bytes` about 81.5 GB, deployment target a VPS with 8 GB memory and 256 GB disk. The partition count is recorded as a judgment, with the C-019 evidence and the cost beside it, in the `decision` object of the topic's entry. Facts the user gave and I used as given: 137.5 B per message on disk in the harness, 85 B as real Avro. I did not re-derive them.

## What was built

- `contracts/event-log.json`: `hfp.vehicle-position.v1` has `partitions: 1`, `retention_days: 2`, `retention_bytes: 81500000000` and a `decision` object (`option: custom`, date, the spike document as source, the basis of the partition count and of the retention). Every topic entry gained `retention_bytes` (null until its phase).
- `deploy/base/kafka/topics.yaml`: one `kafka.strimzi.io/v1` KafkaTopic, label `strimzi.io/cluster: hsl`, `partitions: 1`, `replicas: 1`, `cleanup.policy: delete`, `min.insync.replicas: 1`, `retention.ms: 172800000`, `retention.bytes: 81500000000`. Only this topic is created; `hfp.dlq.v1`, the stop-event, `gtfs.*` and `drill.*` names are recorded and create nothing.
- `deploy/base/kafka/nodepool.yaml`: volume `20Gi` to `82Gi`, arithmetic in a comment on the entry (below).
- `scripts/checks/check_event_log_registry.py` and 41 tests: described under Verification. Added to `gate.fish --fast` as `event-log-registry`.
- `scripts/cluster/manage_schema_registry.py`: `register-all` and `check-compat`, `--baseline-ref`, `SCHEMA_BASELINE_REF`.
- `scripts/cluster/up_cluster.fish`: new stage 6 of 7 registers and checks through a port-forward on local port 18081 that is stopped whatever the result, and refuses to start when that port is in use.
- `ThinPathStack.java`: `register-all` twice (same id, idempotent) and then `check-compat`, with the baseline ref from `SCHEMA_BASELINE_REF` (default `HEAD`); a non-zero exit errors the class before any test method.
- `.github/workflows/thin-path-e2e.yml`: see Deviations 4.

### Volume arithmetic (recorded in nodepool.yaml)

The plan's formula (daily volume times days times 1.2) was not used; the user directed sizing against 256 GB minus a stated reserve. Decimal GB, reserves from the Retention section of the spike: 256 minus 168.4 (OS 20, k3s and images 30, PostgreSQL 10, timetable files 5, Prometheus and logs 5, free-space floor 38.4, Release 2 Iceberg history 60) is 87.6 GB, 81.58 GiB, rounded up to 82 Gi (88.0 GB, 0.4 GB over, inside the 38.4 GB floor). It holds the event log at its cap (81.5 GB plus one open 1 GiB segment, 82.6 GB) and the other topics (5 GB). For comparison the plan's formula at 1.5 times the average and 137.5 B would have given 67.1 GB, 63 Gi. The reserves are the spike's judgment figures, not measurements, and the Iceberg 60 GB is the spike's placeholder. k3d's local-path storage does not reserve the space (the PVC bound at 82Gi on a disk with 842 GB free), so nothing here checked the 82Gi against a real 256 GB disk.

## Verification

All run in this worktree, base `4ce2896`.

**Static check, `check_event_log_registry.py`** (tests `scripts/checks/tests/test_check_event_log_registry.py`, 41 passed; the whole `scripts/checks/tests` 266 passed):
- Real overlay: `kustomize build deploy/overlays/local | check_event_log_registry.py` printed `checked 1 topics`, exit 0.
- Same overlay with `partitions: 1` changed to `2` through `sed`: `KafkaTopic/hfp.vehicle-position.v1: spec.partitions is 2, the record says 1`, exit 1.
- Tests: failing direction for partitions (above and below by one), `retention.ms`, `retention.bytes`, each missing, an unrecorded topic, a topic recorded for another phase, a phase 1 topic with no manifest, null `partitions`, `retention_days` and `retention_bytes`, eight off-rule names plus an off-rule recorded name, a differing and a missing partitioner, a phase 1 subject without its schema file, automatic topic creation on, an unreadable event log. Passing direction: equal manifest, standard input, four on-rule names, numbers given as integers, later-phase topics and subjects left undecided, formatting-independent partitioner, automatic creation off. No KafkaTopic in the input exits 2.

**Cluster proof** (`fish scripts/cluster/up_cluster.fish` from nothing, 340 s; available memory 4504 MB at the start):
- `bin/kafka-topics.sh --describe`: `PartitionCount: 1 ReplicationFactor: 1 Configs: min.insync.replicas=1,cleanup.policy=delete,retention.ms=172800000,retention.bytes=81500000000`.
- `--list` printed `__consumer_offsets`, `_schemas`, `hfp.vehicle-position.v1` and nothing else (automatic topic creation is off).
- PVC `data-0-hsl-dual-0` bound at `82Gi`.
- `GET /config/hfp.vehicle-position.v1-value?defaultToGlobal=false` and the same for `drill.hfp.vehicle-position.v1-value` both answered `{"compatibilityLevel":"BACKWARD_TRANSITIVE"}`; the registry's global default is `BACKWARD`, so the answers come from the subjects.
- Second run on the running cluster: `up in 6 s`, both subjects id 1 again (idempotent).
- The plan's own automated verify command (delete, start from nothing, assert partitions, `retention.ms` and the topic list, delete) exited 0 (`VERIFY_RC=0`, second from-nothing start 218 s).

**Failing direction, twice, each through a short-lived port-forward:**
- (a) `schemas/VehiclePosition.avsc` field `operator_id` changed from `string` to `int`: `check-compat` printed `FAIL ... the working-tree schema is not BACKWARD_TRANSITIVE-compatible: {errorType:"TYPE_MISMATCH", description:"The type (path '/fields/0/type') of a field in the new schema does not match with the old schema", additionalInfo:"reader type: INT not compatible with writer type: STRING"}` for both subjects, exit 1. Reverted; `git status` shows the schema unchanged and both subjects pass again.
- (b) Scratch subject `scratch.nomode-value` registered with no compatibility: `GET /config/...?defaultToGlobal=false` answered 404 (`error_code 40408`), and `check-compat` against a scratch record naming it printed `FAIL scratch.nomode-value: no compatibility mode of its own, so it is on the registry's global default`, exit 1. The subject was then deleted.

**End to end**, after `k3d cluster delete hsl` (verified: `k3d cluster list` empty, `docker ps` lists no `k3d-` container):
- `fish scripts/cluster/build_images.fish` first (the two first-party images were not present; exit 0).
- Available memory read just before the run: 4447 MB (precondition at least 2500). Readings on the way: 4448 MB right after the cluster was deleted.
- `./gradlew :tests:e2e:test --tests 'dev.transitfeed.e2e.ThinPathEndToEndIT'`: `onePositionReport_reachesTheBrowserStream() PASSED`, BUILD SUCCESSFUL in 49 s. The whole module `./gradlew :tests:e2e:test`: 5 tests PASSED, 35 s.
- Failing direction with the same `int` edit and a fresh test registry: `ThinPathEndToEndIT > initializationError FAILED`, `manage_schema_registry.py exited 1: POST /subjects/hfp.vehicle-position.v1-value/versions answered 409: ... Schema being registered is incompatible with an earlier schema`. The class errors before any test method. Reverted.
- `k3d cluster list` was empty before the run and at the end.

**Gate:** `mise exec -- fish scripts/checks/gate.fish --fast` exit 0 with 13 PASS lines including `event-log-registry` (run before the task 2 commit, after task 3's code, and after the workflow change).

## Test-task rule: lines flipped

`scripts/checks/tests/test_check_event_log_registry.py` is the only test file added. Each flip was made in `scripts/checks/check_event_log_registry.py`, run (red), restored, rerun (41 passed):

| Line flipped | Red tests |
| --- | --- |
| `elif str(found) != str(recorded):` to `==` in `check_manifest_setting` | 16 failed, including both partition tests and both retention tests |
| `if literal != expected` to `==` in `check_partitioner` | 14 failed, including `test_ingest_partitioner_differing_from_the_record_fails` |
| `.lower() != "false"` to `== "false"` in `check_kafka` | 4 failed, all four automatic-creation tests |
| `if not TOPIC_NAME.fullmatch(name)` to `if TOPIC_NAME.fullmatch(name)` in `check_topic_name` | 22 failed, all eight off-rule names and the recorded-name test |
| `register_in_phase") != PHASE_OF_THIS_CHECK` to `==` in `check_subjects` | 2 failed: the missing-schema test and the later-phase test |

For `ThinPathStack.java` and `manage_schema_registry.py`, which add no test file, the failing direction is the live runs above: an incompatible `VehiclePosition.avsc` makes the end-to-end class error in setup, and makes `check-compat` exit 1 on the cluster. `manage_schema_registry.py` has no unit tests, on purpose: its whole job is to drive a real registry, and it was run for real against one.

## Deviations from Plan

**1. [Rule 2 - Missing critical] `retention.bytes` is recorded and checked.** The plan named only `retention.ms`; the user's decision adds the byte cap. The record gained `retention_bytes`, the check compares it and fails when it is null for a phase 1 topic. Files: `contracts/event-log.json`, `topics.yaml`, the check and its tests. Commit 9db7fe9.

**2. [Rule 2 - Missing critical] The check also fails on `Kafka` with automatic topic creation on or unset.** T-01-36's mitigation names "automatic topic creation is off"; nothing held it. Commit 9db7fe9.

**3. [Rule 2 - Missing critical] `register-all` seeds the baseline too.** As specified, `check-compat` seeds a baseline only for a subject with no versions, but the end-to-end setup and the cluster start run `register-all` first, so the subject always had a version and the check compared the working tree with itself. `register-all` now sets the mode, seeds the schema at the baseline ref when the subject has no version, then registers the working-tree schema, so the registry itself refuses an incompatible change on a fresh registry (shown by the end-to-end failing direction above). A schema file that does not exist at the ref has no baseline; a ref that is not a commit is an error. Commit 8f24376.

**4. [Rule 2 - Missing critical] The end-to-end workflow gets the merge base.** `SCHEMA_BASELINE_REF` defaults to `HEAD`, which on a checked-out pull request equals the working tree, so the CI check would pass any change. `.github/workflows/thin-path-e2e.yml` (not in the plan's file list) now checks out with `fetch-depth: 0` and, on `pull_request`, sets `SCHEMA_BASELINE_REF` from `git merge-base origin/$BASE_REF HEAD`, passing the base ref through `env`. `actionlint` exits 0. It has not run on GitHub (no remote exists). On a `push` event the baseline is still `HEAD`, so a push to a branch without a pull request does not compare against anything. Commit ac3032d.

**5. [Rule 3 - Blocking] `up_cluster.fish` waits for the KafkaTopic to be Ready, requires `curl` and `uv`, and renumbers its stages to 7.** The wait makes the topic assertions deterministic. Commit 8f24376.

**6. [Rule 3 - Blocking] `check_event_log_registry.py` exits 2 before reporting recorded topics with no manifest** when the input holds no KafkaTopic at all, so "no KafkaTopic" is exit 2 as specified instead of exit 1. Commit 9db7fe9.

**7. [Rule 1 - Bug, in my own code] `check-compat` printed the whole old schema** (the registry echoes `oldSchema` in its messages); the output now leaves that message out. Commit 8f24376.

**8. The end-to-end proof needed the two first-party images built first** (`fish scripts/cluster/build_images.fish`); the plan's command assumes them. Run after the cluster was deleted.

Plan's volume formula replaced by the user's budget rule, see Volume arithmetic.

## Not verified, and open

- **The 82Gi volume against a real 256 GB disk.** Only the PVC binding was seen. The reserves are the spike's judgments.
- **The disk-full order and the byte cap.** That the event log's retention drops first when the disk fills (EVT-06) is still untested, as the spike says. `retention.bytes` was set and read back, not exercised.
- **The CI baseline on GitHub.** Written and linted, never run. A `push` event compares with `HEAD`.
- **The Kafka pod's memory.** The spike found that a 1 GiB limit with a 512 MB heap stalls at 1.5 times this hour's rate on the spike host. This plan did not change `memory: 1Gi`; it is SPIKE-04's. The node pool still has it.
- **`gate.fish --full` was not run**, only `--fast` and `pytest scripts/checks/tests`; no Java or console-client file other than `ThinPathStack.java` changed, and the end-to-end module was run directly.
- **The pre-commit hook was not installed** (`core.hooksPath` unset, as plan 01-14 recorded). I ran `gate.fish --fast` by hand before the commits instead.
- **Partition count and retention rest on the C-019 limits:** one afternoon hour, one run per cell on a shared machine, a single-threaded stand-in consumer, JSON not Avro, no Kafka Streams. The user knew these and chose 1 as a judgment.
- The partitioner check reads dict literals with a `"partitioner"` key in `record.py`; a producer built another way would fail with "no partitioner literal found" rather than pass.

## Known Stubs

None.

## Threat Flags

None. The registry stays ClusterIP only; the port-forward lives for the two calls and binds `127.0.0.1` through kubectl's default.

## Self-Check: PASSED

Created files exist (`topics.yaml`, the check and its test, this SUMMARY) and commits 9db7fe9, 8f24376 and ac3032d are ancestors of HEAD. The task 1 checkpoint made no commit.
