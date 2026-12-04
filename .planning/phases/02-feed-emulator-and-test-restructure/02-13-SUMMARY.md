---
phase: 02-feed-emulator-and-test-restructure
plan: 13
subsystem: testing
tags: [java, junit, spring-boot-test, sse, lifecycle, flake-baseline]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-03
    provides: "the consumer skips a record of another type"
  - phase: 02-12
    provides: "the ingest half of the pipeline rearrangement, done before the console-server half"
provides:
  - "VehicleStreamLifecycleTest: never-attached subscription and stop()"
  - "VehiclePositionDispatchTest: consumed record to stream, on the application's consumer bean"
  - "console-server flake baseline before the rearrangement: 0 failures in 5 runs"
affects: [02-14]
tech-stack:
  added: []
  patterns:
    - "Routing is observed through the stream only, so the cases survive a move with package and import changes"
key-files:
  created:
    - services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamLifecycleTest.java
    - services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDispatchTest.java
  modified:
    - .planning/WINDOWS.md
key-decisions:
  - "Only the plan's own flips were run; the backlog case, which its flip cannot turn red, is recorded as unmet and not given an extra flip"
requirements-completed: [VER-12]
actuals:
  tokens: 1929
  tasks: 2
  commits: 2
commits: 2
plan_head_before: d131fa6a1318f5afa2d87b0d2610c01cbefd473f
plan_head_after: 8083984bb89a9af95791ee807fd5b9d873c1e75e
coverage:
  - id: D1
    description: "A subscription the container never attaches is released after send-timeout"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "VehicleStreamLifecycleTest#subscribe_neverAttachedByTheContainer_isReleasedAfterTheSendTimeout"
        status: pass
    human_judgment: false
  - id: D2
    description: "stop() ends an open stream and keeps no subscriber"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "VehicleStreamLifecycleTest$Shutdown#stop_withAClientConnected_endsItsStreamAndKeepsNoSubscriber"
        status: pass
    human_judgment: false
  - id: D3
    description: "A live record is pushed and a history record before it is not; a record with no value is skipped"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "VehiclePositionDispatchTest#dispatch_historyThenLiveRecordWithAClientConnected_pushesTheLiveVehicleFirst"
        status: pass
      - kind: integration
        ref: "VehiclePositionDispatchTest#dispatch_recordWithNoValue_skipsItAndPushesTheNext"
        status: pass
    human_judgment: false
  - id: D4
    description: "A history record is kept for the backlog of a later client"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "VehiclePositionDispatchTest#dispatch_historyRecordBeforeAClientConnects_putsTheVehicleInItsBacklog"
        status: pass
    human_judgment: true
    rationale: "The case passes but was never seen red: the plan's flip leaves it green and no other flip was run"
  - id: D5
    description: "Flake baseline of the console-server suite before the rearrangement"
    verification:
      - kind: other
        ref: "five runs of ./gradlew :console-server:test --rerun, build/flake-run-1..5.log"
        status: pass
    human_judgment: false
duration: 27min
---

# Phase 02 Plan 13: Tests ahead of the console-server rearrangement Summary

**Five Spring tests hold the record-to-stream routing and the broadcaster's never-attached and shutdown paths on unchanged production code; one of the five, the backlog case, was not seen red.**

## Performance

- **Duration:** 27 min
- **Started:** 2026-12-04T15:24:02Z
- **Completed:** 2026-12-04T15:50:24Z
- **Tasks:** 2
- **Files modified:** 2 test files created, no production file changed

## Flake baseline (before any test was added)

`./gradlew :console-server:test --rerun`, five times, one after another, on commit `d131fa6`.

| Run | Result | Cases PASSED | Wall seconds | Property seed |
|-----|--------|--------------|--------------|---------------|
| 1 | ok | 87 | 145 | 2431938749448501967 |
| 2 | ok | 87 | 65 | 4947313469040531624 |
| 3 | ok | 87 | 68 | 6430300033531421980 |
| 4 | ok | 87 | 87 | 1632237200021879347 |
| 5 | ok | 87 | 92 | 274160485345666563 |

No test failed or was skipped. Five runs do not show the suite is free of flakes: with 0 failures in 5, a per-run failure rate of up to about 45% is still consistent at 95% confidence. Other containers were running on the host.

## Flips

Each production line was changed, the class run, and the line restored. `git diff --exit-code d131fa6 HEAD -- services/console-server/src/main` exits 0.

| Test file | Line flipped | Red | Stayed green |
|-----------|--------------|-----|--------------|
| `VehicleStreamLifecycleTest` | `!opened` to `opened` in `abandonIfStalled` | never-attached case (`ConditionTimeoutException`) | stop case |
| `VehicleStreamLifecycleTest` | the `finish()` loop removed from `stop()` | stop case (stream did not end within 5 s) | never-attached case |
| `VehiclePositionDispatchTest` | `remember` and `publish` swapped in `dispatch` | live-first case (got `70001`), no-value case (no frame) | **backlog case** |
| `VehiclePositionDispatchTest` | the `read == null` check removed | no-value case (`NullPointerException`) | the other two |

In the stop case the stream assertion fails first, so the subscriber-count assertion after it was not seen red on its own.

## Task Commits

1. **Task 1: Flake baseline, then the broadcaster's untested lifecycle** - `7c4b00b` (test)
2. **Task 2: The path from consumed record to hand-off** - `8083984` (test)

## Verification

- `./gradlew :console-server:check` after both classes: exit 0, 92 cases PASSED (87 before, 5 added), none failed or skipped.
- `fish scripts/checks/gate.fish --fast` passed before each of the two task commits. It runs no test suite.
- The project's review skills (`rushmore` review, `review-tests`, `review-comments`) were not run by this executor.

## Decisions Made

- The plan's flips were the only flips run, as instructed.
- The lifecycle case also asserts a floor: the slot is not given back before the 1 s send timeout.
- The stop case runs in a nested context closed by `@DirtiesContext`. The dispatch test shares the default context, so it records `ingest_receipt` stage ages there; no existing test reads that count from the shared context.

## Deviations from Plan

No code was auto-fixed. One acceptance criterion is not met.

**Task 2, "each was red on its flip": not met for the backlog case.**
- **Issue:** the plan says swapping `remember` and `publish` turns the first two cases red. It cannot turn the second red: `publish` also adds the report to the history, so a client connecting afterwards still finds the vehicle in its backlog. The run confirmed the case stays green.
- **What the case covers:** the backlog frame after a history record. Dropping the `remember` call for history records should turn it red; this was reasoned from the code and not run.
- **Consequence:** the routing mix-up of T-02-37 is still caught, by the live-first case. That a history record is kept for the backlog is held by a case not yet proven able to fail.
- **Recorded:** `.planning/WINDOWS.md` entry 3 (`unmet-truth`).
- **Settled after the plan:** with the history record's `remember` call removed, the backlog case failed (3 run, 1 failed); restored, all three passed. Entry 3 is marked fixed.

## Issues Encountered

None beyond the deviation above.

## Known Stubs

None.

## Next Phase Readiness

Plan 14 can start. The two new classes use only the stream, `dispatch`, `HistoryReplay`, `subscribe()`, `stop()` and `subscriberCount()`. Open: the backlog case above.

## Self-Check: PASSED

Both test files and both task commits were found.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- X-03: `services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamLifecycleTest.java:27-34` does not set arrange, act and precondition apart by blank lines.
