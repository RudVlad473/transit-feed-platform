---
created: 2026-11-30T14:52:37.000Z
title: Keep the 3D buildings visible at every zoom
area: ui
severity: cosmetic
files:
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - services/console-client/src/pages/live-vehicles/lib/create-buildings-layer.ts
  - services/console-client/src/pages/live-vehicles/config/buildings.ts
  - docs/engineering-practices/PERFORMANCE.md
---

## Problem

The user's request (2026-11-30), as a cosmetic idea for later: the 3D buildings should never go away, whatever
the zoom. Today the map is flat below zoom 14. The building layer is hidden with `visible: false` below
`BUILDINGS.VISIBLE_FROM_ZOOM` (14), and its tiles are only asked for from about zoom 12.5, because deck.gl's
`MVTLayer` reads zoom 14 tiles there (`BUILDINGS.MIN_ZOOM` 14, `ZOOM_OFFSET` 1): the building heights exist only
in zoom 14 tiles, and the zoom 13 tile holds one merged polygon with no properties (comment in
`config/buildings.ts`). Below zoom 12.5 no tile is selected at all.

Drawing buildings at every zoom from those tiles is not workable as it stands: zoomed out, thousands of zoom 14
tiles would be in view (about 133 at zoom 12.5, 1920x1080, pitch 45, and growing four-fold per level), and each
tile's layer costs a shader pipeline and a tessellation (the 2026-11-30 findings in
`docs/engineering-practices/PERFORMANCE.md`: a 250 to 550 ms stall when many are created at once).

## Solution

TBD. First decide what "never go away" means far out, then a cheaper far-out look. Hints, none verified:

1. Find out what the user means by "never go away": buildings still standing at zoom 8 would be a city of
   thousands of boxes, so the answer may be an aggregate (merged footprints, a density or height shading) and
   not individual extruded buildings.
2. A cheaper far-out look: the zoom 13 tile's merged polygon extruded to one flat height, or a heat or
   hex-bin layer of building count and height, switching to the real buildings at zoom 14.
3. A fade between the two, so the change at zoom 14 is not a pop.
4. Measure before keeping it: `CROSS_ONLY=1` and `DEEP_ONLY=1` in `tests/browser/perf/frame-baseline.mjs`, headed,
   twice, and add the question to PERFORMANCE.md's open list.
