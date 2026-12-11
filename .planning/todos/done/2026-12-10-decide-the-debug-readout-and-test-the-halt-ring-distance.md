---
created: 2026-12-10T00:00:00.000Z
title: Decide what the debug readout shows, and test a halt ring's distance from its vehicle's trail head
area: tests
severity: maintainability
files:
  - services/console-client/src/pages/live-vehicles/lib/create-halts-layer.ts
  - services/console-client/src/entities/vehicle/model/halt-state.ts
  - tests/browser/drivers/map-trails.ts
  - tests/browser/specs/scenario-map/feed-stop.spec.ts
---

## Problem

Left open when the todo `2026-12-06-stratify-the-browser-tests.md` was closed (plan 04-34).

1. **Decided 2026-12-10, no** (user: "go" on the recommended option): the `?debug=1` readout does not also show the
   playhead, the camera and the stop-ring positions. Against it: it puts debug code in production, which
   `tests/browser/drivers/map-trails.ts` avoids on purpose by walking React's tree to the deck.gl instance.
   Plan 04-34 added no debug output; a probe reaches the same values through `findDeck()`.
2. **No test asserts a halt ring's distance from its vehicle's trail head.** Checked 2026-12-10. The closest
   cases bound where reports fall from the arrival position, not the distance between what is drawn:
   - `services/console-client/src/entities/vehicle/model/halt-state.test.ts`: "gives an open ring at the ars
     position for an arrival", "leaves the ring open for a report 15 m from the ars position", "ends the ring at
     the time of the first report more than 20 m from the ars position".
   - `tests/browser/specs/scenario-map/feed-stop.spec.ts` reads each ring's key, start and end; `DrawnHaltRing`
     carries no position.

The other candidate, the playhead advancing behind the newest report, is covered by unit tests in
`services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts`.

## Solution

Not decided. For the distance: read each ring's position in `drivers/map-trails.ts` next to the trail's last point
and decide what distance must hold while the ring is shown. The trail head is where the trail stands at the
playhead, which is behind the newest report, so say which of the two the test means.

## Resolution (plan 04.2-30, 2026-12-11)

Item 1 stays as decided: no debug output was added. Item 2 is covered.

Definition: "trail head" means where the drawn trail stands at the playhead, not the newest report. The invariant
holds over the ring's span without reading the playhead: every drawn trail point of the ring's Vehicle whose
`eventSeconds` lies in `[startSeconds, endSeconds)` is within 20 m of the ring's position.

`DrawnHaltRing` now carries `position` (`[longitude, latitude]`, as the halts layer reads it), and
`feed-stop.spec.ts` has the case "while a ring is shown, every drawn point of its Vehicle inside the ring's span
lies within 20 m of it". Its three drawn points read 5.6, 2.2 and 6.7 m from the ring. The arrival is a Stop
report and is not drawn as a trail point, so the span holds the three standing reports. Passed 3 of 3 on nonprod;
with the bound set to 1 m in a scratch edit (reverted) it failed, so it reads real positions.

The debug-readout half of the title concerned the no-flag case of the readout; that is closed in the same plan
under WR-04 (see its SUMMARY).
