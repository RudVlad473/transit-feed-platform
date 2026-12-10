---
phase: 04-live-map-hardening
plan: 09
subsystem: console-server
tags: [sse, json-schema, spring, halt-state]

requires:
  - phase: 04-live-map-hardening (plan 08)
    provides: "order only; nothing plan 08 made is used"
provides:
  - "HaltedVehiclesBuffer: halted state per Vehicle, expired by the Vehicle's silence"
  - "HandleStopEventPort, HandleStopEventService, PublishHaltPort, RememberHaltPort"
  - "the vehicle-halt stream event, contracts/vehicle-halt-event.schema.json and its generated type"
affects: [04-11, 04-12, 04-19]

actuals:
  tokens: 15711
  tasks: 2
  commits: 3
plan_head_before: 7a4d270f24eadcd6a68db3be1cb0a6405dbdc27d
plan_head_after: 254e6084a58fe13ec6b90f2913b977d476c24153

tech-stack:
  added: []
  patterns:
    - "State that expires by a Vehicle's silence is fed by both its stop events and its positions"

key-files:
  created:
    - contracts/vehicle-halt-event.schema.json
    - services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/service/HandleStopEventService.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/VehicleHaltEventRecord.java
    - services/console-client/src/shared/api/vehicle-halt-event.d.ts
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcaster.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/StreamSubscriber.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
    - scripts/checks/check_schema_regen.fish

key-decisions:
  - "A change that ends a halt carries the ARS position, not the DEP's, and the DEP's Event time"
  - "A later ARS while halted is a change (new start and position); a DEP of a Vehicle not halted is none"
  - "The broadcaster is given its HaltedVehiclesBuffer as a constructor argument, as it is given the trail buffer"

patterns-established: []

requirements-completed: [VER-09]

coverage:
  - id: D1
    description: "A Vehicle is halted from its newest ARS until a later DEP, and expires by its silence"
    verification:
      - kind: unit
        ref: "application/HaltedVehiclesBufferTest#notePosition_throughAHaltLongerThanTheWindow_keepsItUntilItsDep"
        status: pass
      - kind: unit
        ref: "application/HaltedVehiclesBufferTest#apply_anyOrderOfOneVehiclesStopEvents_haltsExactlyWhenTheNewestIsAnArs"
        status: pass
    human_judgment: false
  - id: D2
    description: "A history stop event is remembered and a live one published"
    verification:
      - kind: unit
        ref: "application/service/HandleStopEventServiceTest"
        status: pass
    human_judgment: false
  - id: D3
    description: "A live halt change reaches every stream as a vehicle-halt event that matches its contract, also after a halt longer than the window"
    verification:
      - kind: integration
        ref: "adapter/out/stream/VehicleStreamBroadcasterTest$Halts"
        status: pass
      - kind: other
        ref: "scripts/checks/check_schema_regen.fish"
        status: pass
    human_judgment: false

duration: 19min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 09: Halted state and the vehicle-halt push Summary

**console-server now holds which Vehicles are halted and pushes each live change as a `vehicle-halt` event; nothing feeds it stop events until plan 19, and nothing is deployed.**

## Open before plan 19 wires the input

**A stop event's Event time is not bounded.** Position reports are capped at Ingest time plus 5 s by the refinement processor; stop events do not pass through it, and plan 19's `StopEventMapper` as written caps nothing. One Vehicle clock far ahead would empty the halt state and stop its sweeping. The cap belongs in the mapper, which has `ingest_time`. This was read from the code and not reproduced. It is also in `deferred-items.md` and in STATE.md's blockers.

## Performance

- **Duration:** about 19 min
- **Started:** 2026-12-07T21:47:14Z
- **Completed:** 2026-12-07T22:05:43Z
- **Tasks:** 2
- **Files modified:** 28

## Accomplishments

- `HaltedVehiclesBuffer`, the stop-event record and type, the inbound and outbound ports and the use case.
- The `vehicle-halt` contract, its generated TypeScript type, the stream item and frame.
- The broadcaster applies stop events and notes positions under its one lock.

## Task Commits

1. **Task 1: halted state and use case** - `b6a6c0d` (feat)
2. **Task 2: the vehicle-halt push** - `254e608` (feat)

The measured count of 3 includes `73605a9` (`docs: plant seed for mapping the ubus and robot modes`), which landed while this plan ran and is not part of it.

## Test direction checked

- Task 1: 8 of 14 cases failed against stub bodies. The 6 that expect nothing failed against two further mutations, as did the exact-window boundary case.
- The long-halt case failed against a sweep by the newest stop event's age.
- Task 2: 5 stream cases failed against empty halt methods, and the extra-key case against `additionalProperties: true`.
- Both long-halt stream cases (live and replayed positions) failed while the position paths did not call `notePosition`.

## Verification

- `./gradlew :console-server:check`: 127 cases, 0 failed, 0 skipped.
- `check_schema_regen.fish`: no diff. `console-client` build passed, and 158 Vitest cases.
- `gate.fish --fast`: 34 steps passed before each commit.
- The plan's six `grep` and `test` acceptance criteria met their counts.
- No browser spec was run: none reads `vehicle-halt`, and nothing calls the halt ports yet. The position path of the broadcaster did change, and only the module's tests cover it.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The two long-halt scenarios as written could not fail**
- **Issue:** From the sweep schedule (not run): with the ARS as the first time seen, the sweeps fall at 18:03:00 and 18:06:00, so a 240 s halt survives a sweep by event age. Through the broadcaster, the DEP replaces the entry before it sweeps, so the change is pushed with or without `notePosition`.
- **Fix:** The buffer case first notes another Vehicle's position at 17:57:30; the stream cases add another Vehicle's stop event at 18:03:30.
- **Committed in:** `b6a6c0d`, `254e608`

**2. [Rule 3 - Blocking] The broadcaster's constructor changed**
- **Fix:** `BroadcastConfig` and `VehiclePositionConsumerTest` pass the halt buffer. No test case changed.
- **Committed in:** `254e608`

**3. [Rule 3 - Blocking] Prettier rejected the generated type**
- **Fix:** It is listed in `.prettierignore` and the ESLint ignores, as the other two generated types are.
- **Committed in:** `254e608`

**4. [Rule 2 - Missing critical] Documents named two push messages**
- **Fix:** Two lines of the Constitution and the comment in `check_schema_regen.fish`.
- **Committed in:** `254e608`

### Departures from the instructions

- `HeldStopEventRecord` is a file the plan does not list: main code has no nested type.
- Each task has one commit and no separate failing-test commit, as the earlier plans of this phase.
- The stream cases run in a nested class with a new context per case, since the halt state's clock only runs forward.

---

**Total deviations:** 4 auto-fixed (1 bug, 2 blocking, 1 missing critical), 3 departures
**Impact on plan:** No behaviour beyond the plan. Six files outside its list were changed.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plan 19:** cap the stop event's Event time in the mapper (see above). Stage 6 of `scripts/cluster/lifecycle/up.fish` still waits for the raw and Clean topics only, not `hfp.stop-event.v1`.
- **Plan 11:** `HaltedVehiclesBuffer.snapshot()` is not yet read by the broadcaster. It can list a silent Vehicle for up to two windows, since it sweeps once per window.
- **Plan 12:** the client's stream-event-name object and `shared/api/index.ts` have no halt member yet.
- An ARS and a DEP of one Vehicle with the same Event time are settled by which arrives first.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

The five created files exist, and commits `b6a6c0d` and `254e608` are in HEAD.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-08 `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:152`: the reason for `@SuppressWarnings` is on the line above, not on the line.
- X-03 `services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java:97`: the case acts again inside an assertion after its first assertion.
