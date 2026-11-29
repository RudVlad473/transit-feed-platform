---
phase: 01-thin-path
reviewed: 2026-11-29T00:00:00Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - deploy/base/console-server/config.json
  - services/console-client/package.json
  - services/console-client/src/config/loadClientConfig.test.ts
  - services/console-client/src/constants.ts
  - services/console-client/src/equirectangular.ts
  - services/console-client/src/equirectangular.test.ts
  - services/console-client/src/map/VehicleMap.tsx
  - services/console-client/src/map/buildingFeature.ts
  - services/console-client/src/map/buildingFeature.test.ts
  - services/console-client/src/map/trailColour.ts
  - services/console-client/src/map/trailColour.test.ts
  - services/console-client/src/map/trailPlayhead.ts
  - services/console-client/src/map/trailPlayhead.test.ts
  - services/console-client/src/stream/useVehicleStream.ts
  - services/console-client/src/stream/useVehicleStream.test.ts
  - services/console-client/src/stream/vehicleStore.ts
  - services/console-client/src/stream/vehicleStore.test.ts
  - services/console-client/src/styles.css
  - tests/browser/cluster-smoke.spec.ts
findings:
  critical: 0
  warning: 6
  info: 3
  total: 9
  necessity: 1
status: issues_found
---

# Phase 01: Code Review Report (gap-closure plans 01-22 to 01-27)

**Reviewed:** 2026-11-29
**Depth:** standard
**Files Reviewed:** 19

## Summary

Scope: the 19 listed files, changes since 42bd053. I read each file in full. I also read `SecurityHeadersFilter.java`, `deploy/base/console-server/deployment.yaml`, `App.tsx`, the UAT gaps G-01-1 and G-01-8, and, in `node_modules`, deck.gl 9.4.2's `MVTLayer.getTileData`, `TripsLayer`'s prop types and deck.gl's `validateProps`. I did not run the unit tests, the type check or the Playwright suite. Everything below comes from reading the code. The playhead jitter in WR-03 and the freeze in WR-02 are inferred from the code and not observed in a browser.

The copy of the trips example is in place as intended: DeckGL is the root, the Map is non-interleaved, and the TripsLayer, lit MVTLayer buildings, mode colours and 3 s playhead are all present. The head markers, dead reckoning and darkening are gone. I found no security defect and no crash on the intended path. The `loadOptions` merge into `MVTLayer.getTileData` keeps `mvt.layers` and `core.worker`, because deck.gl spreads `loadOptions.mvt` and `loadOptions.core`. The loaders.gl versions line up at 4.5.5.

The problems are in how the playhead relates to the data (WR-02, WR-03, WR-04, WR-05), one carried finding (WR-01) and one config coupling (WR-06).

Carried from the previous review:
- WR-02 (evictSilent with a far-future Ingest time) is still present, as WR-01 below.
- WR-01 (darkBasemap) is moot, because the file was deleted.
- WR-03 (`down_cluster.fish`) is outside this scope and carried only; I did not re-check it.

Known and deferred, not re-reported: the libzstd1 CVE in the ingest base image, and the ingest producer that does not reconnect after a broker restart.

## Warnings

### WR-01: evictSilent lets one far-future Ingest time evict every other vehicle (carried from the previous review's WR-02)

**File:** `services/console-client/src/stream/vehicleStore.ts:183-199`
**Issue:** `newest` is the maximum Ingest time over all held vehicles. A single message whose `ingest_time` parses but lies far ahead (a corrupt value, or a platform clock step) makes `newest - ms > trailSeconds * 1000` true for every other vehicle. The next tick forgets all of them, and the far-future vehicle stays in the table until some later message goes further ahead. The NaN guard covers unparseable times but not an implausible one. No test covers it. `ingest_time` is the platform's clock, so this needs bad data or a clock fault, which is why it is a warning and not a blocker.
**Fix:** Measure silence against something a lone value cannot move, for example the browser's own clock for the reference only when it is far past the stream's maximum, or ignore Ingest times more than a bound ahead of the median. A smaller change is to compute `newest` as a high percentile of the finite times instead of the maximum. Add a test with one vehicle at `ingest_time: "2099-01-01T00:00:00Z"` that expects the others to survive.

### WR-02: The playhead delay (3 s) is smaller than the Event-time lead the store allows (5 s), so one fast-clock vehicle can freeze the others

**File:** `services/console-client/src/constants.ts:78-80` and `:114`, with `services/console-client/src/stream/vehicleStore.ts:98` and `services/console-client/src/map/trailPlayhead.ts:18-22`
**Issue:** The playhead is the newest event time of any vehicle, minus `PLAYHEAD.DELAY_SECONDS` (3). The cap that is meant to stop one vehicle moving the shared playhead is `MAX_EVENT_AHEAD_SECONDS` (5). A vehicle whose clock is 4 to 5 s ahead of the platform's Ingest time sets `newestSeconds` that far ahead, and the playhead lands 1 to 2 s ahead of the newest real report of every vehicle that is on time. TripsLayer then holds those vehicles at their last report until their next report catches up, and they step forward instead of gliding. That is the symptom G-01-8 set out to remove. The 5 s value rests on three 400-message windows whose largest lead was 434 ms (`constants.ts:111-113`); nothing shows that a lead between 3 and 5 s cannot occur.
**Fix:** Keep the cap below the delay, so a capped vehicle can never push the playhead past an on-time report. For example `MAX_EVENT_AHEAD_SECONDS: 1`, which is still more than twice the largest lead seen. Alternatively derive the playhead from a robust statistic, such as a high percentile of the vehicles' newest event seconds, and not from the maximum. Pin the relation with a test that applies a report with a 4 s lead and checks that `newestEventSeconds() - PLAYHEAD.DELAY_SECONDS` does not pass the newest on-time report.

### WR-03: The playhead can move backwards at each snapshot

**File:** `services/console-client/src/map/trailPlayhead.ts:18-22`, `services/console-client/src/stream/useVehicleStream.ts:57-68`
**Issue:** Between snapshots the playhead is `newest - 3 + (now - takenAtMs)`, which advances one second per second. At the next snapshot it is reset to `newest' - 3`. The two agree only if `newest' - newest` equals the wall time between the two ticks. `newest` is the maximum event time over all vehicles, so its step is irregular (it only grows when the single newest report grows), and the tick interval is irregular as well (`setInterval` drifts, a background tab throttles it, and a tick only publishes when something changed). Whenever `newest' - newest` is less than the elapsed wall time, the playhead jumps back, and every vehicle's head moves back along its trail for a frame. Before this change the same snapshot-reset design was visible; the new 3 s delay does not remove it, because the delay is a constant offset and not a smoother. The unit test `does not run backwards when the clock reads earlier than the snapshot` only covers a negative `nowMs - takenAtMs`.
**Fix:** Make the playhead monotonic where it is consumed. Keep the last drawn value in a ref in `VehicleMap` and use `Math.max(previous, trailPlayhead(live, now))`, with a bounded catch-up when the target is far ahead. Add a test that drives two snapshots with a smaller step than the wall time and expects a non-decreasing sequence.

### WR-04: The playhead is negative for the first seconds of a session, outside TripsLayer's declared `currentTime` range

**File:** `services/console-client/src/map/trailPlayhead.ts:18-22`, `services/console-client/src/map/VehicleMap.tsx:120`
**Issue:** The first report fixes the timeline origin at 0 (`vehicleStore.ts:105-106`), so `newestEventSeconds` is 0 or a few seconds, and the playhead `newest - 3 + elapsed` is negative until about 3 s of event time have passed. TripsLayer declares `currentTime: {type: 'number', min: 0}`. deck.gl's `validateProps` throws `Invalid prop currentTime: -3` when its debug mode is on (`layer-manager.ts:321`), and `_handleError` records it for the layer. A production bundle does not run the check, so this shows only in `vite dev` or with deck.gl's log level raised, where it would also break the first frames. A negative timestamp is also possible in the store (the existing test with `[-4, 1]`).
**Fix:** Clamp at the point of use: `return Math.max(0, ...)` in `trailPlayhead`. Alternatively start the timeline at an offset past the delay, for example `seconds = (placedMs - firstEventMs) / 1000 + PLAYHEAD.DELAY_SECONDS`, so no point and no playhead can be negative. Update `trailPlayhead.test.ts` (the `null` case is already 0) and add a case for a snapshot at `newestEventSeconds: 1`.

### WR-05: A stalled stream empties the map while the table keeps its picture, against what the store documents

**File:** `services/console-client/src/map/trailPlayhead.ts:18-22`, `services/console-client/src/stream/vehicleStore.ts:176-182`
**Issue:** `evictSilent` documents that a dead stream "evicts nothing and keeps its last picture". The table does keep it, because the snapshot is only republished when something changed. The map does not: the playhead keeps advancing on the wall clock from the last snapshot. TripsLayer fades a trail by `1 - (currentTime - t) / trailLength`, so with no new reports every trail dims over 180 s and is gone after that, while the table still lists every vehicle. The `trailPlayhead` doc comment says a silent vehicle "stays at its last report", which holds only for the head position and not for visibility.
**Fix:** Decide the intended behaviour and make both agree. To keep the last picture, cap the carry-forward: `Math.min(Math.max(0, nowMs - snapshot.takenAtMs) / 1000, MAX_CARRY_SECONDS)` with a bound of a few ticks, and add a test for a snapshot older than the bound. Otherwise correct the `evictSilent` comment and show a stale-stream notice.

### WR-06: The buildings' TileJSON origin is hard-coded and has no tie to the configured style origin or the CSP origin

**File:** `services/console-client/src/constants.ts:20`, `deploy/base/console-server/deployment.yaml:71-74`, `tests/browser/cluster-smoke.spec.ts:204-221`
**Issue:** The basemap comes from `map_style_url` in `config.json`, but `BUILDINGS.TILEJSON_URL` is a literal `https://tiles.openfreemap.org/planet`. The deployment comment says `PLATFORM_CSP_EXTRA_ORIGINS` is "the origin of the map style URL in config.json". If an operator moves `map_style_url` to another provider and updates that CSP value as the comment instructs, the buildings request is refused by `connect-src`, and the page shows no buildings and no error. `loadClientConfig` and the page never learn of it. The browser test builds its expected origin from the config (`mapOrigin`), so it would assert the TileJSON at the new origin and fail with a message that does not point at the cause. ADR 0011 records the two addresses as a decision, but the deployment comment and the config contract still describe one.
**Fix:** Either put the buildings' TileJSON URL in `config.json` (`building_tilejson_url`), validated by `loadClientConfig` like `map_style_url`, and list both origins in the CSP; or correct the `deployment.yaml` comment to say the value must also cover `tiles.openfreemap.org` for the buildings, and add a line in the Constitution next to the CSP entry.

## Info

### IN-01: Generality without instantiation, the transparent ground layer and `shadowEnabled: false` draw and guard nothing

**File:** `services/console-client/src/map/VehicleMap.tsx:39-42`, `:83-97`, `:102-108`, `:121`, `services/console-client/src/constants.ts:58-67`
**Category:** necessity
**Issue:** The `ground` PolygonLayer is filled `[0, 0, 0, 0]` and, per the constants comment, "draws nothing visible". The comment says the example keeps it for its shadow effects. The page's `LightingEffect` has only an `AmbientLight` and a `PointLight` (`VehicleMap.tsx:66-80`), and no `DirectionalLight`, which is deck.gl's shadow-casting light. So no shadow pass exists for the layer to catch, and `NO_SHADOW` switches off a shadow that is never enabled. Both are copies of the example that serve a feature this page does not have. This rests on my reading of how deck.gl 9 enables shadows (directional lights only), which I did not confirm in the library source, so it is Info and not a warning. The user asked for a copy of the example, which is a reason to keep it; this only records that it has no effect.
**Fix:** Keep it only if you want the copy exact; otherwise delete the layer, `GROUND`, `GROUND_POLYGONS`, `groundPolygon`, `NO_SHADOW` and the matching ADR text. If kept, say in the comment that it has no effect without a shadow-casting light.

### IN-02: A parsed message is cast without checking that it is an object

**File:** `services/console-client/src/stream/useVehicleStream.ts:42-53`
**Issue:** `JSON.parse(data) as VehiclePositionEvent` is trusted, and the comment says console-server validates. A well-formed non-object (`null`, `42`) parses without a `SyntaxError`, then `vehicleKey(message)` throws a `TypeError` inside the event listener. It becomes an uncaught page error on every such event, which the smoke test's `pageerror` assertion would report. A message that lacks `longitude` or `latitude` would put `undefined` into the path and give NaN positions to deck.gl. The server is the same origin and validates, so I rate it Info.
**Fix:** After the parse, `if (typeof message !== "object" || message === null) { console.warn(...); return; }`. Checking that `latitude` and `longitude` are finite numbers belongs in the same place.

### IN-03: `apply` lets a report with an unparseable event time replace a valid held report

**File:** `services/console-client/src/stream/vehicleStore.ts:56-64`
**Issue:** The stale check is `Date.parse(message.event_time) < Date.parse(held.event_time)`. With a NaN on either side it is false, so the message is stored as the vehicle's latest. The table row then carries the bad event time, and every later report is accepted regardless of order, because comparing against NaN is always false. `extendTrail` does skip such a report, and a test pins that. The test `still shows a vehicle whose report has an unparseable event time` pins the table behaviour for a first report only, not for a replacement of a valid one.
**Fix:** Treat a NaN message time as not newer: `if (held !== undefined && !(Date.parse(message.event_time) >= Date.parse(held.event_time))) return;`, and decide in a test what a first report with a NaN time shows.

---

_Reviewed: 2026-11-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
