---
phase: 04-live-map-hardening
plan: 13
subsystem: testing
tags: [playwright, feed-emulator, pydantic, halt-ring, sse-backlog]

requires:
  - phase: 04-live-map-hardening (plans 09, 19, 20, 11)
    provides: "stop events from the Feed to the stream and the backlog"
  - phase: 04-live-map-hardening (plan 12)
    provides: "the halts layer and the halt rules in the page"
provides:
  - "a stop_report scenario message (arrival, radius_entry, departure); a raw message may name a stop_event"
  - "createStopReport in tests/browser/publish-scenario.ts"
  - "readHaltRings and readLayerIds in tests/browser/map-trails.ts"
  - "tests/browser/feed-stop.spec.ts"
affects: [04-17]

actuals:
  tokens: 6459
  tasks: 2
  commits: 2
plan_head_before: 2e3062a579a991afb5c6b434652b959818b4def7
plan_head_after: 4cdd1d1e0421755e7c69d80900601eb98526382e

tech-stack:
  added: []
  patterns:
    - "A browser test that reloads the page spaces a Vehicle's reports at least 3 s apart, or the backlog holds one point and no trail"

key-files:
  created:
    - tests/browser/feed-stop.spec.ts
  modified:
    - scripts/feed/feed_scenario.py
    - scripts/feed/tests/test_feed_scenario.py
    - contracts/scenario.schema.json
    - tests/browser/publish-scenario.ts
    - tests/browser/map-trails.ts
    - tests/browser/cluster-smoke.spec.ts

key-decisions:
  - "A raw scenario message names its topic with the optional stop_event field and glossary values; without it the topic is the Position report's, so no wire name enters a scenario field"
  - "A stop report's ttarr or ttdep is its Event time: a scenario's Vehicle is on schedule"

patterns-established: []

# Copied from the plan. Neither is marked in REQUIREMENTS.md: later plans (17, 18, 21) also carry them.
requirements-completed: [ING-02, VER-09]

coverage:
  - id: D1
    description: "A scenario publishes arrivals, radius entries and departures under ars, arr and dep"
    verification:
      - kind: unit
        ref: "scripts/feed/tests/test_feed_scenario.py (29 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "On the running stack a ring starts at an arrival, ends at the departure or at a 25 m move, and survives a reload"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-stop.spec.ts (3 passed, test mode, no retry)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The page's layers are exactly ground, trails, halts and buildings"
    verification:
      - kind: e2e
        ref: "tests/browser/cluster-smoke.spec.ts, 'the trips layer is compiled in the page' (live feed)"
        status: pass
    human_judgment: false

duration: 28min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 13: The halt ring on the running stack Summary

**The halt ring is now proven from a published stop report to the page's layer: both end rules and a reload pass on the cluster, and the emulator can publish arrivals, radius entries and departures.**

## Performance

- **Duration:** 28 min
- **Started:** 2026-12-08T13:24:39Z
- **Completed:** 2026-12-08T13:52:55Z
- **Tasks:** 2
- **Files:** 7 changed, 1 todo moved

## Stack runs

| Run | Result |
| --- | --- |
| `feed-stop.spec.ts` 1, minutes after the redeploy, swap full, load about 10 | 1 passed, 2 failed: the Kafka pod `hsl-dual-0` restarted mid-run (13:35:51Z), with probe timeouts across the pods |
| `feed-stop.spec.ts` 2 | 2 passed; the reload case failed on its own sentinel (deviation 1) |
| `feed-stop.spec.ts` 3, after the fix | 3 passed in 58.3 s, 13.9 to 20.2 s a test; 1 min 51 s with test mode on and off |
| `cluster-smoke.spec.ts`, the layer case, live feed | 1 passed (8.9 s) |

The redeploy (`cluster.fish up`) took 228 s. Test mode was restored after each run and the cluster is paused.

## Task Commits

1. **Task 1: arrivals, radius entries and departures in a scenario** - `4595474` (feat)
2. **Task 2: the stack tests, the layer assertion, the todo** - `4cdd1d1` (test)

## Test direction checked

- Task 1: the 6 new cases failed before the implementation; the 23 existing ones passed before and after.
- Task 2: the stop tests and the new layer assertion were not run against a build with a broken ring, so they have not been seen failing for a defect in the ring. Run 2's failure came from the test itself.

## Other checks

- `pnpm --dir tests/browser run lint` and `gate.fish --fast` pass. The type check of `tests/browser` shows the same 10 missing-Node-type errors as before, none in a new line of this plan.
- Acceptance greps: `STOP_REPORT` 2, `stop_report` in the schema 2, `@emulator` 3, `scatterplot.` 0.
- No package added.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The reload case could not pass with the shared sentinel**
- **Found during:** Task 2, run 2
- **Issue:** console-server's backlog keeps a Vehicle's points at least 3 s apart (`minPointSpacing`), and the sentinel's two reports are 2 s apart, so after a reload it has no trail to wait for.
- **Fix:** that test publishes its sentinel's reports 4 s apart. `createSentinelReports` is unchanged.
- **Files modified:** `tests/browser/feed-stop.spec.ts`
- **Committed in:** `4cdd1d1`

### Departures from the plan's text

- The stop report's time field is `event_seconds_before_start`, as the action says; the behaviour example wrote `seconds_before_start`.
- The raw message's event type is the `stop_event` field, not a `vp` value (Constitution, scenario files).
- The 25 m case has one more report within 10 m before the move, so the first report after the arrival is not the one that ends the ring.
- The reload is a second `openConsole`, which loads the page anew and waits for its stream.
- `readLayerIds` was added beside `readHaltRings` for the smoke spec.
- Task 1 has one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 1 auto-fixed (1 bug in the test)
**Impact on plan:** No production code changed.

## Issues Encountered

- The machine's swap stayed full for the whole plan. After run 1, `hsl-dual-0` had 5 restarts in 14 h and `strimzi-cluster-operator` was in `Error` with 26; neither was looked into.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 17: `createStopReport(vehicle, stopEvent, stopId, secondsBeforeStart, latitude, longitude)`; a raw message takes an optional `stop_event`. A boundary test that reloads needs the 3 s spacing above.
- The ring's look in the user's own browser is still open (plan 12's human check).
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

Commits `4595474` and `4cdd1d1`, `tests/browser/feed-stop.spec.ts` and the moved todo are present.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-08*
