---
phase: 04-live-map-hardening
plan: 11
subsystem: console-server
tags: [sse, json-schema, spring, halt-state, clock]

requires:
  - phase: 04-live-map-hardening (plan 09)
    provides: "HaltedVehiclesBuffer.snapshot() and the vehicle-halt push"
  - phase: 04-live-map-hardening (plan 19)
    provides: "stop events from the live feed into the halt state"
provides:
  - "the vehicle-backlog frame lists the halted Vehicles in halts and gives each Vehicle ingest_time_ms"
  - "GET /api/v1/server-time, contracts/server-time.schema.json and the generated ServerTime type"
  - "a java.time.Clock bean (ClockConfig)"
affects: [04-12, 04-14, 04-15]

actuals:
  tokens: 14700
  tasks: 2
  commits: 10
plan_head_before: 11066ea41f4dd090d70b6d4d3b575a9334197081
plan_head_after: b044f0087bef24d557a3629919c7dff24e1928eb

tech-stack:
  added: []
  patterns:
    - "State a connecting viewer needs is snapshotted under the broadcaster's one lock, with the trails"

key-files:
  created:
    - contracts/server-time.schema.json
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/ServerTimeController.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/ServerTimeResponseRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/ClockConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogHaltRecord.java
    - services/console-client/src/shared/api/server-time.d.ts
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/ServerTimeControllerTest.java
  modified:
    - contracts/vehicle-backlog-event.schema.json
    - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcaster.java

key-decisions:
  - "ingest_time_ms is the largest Ingest time seen for the Vehicle, so an out-of-order report cannot move it back"
  - "A halt without coordinates is left out of the backlog frame, whose contract requires numbers"
  - "GET /api/v1/server-time is a singular route: it is one resource, so the plural-noun route rule does not fit (for the rushmore review)"

patterns-established: []

requirements-completed: [SERVE-06, SERVE-07, SERVE-08, SERVE-11, SERVE-12]

coverage:
  - id: D1
    description: "Each Vehicle's newest accepted Ingest time is in the backlog, also from a report not kept as a point"
    requirement: "SERVE-07"
    verification:
      - kind: unit
        ref: "application/RecentPositionsBufferTest#snapshot_reportInsideThePointSpacing_movesTheIngestTimeAlthoughNoPointIsKept"
        status: pass
      - kind: integration
        ref: "adapter/out/stream/VehicleStreamBacklogTest$OfHaltsAndIngestTimes#connect_afterAReport_backlogGivesItsIngestTimeAsAnInteger"
        status: pass
    human_judgment: false
  - id: D2
    description: "A connecting viewer gets the halted Vehicles, also during a halt longer than the backlog window"
    verification:
      - kind: integration
        ref: "adapter/out/stream/VehicleStreamBacklogTest$OfHaltsAndIngestTimes"
        status: pass
      - kind: manual_procedural
        ref: "cluster hsl: first event of curl -N on the stream, 11 halts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The server's clock is readable, uncached, and matches its contract"
    requirement: "SERVE-06"
    verification:
      - kind: integration
        ref: "adapter/in/web/ServerTimeControllerTest"
        status: pass
      - kind: manual_procedural
        ref: "cluster hsl: curl on /api/v1/server-time"
        status: pass
    human_judgment: false
  - id: D4
    description: "The page still works against the wider backlog frame"
    verification:
      - kind: e2e
        ref: "tests/browser/cluster-smoke.spec.ts (12 passed, headless)"
        status: pass
    human_judgment: false

duration: 29min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 11: Halts, Ingest times and the server clock Summary

**A connecting browser now gets the halted Vehicles and each Vehicle's newest Ingest time in the first stream event, and can read the server's clock from `GET /api/v1/server-time`; both are deployed.** The page does not use any of it yet (plans 12, 14 and 15).

## Cluster readings

Server time, with `Cache-Control: no-store` and `Content-Type: application/json`:

```text
{"server_time_ms":1796688007342}
```

The host's `date`, read right after, was 1796688007365.

First stream event, `vehicle-backlog`: 170,007 bytes of data, 112 vehicles, 4,379 points, 11 halts. All 112 vehicles carried a numeric `ingest_time_ms`, for example 0012/02207 with 1796687989323 (its newest point is 1796687988264). One of the halts:

```text
{"operator_id":"0022","vehicle_number":"01259","mode":"bus","event_time":"2026-12-07T23:58:42.304Z","latitude":60.19276,"longitude":24.895554}
```

- In the 30 s that followed, 9 `vehicle-halt` events arrived (3 began, 6 ended). All 6 that ended were halts the backlog had listed, at the same coordinates.
- Both captures validated against their contracts.
- Pod log after start: `replayed 11297 record(s) of history in 1705 ms`, no `ERROR` or `WARN` line.
- Night load (about 02:00 in Helsinki).

## Performance

- **Duration:** about 29 min
- **Started:** 2026-12-07T23:38:39Z
- **Completed:** 2026-12-08T00:07Z
- **Tasks:** 2
- **Files modified:** 25

## Task Commits

1. **Task 1: halts and Ingest times in the backlog frame** - `06e8997` (feat)
2. **Task 2: the server clock** - `11d9092` (feat)

The measured count of 10 includes 8 `docs` commits that landed while this plan ran and are not part of it.

## Test direction checked

- Task 1: the 10 new or changed cases failed before the implementation.
- Further temporary breakages each turned the expected case red: positions not reaching the halt state, positions not renewing a halt, no `ARS` filter on the halt snapshot, last-report-wins Ingest time, and the Ingest time updated only for kept points.
- Task 2: all 4 cases failed before the controller and contract existed. The extra-key case also failed with `additionalProperties: true`.

## Verification

- `./gradlew :console-server:test :console-server:check`: 151 cases passed, none failed or skipped.
- `check_schema_regen.fish` passed; `tsc --noEmit`, lint, format check and build of the console passed; 158 Vitest cases passed (run after Task 1).
- `gate.fish --fast` passed before each commit.
- The plan's four `grep` acceptance criteria met their counts.
- `cluster-smoke.spec.ts`: 12 passed (headless). It includes the building-tile case that STATE.md lists as failing since Phase 2; one passing run does not show it is fixed.
- The cluster is paused.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A halt without coordinates would have broken the frame**
- **Found during:** Task 1
- **Issue:** The domain type allows an `ARS` without coordinates, and the contract requires numbers. `StopEventMapper` drops such a report today, so no live path produces one.
- **Fix:** `BacklogHaltRecord.from` returns nothing for it, with a test.
- **Committed in:** `06e8997`

**2. [Rule 1 - Bug] The long-halt case as written could not fail**
- **Found during:** Task 1
- **Issue:** With the `ARS` as the first time seen, no sweep falls where it would drop the halt. With only an earlier report added, the case still passed when positions did not reach the halt state (observed).
- **Fix:** Another Vehicle's report at 17:57:30 and its `DEP` at 18:03:30.
- **Committed in:** `06e8997`

**3. [Rule 3 - Blocking] Files outside the plan's list**
- **Fix:** `StreamSubscriber` and `BacklogStreamItemRecord` carry the halts; `.prettierignore` and the ESLint ignores list the generated `server-time.d.ts`.
- **Committed in:** `06e8997`, `11d9092`

**4. [Rule 2 - Missing critical] The Constitution named three message types**
- **Fix:** Four sentences and cells now include the server-time answer.
- **Committed in:** `11d9092`

### Departures from the instructions

- The plan's one-line cluster check was run as separate steps, with the stream captured for 30 s.
- `PushContract`'s backlog method needed no change: it reads the schema file. The new cases are in `VehicleStreamBacklogTest`.
- Each task has one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 4 auto-fixed (1 bug, 1 blocking, 2 missing critical), 3 departures
**Impact on plan:** No behaviour beyond the plan.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Plans 12 and 14:** `halts` can list a silent Vehicle for up to two windows, since the halt state sweeps once per window, so it is not limited to the Vehicles in `vehicles`. The 30 s age limit should apply to rings too.
- **Plans 12 and 14:** `shared/api/index.ts` exports no halt or server-time type yet, and `vehicle-backlog.ts` still copies a point's Event time into `ingest_time`.
- **Console restart:** a browser reload keeps the rings, a console restart does not keep all of them: the replay holds only halts whose `ARS` is inside the 3-minute window (as plan 19 recorded).
- **Shared sweep logic:** not extracted, as instructed. `HaltedVehiclesBuffer.notePosition` has two statements on one line (line 56, already committed before this plan).
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.
- SERVE-06, 07, 08, 11 and 12 are copied above from the plan; the page does not show them yet.

## Self-Check: PASSED

The seven created files exist, and commits `06e8997` and `11d9092` are in HEAD.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-08*
