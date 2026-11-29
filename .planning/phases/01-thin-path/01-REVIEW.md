---
phase: 01-thin-path
reviewed: 2026-11-29T00:00:00Z
depth: standard
files_reviewed: 17
files_reviewed_list:
  - scripts/cluster/down_cluster.fish
  - services/console-client/src/constants.ts
  - services/console-client/src/equirectangular.ts
  - services/console-client/src/equirectangular.test.ts
  - services/console-client/src/map/VehicleMap.tsx
  - services/console-client/src/map/darkBasemap.ts
  - services/console-client/src/map/darkBasemap.test.ts
  - services/console-client/src/map/deadReckoning.ts
  - services/console-client/src/map/deadReckoning.test.ts
  - services/console-client/src/map/drawnVehicles.ts
  - services/console-client/src/map/drawnVehicles.test.ts
  - services/console-client/src/map/useBasemapStyle.ts
  - services/console-client/src/map/useBasemapStyle.test.ts
  - services/console-client/src/stream/useVehicleStream.ts
  - services/console-client/src/stream/useVehicleStream.test.ts
  - services/console-client/src/stream/vehicleStore.ts
  - services/console-client/src/stream/vehicleStore.test.ts
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-11-29
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

Scope: the 17 files of plans 01-19, 01-20 and 01-21, read in full. I also read `map/trailPlayhead.ts` (imported by `VehicleMap.tsx`), `01-20-REVIEW.md`, and the disposition rows of `01-21-PLAN.md` / `01-21-SUMMARY.md`, and I queried `libertyStyle.fixture.json` with `jq`. Nothing was run: no test, no `tsc`, no script (running `down_cluster.fish` would stop the user's cluster). Every claim below is read from source or from the fixture; none was reproduced by execution.

Not loaded: `necessity-review.md`. No necessity assessment was made, so there is no `necessity:` key and no necessity finding.

This file replaces the earlier `01-REVIEW.md` (diff base before plan 01-18), as the workflow's `review_path` directs. Its findings stay recorded in `01-REVIEW-DISPOSITION.md`.

The fixes of 01-21 hold on reading: the same-time replacement is joined or broken like any report (`vehicleStore.ts:185-192`), the empty-layers and darkening-failure paths end in a reason, the hook has a `.catch`, and the dead-reckoning arithmetic (heading 0 is north, clamp to 1500 ms, ease weight 1 to 0) is correct. No security problem found: the style JSON reaches only `darkenBasemapStyle` and MapLibre, the failure reason is rendered as a React text node, and the fetch uses default options.

Findings WR-02, WR-03 and IN-01 to IN-03 are carried over from `01-20-REVIEW.md` and `01-REVIEW.md`: `01-21-PLAN.md` and `01-21-SUMMARY.md` leave them undecided ("not on the user's list"), and the code still has them. They are reported because the instruction is to report what is still wrong, not to re-open a decision; if the user has already accepted them, mark them so in the disposition. WR-01 is new.

## Warnings

### WR-01: Layers painted by a sprite pattern are not darkened, so they stay light on the dark basemap

**File:** `services/console-client/src/map/darkBasemap.ts:67-87` (comment at `:35-36` and the doc at `:89-95`), `services/console-client/src/map/darkBasemap.test.ts:172-184`
**Issue:** `darkenLayer` rewrites only properties that end in `-color`. In the recorded liberty style two layers carry no `-color` property at all: `landcover_wetland` has `paint: {fill-antialias, fill-opacity: 0.8, fill-pattern: "wetland_bg_11", fill-translate-anchor}` (minzoom 12) and `road_area_pattern` has `paint: {fill-pattern: "pedestrian_polygon"}`. `fill-pattern` replaces `fill-color` in MapLibre, so both layers draw their sprite unchanged, and the sprite comes from the light liberty sprite sheet. `road_area_pattern` has no minzoom, so pedestrian areas in central Helsinki at the map's zoom 14 are drawn by it. The code comment promises that "a layer added later does not stay light" and the function doc says "every paint colour replaced"; for these two layers neither holds. The test cannot see it: `colourPaints` (`darkBasemap.test.ts:114-120`) only lists `-color` properties, so the case "leaves no fill, line, background or extrusion colour light" passes while light pattern fills remain. How the two sprites read on the dark ground was not seen (I did not render the map), so the visual cost is unverified; the gap in the code and the test is not.
**Fix:** For a `fill` or `line` layer whose paint holds `fill-pattern` or `line-pattern`, drop the pattern and set the matching colour from the rules, so the layer follows the palette:
```ts
const PATTERNS = { "fill-pattern": "fill-color", "line-pattern": "line-color" } as const;
for (const [pattern, colour] of Object.entries(PATTERNS)) {
  if (pattern in darkened) {
    delete darkened[pattern];
    darkened[colour] = darkColour(layer.id, colour);
  }
}
```
Add a case that asserts no `fill-pattern` or `line-pattern` survives in the darkened recording, or that its layers' colour is dark.

### WR-02: One stored report with an Ingest time far ahead empties the store and keeps emptying it (carried: WR-04 of 01-20-REVIEW)

**File:** `services/console-client/src/stream/vehicleStore.ts:253-269` (called from `useVehicleStream.ts:69`)
**Issue:** `newest` is the maximum Ingest time over every held vehicle, and every vehicle more than `trailSeconds` behind it is forgotten. A message whose `ingest_time` parses but lies hours ahead (the schema accepts any `date-time`) becomes `newest` and stays so while that vehicle is held, because the vehicle that holds it is never itself behind. Every tick then forgets every other vehicle, including each one that reports again, until the page is reloaded: the table and the map go empty. The Event time already got a cap (`TRAIL.MAX_EVENT_AHEAD_SECONDS`) for the same class of fault; the Ingest time that drives eviction has none. Likelihood is low (one platform clock stamps every message), the damage is the whole picture.
**Fix:** Bound `newest` by the page's own clock, for example ignore an Ingest time more than `TRAIL.MAX_EVENT_AHEAD_SECONDS * 1000 + this.trailSeconds * 1000` past `this.now()`, or use a high percentile instead of the maximum. Add a case where one vehicle reports an Ingest time a day ahead and the others stay.

### WR-03: `down_cluster.fish` reports a failed `k3d` or `docker` call as "nothing to stop" and exits 0 (carried: second half of IN-17 of 01-REVIEW)

**File:** `scripts/cluster/down_cluster.fish:18-21` and `:29-33`
**Issue:** Two claims are made without being checked, both ending in `exit 0`:
- Line 18: any non-zero status of `k3d cluster list hsl` prints "cluster hsl does not exist, nothing to stop". That includes `k3d` not being on PATH after the `mise exec` hand-off was skipped (the `HSL_DOWN_UNDER_MISE` guard, or no `mise`): `command not found` is status 127, and the script says the cluster does not exist.
- Lines 29-33: the only evidence that the cluster is stopped is the state of the container `k3d-hsl-serverlb`. If that one container is not `running` (stopped by hand, crashed, or `docker inspect` failing because the daemon is unreachable) the script prints "already stopped" and exits 0 without touching the server and agent nodes, which can still be running.
A caller (a task, a test teardown) that trusts exit 0 gets a running cluster.
**Fix:** Tell "k3d answered, no such cluster" from "k3d failed", and decide on the nodes, not on the balancer alone:
```fish
if not command -q k3d
    echo "k3d is not on PATH and mise is unavailable" >&2
    exit 1
end
set -l listed (k3d cluster list hsl --no-headers 2>&1); or begin
    string match -q "*No nodes found*" -- $listed; and echo "cluster hsl does not exist, nothing to stop"; and exit 0
    echo "k3d cluster list failed: $listed" >&2; exit 1
end
```
and call `k3d cluster stop hsl` when any node is running (it is idempotent), reporting "already stopped" only when `k3d cluster list hsl` shows `0/N` servers. The exact `k3d` output text must be read from the pinned version before relying on it.

## Info

### IN-01: A negative `speed_ms` counts as slow and can mark a vehicle stopped (carried: IN-01 of 01-20-REVIEW)

**File:** `services/console-client/src/stream/vehicleStore.ts:110-126`
**Issue:** `speed >= STOPPED.BELOW_SPEED_MS` is false for `-3`, so a negative speed starts a slow spell and after 10 s of Event time marks the vehicle stopped. `reckonedPosition` (`deadReckoning.ts:13-19`) treats the same value as untrusted and holds the dot still, and 01-21 pinned that guard with a case. The two modules disagree about one bad value, and only one side has a test.
**Fix:** Add `speed < 0 ||` to the condition that ends the spell, and a case with `speed_ms: -3` that expects `stopped: false` after a 10 s span.

### IN-02: The stopped spell survives a silence and a trail break (carried: IN-02 of 01-20-REVIEW)

**File:** `services/console-client/src/stream/vehicleStore.ts:110-126`
**Issue:** `slowSinceMs` is cleared only by a fast or missing speed or by eviction. A vehicle that reports 0.2 m/s, is silent for 40 s (the constants cite a 39 s silence that moved 452 m) and reports 0.2 m/s again is stopped on its first report after the gap, although nothing was observed for 10 s. A report that broke the trail (`brokeTrail` in `apply`) does not end the spell either.
**Fix:** In `apply`, delete `slowSinceMs` for a key when `brokeTrail` is true, before `updateStopped` runs; add a case with a 20 s gap between two slow reports.

### IN-03: The style fetch has no timeout and no abort (carried: IN-04 of 01-20-REVIEW)

**File:** `services/console-client/src/map/useBasemapStyle.ts:16` and `:55-81`
**Issue:** `fetch(styleUrl)` takes no `AbortSignal`. A style host that accepts the connection and never answers leaves "Loading the map style" on screen until the browser gives up, with no `role="alert"`; the effect cleanup only sets `current = false`. The new `.catch` never fires for this case, and `AbortError` (a `DOMException`, not a `TypeError`) would be rethrown by `loadBasemapStyle:24` rather than shown.
**Fix:** Pass `signal: AbortSignal.timeout(STYLE_TIMEOUT_MS)` (a named constant), abort on cleanup with an `AbortController`, and make the catch at `:22` name `DOMException` with `name` `TimeoutError` or `AbortError` as a failed load with a reason.

### IN-04: Smaller leftovers in `constants.ts` and the restyle rules (carried: IN-03 and IN-05 of 01-20-REVIEW)

**File:** `services/console-client/src/constants.ts:100-101`, `:46` and `:66`; `services/console-client/src/map/darkBasemap.ts:81-85`
**Issue:** (a) The comment above `FRAME_MS` still says only the playhead is redrawn ("the trails fade smoothly"); `VehicleMap.tsx:73-75` now also recomputes every dot at that rate. (b) `[240, 240, 240]` is written in both `VEHICLE.COLOUR` and `STOPPED.RING_COLOUR`, so tuning one leaves the other behind. (c) The loop rewrites every `-color` property with one hex string, including `icon-color` and `icon-halo-color` (which fall to `LAND`, nearly invisible on an SDF icon) and `heatmap-color` and `color-relief-color` (which take an expression); the recorded style has none of them, so nothing is wrong today, but the comment at `:35-36` claims more than the code does.
**Fix:** Update the `FRAME_MS` comment; define the ring colour from `VEHICLE.COLOUR`; narrow the comment at `darkBasemap.ts:35-36` to what the recording covers, or skip `-color` properties whose value is not a string.

---

_Reviewed: 2026-11-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
