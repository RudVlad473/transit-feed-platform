---
phase: 02-feed-emulator-and-test-restructure
plan: 11
subsystem: testing
tags: [testcontainers, gradle, ci, gate, docker, schema-registry, playwright, removal]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-03
    provides: "run_stack_tests.fish and the @emulator burst and malformed specs"
  - phase: 02-07
    provides: "console-server integration test"
  - phase: 02-08
    provides: "the cluster plans before this one"
  - phase: 02-09
    provides: "the ingest's integration tests"
  - phase: 02-10
    provides: "schema-compat step and gate --images in the main workflow"
provides:
  - "the repository without tests/e2e, gate mode --e2e and thin-path-e2e.yml"
  - "console-server image built from the repository's own settings.gradle.kts"
  - "image digest check whose only exempt Testcontainers literal is mosquitto:dev"
affects: [02-12, 02-15]
tech-stack:
  added: []
  patterns:
    - "A service's integration tests live inside the service; tests/browser is the only test project outside one"
key-files:
  created: []
  modified:
    - scripts/checks/gate.fish
    - scripts/checks/check_image_digests.py
    - scripts/checks/tests/test_check_image_digests.py
    - services/console-server/Dockerfile
    - settings.gradle.kts
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - README.md
key-decisions:
  - "The old 'ingest stays ready' assertion is held by implication (a following report is recorded), not by an HTTP readiness reading"
  - "The 'schema id 1' assertion is dropped on purpose: true only on a fresh registry"
  - "No workflow runs the path from the feed to the map any more; the browser specs hold it and are run by hand"
requirements-completed: [VER-13]
actuals:
  tokens: 29291
  tasks: 3
  commits: 2
commits: 2
plan_head_before: 2f3ab659373d94aab9b2407c439daccbf3b2d791
plan_head_after: 0ae5a9553c5a07e00b7691eb1110231f63bb4819
coverage:
  - id: D1
    description: "Each thin-path case and harness duty passes in its new home before the removal"
    requirement: "VER-13"
    verification:
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (5 passed)"
        status: pass
      - kind: integration
        ref: "./gradlew :console-server:test --rerun"
        status: pass
      - kind: e2e
        ref: "fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/run_stack_tests.fish (5 passed)"
        status: pass
      - kind: other
        ref: "check_schema_compat.fish, gate.fish --images, run_stack_tests.fish -- false"
        status: pass
    human_judgment: true
    rationale: "That the new homes are an acceptable replacement, with no CI run of the whole path, is the user's call"
  - id: D2
    description: "The gate, the Gradle build and the console-server image build work without the suite"
    requirement: "VER-13"
    verification:
      - kind: other
        ref: "fish scripts/checks/gate.fish --full; fish scripts/checks/gate.fish --images; build_images.fish"
        status: pass
    human_judgment: false
  - id: D3
    description: "The digest check refuses the two removed :dev literals"
    verification:
      - kind: unit
        ref: "scripts/checks/tests/test_check_image_digests.py#test_testcontainers_java_literal_without_digest_fails"
        status: pass
    human_judgment: false
  - id: D4
    description: "No live file names the suite, its gate mode or its workflow"
    requirement: "VER-13"
    verification:
      - kind: other
        ref: "the plan's two rg gates (refs=0, prose=0)"
        status: pass
    human_judgment: false
duration: 32min
---

# Phase 2 Plan 11: the thin-path suite is removed Summary

`tests/e2e`, gate mode `--e2e` and `thin-path-e2e.yml` are gone, after every case and harness duty
was run in its new home. This retires the test of ACC-01. About 32 min from 2026-12-04T14:19:16Z,
3 tasks.

## Old case to new home

Every home in this table was run in this plan, before the deletion. `ingest` paths are under
`services/hfp-feed-ingest/src/hfp_feed_ingest/`.

| Old case or duty | What it asserted | Holds it now |
|---|---|---|
| `onePositionReport_reachesTheBrowserStream` | event name, identity, push contract | `VehiclePositionConsumerIT.record_onTheTopic_arrivesAsSchemaValidVehiclePositionEvent` (also lat, long, delay, with its own literals) |
| same | documented values: lat 24.9435, long 60.1967, delay -600 | `test_tracer_one_report.py::test_documented_report_round_trips_through_avro_with_documented_values`; `test_service_integration.py::test_one_published_report_is_recorded_under_its_vehicle_with_the_documented_values` (latitude and delay) |
| same | key `0055/01216` on the topic | the same integration case; `test_ingest.py::test_ingest_message_sends_the_normalized_record_under_the_vehicle_key` |
| same | the whole path, feed to browser | `feed-burst.spec.ts` |
| same | every value framed with schema id 1 | **dropped on purpose**: true only on a fresh registry; the integration tests decode registry-framed records |
| `malformedPayload_isDropped_andIngestStaysReady` | empty, cut in half and wrong wrapper dropped | `test_feed_payload.py` (`test_empty_payload_is_a_json_decode_error`, `test_payload_cut_in_half_is_a_json_decode_error`), `test_accept.py::test_a_vp_topic_with_an_arr_wrapper_is_a_missing_wrapper`, `test_ingest.py` (empty payload), `test_service_integration.py::test_malformed_messages_are_dropped_and_the_following_report_is_recorded`, `feed-malformed.spec.ts` |
| same | ingest stays ready | **held by implication only**: the following report is recorded, which needs a connected service with a producer. No test reads `/healthz/ready` after bad input |
| `reportWithoutCoordinates_isNotPushed` | not pushed | `VehiclePositionConsumerIT.record_withoutCoordinates_isNotPushedWhileTheFollowingOneIs`; `VehiclePositionMapperTest.toDomain_nullLatitude_isNotAReport` (and longitude) |
| `divergentOper_stillKeysByTopicOperator` | key and `operating_contractor_id` | `test_tracer_one_report.py::test_record_key_ignores_a_payload_oper_that_differs` |
| same | `operator_id`, `vehicle_number` from the topic | `test_normalize.py::test_normalize_takes_the_vehicle_identity_and_topic_levels_from_the_topic` (payload `oper` 12 against topic operator 0055, so it already differs) |
| `lateVehicle_isPushedWithPositiveDelay` | `dl` -57 gives 57 | `test_tracer_one_report.py::test_delay_in_the_record_is_the_negation_of_the_wire_dl` |
| same | 57 is pushed and the contract holds | `VehiclePositionConsumerIT.record_onTheTopic_...`; `VehicleStreamControllerTest.stream_publishedReport_arrivesAsSchemaValidVehiclePositionEvent` |
| duty: `register-all` twice, `check-compat` | EVT-05 | `check_schema_compat.fish` (gate step `schema-compat`) |
| duty: build the images and scan them on push and PR | | `gate.fish --images`, called by `gate.yml` |
| duty: container logs on failure | | `run_stack_tests.fish` (local only); a run with `-- false` wrote the three non-empty logs to `build/stack-test-logs/` |

## What is weaker than before

- **CI no longer starts the built images or runs the path from the feed to the map.** The browser
  specs need the cluster and are run by hand. The integration tests in CI run the ingest from source
  and console-server in the test JVM.
- **Log capture on failure is local.** CI keeps no container logs of the integration tests.
- **The schema compatibility check compares nothing on a push run** (plan 02-10,
  `deferred-items.md`). The Constitution now says so.

## For the user

**GitHub branch protection that names the old workflow `thin-path-e2e` was not checked.** A required
check of that name would never report again.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | none | verification only; no file needed a change |
| 2 | `a94fc95` | the suite, the workflow and the wiring removed |
| 3 | `0ae5a95` | documents |

## Evidence

- Before the deletion: ingest unit 237 passed (5 deselected), integration 5 passed,
  `:console-server:test --rerun` passed, `check_schema_compat.fish` exit 0, stack specs 5 passed
  (2.4 min), `gate.fish --images` exit 0.
- Digest check test: the two new cases failed against the old exemption set (2 failed, 48 passed),
  then `scripts/checks/tests` 241 passed. `check_image_digests.py`: 50 references. The plan's `grep`
  for the two removed literals prints 0.
- After: `:console-server:check` passed, `build_images.fish` built all four (console-server uncached,
  236 s), `gate.fish --e2e` exits 2 with the usage line, `gate.fish --fast` exit 0 before each commit,
  `gate.fish --full` exit 0 (39 PASS lines) and `--images` exit 0.
- Search gates: `refs=0`, `prose=0`. A wider search left only unrelated "end to end" wording, the
  current browser suite, the prototype and triage records, and the "met, then retired" sentences in
  README, DEFAULTS C-026, CONVENTIONS and HIGH-LEVEL-ARCHITECTURE.
- The cluster ended paused, on the live feed.

## Deviations from Plan

1. Two harness duties were run that Task 1's commands did not cover (`gate.fish --images`, and the
   log capture with `run_stack_tests.fish -- false`), so no row rests on an earlier plan's run.
2. `adapters/mqtt_feed.py` and `test_normalize.py` are unchanged although the plan lists them: the
   first no longer pointed at the old test, and the second already used a differing `oper`.
3. The Constitution and router browser rows now name both tags, which resolves the deferred item on
   `@emulator`. Section 5 also states the push-run gap and that no workflow runs the browser specs.
4. `gate.fish --full` was run once, beyond the plan's checks, because of its "the gate works" truth.

No auto-fixed bugs.

## Not verified

- No workflow run on GitHub: nothing was pushed.
- `gate.fish --scan` and `--remote-images` were not run.
- No `/rushmore review`, `/review-tests` or `/review-comments` was run by this executor.

## Left for later

- `deferred-items.md` now lists statements that were stale before this plan: in the README (tests
  "proven red by flipping a line", the compatibility check "lands in plan 01-15", the cluster start
  "not finished", plans 01-15 to 01-17 open) and the Constitution's Java integration test row ("no
  `*IT` file exists"). Plan 02-15's text does not name the README ones.
- VER-13 is also declared by plan 02-15, so it stays Pending until that plan has a SUMMARY.

## Known Stubs

None.

## Self-Check: PASSED

This SUMMARY exists; `a94fc95` and `0ae5a95` are ancestors of HEAD; `tests/e2e` and the old workflow are
absent; the cited test files and cases exist.
