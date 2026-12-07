---
created: 2026-12-07T18:00:00.000Z
title: Refactor the console's vehicle store and stream (phase 4)
area: ui
severity: major
files:
  - services/console-client/src/entities/vehicle/model/vehicle-store.ts
  - services/console-client/src/entities/vehicle/model/vehicle-state.ts
  - services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts
  - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
  - services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts
---

## Problem

The user's review of 2026-12-07. In their words, the Zustand store "has a lot of weird behaviors":

- a `publish` method;
- a separate `live` storage whose name makes no sense;
- `applyBatch` is basically just a passthrough;
- selectors should live separately from state.

The stream: `createVehicleStream` should be a hook, not "just any random function", since it is used inside `useEffect` anyway. It should NOT accept the store as a parameter, and should use the store directly as a component would (reading confirmed by the user 2026-12-07).

The user sees no reason for `useStore(vehicleStore, (state) => state.live)` in `useVehicleStream`.

Props drilling: `live` is passed through several layers. Whatever needs it should select it directly.

## Solution

Decided 2026-12-07: the store stays in `entities` and does not move to `shared`, which in Feature-Sliced Design holds code with no business meaning.

For the phase 4 discussion:

- The map redraws every animation frame outside React (`use-frame-loop.ts`, see PERFORMANCE.md, "The trail playhead"), so selecting the data "directly" there means reading or subscribing to the store, not a re-render per snapshot.
