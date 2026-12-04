---
phase: 02-feed-emulator-and-test-restructure
plan: 03
subsystem: testing
tags: [testcontainers, kafka, schema-registry, jetcheck, property-testing, console-server]

requires:
  - phase: 02-01
    provides: approval of jetCheck 0.3.0 and testcontainers-kafka 2.0.5
provides:
  - VehiclePositionConsumerIT, four cases against a real Kafka and Schema Registry
  - RecentPositionsPropertyTest, four jetCheck properties with a replayable seed
  - Gradle property propertySeed and system property property.seed in console-server
  - the consumer skips a record of another type instead of stopping
affects: [02-12, 02-13, 02-14, console-server refactor]

actuals:
  tokens: 7500
  tasks: 3
  commits: 4
plan_head_before: f70866ea60d79ad9542c5df1334f46cead4e6407
plan_head_after: 5fde38adf8b1d1f0bc39d894dda995b6f24b06d9

tech-stack:
  added: [org.jetbrains:jetCheck 0.3.0 (test), org.testcontainers:testcontainers-kafka (test)]
  patterns: ["<Subject>IT with containers started by the test class", "property seed chosen and printed by the build"]

key-files:
  created:
    - services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionConsumerIT.java
    - services/console-server/src/test/java/dev/transitfeed/console/domain/RecentPositionsPropertyTest.java
  modified:
    - services/console-server/build.gradle.kts
    - services/console-server/gradle.lockfile
    - services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java
    - services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionConsumerTest.java

key-decisions:
  - "User decision (reply 1 to the Task 2 checkpoint): fix the foreign-schema crash in this plan; the consumer logs and skips a record of another type, on the live and the history path"

requirements-completed: [VER-12]

coverage:
  - id: D1
    description: "A real record crosses a real broker and registry into a schema-valid vehicle-position event"
    requirement: VER-12
    verification:
      - kind: integration
        ref: "VehiclePositionConsumerIT#record_onTheTopic_arrivesAsSchemaValidVehiclePositionEvent"
        status: pass
    human_judgment: false
  - id: D2
    description: "Foreign bytes, a record of another schema and a record without coordinates do not stop the stream"
    requirement: VER-12
    verification:
      - kind: integration
        ref: "VehiclePositionConsumerIT#record_afterForeignBytes_isStillPushed, #record_afterOneOfAnotherSchema_isStillPushed, #record_withoutCoordinates_isNotPushedWhileTheFollowingOneIs"
        status: pass
      - kind: unit
        ref: "VehiclePositionConsumerTest#dispatch_historyRecordOfAnotherType_isSkippedAndTheNextIsHandled"
        status: pass
    human_judgment: false
  - id: D3
    description: "RecentPositions invariants held for generated input with a replayable seed"
    verification:
      - kind: unit
        ref: "./gradlew :console-server:test --tests 'dev.transitfeed.console.domain.RecentPositionsPropertyTest' --rerun -PpropertySeed=1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Whether a late copy re-creating a swept vehicle's trail is intended"
    verification: []
    human_judgment: true
    rationale: "A product question the plan hands to the user"

duration: 34min
completed: 2026-12-03
status: complete
---

# Phase 02 Plan 03: console-server integration and property tests Summary

**console-server is now held by four integration cases against a real Kafka and Schema Registry and four jetCheck properties of its backlog buffer, and its consumer no longer dies on a record of another schema.**

## Performance

- **Started:** 2026-12-03T16:53:11Z
- **Completed:** 2026-12-03T17:27:04Z (includes the wait at the Task 2 checkpoint)
- **Tasks:** 3
- **Files modified:** 6

## Task Commits

1. **Task 1: real Kafka and registry, one record to one event** - `7b2829d` (test)
2. **Task 2: records that must not stop the stream** - `1fc0fda` (test), `70e6d30` (fix, after the checkpoint)
3. **Task 3: jetCheck properties of RecentPositions** - `5fde38a` (test)

## Probe and decision (Task 2)

A well-framed `dev.transitfeed.events.StopEvent` on the topic, then a valid record: the valid record did **not** arrive.
`VehiclePositionConsumer.dispatch` threw `ClassCastException` and the consumer thread stopped. The same cast sat in front
of history replay. The user was asked and replied "1": "Fix it in this plan: the consumer logs and skips records of
another type, with a fourth integration test shown failing without the fix."

## Shown failing

Each flip was restored and read green.

| Test | Flip | Red |
|---|---|---|
| IT, `record_onTheTopic...` | latitude and longitude swapped in `VehiclePositionMapper` | expected 60.1699, was 24.9384 |
| IT, `record_withoutCoordinates...` | the mapper's null-coordinate condition made false | all three cases then present failed, because unboxing the null killed the consumer |
| IT, `record_withoutCoordinates...` | extra: a null record given 0.0 coordinates | the `noneMatch` assertion only |
| IT, `record_afterForeignBytes...` | the seek past the poison offset deleted in `pollOnce` | no frame in 15 s |
| IT, `record_afterOneOfAnotherSchema...` | run against the unfixed consumer | `ClassCastException` at `VehiclePositionConsumer.java:248`, no frame |
| `VehiclePositionConsumerTest`, history case | run against the unfixed consumer | `ClassCastException` |
| property: strictly increasing, and added twice | `time > newest` made `>=` in `add()` | both red, with a recheck string |
| property: point cap | cap condition allows one more point | that property only |
| property: one trail per identity | map key built from the operator alone | that property only |

A first cap-flip run still carried the `>=` flip because the restore did not apply; it was discarded and repeated with the
cap flip alone, which is the row above.

For the G1 flip: run only that case, with the Kafka and consumer loggers turned down. The consumer re-reads the record
without pause, and one such run wrote a 314 MB XML report.

## The last property without its bound (uncommitted, seed 1)

- Event time allowed after Ingest time, all times inside the window: passed, no counterexample in 200 iterations.
- Times spread wider than the window: **counterexample.** Vehicle 0012/00001 at 10:00:00, vehicle 0055/00001 at 10:03:02,
  then the same two again. Added once, only the second vehicle is held (the first was swept). Added twice, the late copy
  re-creates the first vehicle's trail. Recheck string `AAEBAgIAAAC2AA==` (for the temporary generator, not the committed
  one). No production code changed.

**Open question for the user:** is that intended? From the code, the re-created trail stays until the next sweep, which
runs once the newest time has advanced a further window (3 min), and it is part of the backlog a new connection gets in
that time. How the browser treats such a point was not checked.

## Measurements

- First IT run: containers about 35 s, suite 40.4 s, build 1 min. `free -m` before: 6226 MB used, 2714 available; lowest
  during the run: 7388 used, 1551 available, of 8940. Memory pressure `full avg60` was 43 to 51 and swap 1885 of 2048 MB
  during that run. Two later runs took about 3 min each.
- Final `:console-server:check --rerun-tasks`: 103 s; the IT's suite time 30.7 s.

## Verification

- `:console-server:check --rerun-tasks`: successful, all four IT cases and four properties passed.
- The properties with `-PpropertySeed=1`: four passed, the "property seed 1" line printed.
- Image digest check (50 references) and OSV scan of the lockfile (187 packages, no issues).
- Lockfile additions match the 02-01 approval.
- `fish scripts/checks/gate.fish --fast` by hand (this clone runs no hook): exit 0 in 253 s.
- `rushmore review`, `review-tests` and `review-comments` were not run here; they are the phase verification step's.

## Deviations from Plan

**1. [User decision] Production change in the consumer**
- **Found during:** Task 2 probe (threat T-02-11)
- **Issue:** a record of another schema stopped the consumer thread
- **Fix:** `dispatch` reads the value as `Object` and logs and skips anything that is not a `VehiclePosition`, before the
  history and live branches; the value type declarations are unchanged
- **Files modified:** `VehiclePositionConsumer.java`, `VehiclePositionConsumerIT.java`
- **Committed in:** `70e6d30`

**2. [Rule 2 - Missing test] A unit case for the history path**
- **Issue:** the approved integration case covers the live path only
- **Fix:** one case in `VehiclePositionConsumerTest`, a file outside the plan's `files_modified`
- **Committed in:** `70e6d30`

**Total deviations:** 2. **Impact:** one narrow production change the user chose, and the test that holds its second path.

## Issues Encountered

None beyond the memory pressure and the discarded flip run recorded above.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

The consumer is held by tests against real dependencies before the refactor of plans 13 and 14. The trail question above
is open and blocks nothing.

## Self-Check: PASSED

Commits `7b2829d`, `1fc0fda`, `70e6d30` and `5fde38a` are ancestors of HEAD; both new test files exist.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- X-01: `lagSeconds`, `leastLagSeconds` and `mostLagSeconds` (`services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java:86`) use `lag`, which CONTEXT.md avoids; they are Ingest time minus Event time (`ingestAfterEventSeconds`).
- EP-08: the suppression reason is on the line above, not on the excused line (`services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java:74`; `services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerTest.java:85`).
- EP-10: the Kafka and registry image references with digests are written again in `scripts/checks/schema-compat.compose.yaml:5` (and its registry image, 02-10), `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py:110,155` (02-09) and `services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java:233,239` (02-03); no equality check was seen.
- EP-13: the probe identity and wait durations of `services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java:61-65` are loose constants.
