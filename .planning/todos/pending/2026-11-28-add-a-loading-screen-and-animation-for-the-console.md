---
created: 2026-11-28T21:24:37.586Z
title: Add a loading screen and animation for the console
area: ui
severity: cosmetic
files:
  - services/console-client/src/App.tsx
  - services/console-client/src/map/VehicleMap.tsx
  - services/console-client/src/styles.css
---

## Problem

The console shows an empty map and an empty table until the first vehicle reports arrive and the basemap
style loads. A loading screen or animation would make the first seconds feel refined, smooth and
professional. The user (2026-11-28) calls it a finishing touch and not a priority during development.

## Solution

TBD. Not for Phase 1. Pick it up when the look and the motion of the map (plan 01-20) are settled, so the
loading state matches the final dark style. A loading state has to end when the first snapshot and the
basemap are both ready, and it has to fit the page's CSP (no external assets).
