---
phase: 04-live-map-hardening
plan: 12
subsystem: console-client
tags: [deck.gl, scatterplotlayer, datafilterextension, zustand, sse, halt-ring]

requires:
  - phase: 04-live-map-hardening (plan 04)
    provides: "the bound vehicle store, stored trails and the frame loop"
  - phase: 04-live-map-hardening (plans 09, 19, 11)
    provides: "the vehicle-halt event and the halts list of the backlog frame"
provides:
  - "halt-state.ts: the halt rules on the trails' timeline"
  - "the store's halts, haltRings, receiveHalts and selectHaltRings; the vehicle-halt listener"
  - "the halts layer between the trails and the buildings"
  - "project.toml [halt] departure_metres = 20"
affects: [04-13, 04-14]

actuals:
  tokens: 14300
  tasks: 3
  commits: 5
plan_head_before: dd1476df7c4c366ac66236a0531e43c7220cbdc6
plan_head_after: e7703206534f74cd5494c09d5e1eae43bd9eae94

tech-stack:
  added: []
  patterns:
    - "Per-frame visibility is a GPU filter range over a data array that changes only with the store"

key-files:
  created:
    - services/console-client/src/entities/vehicle/model/halt-state.ts
    - services/console-client/src/entities/vehicle/model/halt-state.test.ts
    - services/console-client/src/pages/live-vehicles/config/halt-style.ts
    - services/console-client/src/pages/live-vehicles/lib/create-halts-layer.ts
  modified:
    - project.toml
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/entities/vehicle/model/vehicle-backlog.ts
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
    - services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts

key-decisions:
  - "A ring is drawn only for a Vehicle the store holds, so a halt the backlog lists for a silent Vehicle is not drawn and the age limit of plan 14 covers rings"
  - "A move of more than 20 m ends a halt at its own time also when the departure was applied first, so the earlier of the two wins in either order"
  - "receiveHalts takes no clock: moving snapshotAtMs without new reports would drag the playhead's anchor"

patterns-established: []

# The plan names SERVE-08 (a Vehicle leaves the map 30 s after its last report). That limit is plan 14's,
# so it is not marked complete here.
requirements-completed: []

coverage:
  - id: D1
    description: "Halt rules: newest stop event decides, 20 m move ends, open halts never pruned"
    verification:
      - kind: unit
        ref: "services/console-client/src/entities/vehicle/model/halt-state.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Halts from live events and the backlog reach the rings; an evicted Vehicle loses its ring"
    verification:
      - kind: unit
        ref: "entities/vehicle/model/vehicle-store.test.ts, vehicle-backlog.test.ts, api/use-vehicle-stream.test.ts"
        status: pass
      - kind: manual_procedural
        ref: "live feed: 0 of 2377 shown ring samples had a trail point more than 20 m away after the ring's start"
        status: pass
    human_judgment: false
  - id: D3
    description: "The ring's look: Mode colour, size, above the trails, not hidden by buildings, gone when the Vehicle pulls away"
    verification:
      - kind: manual_procedural
        ref: "headed Playwright Chromium in WSLg, GPU renderer, 2026-12-08"
        status: pass
    human_judgment: true
    rationale: "Judged by eye in a window inside WSL, not in the user's own browser"
  - id: D4
    description: "Trails behave as before on the redeployed cluster"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-burst.spec.ts"
        status: pass
      - kind: e2e
        ref: "disposable copy of feed-burst without its Kafka log reads, test mode: 1 passed"
        status: pass
    human_judgment: false

duration: 110min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 12: The halt ring Summary

**The map now draws a ring in the Mode colour where a bus, tram or train is halted at a Stop, and it is deployed.** `feed-burst.spec.ts` failed four times during the plan and passed as written on a later run.

## feed-burst.spec.ts runs during the plan

| Run | Result |
| --- | --- |
| 1 and 3 | The harness's Kafka end-offset read returned nothing, before anything was published |
| 2 | The sentinel Vehicle's trail did not appear within 60 s; console-server had logged a Kafka request timeout two minutes earlier |
| 4, hang limits raised for this run only | The offset tool was killed inside the Kafka pod (exit 137) |
| Disposable copy without the Kafka log reads | Passed in 5.1 min: one trail each for A and B with 4 and 3 points, no page error, layers `ground`, `trails`, `halts`, `buildings`, no ring for the test Vehicles |

- By hand the offset read succeeded but took about 70 s; the harness stops it at 60 s (`HANG_LIMIT_MS`).
- Swap was full (2048 of 2048 MB), load was 12 to 47 on 4 cores, and other sessions ran a full gate and a browser at times.
- The ring list in the copy was not empty (302 rings left from the live feed), so the plan's "trails unchanged with an empty ring list" was checked with a filled one.
- The raw-log and Clean-log counts of the spec were not checked. This plan changed no server code.
- All temporary edits to `tests/browser` were reverted.

**Later, 2026-12-08:** `feed-burst.spec.ts` passed as written on the first run (1 passed, case 1.3 min) with `1e9af0d` deployed, although swap was still full (2.0 of 2.0 GiB, 2.3 GiB available).

## Known red until plan 13

`cluster-smoke.spec.ts` "the trips layer is compiled in the page" fails: it asserts that no scatterplot shader is compiled, and the ring is one. Run on 2026-12-08: failed on that assertion. Plan 13 replaces it.

## The look

Headed Chromium of the Playwright install in WSLg, renderer `D3D12 (NVIDIA GeForce GTX 1660 Ti)`, 1100 x 750, live feed. This is a window inside WSL, not the user's own browser.

- Seen at zoom 16.7: an orange ring at a tram stop, at the head of its trail, over the trail and clear of the buildings; it went away, and another tram's ring appeared.
- Seen at the opening zoom: bus, tram and train rings in their colours. No metro or ferry ring in any run.
- The ring lies flat on the ground, so with the 45 degree pitch a far ring is much smaller than a near one. Whether 6 px reads well is open.
- Not seen: a bus ring close up, and a ring with a building in front of it.
- The page logged one 404 and a missing `wood-pattern` image; neither was traced.

## Rings ahead of their trails under load

In the last measurement, 2,353 of 2,354 shown rings had a newest trail point more than 2 s behind the playhead, and the median distance from that point to the ring was 10 m (p90 162 m). The rule held (no later point beyond 20 m), so the rings were ahead of positions that had not arrived. Stop events skip the refinement processor, so when positions run late a ring can show before its trail gets there. Not measured on an unloaded machine with the same split; an earlier run had median 2 m and p90 34 m.

## Task Commits

1. **Task 1: the halt rules** - `3ad80b6` (feat)
2. **Task 2: the store, stream and backlog** - `1d2acbd` (feat)
3. **Task 3: the layer** - `e770320` (feat)

The measured count of 5 includes two `docs(todo)` commits (`099b690`, `9ad0d1d`) that landed while this plan ran and are not part of it.

## Test direction checked

- Task 1: 14 of 20 cases failed against a stub. The other 6 expect no change or no ring; each failed when its rule was removed. Two of them first could not fail and were rewritten.
- Task 2: 29 cases failed before the implementation (19 in the parser, 10 of them existing cases whose frame now needs `halts`). The 4 new cases that passed against the stubs each failed when their rule was removed.
- Task 3: all 6 layer cases failed before the layer existed.
- 203 Vitest cases pass; build and `gate.fish --fast` pass.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A halt of a silent Vehicle would stay on the map**
- The backlog can list a halt for a Vehicle with no points, and no eviction ever removes it. Rings are made only for held Vehicles (`1d2acbd`).

**2. [Rule 1 - Bug] The rules as written depended on the order of arrival**
- A departure applied before a position report would have kept the later end, and a departure with no halt held would have let an older arrival open one. `Halt` gained `stopEventMs` for this (`3ad80b6`).

### Departures from the plan's text

- `receiveHalts(events)` has no `nowMs`.
- The existing backlog and stream fixtures gained `"halts":[]`, and the parser's expected results gained `halts: []`, since a frame without the list is now rejected.
- The position and halt listeners share one parsing function.
- `getVehicleKey` accepts any object with the two key fields (`vehicle-state.ts`, not in the plan's list).
- Each task has one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing critical), 5 departures, 1 criterion not met
**Impact on plan:** No behaviour beyond the plan.

## Issues Encountered

- The machine had rebooted before the plan ran, so the cluster was running unpaused; it was deployed with `cluster.fish up` and is paused now.
- A measurement browser crashed once while memory was exhausted; two later runs of the same script completed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Human check (end-of-phase UAT):** the ring's look, in the user's own browser.
- **Plan 13:** rings carry `key`, `mode`, `position`, `startSeconds`, `endSeconds`; `OPEN_END_SECONDS` is exported by `entities/vehicle`. Its browser runs need free memory.
- **Plan 14:** changing the limit in `removeSilentVehicles` covers rings with no further change.
- The pending `isNil` todo of 2026-12-08 covers the `=== null` and `=== undefined` comparisons added here.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-10 `services/console-client/src/entities/vehicle/model/halt-state.ts:28`: `OPEN_END_SECONDS` is shared with `create-halts-layer.ts` but lives beside the logic, not in a constants module.
