---
created: 2026-12-07T16:30:33.926Z
title: Add toggles to show or hide vehicle kinds on the map
area: ui
severity: minor
files:
  - services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx
  - services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts
---

## Problem

The user wants, in a future phase, toggles on the page that enable or disable the display of certain kinds of vehicles (the Mode: bus, tram and the others). The page draws every Mode today.

## Solution

TBD. The legend is a likely place for the toggles. Open: whether the choice survives a reload. SERVE-09 requires every control to be keyboard operable with a visible focus.

## Resolution (plan 06.1-10, 2026-12-26)

The legend's entries are the toggles. "Other" stands for every Mode the page has no colour for, and all may be off
(CH-42). The choice does not survive a reload (CH-43). Both rows are in
`.planning/phases/06.1-history-cursor-in-the-console/06.1-DECISIONS.md`.
