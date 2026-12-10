---
phase: 04-live-map-hardening
plan: 19
subsystem: console-server
tags: [kafka, avro, spring, sse, halt-state]

requires:
  - phase: 04-live-map-hardening (plan 09)
    provides: "HandleStopEventPort, HandleStopEventService and the broadcaster's halt ports"
  - phase: 04-live-map-hardening (plan 20)
    provides: "StopEvent records on hfp.stop-event.v1"
provides:
  - "console-server reads hfp.stop-event.v1 beside the Clean log and pushes vehicle-halt events from the live feed"
  - "StopEventMapper, with the stop event's Event time capped at Ingest time plus 5 s"
  - "platform.kafka.stop-event-topic, default hfp.stop-event.v1"
affects: [04-11, 04-12]

actuals:
  tokens: 9304
  tasks: 2
  commits: 1
plan_head_before: 98ddeec442130e6a9f32421a459a6ffe86363d52
plan_head_after: c201981c25793d9efd87f6a3e150a6b17575ebf2

tech-stack:
  added: []
  patterns:
    - "One Kafka consumer over two topics, dispatching by the value's type"

key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StopEventMapper.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/StopEventMapperTest.java
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/HistoryBacklogRead.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/PositionIntakeConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/KafkaSettingsRecord.java
    - scripts/cluster/lifecycle/up.fish

key-decisions:
  - "StopEventMapper caps a stop event's Event time at Ingest time plus 5 s; the 5 s is a constant that repeats project.toml [cleaning] max_event_ahead_seconds"
  - "Open, for the user: VehiclePositionConsumer and HistoryBacklogRead keep their names though they now read stop events too"

patterns-established: []

requirements-completed: [ING-02, VER-09]

coverage:
  - id: D1
    description: "ARS and DEP map to the domain record; ARR, unknown types and an ARS without coordinates map to nothing; an Event time too far ahead is capped"
    verification:
      - kind: unit
        ref: "adapter/in/kafka/StopEventMapperTest"
        status: pass
    human_judgment: false
  - id: D2
    description: "A stop event reaches the stop port with HISTORY or LIVE origin, not the position port, and adds no stage age"
    verification:
      - kind: unit
        ref: "adapter/in/kafka/VehiclePositionDispatchTest#dispatch_historyThenLiveStopEvent_reachesOnlyTheStopPortWithItsOriginAndIsNotObserved"
        status: pass
    human_judgment: false
  - id: D3
    description: "A produced ARS reaches a stream subscriber as a schema-valid vehicle-halt frame through a real Kafka and registry"
    verification:
      - kind: integration
        ref: "adapter/in/kafka/VehiclePositionConsumerIT#arrivalAtAPassengerStop_onTheStopEventTopic_arrivesAsSchemaValidVehicleHaltEvent"
        status: pass
    human_judgment: false
  - id: D4
    description: "The deployed console pushes vehicle-halt events from HSL's stop events, and the page logs no error with them on the stream"
    verification:
      - kind: manual_procedural
        ref: "cluster hsl: curl -sN on /api/v1/vehicle-positions/stream, first vehicle-halt line after 0.96 s"
        status: pass
      - kind: e2e
        ref: "tests/browser/cluster-smoke.spec.ts#the trails run without a console error, page error or policy violation"
        status: pass
    human_judgment: false

duration: 27min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 19: Stop events into the halt state Summary

**`console-server` now reads `hfp.stop-event.v1` beside the Clean log, and the deployed cluster pushes `vehicle-halt` events from HSL's real stop events.**

## Open for the user

**1. An edit I did not make is in the working tree.** `VehiclePositionConsumer.java` line 1 became `    package ...` (four leading spaces), saved 2026-12-08 00:18:10 +01:00. It looks like a stray keystroke. I did not revert or commit it. It was saved after the images were built, so the deployed pod is `c201981`.

**2. Stopping the cluster emptied the local Kafka topics.** I ran `cluster.fish down` to free memory for the integration test (1,617 MB available, swap full, the plan wants 3,000 MB). After `up`, the consumer's 3-minute window started at offset 0 of `hfp.stop-event.v1`, which plan 20 had seen at end offset 892. The dead letters that plan 20's late-train item describes are therefore very likely gone too (not read).

**3. Naming.** `VehiclePositionConsumer` and `HistoryBacklogRead` now serve both topics.

1. Rename them in a later plan to names without "position" for the consumer. (recommended)
2. Keep the names until a third topic arrives.

## Live stream

First `vehicle-halt` line of the rerun of the plan's check, 0.96 s after connecting:

```text
event:vehicle-halt
data: {"operator_id":"0022","vehicle_number":"01269","mode":"bus","halted":true,"event_time":"2026-12-07T23:17:35.300Z","latitude":60.221248,"longitude":24.90277}
```

- A 30 s capture: first event `vehicle-backlog` (207,353 bytes of data line, 154 vehicles, 5,485 points), then 3,665 `vehicle-position` and 24 `vehicle-halt` events (10 halted, 14 ended).
- Pod log after start: `replayed 142 record(s) of history in 947 ms`, no `ERROR` or `WARN` line.
- Night load (about 01:15 in Helsinki).

## Performance

- **Duration:** about 27 min
- **Started:** 2026-12-07T22:52:27Z
- **Completed:** 2026-12-07T23:19Z
- **Tasks:** 2
- **Files modified:** 11 in `c201981`

## Task Commits

1. **Task 1: the consumer reads stop events** - `c201981` (feat)
2. **Task 2: the live cluster** - no code change; this summary is its record

## Test direction checked

- Against an empty mapper and a one-topic consumer: the `ARS`, `DEP` and dispatch cases failed, and the integration case failed (6 others passed).
- The cap case failed against the mapper without the cap.
- The `ARR`, unknown-type and both missing-coordinate cases, and the "not observed" assertion, passed or had not failed before. All five failed against a deliberately broken mapper and consumer, then passed on the restored code.

## Verification

- `./gradlew :console-server:test :console-server:check --rerun-tasks`: 137 cases, 0 failed, 0 skipped.
- `gate.fish --fast`: 34 steps passed before the task commit.
- The plan's three `grep` acceptance criteria met their counts.
- `cluster.fish up`: passed on the first run in 666 s (350 s waiting for Kafka and the registry).
- The smoke test named by the plan: 1 passed (headless). No other browser spec was run.
- The cluster is paused.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A stop event's Event time was not bounded**
- **Issue:** Position reports are capped by the refinement processor; stop events bypass it. `HaltedVehiclesBuffer` sweeps by the newest time it has seen, so one fast Vehicle clock would drop every other halt. Read from the code; the effect on the buffer was not reproduced.
- **Fix:** The cap in `StopEventMapper`, with its test.
- **Committed in:** `c201981`

**2. [Rule 3 - Blocking] The consumer needs the stop-event topic at start**
- **Fix:** Stage 6 of `up.fish` waits for `hfp.stop-event.v1` too.
- **Committed in:** `c201981`

**3. [Rule 3 - Blocking] Two tests outside the plan's list**
- **Fix:** `VehiclePositionConsumerTest` and `VehiclePositionDeserializationTest` pass the new constructor arguments. No case changed.
- **Committed in:** `c201981`

**4. [Rule 1 - Bug] The plan's live check could never match**
- **Issue:** It greps `^event: vehicle-halt`; the server writes `event:vehicle-halt`. The command ran its full 60 s and found nothing while events were arriving.
- **Fix:** Rerun with `^event:vehicle-halt`. The plan file is not edited.

### Departures from the instructions

- The cluster was stopped, so `up` ran directly as `CLAUDE.md` says, not through `cluster.fish run`.
- Each task has at most one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 4 auto-fixed (1 bug, 2 blocking, 1 missing critical), 2 departures
**Impact on plan:** No behaviour beyond the plan apart from the cap.

## Issues Encountered

- `strimzi-cluster-operator` restarted once after an unpause; the stream checks and the smoke test passed around it.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plan 11:** the halt state is now fed. After a console restart it holds only halts whose `ARS` is inside the 3-minute backlog window.
- The late-train dead letters of plan 20 are still the user's open decision; the ingest's bound is unchanged.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

The two created files exist, and commit `c201981` is in HEAD.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-10 `services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StopEventMapper.java:22`: `MAX_EVENT_AHEAD` copies `project.toml` `[cleaning] max_event_ahead_seconds`; nothing holds the two equal.
- EP-08 `services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java:321`: the reason for `@SuppressWarnings` is in the comment above, not on the line.
- X-04 `services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StopEventMapper.java:30,33,36`: the wire event type is compared with string literals although `StopEventTypeEnum` exists.
- X-03 `services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/StopEventMapperTest.java:23,32,41,48,55,62,69,89`: the act sits inside the assertion.
