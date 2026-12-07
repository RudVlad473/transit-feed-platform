---
phase: 03-refinement-processor-live-path
plan: 06
subsystem: event-log-contract
tags: [avro, schema-registry, kafka, strimzi, event-log, checks]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 03-04 (console-server layout) and plan 03-05 (hfp-feed-ingest layout, where its generated code lives)
provides:
  - "schemas/CleanVehiclePosition.avsc: the 18 raw fields plus required int rule_version, with generated Java and Python classes"
  - "topic hfp.vehicle-position.clean.v1 (1 partition, 1 h, 2 GB cap, 256 MiB segments, LogAppendTime) and subject hfp.vehicle-position.clean.v1-value (BACKWARD_TRANSITIVE) in contracts/event-log.json and topics.yaml"
  - "check_event_log_registry.py over phases 1 and 3 with a retention_ms record field; manage_schema_registry.py registers phases 1 and 3 through subjects_to_register"
affects: [03-07, refinement-processor, console-server]
status: complete
plan_head_before: 5e62848ee8a9d175b294dbc4f1111e4b9a368533
plan_head_after: b7d7dc3dadd777e3f8a7c9200b082a214d8aa0df
actuals:
  tokens: 27300
  tasks: 2
  commits: 2
tech-stack:
  added: []
  patterns:
    - "a derived schema is held to its source by a test that compares fields by name, type and default, docs free to differ"
    - "the set of checked phases is a frozenset in each script, so a phase 2 record without decided values stays out"
key-files:
  created:
    - schemas/CleanVehiclePosition.avsc
    - services/console-server/src/generated/java/dev/transitfeed/events/CleanVehiclePosition.java
    - scripts/checks/tests/test_clean_schema_fields.py
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/generated/events.py
    - contracts/event-log.json
    - deploy/base/kafka/topics.yaml
    - scripts/checks/check_event_log_registry.py
    - scripts/checks/tests/test_check_event_log_registry.py
    - scripts/cluster/deploy/manage_schema_registry.py
    - scripts/checks/check_schema_compat.fish
key-decisions:
  - "rule_version is an Avro int with no default, so a producer that does not set it cannot write a record and BACKWARD_TRANSITIVE treats later fields as the one-way door they are (type left to Claude by D-06)."
  - "The Clean topic's retention is recorded as retention_ms, not as a fraction of a day; retention_ms wins when both are recorded, and a topic of a checked phase must record one of the two."
  - "The checked phases are the set {1, 3}; a topic recorded for phase 2 or 4 with a manifest still fails."
requirements-completed: [CLEAN-01]
duration: "about 40 min (start time not recorded)"
completed: 2026-12-06
---

# Phase 3 Plan 06: The Clean event log's contract Summary

The Clean event log is fixed as schema, generated classes, topic manifest and record, and the event-log check and the registry script now cover phase 3 records beside phase 1, with the raw schema, topic and subject untouched.

## Accomplishments

- **Task 1, schema and drift test (commit e034279).** `CleanVehiclePosition.avsc` is the raw schema's 18 fields in order, with types, defaults and docs, plus `rule_version` (int, no default, the doc the plan gives). `event_time`'s doc adds that the processor caps it at `ingest_time` plus 5 s (D-04). `./gradlew :console-server:generateAvroJava` and `generate_python_models.py` produced `CleanVehiclePosition.java` and a new class in `events.py`, staged before `check_schema_regen.fish`. `test_clean_schema_fields.py` holds two cases: the Clean fields start with the raw fields, and exactly one field follows, `rule_version`, int, no default.
- **Task 2, topic, record and scripts (commit b7d7dc3).** `contracts/event-log.json` gets the topic (lane live, key `<operator_id>/<vehicle_number>`, 1 partition, `retention_ms` 3600000, `retention_bytes` 2000000000, LogAppendTime, phase 3, source derived, decision block dated 2026-12-05 citing D-06 and D-07 with the arithmetic basis stated as not measured) and the subject (BACKWARD_TRANSITIVE, `register_in_phase` 3). `topics.yaml` gets a second KafkaTopic with `segment.bytes` 268435456 and a comment. `check_event_log_registry.py` checks phases `{1, 3}`, takes retention from `retention_ms` else `retention_days`, and reports a topic of a checked phase that records neither. `manage_schema_registry.py` registers and checks subjects of phases `{1, 3}` through `subjects_to_register`.

## Verification (what was run and read)

| Check | Result |
| --- | --- |
| `test_clean_schema_fields.py` before the schema existed | 2 failed (`FileNotFoundError` on `CleanVehiclePosition.avsc`) |
| the same test after the schema | 2 passed |
| the same test with a field `extra_probe` added to the raw schema only (restored with `git checkout` on that file) | 2 failed |
| `check_schema_regen.fish` with the generated files staged | passed; the Java, Python and TypeScript outputs match |
| `git diff --exit-code -- schemas/VehiclePosition.avsc` | exit 0 |
| `test_check_event_log_registry.py` with the new cases and before the script change | 9 failed, 43 passed |
| `uv run pytest scripts/checks/tests` after the change | 251 passed |
| `kustomize build deploy/overlays/local/2-platform` piped into `check_event_log_registry.py` | `checked 2 topics`, exit 0 |
| `check_schema_compat.fish` (throwaway Kafka and registry) | exit 0; `registered twice: hfp.vehicle-position.clean.v1-value 2`, `ok hfp.vehicle-position.clean.v1-value: BACKWARD_TRANSITIVE, compatible` |
| `grep -c "hfp.vehicle-position.clean.v1" deploy/base/kafka/topics.yaml` | 1 |
| `ruff check scripts`, `ruff format --check scripts` | clean |
| `gate.fish --fast` | 30 PASS lines, `gate: fast passed` (the pre-commit hook ran it again for each commit) |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in the plan's wording] The old "retention_days is null" case no longer applies to retention**
- **Found during:** Task 2
- **Issue:** the existing parametrized case `test_phase_one_topic_with_an_undecided_number_fails` listed `retention_days` among the fields whose null must fail with "<field> is null in the record". With `retention_ms` as an alternative, a null `retention_days` alone is no longer a violation.
- **Fix:** `retention_days` left that case; a separate case (`..._with_no_retention_days_and_no_retention_ms_fails`) and the phase 3 equivalent hold the new message "neither retention_days nor retention_ms is set in the record". The message "recorded for phase N, not phase 1" became "recorded for phase N, not one of phases 1, 3", asserted for phases 2 and 4.
- **Files modified:** `scripts/checks/check_event_log_registry.py`, `scripts/checks/tests/test_check_event_log_registry.py`
- **Commit:** b7d7dc3

**2. [Rule 3 - Blocking] Docstring and comment wording kept inside the 100-column lint limit**
- **Found during:** Task 2 (ruff E501 and W505 on the rewritten docstrings)
- **Fix:** rewrapped; the docstring of `test_clean_schema_fields.py` (committed in e034279) was shortened in b7d7dc3. The header comment of `check_schema_compat.fish` also says phase 1 or 3 now.
- **Commit:** b7d7dc3

### Other notes

- **No unit test for `manage_schema_registry.py`.** The repository has none for it, and the plan lists tests only for the event-log check. The rename and the phase set are covered by the real run of `check_schema_compat.fish`, which registered the Clean subject twice under one id and checked its compatibility.
- **`segment.bytes` is not compared with the record.** The check compares partitions, retention.ms, retention.bytes and the timestamp type, as the plan's key link says. The 256 MiB segment size is stated in the record's `retention_basis` text and in `topics.yaml`, but a change to it would pass the check.
- **The Clean topic's byte cap comes from arithmetic, not a measurement** (1,200 reports/s, 85 bytes each as Avro, one hour is 370 MB; the cap is about 5 times that). The record says so.
- **The compatibility baseline is `HEAD`.** The registry run saw the Clean schema as committed in e034279; on a fresh registry the Clean subject has no earlier version to break.

**Total deviations:** 2 auto-fixed (1 Rule 1, 1 Rule 3). **Impact:** none on the plan's goals.

## Deferred / open (for the phase close, not fixed here)

- No `review-tests`, `rushmore review` or `review-comments` run: the plan assigns them to the phase verification step.
- `docs/rushmore/entity-router-polyglot.md` and the Constitution were not changed by this plan; neither names `phase_one_subjects` (searched). The Constitution's schema-subject row names `register-all` and `check-compat`, which keep their names.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-03-14 (BACKWARD_TRANSITIVE set on the subject by `register-all`, `check-compat` read it back as `ok`) and T-03-15 (retention.bytes 2 GB, 256 MiB segments, both compared with the record by the check, except the segment size, see above) are mitigated; T-03-SC: no package installed.

## Self-Check: PASSED

- Created files exist: `schemas/CleanVehiclePosition.avsc`, `CleanVehiclePosition.java`, `scripts/checks/tests/test_clean_schema_fields.py`.
- Commits e034279 and b7d7dc3 are ancestors of HEAD.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W13: `test_clean_schema_fields.py` takes its expected fields from the sibling schema file (borderline X-02).
- W15: `manage_schema_registry.py` hard-codes the registered phases, so a new phase needs a code edit.
