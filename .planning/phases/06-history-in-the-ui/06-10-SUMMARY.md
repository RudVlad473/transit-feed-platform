---
phase: 06-history-in-the-ui
plan: 10
subsystem: api
tags: [console-server, sse, json-schema, halt-rings, history]

requires:
  - phase: 06-history-in-the-ui
    provides: "06-07's EndedHaltRecord and history-moment contract; 06-08's momentAt; 06-09's halt_rows.sql pairing rule"
provides:
  - "HaltedVehiclesBuffer keeps a halt history per vehicle: running halts, ended halts, haltsAt, endedAt"
  - "The live backlog frame carries a required ended_halts list; the halts list is unchanged"
  - "StreamBacklogBuffer.momentAt answers the halts of the vehicles it lists"
affects: [06-11, 06-12, 06-13, 06-14, 06.1-halt-rings]

actuals:
  tokens: 20420
  tasks: 2
  commits: 6
plan_head_before: 7377f7906eceb75d81998fa9fdc4f213505ce4eb
plan_head_after: 695c0a6d3ce118acd7b3923d5c4d2bf3eba7127b

tech-stack:
  added: []
  patterns:
    - "attach hands its registration one BacklogSnapshotRecord taken under the lock"

key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/application/records/BacklogSnapshotRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldHaltRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/BacklogEndedHaltRecord.java
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/StreamBacklogBuffer.java
    - contracts/vehicle-backlog-event.schema.json
    - services/console-client/src/shared/api/vehicle-backlog-event.d.ts

key-decisions:
  - "ended_halts lists every vehicle's halt that ended in the window, not only those of vehicles listed in vehicles, as the halts list does"
  - "An ended halt has its departure's mode, as halt_rows.sql gives it"
  - "A halt whose arrival has no coordinates is in neither list"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "A halt history per vehicle: running and ended halts for the live frame and for a moment"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java"
        status: pass
    human_judgment: false
  - id: D2
    description: "The backlog frame and its contract carry ended_halts"
    requirement: PLAN-01
    verification:
      - kind: integration
        ref: "VehicleStreamBroadcasterBacklogTest#connect_afterTheDepartureOfThatHalt_backlogListsItAsEndedAndNoHalt"
        status: pass
      - kind: manual_procedural
        ref: "nonprod frame read after the deploy: validates against the contract with 1 ended halt"
        status: pass
    human_judgment: false
  - id: D3
    description: "Today's page draws the same with the new list present"
    verification:
      - kind: unit
        ref: "services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts#takes nothing from ended_halts into a frame's reports or halts"
        status: pass
      - kind: e2e
        ref: "mise run browser:page-load (11 passed); mise run browser:scenario-map (13 passed)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The buffer's answer for a covered moment carries the halts of the vehicles it lists"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "services/console-server/src/test/java/dev/transitfeed/console/application/StreamBacklogBufferTest.java"
        status: pass
    human_judgment: false

duration: about 64min
completed: 2026-12-25
status: complete
---

# Phase 6 Plan 10: Ended halts in the buffer and the backlog frame Summary

**console-server now keeps each vehicle's ended halts, sends those of the last 180 s in the live backlog frame as `ended_halts`, and answers a past moment with its halts; today's page ignores the new list.**

## Performance

- **Duration:** about 64 min, from 06-09's completion (10:53Z) to 11:57Z, over two executors (the first was cancelled by accident after its last task commit)
- **Completed:** 2026-12-25
- **Tasks:** 2
- **Files:** 21 in the four task commits

## Accomplishments

- `HaltedVehiclesBuffer` holds a list of halts per vehicle. Live halt changes are the same as before.
- `vehicle-backlog-event.schema.json` requires `ended_halts`; the client type is regenerated.
- `momentAt` returns running and ended halts of the vehicles it lists. It still has no caller.

## Task Commits

1. **Task 1: halt history per vehicle** - `8d6d7318` (test), `e588c4f0` (feat)
2. **Task 2: ended_halts in the frame** - `4abd168e` (test), `607e5d50` (feat)

`commits: 6` is the measured count from `plan_head_before`. Two of the six are not this plan's: `a39dcc49` (a todo) and `695c0a6d` (a CLAUDE.md line) were committed to `main` by another session while the plan ran.

## Verification (run by the second executor on the committed tree)

| Check | Result |
| --- | --- |
| `:console-server:test` | 251 tests, 0 failures, 0 skipped |
| console-client suite | 282 passed, 21 files |
| `check_schema_regen.fish` | exit 0, generated types match |
| `mise run gate:fast` | passed |
| `mise run nonprod:deploy` | exit 0, 238 s; no ERROR line in console-server's log |
| `browser:page-load` | 11 passed |
| `browser:scenario-map` | 13 passed |
| `grep -c ended_halts` | contract 3, client type 1 |

**Schema item comparison (`yq`):** the `ended_halts` item of the backlog schema and of the history-moment schema have the same property names and required list (`operator_id`, `vehicle_number`, `mode`, `event_time`, `end_time`, `latitude`, `longitude`), `additionalProperties: false`, and no difference once descriptions are removed.

**Old cases:** all 16 `assertThat` statements of `HaltedVehiclesBufferTest` before the plan are still present, whitespace aside. The cases are now grouped in `@Nested` classes, and the constructor takes retention and window.

## The line broken for each new case

Each line was broken alone, the classes run, and the file restored.

| Broken line | Cases that failed |
| --- | --- |
| `HeldHaltRecord.isRunningAt`: ignore the departure time | `haltsAt_aMomentAroundAHaltThatLaterEnded` [18:00:40], `haltsAt_theTimeALaterArrivalReplaced…` |
| `isRunningAt`: ignore the arrival time | the same case [17:59:59.999], `haltsAt_aMomentBeforeALaterArrivalReplaced…` |
| `haltsAt`: only open halts | `haltsAt_aMomentBeforeTheDeparture…`, `…LaterEnded` [18:00:00, 18:00:39.999] |
| `followedBy`: drop the replaced halt | `haltsAt_aMomentBeforeALaterArrivalReplaced…`, ended-halt cases |
| `followedBy`: close only on a departure | `haltsAt_theTimeALaterArrivalReplaced…` |
| `followedBy`: make a halt from a departure with no arrival | `endedSnapshot_departureWhoseArrivalWasNeverHeld…` |
| `begun`: place a halt without coordinates at 0,0 | `snapshot_arrivalWithoutCoordinates…` |
| `endedBetween`: same for an ended halt | `endedSnapshot_arrivalWithoutCoordinatesAndItsDeparture…` |
| `endedBetween`: take the departure's position | `endedSnapshot_afterAnArrivalAndItsDeparture…` |
| `endedBetween`: take the arrival's mode | `endedSnapshot_departureInAnotherMode…` |
| `endedBetween`: `end <= from` | window and `endedAt` cases at exactly 18:01:40 |
| `endedBetween`: no upper bound | `endedAt…` [18:00:39.999] |
| `endedBetween`: no lower bound | window and `endedAt` cases at 18:01:40.001 |
| `endedBetween`: accept a halt closed by an arrival | `endedAt_aHaltThatALaterArrivalReplaced…` |
| `isClosedBefore`: `<=` | `notePosition_sweepAroundARetention…` [220] |
| sweep: keep old closed halts | the same case [221], `…AfterAHaltWasReplaced…` |
| sweep: keep silent vehicles | `…FellSilentForLongerThanTheRetention…`, `…AfterOneFellSilent…` |
| `attach`: empty ended list | `attach_haltsOfVehiclesWithoutAPosition…` |
| `momentAt`: drop all running, or all ended, halts | `momentAt_haltsOfAListedVehicle…` |
| `momentAt`: no vehicle filter | `…WithoutAPointInTheTrail…`, `…PastTheAgeLimit…` |
| frame record: empty `ended_halts` | `connect_afterTheDepartureOfThatHalt…` |
| `BroadcastConfig`: retention as the window | `connect_haltEndedMoreThanAWindowAgo…` |
| contract: `ended_halts` not required | `backlogContract_messageWithoutAHaltList…` [2] |
| `parseBacklog`: read `ended_halts` into halts (client) | `takes nothing from ended_halts…` |

## Frame size, measured again

Read on prod, read-only, on 2026-12-25 about 11:41-11:44Z (a public holiday, so not a weekday peak). Prod runs the old code, so its frame has no `ended_halts` yet.

- First frame: **1,290,830 bytes**, 644 vehicles, 190 running halts (143 bytes each on average). The stream is sent without `content-encoding`.
- Halts that ended in the next 188 s of the live stream: **649**.
- Estimate: about 620 ended halts in a 180 s window at about 180 bytes each, **about 111 KB more per connection, +8.6%**. This is computed, not read from a released frame.
- Nonprod's frame after the deploy: 3,540 bytes, 13 vehicles, 4 running halts, 1 ended halt, valid against the contract. The browser boundary-frames spec publishes no departure itself, so a non-empty entry was checked by this read.

## Decisions for the user to change if wanted

1. **Send every ended halt of the window (taken, as the plan says).** Alternatives: only those of vehicles listed in `vehicles` (smaller, but unlike the `halts` list); a shorter window (rings missing on the oldest part of the trail); compress the stream (would shrink the whole frame; not tried).
2. **An ended halt has the departure's mode (taken, matches the reader).** Alternative: the arrival's mode, which would need the same change in `halt_rows.sql`.
3. **A halt whose arrival has no coordinates is not listed (taken, as the plan says).** It cannot be drawn.

The restart limit (a departure whose arrival was never replayed gives no ended halt) is pinned by a case and stated in ADR-tech-0023; 06-14 puts it to the user.

## Deviations from Plan

**1. [Rule 3 - Blocking] Files outside `files_modified`.** `HeldHaltRecord.java` (new record, which the plan allowed), `SweepWindow.java` (exposes the newest Event time), `BroadcastConfig.java` and `ReportIntakeTest.java` (the buffer's constructor takes retention and window). In `e588c4f0` and `607e5d50`.

**Total deviations:** 1. No scope added.

## Issues Encountered

- The first executor's `nonprod:deploy` failed while building, with the SSH connection to the server's Docker dropping (exit 255). The second deploy of the same code passed. No cause was looked for.
- Another session committed to this checkout during the plan (see Task Commits). No file of this plan was touched.

## User Setup Required

None.

## Next Phase Readiness

- The server side of SC-5 holds for the live stream and the buffer's moments. Phase 06.1 draws the rings.
- The open `covers()` item in `deferred-items.md` is unchanged: `momentAt` still has no caller.
- This deploy restarted `history-reader` at about 11:42Z, so the check that its token survives an hour (`.continue-here.md`, item 2) counts from then.
- Not verified: the frame on prod with the new list, and its size at a weekday peak.

## Self-Check: PASSED

The four task commits are ancestors of HEAD and the three new files exist.

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md`:

- **WR-08 (Router verbs):** `HaltedVehiclesBuffer.haltsAt` and `endedAt` do not start with a verb.
