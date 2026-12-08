---
created: 2026-11-29T20:10:00.000Z
title: Show a stop indication on the map
area: ui
severity: cosmetic
files:
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts
---

## Problem

The user, looking at the live map on 2026-11-29: "there's no stop indication", and asked for it to be noted as a cosmetic todo and not worked on now. The map shows trails and buildings only; nothing marks a stop.

The request does not say which stop. Two readings, not yet told apart:

1. A vehicle standing still (the store used to carry a stopped flag, under 0.5 m/s for 10 s, removed with the dots in plan 01-27; a trail simply ends or bunches where the vehicle waits).
2. Public transport stops (bus stop and station points on the map, which would need a stop list from HSL's static data and is not in the feed this page reads).

## Solution

TBD. Ask the user which reading, then decide. Not for Phase 1.

2026-12-08: answered by decisions D-05 to D-07 of Phase 4 (a ring where a Vehicle is halted at a Stop) and built by plans 04-09, 04-19 and 04-11 to 04-13.
