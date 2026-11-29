---
phase: 01-thin-path
plan: 20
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
  - services/console-client/src/stream/useVehicleStream.ts
  - services/console-client/src/stream/useVehicleStream.test.ts
  - services/console-client/src/stream/vehicleStore.ts
  - services/console-client/src/stream/vehicleStore.test.ts
  - services/console-client/src/map/libertyStyle.fixture.json
findings:
  critical: 0
  warning: 4
  info: 6
  total: 10
  necessity: 0
status: issues_found
---

# Phase 01 Plan 20: Code Review Report

**Reviewed:** 2026-11-29
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

Read in full: every file in the list except the fixture. `libertyStyle.fixture.json` was skimmed only (its head, its size of 43,318 bytes, its 111 layers, and `jq` counts of its colour properties and pattern layers). I also read `node_modules/@deck.gl/maplibre/dist/overlay.js` to check the `setProps` path, and `contracts/vehicle-position-event.schema.json` for the bounds of `speed_ms`, `heading_degrees` and the two times.

Run, read-only: `pnpm run test` (9 files, 121 passed, matching the SUMMARY), `tsc --noEmit` (exit 0), and `semgrep --version` (1.176.0, no scan run). Ripgrep over `src/` for suppression comments, `any`, `innerHTML`, `dangerouslySetInnerHTML` and `eval(` found only the `/* eslint-disable */` header of the generated `contracts/vehicle-position-event.d.ts`, which this plan did not touch. The plan's prohibitions hold: `git diff 7cec86c HEAD` over console-server, contracts, deploy, tests/browser and the package files is empty; `fetch(` appears twice outside tests; neither `transitions` nor `@deck.gl/mapbox` appears in `src/`; `AttributionControl compact={false}` is intact.

The dead-reckoning arithmetic checks out: heading 0 gives cosine to the north part and sine to the east part, which is what `moveByMetres(from, north, east)` takes; the ease starts at the previous track's drawn position at the arrival instant (`weight` 1) and ends on the new track (`weight` 0); the clamp is `[0, 1500]`. The frame loop cleans up correctly: the cleanup cancels the most recent `requestAnimationFrame` id, and `MapLibreOverlay.setProps` after `onRemove` is a no-op because `_map` and `_deck` are `undefined` (`overlay.js` lines 130-145 and 168-181). The `live` the loop closes over is stale only for `vehicles`, `trails` and the playhead, all of which are meant to change once a second; `live.motion` is the store's live map. No security problem found in the style path: the fetched JSON reaches only `darkenBasemapStyle` and MapLibre, the failure reason is rendered as a React text node, and the URL is the configured `https` value, so the CSP is unchanged.

Not re-reported: the second half of IN-17 of `01-REVIEW.md` (`down_cluster.fish` reports a failed `k3d cluster list` as "does not exist", line 18); this plan's change quotes the substitution, which was the first half. I read that change (lines 23-33) and it is correct in fish (an empty substitution is zero arguments, so `test` was one argument short); I did not run the script, because it would stop the user's running cluster.

Not verified: how the map renders, the look, the smoothness, the `setProps` seam in a real browser, MapLibre's reaction to an invalid style, and the SUMMARY's red-and-green flips (a read-only review cannot flip production lines). Semgrep was not run as a scan.

The IDs below start at 01 in this file. They collide with the IDs in `01-REVIEW-DISPOSITION.md` (which belong to `01-REVIEW.md`), so namespace them if they are merged into that file.

## Warnings

### WR-01: `parseBasemapStyle` accepts a style with no layers or with non-object layers, so there is no `role="alert"`

**File:** `services/console-client/src/map/darkBasemap.ts:15-24`
**Issue:** The plan's second truth ("a style that cannot be fetched or has no layers replaces the map with a role=alert message") and the review brief ("a failed or empty style must show a role=alert message") are met only for a `layers` that is not an array. `layers: []` passes `Array.isArray`, goes through `darkenBasemapStyle` unchanged (`{ ...style, layers: [] }`) and reaches MapLibre, which draws a blank map; the page shows no message. Entries of `layers` are not checked either (see WR-02). The rejection reason `"map style has no layers array"` is also worded for the one case it checks, and no case pins the empty array.
**Fix:**
```ts
const layers = (value as Record<string, unknown>)["layers"];
if (!Array.isArray(layers) || layers.length === 0) {
  return { ok: false, reason: "map style has no layers" };
}
if (!layers.every((layer) => typeof layer === "object" && layer !== null)) {
  return { ok: false, reason: "map style has a layer that is not an object" };
}
```
and add a case for `{ version: 8, layers: [] }` in `darkBasemap.test.ts`.

### WR-02: A malformed layer makes `darkenBasemapStyle` throw outside the try, and the page stays on "Loading the map style" for good

**File:** `services/console-client/src/map/useBasemapStyle.ts:22-23` and `:40-48`; `services/console-client/src/map/darkBasemap.ts:64`
**Issue:** `loadBasemapStyle` documents "Never rejects", but `darkenBasemapStyle(parsed.style)` runs after the `try`. With `layers: [null]`, `darkenLayer` evaluates `(layer as ...).paint` on `null` and throws a `TypeError`; `parseBasemapStyle` accepted that style (WR-01). The promise rejects, the hook has no `.catch` (`void loadBasemapStyle(...).then(...)`), so the state never leaves `LOADING`: the user sees "Loading the map style" indefinitely, plus an unhandled rejection, and never the `role="alert"` message the plan requires for a failed style. The same dead end follows from the `throw error` at line 20 for any error that is not a `TypeError` or `SyntaxError`, which the Constitution wants rethrown but which the hook then cannot show.
**Fix:** Validate the layers in `parseBasemapStyle` (WR-01), and have the hook turn a rejection into the failed state while keeping the rethrow visible:
```ts
void loadBasemapStyle(styleUrl)
  .then((result) => { /* as now */ })
  .catch((error: unknown) => {
    if (current) {
      setState({ status: STYLE_STATUS.FAILED, reason: error instanceof Error ? error.message : String(error) });
    }
    throw error;
  });
```
No test exists for any of this; a `loadBasemapStyle` case on a style with a `null` layer would need no mock if it called `parseBasemapStyle` plus `darkenBasemapStyle` directly.

### WR-03: A report with the same event time replaces the last point but keeps that point's join flag

**File:** `services/console-client/src/stream/vehicleStore.ts:156-159`
**Issue:** When `trail.eventSeconds.at(-1) === seconds` the code overwrites the last point's position and returns `false` before the join test at lines 160-170 runs. The replaced point keeps the `joinedToPrevious` value computed for the report it replaced, and `apply` treats the report as not breaking (`brokeTrail` false), so the new fix keeps its heading and speed and has a previous fix. Two consequences: a replacement that implies more than 60 m/s from the point before is drawn as a chord in the trail and the dot is extrapolated from it (decision A violated for that report); and a replacement that fixes an earlier break leaves the trail broken. This is the common path, not an edge: the stream carries 1.39 reports per vehicle per second and the Event time of an HFP report is a whole-second `tst`, so a fraction of reports share the last point's second. The existing case "replaces the last point when a report has the same event time" moves the point 0.0001 degree and asserts only the path, so it cannot see this. (Read from source; not run, because a probing test cannot be added in a read-only review.)
**Fix:** Recompute the flag for the replaced point against the point before it, and report a break from that:
```ts
if (trail.eventSeconds.at(-1) === seconds) {
  const index = trail.path.length - 1;
  trail.path[index] = point;
  const before = trail.path[index - 1];
  const beforeSeconds = trail.eventSeconds[index - 1];
  if (before === undefined || beforeSeconds === undefined) return false;
  const elapsed = seconds - beforeSeconds;
  const joined = elapsed > 0 && elapsed <= TRAIL.MAX_GAP_SECONDS
    && metresBetween(before, point) <= TRAIL.MAX_SPEED_MS * elapsed;
  trail.joinedToPrevious[index] = joined;
  return !joined;
}
```
Factor the join test into one private method both paths call, and add two cases (a same-second replacement that jumps 1 km breaks the trail and holds the fix; one that comes back inside the limit rejoins).

### WR-04: One report with an Ingest time far ahead empties the store, and keeps emptying it

**File:** `services/console-client/src/stream/vehicleStore.ts:229-245` (called from `useVehicleStream.ts:69`)
**Issue:** `newest` is the maximum Ingest time over every held vehicle, and every vehicle more than `trailSeconds` behind it is forgotten. A single stored message whose `ingest_time` parses but is hours or years ahead (the schema allows any `date-time`, `contracts/vehicle-position-event.schema.json`) becomes `newest` and stays so for as long as that vehicle is held: it is never itself evicted, so every tick removes every other vehicle, including each one that reports again, until the page is reloaded. The table and the map go empty. The plan trusts Ingest time as the platform's clock, and one clock does stamp all messages, so the trigger needs a platform bug or a bad record, which I judge unlikely; but the same class of failure (one vehicle's time ahead of the rest) was already worth a cap on the Event time (`TRAIL.MAX_EVENT_AHEAD_SECONDS`, `WR-14` of `01-REVIEW.md`), and here the damage is the whole picture, not the trails.
**Fix:** Bound `newest` by something the page already has, for example ignore an Ingest time more than `TRAIL.MAX_EVENT_AHEAD_SECONDS` plus the window past the browser's `this.now()`, or take a robust statistic (the 99th percentile) instead of the maximum. Add a case where one vehicle reports an Ingest time a day ahead and the others stay.

## Info

### IN-01: A negative `speed_ms` counts as slow and can mark a vehicle stopped

**File:** `services/console-client/src/stream/vehicleStore.ts:107-123`
**Issue:** The schema bounds `heading_degrees` but not `speed_ms` (it is `number | null`). The test `speed >= STOPPED.BELOW_SPEED_MS` is false for `-3`, so a negative speed starts a slow spell and, after 10 s of Event time, marks the vehicle stopped, while `reckonedPosition` holds a speed of 0 or below still on the grounds that the value is not to be trusted (`deadReckoning.ts:17`). The two treat the same bad value in opposite ways, and the plan's own sentence for the stopped rule names only null and absent speeds.
**Fix:** Treat a speed below 0 like a missing one: add `speed < 0 ||` to the condition that ends the spell, and add a case with `speed_ms: -3`.

### IN-02: The stopped spell survives a silence or a trail break, and runs on the vehicle's own clock

**File:** `services/console-client/src/stream/vehicleStore.ts:107-123`
**Issue:** `slowSinceMs` is cleared only by a fast or missing speed or by eviction. A vehicle that reports 0.2 m/s, goes silent for 40 s (the sample the constants cite had one, which also moved 452 m) and reports 0.2 m/s again is marked stopped by its first report after the gap, although nothing was observed for 10 s. The spell is also unaffected by a report that broke the trail (a gap over 10 s or a move over 60 m/s). The spell is measured on the uncapped Event time, so a clock that jumps ahead by 10 s ends it at once. None of this contradicts the plan's wording ("10 s of Event time"); it is a place where the flag can show a state nobody saw.
**Fix:** If it matters on the second look, clear `slowSinceMs` for a report that broke the trail (the `brokeTrail` value is already in `apply`) and say in the doc comment that the spell is by Event time only.

### IN-03: `darkenBasemapStyle` replaces every `*-color` with one hex string, which a style may not accept for some properties

**File:** `services/console-client/src/map/darkBasemap.ts:76-81` and the comment at lines 31-32
**Issue:** The comment says any other style still goes dark through the property rules. The loop rewrites every paint property ending in `-color`, including ones whose value must be an expression (`heatmap-color`, `color-relief-color` in the MapLibre style spec), and `icon-color` and `icon-halo-color` fall through to `LAND` and stop being visible on SDF icons. The recorded liberty style has none of these (its colour properties are `background-color`, `fill-color`, `fill-extrusion-color`, `fill-outline-color`, `line-color`, `text-color`, `text-halo-color`), so nothing is wrong today. I could not verify what MapLibre does with a hex string for `heatmap-color`; the claim in the comment is stronger than the code.
**Fix:** Narrow the comment to what is tested (the liberty style, and styles that use the listed properties), or skip the properties whose value is not a string.

### IN-04: The style fetch has no timeout and no abort

**File:** `services/console-client/src/map/useBasemapStyle.ts:11` and `:38-52`
**Issue:** `fetch(styleUrl)` runs with no `AbortSignal`. A style host that accepts the connection and never answers leaves "Loading the map style" on screen until the browser gives up, with no `role="alert"`; the effect cleanup sets `current = false` but does not cancel the request. Before this plan MapLibre owned that request and the page showed a blank map; now the page owns it and shows a status line that never resolves.
**Fix:** Pass `AbortSignal.timeout(...)` (a named constant) and abort on cleanup; treat the resulting `TimeoutError` or `AbortError` as a failed load with a reason. The catch must then name those classes, as the Constitution asks.

### IN-05: Stale comment on `FRAME_MS`, and one colour written twice

**File:** `services/console-client/src/constants.ts:100-101`, `:46` and `:66`
**Issue:** The comment above `FRAME_MS` still says "Redraw the playhead about 30 times a second; the trails fade smoothly", but the frame loop in `VehicleMap.tsx` now also recomputes every dot at that rate. `[240, 240, 240]` is written in `VEHICLE.COLOUR` and again in `STOPPED.RING_COLOUR`; tuning the dot after the second look can leave the ring behind (EP-10: a shared tunable has one home). `TRAIL.MAX_SPEED_MS` is read by `deadReckoning.ts` as the dot's speed ceiling, so a tunable of the dot's motion sits in the trail group (documented in its comment, so a judgment call).
**Fix:** Update the `FRAME_MS` comment; define the ring colour as `VEHICLE.COLOUR` or give both one named constant.

### IN-06: `MOVING_NORTH` in `drawnVehicles.test.ts` is marked `stopped: true`

**File:** `services/console-client/src/map/drawnVehicles.test.ts:19-29`
**Issue:** The fixture is named for a vehicle moving north at 11.1195 m/s but carries `stopped: true`, so that a pass-through of the flag cannot be mistaken for a default. The values are right and the literals are the test's own (X-02 holds), but the name contradicts the data, and the one case that asserts the flag reads as if a moving vehicle were stopped.
**Fix:** Rename the constant (for example `NORTHBOUND_FLAGGED_STOPPED`) or take the motion from a small builder that sets the flag per case.

---

_Reviewed: 2026-11-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
