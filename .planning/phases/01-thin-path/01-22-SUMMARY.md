---
phase: 01-thin-path
plan: 22
subsystem: console-client
tags: [deck.gl, react, maplibre, openfreemap, tripslayer, mvtlayer, playwright]

requires:
  - phase: 01-thin-path
    provides: plan 01-21's page (TripsLayer trails, dots, interleaved overlay) and the live spec
provides:
  - the console page as the structure of deck.gl's trips example over Helsinki (DeckGL root, non-interleaved Map child, TripsLayer, MVTLayer buildings, no head marker)
  - OpenFreeMap's dark style as the deployed map_style_url value
  - live checks for the example's view, the building tile requests, no dot shader and the attribution hit test
  - an attribution element above the deck.gl canvas
affects: [01-23, 01-24, 01-25, 01-26, 01-27]

plan_head_before: 814f2526666b5e8770d484b2c60e7df333ef33d1
plan_head_after: 3050d7fadee868deb461de0f16672ff81dd97edf

actuals:
  tokens: 6690   # chars/4 over the realized diff 814f252..3050d7f, lockfile included (19606 + 7154 chars)
  tasks: 2
  commits: 2     # MEASURED: git rev-list --count 814f252..HEAD

tech-stack:
  added: ["@deck.gl/react 9.4.2", "@deck.gl/widgets 9.4.2 (peer)", "preact 10.29.8", "@floating-ui/dom 1.8.0", "@floating-ui/core 1.8.0", "@floating-ui/utils 0.2.12", "@loaders.gl/mvt 4.5.5 (promoted to direct)"]
  patterns: ["layers rebuilt per render from an animation-frame playhead; everything with identity (loaders, load options, material, colours) is a module-level constant"]

key-files:
  created: []
  modified:
    - services/console-client/package.json
    - services/console-client/pnpm-lock.yaml
    - services/console-client/src/map/VehicleMap.tsx
    - services/console-client/src/constants.ts
    - services/console-client/src/styles.css
    - deploy/base/console-server/config.json
    - tests/browser/cluster-smoke.spec.ts

key-decisions:
  - "The attribution is an element above the deck.gl canvas, not MapLibre's AttributionControl: DeckGL forces its Map child to z-index -1, which covers the control's links (departs from Design decision 3)"
  - "shadowEnabled false is passed by spreading a constant, because deck.gl 9.4.2 does not declare it in TripsLayer's prop types"
  - "@deck.gl/extensions 9.4.2 is approved for plan 01-25"

requirements-completed: [SERVE-03, SERVE-10]

duration: 21min
completed: 2026-11-29
status: complete
---

# Phase 01 Plan 22: The example's map over Helsinki Summary

**The console page is now deck.gl's trips example over Helsinki: a DeckGL root over a non-interleaved MapLibre map on OpenFreeMap's dark style, TripsLayer trails with the example's props and no head marker, and MVTLayer buildings from OpenFreeMap's own zoom 14 tiles parsed on the main thread. The cluster serves it and all 11 live tests are green.**

## Performance

- **Duration:** 21 min after the checkpoint answer (14:04:13Z to 14:25:41Z), plus the checkpoint turn before it
- **Tasks:** 2 of 2 (Task 1 was the checkpoint)
- **Files modified:** 7

## The answer to the checkpoint (Task 1)

The user answered "1" on 2026-11-29, after being told `@deck.gl/react` 9.4.2 was published 2026-11-24 and accepting that, with the scan in plan 01-23. By package:

| Package | Answer |
| ------- | ------ |
| `@deck.gl/react` 9.4.2 | approved |
| `@deck.gl/widgets` 9.4.2 (peer), `preact`, `@floating-ui/dom`, `@floating-ui/core`, `@floating-ui/utils` | approved |
| `@loaders.gl/mvt` 4.5.5 promoted to direct | approved |
| `@deck.gl/extensions` 9.4.2 | approved here; plan 01-25 installs it (precondition for that plan: this approval) |
| `@deck.gl/maplibre` removal | approved |

No install command ran before the answer.

## External facts re-checked (step 1, 2026-11-29)

- TileJSON `https://tiles.openfreemap.org/planet`: minzoom 0, maxzoom 14, a `building` vector layer with minzoom 13, maxzoom 14 and fields `colour` String, `hide_3d` Boolean, `render_height` Number, `render_min_height` Number. The two facts the plan named (the layer, and the `render_height` Number and `hide_3d` Boolean fields) hold. One difference, not acted on: the TileJSON's `version` field reads `3.16.0` today, where the plan quoted `20261122_124456_pt` (probably the dated tile path, which I did not re-read); nothing here depends on it.
- Dark style: 47 layers, sources `openmaptiles` (vector, `https://tiles.openfreemap.org/backup_planet`) and `ne2_shaded` (raster), no `pitch`, `zoom` or `center`. Unchanged.
- The TileJSON's attribution markup is OpenFreeMap, (c) OpenMapTiles, Data from OpenStreetMap, with the three links used by the new attribution element.

## What was done

1. **Install (commit `047b4c7`).** `pnpm add --save-exact @deck.gl/react@9.4.2 @loaders.gl/mvt@4.5.5`. Packages added to the lockfile (exactly the expected set, nothing beyond it): `@deck.gl/react@9.4.2`, `@deck.gl/widgets@9.4.2`, `@floating-ui/core@1.8.0`, `@floating-ui/dom@1.8.0`, `@floating-ui/utils@0.2.12`, `preact@10.29.8`, plus the direct entry of `@loaders.gl/mvt@4.5.5`. pnpm reported `Packages: +6`. After it: 137 passed, build exit 0.
2. **Page, value and spec (commit `3050d7f`).** `VehicleMap.tsx` rewritten; `VIEW` and `BUILDINGS` added and `TRAIL.WIDTH_PIXELS` 2, `TRAIL.OPACITY` 0.3 set in `constants.ts`; `config.json` value set to `https://tiles.openfreemap.org/styles/dark`; `@deck.gl/maplibre` removed (`pnpm remove`, then a frozen install); the live spec changed; `styles.css` edited (see below).

## Live checks: red-before and green

The four tests of step 3 were run against the cluster as it was serving (the page of plan 01-21):

| Test | Before (old page) | What it said |
| ---- | ----------------- | ------------ |
| the map opens at the trips example's view | red | `zoom of the first view`: expected 13, received 14 (pitch 45 passed) |
| deck.gl draws the buildings from the tile origin | red | `page.waitForResponse` timed out after 30 s, on both the TileJSON and the tile |
| the trips layer is compiled in the page | red | `a shader of the dot layer was compiled`: expected false, received true |
| the attribution links are not covered by the map canvas | green, no red-before on the old page | |

The attribution test then went red on the new page (see the deviation below): the element at the link's centre was `div#view-default-view`. It was green after the fix. The unchanged test "the trails run without a console error, page error or policy violation" has no red-before, since the old page never asked for a worker; its flip is plan 01-23.

After the rebuild the four tests were rerun and the whole live spec was run once: **11 passed (3.2 min), no retries needed**. The pod's log held no line containing "error". `curl /config.json` showed the dark style URL.

Per the project's Test tasks rule, no one-line production flip was made in this plan. The red evidence for three tests is a red run against the previous page, and the fourth went red on the DeckGL page before the attribution fix. The check that no worker script is refused still needs its flip (plan 01-23). The attribution hit test already has red evidence; plan 01-23's flip for it needs a new target, see Handoff.

## Agent's reading of the screenshots (an agent's, not the user's look)

`map-after-30s.png` and `map-and-table.png` in `tests/browser/test-results/` show: a dark basemap, a tilted view (streets and labels foreshortened), orange trails drawn along streets, and the attribution strip at the bottom right. **I could not make out grey extruded buildings**: the area reads flat and dark. The building tile requests return 200 (the test shows that), so tiles are fetched, but that no building is drawn is not ruled out and nothing asserts that one is. The example's lighting is plan 01-25. This is a rendering sanity check, not UAT.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The attribution links were covered by the deck.gl canvas**
- **Found during:** Task 2, step 7 (the new hit test went red against the rebuilt page)
- **Issue:** `@deck.gl/react`'s `evaluate-children.js` forces the `Map` child to `position: absolute; z-index: -1`, so MapLibre's `AttributionControl`, inside the map, is drawn but sits under the canvas and the view div; its links cannot be clicked. A probe listed `div#view-default-view` then `canvas#deckgl-overlay` above `.maplibregl-map` (z-index -1). ADR 0011 requires the attribution to be shown.
- **Fix:** the Map no longer carries `AttributionControl`; a small `Attribution` element in `VehicleMap.tsx`, positioned above the canvas by `.map-attribution` in `styles.css` (z-index 1), shows the same expanded text and links. The live spec's selectors for the attribution tests changed from `.maplibregl-ctrl-attrib` to `.map-attribution`, and the `not.toHaveClass(/maplibregl-compact/)` line was dropped, since there is no compact mode now.
- **Consequence:** the attribution text is a constant in the component and no longer follows the style's own source attribution. A change of provider is a change of this text as well as of the config value (the same exit cost as the buildings' TileJSON constant, Design decision 1). This departs from Design decision 3 ("the control stays as it is"); plan 01-27 should record it in ADR 0011.
- **Files modified:** `services/console-client/src/map/VehicleMap.tsx`, `services/console-client/src/styles.css`, `tests/browser/cluster-smoke.spec.ts`
- **Commit:** `3050d7f`

**2. [Rule 3 - Blocking] `shadowEnabled` is not a declared TripsLayer prop in 9.4.2**
- **Found during:** Task 2, step 4 (`tsc`: TS2353)
- **Issue:** the example sets `shadowEnabled: false`; deck.gl 9.4.2 reads it in its shadow pass (`layer.props.shadowEnabled !== false`) but does not declare it in the layer's prop types.
- **Fix:** the value is kept by spreading a module constant `NO_SHADOW = { shadowEnabled: false }`, with a comment; no cast, `any` or suppression comment.
- **Commit:** `3050d7f`

**3. [Plan step allowed] `styles.css` edited.** `.map-region` got `position: relative`: DeckGL's wrapper is `position: absolute; inset 0` and otherwise sizes to the nearest positioned ancestor (read in `node_modules/@deck.gl/react/dist/utils/extract-styles.js`). The `.map-attribution` rule from deviation 1 is also in this file.

## Known stubs

None.

## Threat Flags

None beyond the plan's register. The attribution links are `target="_blank"` with `rel="noreferrer"`.

## Not run, not shown

- **No gate was run in this plan.** `gate.fish --fast` and `gate.fish --scan` are plan 01-23, so the new packages (`@deck.gl/react` published 2026-11-24, `@deck.gl/widgets`, `preact`, `@floating-ui/*`) are unscanned until plan 01-23 reports.
- Not run: the flips (plan 01-23), `gate.fish --full`, `/review-tests`, `/rushmore review`, the user's look, the frame rate, the cost of the first view's tile load (about four times the tile count of a zoom 13 basemap, not measured).
- The old `src/map` files, `STOPPED`, `MOTION`, `VEHICLE`, `BASEMAP` and `FRAME_MS` remain until plan 01-26. The old UI-SPEC items (the stream error, table overflow, no WebGL2 behaviour of the DeckGL root, a failed style or tile in MapLibre) remain unresolved assumptions.
- **UAT items 1 and 8 are not claimed**; they stay open for the user's second look.

## Handoff to plan 01-23

- Its flip (ii) adds `pointer-events: none` to `.maplibregl-ctrl-attrib`, a selector that no longer exists on the page. Retarget it to `.map-attribution` (for example `pointer-events: none` or a negative `z-index` on it) and expect the hit test to report the canvas or the DeckGL view div at the link's centre.
- Its baseline step expects both tests green on the cluster as it serves now: they are (the rebuilt cluster serves commit `3050d7f`'s build).
- The cluster serves this plan's committed tree: console-client image `console-client:dev` imported into k3d, console-server rolled once after the last image build.

## Self-Check: PASSED

The seven modified files and this SUMMARY exist; commits `047b4c7` and `3050d7f` are ancestors of HEAD; `git rev-list --count` from the ledger base to HEAD is 2, matching `commits: 2`.
