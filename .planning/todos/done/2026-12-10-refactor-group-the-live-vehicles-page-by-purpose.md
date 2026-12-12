---
created: 2026-12-10T00:00:00.000Z
title: "refactor: group the live-vehicles page by purpose instead of one lib folder"
area: ui
resolves_phase: 4.2
severity: maintainability
files:
  - services/console-client/src/pages/live-vehicles/
---

## Problem

`pages/live-vehicles/lib` holds 19 modules for four unrelated jobs: drawing the map (11), the debug and performance
readout (4), latency (2) and stale-data detection (2). The user, 2026-12-10: "dumping a lot of logic related to
rendering into live-vehicles/lib".

## Solution

The user chose to do it in a tech debt phase, before Phase 6 adds history to this page.

Suggested grouping inside the page, by what the code is for: `map/` (layers, colours, lighting, playhead, their style
config, `vehicle-map.tsx`), `feed-health/`, `latency/`, `debug/`, and `ui/` for the page, legend, trail slider and
attribution. Not checked: that `steiger` accepts these segment names.

## Resolution (plan 04.2-06, 2026-12-11)

`pages/live-vehicles` is `map/`, `latency/`, `feed-health/`, `debug/` and `ui/`; `steiger` accepts the names.
Closed by plan 04.2-34.
