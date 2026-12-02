---
phase: 261202-so9
plan: 01
subsystem: console stream (console-client, console-server)
tags: [refactor, enum, sse]
requires: ["261202-so6", "261202-so7", "261202-so8"]
provides:
  - STREAM_EVENT_NAME and StreamEventName in the console's vehicle slice
  - package-private enum StreamEventName with wireName() in console-server
affects: [console-server/test-map.json]
key-files:
  created:
    - services/console-client/src/entities/vehicle/api/stream-event-name.ts
    - services/console-server/src/main/java/dev/transitfeed/console/stream/StreamEventName.java
  modified:
    - services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts
    - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java
    - services/console-server/test-map.json
key-decisions:
  - "Each end holds its own enum of the two stream event names; no shared definition and no cross-service check was added"
actuals:
  tasks: 1
  commits: 1
commits: 1
plan_head_before: 19c9dcfeda8d0f1e2c444a769b2cfca55bd0d22e
plan_head_after: 35cfc30d9b5b9bb5cb9635add63963ca551d379b
completed: 2026-12-02
status: complete
---

# Quick 261202-so9: stream event names as one enum per end Summary

The console and console-server each name `vehicle-position` and `vehicle-backlog` as members of one enum in its own file; the wire strings are unchanged.

Task 1 commit: `35cfc30` (the five task files, no test file).

## For you, plainly

console-server declared the same two constants as the console, so it was changed too (a Java `enum`, as X-04 says). The two services still each hold their own copy of the strings, and no automated check compares them.

## Step F: both swaps were red

**Console.** Swapped line pair in `stream-event-name.ts`: `VEHICLE_POSITION: "vehicle-backlog"`, `VEHICLE_BACKLOG: "vehicle-position"`. `use-vehicle-stream.test.ts`: 9 failed, 7 passed (16). Restored: 16 passed. Red cases:

- publishes a received vehicle at the one-second tick
- publishes the trail of a vehicle with the time it was taken, for the map's playhead
- drops a vehicle from the table when the stream's newest Ingest time is more than the window past its own
- carries the performance.now() of each live message of a batch in the snapshot
- gives each batch only its own arrival times
- publishes the message that follows one that is not valid JSON
- shows the trail of a backlog event at once, with no timer advanced
- adds a live message later than the backlog to the backlog's trail at the tick
- publishes a live message that follows a backlog event that is not valid JSON

**console-server.** Swapped line pair in `StreamEventName.java`: `VEHICLE_POSITION("vehicle-backlog")`, `VEHICLE_BACKLOG("vehicle-position")`. The three stream test classes: `20 tests completed, 12 failed`, `BUILD FAILED in 17m 22s`. Restored: 20 cases, 0 failures, `BUILD SUCCESSFUL in 36s`. Red cases:

- `VehicleStreamControllerTest`: `stream_publishedReport_arrivesAsSchemaValidVehiclePositionEvent`, `stream_reportWithoutDelay_pushesNullDelayNotZero`
- `VehicleStreamBacklogTest`: `connect_afterReportsWerePublished_firstEventIsTheBacklogWithTheirPoints`, `remember_reportOfHistory_appearsInTheBacklogOfTheNextConnection`, `connect_whileReportsArePublishedContinuously_backlogAndLiveEventsMeetWithoutGapOrRepeat`, `remember_reportOfHistory_isNotSentLiveToAConnectedClientButAFollowingPublishIs`, `connect_nothingWasPublished_firstEventIsAnEmptyBacklog`, `connect_afterAnEarlierConnectionsBacklogWasSent_isAdmittedAgain`
- `VehicleStreamBroadcasterTest`: `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest`, `heartbeat_idleConnection_arrivesAgainWithinTheInterval`, `slowClient_neverReading_doesNotDelayAnotherClientAndIsClosed`, `send_stuckOnAClientThatNeverReads_isGivenUpSoAnotherClientStillReceives`

Neither swap is in the commit.

## Gates, as printed

| Gate | Result |
|------|--------|
| `:console-server:check` (on the committed bytes) | `BUILD SUCCESSFUL in 1m 51s` (an earlier run before a comment re-wrap: `BUILD SUCCESSFUL in 7m 40s`) |
| `check_test_map.py` | `checked 24 modules`, exit 0 (23 before) |
| console `run test` | `Test Files 12 passed (12)`, `Tests 168 passed (168)`; 168 before the task too |
| console `run build` | exit 0 (the chunk-size warning of Vite was printed on the first run) |
| console `run lint` | `eslint --max-warnings 0 .`, exit 0 |
| console `run format:check` | `All matched files use Prettier code style!` |
| steiger | `No problems found!` |

The acceptance searches all gave their expected counts (0, 0, 6, 2, 2, 2, 0, 1, 1). The three-class Gradle verify command ran before the one comment re-wrap; the later full `check` covers the committed file.

## Not run

The cluster, the browser check and the end-to-end test (`ThinPathEndToEndIT`) were not run.

## Deviations from Plan

None in what was built. Two formatting fixes made before the commit:

- Prettier failed on one `console.warn` line of `create-vehicle-stream.ts` that the longer name pushed past 120 columns; `prettier --write` wrapped it. The text is the same.
- The doc comment of `StreamEventName.java` was 122 columns; it was re-wrapped to three lines.

## Observed, not changed

- With the Java strings swapped, `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest` took 959 s before failing with `SocketTimeoutException: Read timed out`. A wrong event name therefore shows up slowly in that case. I did not investigate why.
- `VehicleStreamBroadcaster.java` line 121 is 131 columns wide. It is not a line this task touched.
- `.planning/quick-batches/261202-so4/DECISION-remove-test-map.md` appeared during this run. It records that the test-map check is to be removed in its own commit after this item. This item added its `test-map.json` entry as planned; the removal was not started.

## Open question

If "shared" meant one definition for both services, that needs a generator or a test that reads one contract file from both sides. Default: neither. If it meant the console's `shared` layer, it is a move of one file to `src/shared/api`.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: `services/console-client/src/entities/vehicle/api/stream-event-name.ts` (in `35cfc30`)
- FOUND: `services/console-server/src/main/java/dev/transitfeed/console/stream/StreamEventName.java` (in `35cfc30`)
- FOUND: commit `35cfc30`
