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
- the store does not live in the `shared` folder;
- `applyBatch` is basically just a passthrough;
- selectors should live separately from state.

The stream: `createVehicleStream` should be a hook, not "just any random function", since it is used inside `useEffect` anyway. On the store parameter the user wrote: "we should accept store as a parameter, but instead use it as if it was a component". Read here as "should NOT accept the store as a parameter, and use the store directly as a component would"; confirm that reading with the user.

The user sees no reason for `useStore(vehicleStore, (state) => state.live)` in `useVehicleStream`.

Props drilling: `live` is passed through several layers. Whatever needs it should select it directly.

## Solution

For the phase 4 discussion. Two things to settle there:

- `shared` in Feature-Sliced Design holds code with no business meaning, and `entities` sits above it. Putting a vehicle store in `shared` departs from that, so the Constitution's layout rule would need a line, or the store stays in `entities`.
- The map redraws every animation frame outside React (`use-frame-loop.ts`, see PERFORMANCE.md, "The trail playhead"), so selecting the data "directly" there means reading or subscribing to the store, not a re-render per snapshot.
