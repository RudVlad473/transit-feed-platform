---
created: 2026-11-30T20:55:37.793Z
title: Add a map detail level control with the lowest as default
area: ui
severity: minor
files:
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - services/console-client/src/pages/live-vehicles/config/basemap.ts
  - services/console-client/src/pages/live-vehicles/config/buildings.ts
  - docs/engineering-practices/PERFORMANCE.md
---

## Problem

The user's idea (2026-11-30): let the person using the console choose how much map detail is drawn, as a
dropdown or a slider with a few levels (the user called them "V strata", v1, v2, v3), and start on the lowest.
Reason: the basemap and the 3D buildings cost frames, and the console must run on the slowest machines (see the
todo "Test and optimize the console on devices with no GPU"); a higher level gives back what the performance
work removed, for whoever has the hardware for it.

Today there is one fixed look, the "V4" decision in `PERFORMANCE.md`: the basemap is drawn without its 15
`symbol` layers (no labels, `BASEMAP.DROPPED_LAYER_TYPES`), and the 3D buildings are hidden below zoom 14. The
frame-time findings that a level list can be built from are in `PERFORMANCE.md` ("The deep zoom cycle"): full
style 47 layers 66 and 69 frames over 33 ms; V4 (no labels) 32 layers 45 and 45; V5 (background, water, roads and
rails only, no labels, no land fills) 17 layers 35 and 39; a bare map 1 layer 11 and 9. The earlier V1 and V2
variants did not help, so they are not candidates for a level.

## Solution

TBD. Decide the levels first, then the control. Hints, none verified:

1. Which levels? A first candidate list from the measured variants, lowest first: bare map or V5 (roads, water,
   trails, no labels); V4 (today's look, land fills added); full style (labels back). The 3D buildings and the
   "keep the 3D buildings visible at every zoom" todo could be one more axis, or part of the top level.
2. The lowest level is the default, so the first paint on a weak machine needs no setting. Whether the choice is
   remembered between visits (local storage) is open.
3. The basemap is trimmed in one place (`BASEMAP.DROPPED_LAYER_TYPES` and the style trimming in
   `lib/trim-style.ts`), so a level can be a different set of dropped layers applied when the style loads or
   changes; check whether MapLibre can change the visible layers without reloading the style, and whether the
   change causes a frame hitch.
4. A dropdown with named levels is the smallest control and fits a few discrete steps; a slider suggests a
   continuous range, which these levels are not.
5. Measure each level before listing it: `DEEP_ONLY=1` and `DEEP_REPEAT=3` in
   `tests/browser/perf/frame-baseline.mjs`, headed, twice, and put the numbers in `PERFORMANCE.md`.
