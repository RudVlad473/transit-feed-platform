---
created: 2026-12-10T00:00:00.000Z
title: Add a "Tactical map" button that shows the map flat, in 2D (Phase 6)
area: ui
severity: feature
resolves_phase: 6
---

## Request

User, 2026-12-10: "another todo for some of the later stages (maybe historical in the ui) - add a 'tactical map' button
that's going to bring viewer in the 2-d flat mode of the map".

## To settle when planning

- Whether the button toggles back to the tilted view. The map starts at pitch 45
  (`services/console-client/src/pages/live-vehicles/config/view.ts`).
- Whether the 3D buildings are hidden or only seen from above.
- It is keyboard operable, like the other controls.
