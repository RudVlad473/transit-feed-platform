---
phase: 04-live-map-hardening
plan: 04
subsystem: ui
tags: [react, zustand, deck.gl, sse, refactor]

requires:
  - phase: 04-live-map-hardening (plan 03)
    provides: "no code; ordering only, both plans edit the Constitution"
provides:
  - "useVehicleStore (bound zustand store) and createVehicleStore, with flat fields trails, snapshotAtMs, arrivalsMs and actions receiveReports, receiveBacklog"
  - "entities/vehicle/model/vehicle-selectors.ts: selectTrails, selectNewestEventSeconds, selectSnapshotAtMs, selectArrivalsMs"
  - "useVehicleStream(): void, holding the EventSource and the 1 s tick"
  - "useFrameLoop reads the store each frame and anchors the playhead from a store subscription"
affects: [04-05, halt rings, Staleness banner, latency]

actuals:
  tokens: 25785
  tasks: 2
  commits: 2
plan_head_before: aa9a2601e7268c2e7c7125134c26de61f4dcff68
plan_head_after: ca6312416eb741d3913bf5ea39bdbda853e6bd9b

tech-stack:
  added: []
  patterns:
    - "New page state goes into the vehicle store as a field computed at write time; its selector returns the stored reference"
    - "Per-frame code reads the store with getState and subscribe; components select with the bound hook"

key-files:
  created:
    - services/console-client/src/entities/vehicle/model/vehicle-selectors.ts
  modified:
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/entities/vehicle/model/vehicle-state.ts
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
    - services/console-client/src/entities/vehicle/index.ts
    - services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts
    - services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts
    - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
    - services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/ENGINEERING_PREFERENCES.md
    - docs/rushmore/entity-router-polyglot.md

key-decisions:
  - "selectSnapshot and the per-vehicle list are deleted: only tests read them, and tests now read the store's latest map"
  - "receive<Noun> is added to the TypeScript verb list for store actions; the private snapshot function is createSnapshot, not the plan's example withTrails"

patterns-established:
  - "Store actions are named for what arrives"

requirements-completed: [SERVE-06, SERVE-07]

coverage:
  - id: D1
    description: "The store keeps trails, snapshot time and arrivals in flat fields, with actions receiveReports and receiveBacklog and selectors in their own file"
    verification:
      - kind: unit
        ref: "pnpm --dir services/console-client run test (src/entities/vehicle/model/vehicle-store.test.ts)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The stream is the hook useVehicleStream, which takes no store and writes to useVehicleStore"
    verification:
      - kind: unit
        ref: "pnpm --dir services/console-client run test (src/entities/vehicle/api/use-vehicle-stream.test.ts)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The frame loop, map and page read the store instead of a snapshot prop, and the redeployed page draws one trail per identity"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-burst.spec.ts in test mode against the redeployed cluster"
        status: pass
      - kind: manual_procedural
        ref: "visible Chromium window on the redeployed page: trails layer currentTime sampled over 30 s"
        status: pass
    human_judgment: true
    rationale: "No test holds the playhead subscription, and the window inside WSL rendered in software, so how the motion looks in the user's own browser is not judged"
  - id: D4
    description: "Constitution Section 3 states how the console reads the store"
    verification:
      - kind: other
        ref: "grep -n 'getState' docs/engineering-practices/CONSTITUTION.md"
        status: pass
    human_judgment: false

duration: 13 min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 04: Vehicle store and stream refactor Summary

**The console's vehicle store now holds computed trails in its own fields, the SSE stream is a hook that writes to it, and the frame loop reads and subscribes to it, so no component receives a snapshot prop.**

## Performance

- **Duration:** 13 min
- **Started:** 2026-12-07T20:38:01Z
- **Completed:** 2026-12-07T20:50:53Z
- **Tasks:** 2
- **Files modified:** 16 in the two task commits (1 created, 1 deleted)

## Accomplishments

- `publish`, the `live` field, `LiveSnapshot` and `create-vehicle-stream.ts` are gone.
- The page no longer re-renders `VehicleMap` once a second; the frame loop takes each change from the store.
- The console suite is 158 of 158 before and after, and the build, lint, steiger and prettier checks pass.

## Task Commits

1. **Task 1: store, stream hook and readers** - `24290c8` (refactor)
2. **Task 2: Constitution sentence and redeploy check** - `ca63124` (docs)

## Verification

- `pnpm --dir services/console-client run test && ... run build`: exit 0, `Tests 158 passed (158)`.
- `fish scripts/checks/gate.fish --fast`: `gate: fast passed`, on the tree of `24290c8` and again before `ca63124`.
- `git diff b564683` over the three test files was read: no literal expected value changed.
- Task 1 greps: selectors file present; `publish` 0; factory file absent; `useStore(` 0; `useVehicleStore.subscribe` 1; `LiveSnapshot` in `vehicle-map.tsx` 0.
- Deploy: `up exit 0`, 171 s.
- `feed-burst.spec.ts`, `--retries=0`: `1 passed (48.9s)`.
- Visible window on the live feed: the trails layer's `currentTime` stayed 1.1 to 3.2 s behind the newest report and advanced with the wall clock; the slider set `trailLength` to 60; with `?debug=1` the readout showed `draw median 726 ms`, so arrivals are still counted. No page error. The renderer was software (llvmpipe, and SwiftShader in a first run), so its frame figures are not a performance reading.

The new Constitution sentence:

> The console reads its store through the bound hook (`useVehicleStore`); the frame loop reads it outside React with `getState` and `subscribe`, which the zustand rules do not see, so a review reads those calls.

## Decisions Made

See `key-decisions`. The playhead is anchored once when the loop subscribes (a subscriber hears only later changes) and then on each change of trails, newest event time or snapshot time. A slider move no longer re-anchors it; re-anchoring on the same snapshot changed nothing before.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Convention] Function name and verb list**
- **Found during:** Task 1
- **Issue:** The Constitution requires a TypeScript function to start with a listed verb. The plan's example `withTrails` does not, and `receive` was not listed.
- **Fix:** The private function is `createSnapshot`; `receive` is added to the Constitution's list and to the router.
- **Files modified:** `vehicle-store.ts`, `CONSTITUTION.md`, `entity-router-polyglot.md`
- **Committed in:** `24290c8`

**2. [Rule 2 - Stale documents] Two documents named deleted functions**
- **Found during:** Task 1
- **Issue:** `ENGINEERING_PREFERENCES.md` (X-03 examples) and the router named `selectSnapshot` and `applyBatch`.
- **Fix:** Both now name the current functions.
- **Committed in:** `24290c8`

**3. [Rule 3 - Blocking] Test changes beyond renames**
- **Found during:** Task 1
- **Issue:** With `selectSnapshot` deleted, the tests had nothing to read the vehicle list through, and `renderHook(() => useVehicleStream())` fails lint once the hook returns nothing.
- **Fix:** A test helper reads `latest` and sorts it. The title "ordered by key, whatever the arrival order" became "under their own keys", because the order was a property of the deleted function; trail order by key keeps its own cases. The "earlier state unchanged" case holds the earlier state instead of an earlier array. Assertions that repeated another on the same case were dropped with the `live` field. The hook is passed as `renderHook(useVehicleStream)`.
- **Committed in:** `24290c8`

**4. `trail-playhead.ts` is unchanged.** Its `anchor` already took only the newest event time and the snapshot time.

---

**Total deviations:** 3 auto-fixed (2 convention or documents, 1 blocking), and 1 listed file not needing a change.
**Impact on plan:** No behaviour change and no new scope.

## Issues Encountered

- The pre-commit hook is not installed in this checkout (`core.hooksPath` unset), so the acceptance line "the task's commit passed the pre-commit gate" was not met by a hook. The gate was run by hand: after `24290c8` on the same clean tree, and before `ca63124`. `--no-verify` was not used. Recorded in `deferred-items.md`.
- The visible-window check was added to the plan's verification, because `feed-burst.spec.ts` reads the trail data and not `currentTime`, so it would pass with a playhead that never moved. The throwaway script was deleted.

## User Setup Required

None.

## Next Phase Readiness

- Later client plans add fields to `useVehicleStore` and select them with the bound hook.
- SERVE-06 and SERVE-07 are listed here because the plan declares them; their label and banner are plan 14's work.

## Self-Check: PASSED

- `vehicle-selectors.ts` exists; `create-vehicle-stream.ts` is absent.
- `24290c8` and `ca63124` are ancestors of HEAD.
