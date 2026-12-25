---
phase: 06-history-in-the-ui
plan: 08
subsystem: api
tags: [console-server, backlog, retention, adr-tech-0023, kafka-replay, jetcheck, sse]

requires:
  - phase: 06-history-in-the-ui
    provides: the lake and its reading rules (06-04), HistoryMomentRecord and the past moment's contract (06-07)
provides:
  - platform.backlog.retention (270 s), apart from the 180 s window of the live backlog frame
  - an Ingest time per buffered point
  - RecentPositionsBuffer.snapshotAt and covers, under ADR-tech-0023's age limit and coverage rule
  - StreamBacklogBuffer.momentAt, with empty halt lists and no caller yet
affects: [06-09, 06-10, 06-11, 06-12, 06-14]

actuals:
  tokens: 22619
  tasks: 2
  commits: 3
commits: 3
plan_head_before: 9606319bd2f862f6995a8993adfe5a24cecd94fb
plan_head_after: 23038495e120fc3b225d7b1ed655dde451229fd6

tech-stack:
  added: []
  patterns:
    - "A buffer keeps for one duration and serves the live frame for a shorter one, refused at binding when the first is shorter"

key-files:
  created:
    - services/console-server/src/test/java/dev/transitfeed/console/config/BacklogSettingsTest.java
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/ProjectTomlReader.java
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/PlatformSettingsFactory.java
    - services/console-server/src/test/java/dev/transitfeed/console/application/records/BufferCaseRecord.java
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/StreamBacklogBuffer.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/records/TrailPointRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/ReportIntakeConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderVehicleRecord.java
    - docs/adr/tech/0009-serving-gateway-spring-boot.md

key-decisions:
  - "A past moment's trail takes the newest Ingest time of the points in it, not of any report the Vehicle sent, so it can be up to 3 s older than the history reader's"
  - "A point read from the history reader carries its Vehicle's Ingest time, since the reader's answer has none per point"
  - "The live frame now drops a Vehicle as soon as its newest point is a window behind the newest Event time; before, the once-per-window sweep could leave it in the frame for up to a second window"

patterns-established:
  - "A test context whose cases depend on a sweep period sets platform.backlog.retention, not the window"

requirements-completed: []  # PLAN-01 is shared with later plans of this phase; none of it is marked complete here.

coverage:
  - id: D1
    description: "The server keeps positions for 270 s and replays that far after a restart, while the live frame holds 180 s"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "services/console-server: config/BacklogSettingsTest, application/RecentPositionsBufferTest#LiveSnapshot"
        status: pass
      - kind: integration
        ref: "VehicleStreamBroadcasterBacklogTest#connect_positionsOlderThanTheWindowButInsideTheRetention_backlogHoldsOnlyTheWindowsPoints"
        status: pass
      - kind: manual_procedural
        ref: "nonprod console-server log after the deploy: 'the backlog window of PT4M30S before now' (nothing was there to replay)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The buffer answers the picture at a moment it covers, under the age limit"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "application/RecentPositionsBufferTest, application/StreamBacklogBufferTest, application/RecentPositionsBufferPropertyTest"
        status: pass
    human_judgment: false
  - id: D3
    description: "Today's page still loads and its stream frames validate on nonprod"
    verification:
      - kind: e2e
        ref: "mise run browser:page-load (11 passed); mise run browser:scenario-map (13 passed)"
        status: pass
    human_judgment: false

duration: 46min
completed: 2026-12-24
status: complete
---

# Phase 6 Plan 08: Retention apart from the frame window, and the picture at a covered moment Summary

**console-server now keeps cleaned positions for 270 s and can answer the picture at a moment it covers, under the history reader's age limit; the page's backlog frame still holds 180 s, checked on nonprod.**

## Performance

- **Duration:** about 46 minutes, started 2026-12-24T21:35:45Z
- **Tasks:** 2
- **Files:** 22 in the three task commits (963 lines added, 219 removed)

## Task Commits

1. **Task 1, failing cases** - `c06cbd50` (test)
2. **Task 1, retention and the past moment** - `21342022` (feat)
3. **Task 2, bounds over a generated retention and the live frame** - `23038495` (test)

## TDD Gate Compliance

RED is `c06cbd50`: 49 cases run against stubs, 18 failed. The target case, `snapshotAt_reportIngestedAfterTheMoment_removesNobodyAndCarriesTheNewestIngestTimeUpToIt()`, failed on its `containsExactlyInAnyOrder` assertion (the stub returned an empty list). The evidence check first answered INVALID_RED because the target was named without Gradle's `()`, and RED_EVIDENCE_OK with it. GREEN is `21342022`. No refactor commit.

## Cases seen failing, then passing

Each line below was broken on its own and restored (36 breaks for Task 1, 6 for Task 2, all caught).

| Behaviour | Line broken | Case that failed |
| --- | --- | --- |
| Late report removes nobody | the reference takes the newest Ingest time of any point | `snapshotAt_reportIngestedAfterTheMoment_...` |
| Late first report covers nothing | coverage starts at the oldest Event time | `covers_firstReportWasALateOneWithAnOldEventTime_coversNoMoment` |
| Kept for the retention | points trimmed by the window; sweep by the window | `add_pointExactlyTheRetentionBehindTheNewest_isKept`, `add_vehicleSilentForMoreThanTheWindowButNotTheRetention_isKept` |
| Not in the live frame | live trail or live Vehicle filter reaches back further | `snapshot_pointMoreThanAWindowBehind...`, `snapshot_vehicleSilentForMoreThanAWindow...` |
| Trail is [T - window, T] | either end made exclusive | `snapshotAt_pointsAroundTheTrail_...` and others |
| Trail's Ingest time | taken from any report, or from the last point | `snapshotAt_vehiclesIngestTime_isTheNewestAmongItsPointsInTheTrail` |
| No point, no Vehicle | a Vehicle without a point is listed | `snapshotAt_vehicleWithoutAPointInTheTrail_isLeftOut` |
| Ingest time set back | no set-back to the reference | `snapshotAt_everyReportIngestedAfterTheMoment_...` |
| Age limit, both sides | `<` for `<=`; limit 1 ms longer | `..._vehicleExactlyTheAgeLimitBehind..._isHeld`, `..._oneMillisecondPastTheAgeLimit_isLeftOut` |
| No age limit live | live snapshot applies it | `snapshot_vehicleIngestedLongerThanTheAgeLimit..._isHeld...` |
| Coverage boundaries | each of the three bounds made exclusive or removed; covers before any report; oldest Ingest time is the first given | the `covers_` rows and cases |
| `momentAt` when not covered | the check removed | `momentAt_aMomentThePositionsDoNotCover_givesNothing` |
| Binding and defaults | retention check removed or made `<=`; each default off by one second | the five cases of `BacklogSettingsTest` |
| Point cap (property) | the cap raised out of reach | `add_anyReportsWithAnyRetention_keepsNoMorePointsOfAVehicleThanThePointCap` |
| Retention (property) | no trim; trim 1 s late | `..._keepsNoPointOlderThanTheRetentionBehindTheVehiclesNewest` |
| Live frame keeps the window | live trail, or live Vehicle filter, uses the retention | `connect_positionsOlderThanTheWindowButInsideTheRetention_...` and the window property |
| Halt sweep uses the retention | `HaltedVehiclesBuffer` built with the window | `connect_haltSilentForMoreThanTheWindowButLessThanTheRetention_...` |

## Evidence on nonprod

- `mise run nonprod:deploy`: passed (251 s).
- `mise run browser:page-load`: 11 passed. `mise run browser:scenario-map`: 13 passed, boundary frames included.
- The new console-server pod logged a replay from 270 s before its start, then "no history to replay": nonprod is in test mode and had no reports in that span.
- The deploy replaced the history-reader pod, which was 8 minutes old at the last reading, and no past moment was queried. The token renewal over an hour was not observed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The reader's mapping needed the new point component**
`TrailPointRecord` gained `ingestTimeMillis`, so `ReaderVehicleRecord` (not in the plan's file list) had to pass one; it passes the Vehicle's. Commit `c06cbd50`.

**2. [Rule 3 - Blocking] Two test helpers extracted**
`BacklogSettingsTest` needed what `StopEventSettingsTest` already did (X-07), so `ProjectTomlReader` and `PlatformSettingsFactory` are shared and `StopEventSettingsTest` uses them. Commit `c06cbd50`.

**3. [Rule 1 - Bug] Three halt cases could no longer fail**
Their contexts set the window to 180 s, and the halt sweep now runs once per retention. With the halt clock update removed from `keepUnderLock` all three still passed. They now set `platform.backlog.retention=180s`, and all three fail with the line removed. Commit `21342022`.

**4. [Rule 1 - Bug] A stream case failed by the order of the class's cases**
The continuous publishing case leaves reports a day later in the shared context, so the history case's Vehicle was outside the window. The publishing case now drops its context. Commit `21342022`.

**5. [Rule 2 - Missing case] The halt sweep's wiring had no case**
No case told `HaltedVehiclesBuffer(retention)` from `(window)`. One broadcaster case added. Commit `23038495`.

**6. Smaller**
The property that bounded the live trail by the point cap now bounds the kept points, over a 5 s window: with the 3 minute window no generated list is ever trimmed. An existing buffer case now counts `vehicleCount()`, since the live filter alone would hide a missing sweep (in `c06cbd50`). ADR-tech-0009 got one dated line, since it said the replay starts a window before now (`21342022`).

## Known Stubs

None that reaches a user. `momentAt` returns empty halt lists and has no caller; the plan says 06-10 fills the halts.

## Not verified

- A replay of actual records after a restart: there were none to replay on nonprod.
- A past moment answered from the buffer end to end: nothing calls `momentAt` yet.
- Memory under load. Points are now kept 1.5 times as long; C-046 rule 11's refill and the pod's working set are 06-14's reading.
- `gate:full` was not run; `gate:fast` passed in each commit's hook.
- No review skill (`rushmore`, `review-tests`, `review-comments`) was run over this diff; they are left to the phase's review and verification steps.

## Issues Encountered

- `covers` can claim a moment whose reports are not all there, while a replay runs or after a rebuilt consumer whose replay timed out. Found by reading, not reproduced; recorded in `deferred-items.md`.
- The frame's halt list can now include halts of Vehicles silent for up to the retention (before, up to the window).

## Next Phase Readiness

06-10 can fill the halt lists in `momentAt`. Whoever first serves `momentAt` should settle the coverage gaps above.

## Self-Check: PASSED

The three commits are ancestors of HEAD, the four created files exist, and no commit deletes a file.

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md`:

- **WR-08 (Router verbs):** `StreamBacklogBuffer.momentAt` does not start with a verb of the Router's table.
