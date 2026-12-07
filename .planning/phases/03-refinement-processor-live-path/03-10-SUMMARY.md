---
phase: 03-refinement-processor-live-path
plan: 10
subsystem: console-server
tags: [kafka, avro, clean-event-log, backlog, spring-boot, d-04]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 09 (the processor deployed and writing the Clean topic on the live feed), plan 06 (topic, subject and generated CleanVehiclePosition), plan 14 and 04 (console-server layout)
provides:
  - "console-server consumes hfp.vehicle-position.clean.v1 only, for the backlog and the live stream (CLEAN-02); no fallback to the raw topic"
  - "the backlog keeps a report's Event time; the processor's cap (Ingest time plus 5 s, D-04) is the only cap"
affects: [03-11, 03-12, 03-13, console-server, console-client]
status: complete
plan_head_before: 619f2abc9b191253c3426e9941beb078ec52c099
plan_head_after: be04feb
actuals:
  tokens: 12900
  tasks: 2
  commits: 4
tech-stack:
  added: []
  patterns:
    - "a record of another schema on the consumed topic (the raw VehiclePosition here) is skipped by the instanceof check on the declared Avro type, as the deserializer returns whatever the writer's schema names"
key-files:
  created: []
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionMapper.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StageAgeMetrics.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/HistoryBacklogRead.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/KafkaSettingsRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
    - contracts/vehicle-backlog-event.schema.json
    - services/console-client/src/shared/api/vehicle-backlog-event.d.ts
key-decisions:
  - "No class was renamed: VehiclePositionConsumer, VehiclePositionMapper and the rest keep their names (the plan's key link names VehiclePositionConsumer); only the Avro type they take changed."
  - "The backlog contract's description of time_ms was changed from 'never after its Ingest time' to the processor's cap of 5 s, because the old sentence became false with the buffer change; the schema's structure is untouched."
requirements-completed: [CLEAN-02]
duration: "about 33 min wall (start time not recorded, taken as the end of plan 09 at 18:37Z; end 19:10Z), of which a 6.5 min deploy and an 8.6 min browser spec"
completed: 2026-12-06
coverage:
  - id: D1
    description: "console-server reads the Clean topic by default and a Clean record reaches the browser stream"
    requirement: CLEAN-02
    verification:
      - kind: integration
        ref: "VehiclePositionConsumerIT (6 cases, 0 failed): ./gradlew :console-server:test --rerun"
        status: pass
      - kind: other
        ref: "fish scripts/cluster/cluster.fish run -- bash -c '... console-serves-clean': the start line names hfp.vehicle-position.clean.v1, the stream's first event is vehicle-backlog and a vehicle-position event follows"
        status: pass
    human_judgment: false
  - id: D2
    description: "A raw VehiclePosition on the Clean topic is skipped and the next Clean record arrives; nothing falls back to the raw topic"
    requirement: CLEAN-02
    verification:
      - kind: integration
        ref: "VehiclePositionConsumerIT#record_ofTheRawSchemaOnTheCleanTopic_isNotPushedWhileTheFollowingCleanOneIs"
        status: pass
      - kind: unit
        ref: "VehiclePositionConsumerTest#dispatch_liveRecordOfTheRawSchema_isNeitherObservedNorHandedOn"
        status: pass
    human_judgment: false
  - id: D3
    description: "The backlog keeps a report's Event time even when later than its Ingest time"
    requirement: CLEAN-02
    verification:
      - kind: unit
        ref: "RecentPositionsBufferTest#add_eventTimeAfterIngestTime_keepsTheEventTime"
        status: pass
      - kind: unit
        ref: "RecentPositionsBufferPropertyTest (4 properties, seed 7344074821053339524 in the check run)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The deployed console serves the cleaned reports and the browser smoke spec holds"
    requirement: CLEAN-02
    verification:
      - kind: e2e
        ref: "playwright test cluster-smoke.spec.ts --grep-invert 'a building tile already received': 10 passed, 1 flaky (passed on retry), exit 0"
        status: pass
    human_judgment: false
---

# Phase 3 Plan 10: The console reads the Clean event log Summary

The console server now consumes `hfp.vehicle-position.clean.v1` as `CleanVehiclePosition` with no fallback to the raw topic, skips a record of the raw schema, and keeps a report's Event time in the backlog instead of the lesser of Event and Ingest time; the deployed console serves the cleaned stream.

## TDD record

- **Task 1 RED, commit c7bc15f.** The integration test was repointed to the Clean topic and the `CleanVehiclePosition` type (rule_version 1) with the topic default untouched, plus the new raw-schema case. Run: `record_onTheTopic_arrivesAsSchemaValidVehiclePositionEvent` FAILED in 1m 45s; the failure is `AssertionError: no complete SSE frame within ...` in the `@BeforeEach` probe (`VehiclePositionConsumerIT.java:113`), i.e. the consumer waited on a raw topic that never held the Clean records. Only that one case was run for RED (the others share the `@BeforeEach`, so they fail at the same line).
- **Task 1 GREEN, commit 727a014.** `./gradlew :console-server:test --rerun`: BUILD SUCCESSFUL in 1m 4s; `VehiclePositionConsumerIT` 6 tests, 0 failures, 0 skipped; `VehiclePositionConsumerTest` 7 tests, 0 failures.
- **The raw-schema cases were not run in RED and not against a mutant.** Both (the IT case and the unit case) compile only against the final types, and after the type change the `instanceof` check rejects the raw record by construction. I did not remove the check to see them fail, so the direction "fails without the skip" is not shown for them.
- **Task 2 RED, commit 9db1890.** The existing cap case was rewritten in place as `add_eventTimeAfterIngestTime_keepsTheEventTime` (expects 1795600805000 for an Event time 5 s after TEN with an Ingest time 1 s after). Against the minimum: `13 tests completed, 1 failed`.
- **Task 2 GREEN, commit be04feb.** `./gradlew :console-server:check` (test, checkstyle, the rest): BUILD SUCCESSFUL in 1m 10s.
- **REFACTOR.** None.

## Accomplishments

- **Task 1.** The `KafkaSettingsRecord` default is `hfp.vehicle-position.clean.v1`. `VehiclePositionConsumer`, `HistoryBacklogRead`, `VehiclePositionMapper` and `StageAgeMetrics` take `dev.transitfeed.events.CleanVehiclePosition`; the class comment states the consumer reads the Clean log and never the raw topic. `rule_version` is not pushed: both contract schemas are structurally unchanged. The tests of the Kafka adapter take Clean records (constructors with `rule_version` 1) and the Clean topic name. `rg -n "hfp\.vehicle-position\.v1\b" services/console-server/src/main` prints nothing (exit 1).
- **Task 2.** `RecentPositionsBuffer.add` uses the Event time as the report's time; its comment states the processor's 5 s cap (D-04) and that a backlog time can be up to 5 s ahead of ingest. The property test lost `REPORTS_WITH_EVENT_FIRST`: its only purpose was to keep the buffer's time equal to the Event time under the minimum, and the "added twice equals added once" property now runs on `REPORTS`. Then the deploy, the start line, the stream read and the smoke spec (below).

## Verification (what was run and read)

| Check | Result |
| --- | --- |
| `./gradlew :console-server:test --rerun` (after Task 1) | BUILD SUCCESSFUL in 1m 4s; IT 6/6, consumer test 7/7 |
| `./gradlew :console-server:check` (after Task 2, after the checkstyle fix) | BUILD SUCCESSFUL in 1m 10s. The first run FAILED in `checkstyleMain`: `VehiclePositionConsumer.java:35: Comment block over 8 lines`; the class comment was shortened |
| `rg -n "hfp\.vehicle-position\.v1\b" services/console-server/src/main` | no output, exit 1 |
| `fish scripts/cluster/cluster.fish run -- fish scripts/cluster/cluster.fish up` | exit 0, `up in 391 s` |
| start line, from the plan's command | `consuming 1 partition(s) of hfp.vehicle-position.clean.v1 from 2026-12-06T18:53:05.303123202Z (the backlog window of PT3M before now)` |
| stream read over 20 s (first `event:` is `vehicle-backlog`, a `vehicle-position` follows) | printed `console-serves-clean`, exit 0 |
| `playwright test cluster-smoke.spec.ts --grep-invert "a building tile already received"` | `1 flaky`, `10 passed (8.6m)`, exit 0. The flaky case is `the map opens at the trips example's view` (`readMapView` returned null on the first try, passed on the retry); the same spec had 11 passed in plan 09. It reads the deck.gl instance from the React fiber tree and does not touch the Kafka path, but I did not investigate it, so that is a reading and not a finding |
| `gate.fish --fast` | run by the pre-commit hook for each of the four commits, all exit 0 (the output was written to a file and not read line by line) |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The backlog contract said a time is "never after its Ingest time"**
- **Found during:** Task 2 (searching for statements of the old cap)
- **Issue:** `contracts/vehicle-backlog-event.schema.json` and the console client's generated declaration state that `time_ms` is never after the report's Ingest time and that a fast Vehicle clock cannot place a trail in the future. With the minimum removed that is false by up to 5 s.
- **Fix:** both texts now say the processor caps an Event time at its Ingest time plus 5 s. The description was edited in the schema and the same sentence in the `.d.ts`; `json2ts` was not run, and the `check_schema_regen.fish` step of `gate.fish --fast` passed in the pre-commit hook. The plan said both contract schemas stay as they are, which I read as no field change; a wording change to a description is the one place I departed from the letter.
- **Files modified:** `contracts/vehicle-backlog-event.schema.json`, `services/console-client/src/shared/api/vehicle-backlog-event.d.ts`
- **Commit:** be04feb

**2. [Rule 3 - Blocking] Class comment shortened to the checkstyle limit**
- **Found during:** Task 2 (`:console-server:check`)
- **Fix:** the no-fallback sentence now rides in the first line of the class comment. The change is in be04feb, not in the Task 1 commit where the comment was first written.
- **Commit:** be04feb

**3. [Rule 2 - Missing coverage] Two raw-schema cases**
- A new integration case and a new unit case for a raw `VehiclePosition` on the Clean topic (T-03-24). The integration case shares a helper, `produceOfAnotherSchema`, with the existing `StopEvent` case, which now calls it too.
- **Commit:** c7bc15f (integration), 727a014 (unit)

**4. [Plan wording] The cap case was rewritten, not deleted**
- The plan says write the new case and delete the case that asserts the cap. They were the same test with opposite expectations, so one was edited in place and renamed (`..._keepsTheIngestTime` became `..._keepsTheEventTime`); no case that asserts the cap remains.

**Total deviations:** 4 (1 Rule 1, 1 Rule 3, 1 Rule 2, 1 wording). **Impact:** none on the plan's goals.

### Other notes

- **The commit `5f64956` (`docs(todo): write Spark queries as .sql files after phase 3`) in the range is not mine.** It landed during the plan; `plan_head_after` is `be04feb`, my last commit, and `commits: 4` counts mine (`git rev-list --count 619f2ab..be04feb`).
- **Environment.** The hook blocked `sed -i` without an `edit-ok` marker; the two mechanical renames (the Avro type in nine files, the topic constant in four tests) were run with it and every other change used `Edit`. `rg` over `services/console-server/src/test` for the raw topic name finds only the Clean name.
- **Edge probe CLEAN-02 stays `unclassified`**, as the plan flagged: behaviour with the Clean topic absent is the existing wait-for-topic loop and no case was added.
- **Stage age readings before and after this plan are not comparable** (the consumer's readings now include the processor); PERFORMANCE.md is updated after plan 13, not here.
- **The cluster was closed (paused) after each `run --`** and is closed now.
- **Owed by the phase verification step, none run here:** `/review-tests --depth full` over the test files this plan changed or added (`VehiclePositionConsumerIT`, `VehiclePositionConsumerTest`, `RecentPositionsBufferTest`, `RecentPositionsBufferPropertyTest`), `/rushmore review` and `/review-comments` over the phase diff. Rule 4 of review-tests: the changed non-test functions are `RecentPositionsBuffer.add` and the consumer's `dispatch`; the mutation run is the phase step's job.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-03-24 (a record of another type on the Clean topic): mitigated by the type check, the log line and the two new cases. T-03-25 (silent fallback to uncleaned data): mitigated, one configured topic and no fallback in the code; `rg` finds no raw topic name in `src/main`. T-03-SC: no package installed.

## Self-Check: PASSED

- Modified files exist (checked by commit): the eight files of `key-files.modified` are in commits 727a014 and be04feb.
- Commits c7bc15f, 727a014, 9db1890 and be04feb are ancestors of HEAD.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W8: the `@SuppressWarnings` reason sits on the line above, not on the line (EP-08).
