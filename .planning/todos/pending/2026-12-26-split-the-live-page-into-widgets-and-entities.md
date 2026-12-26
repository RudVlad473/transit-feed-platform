---
created: 2026-12-26T16:00:00Z
title: Split the live page into widgets and entities
area: console-client
resolves_phase: 7
files:
  - services/console-client/src/pages/live-vehicles
  - docs/adr/tech/0029-console-architecture-fsd.md
  - docs/engineering-practices/DESIGN-SYSTEM-RULES.md
---

## Problem

The user (2026-12-26): `pages/live-vehicles` is overloaded with folders and everything is dumped into `pages`; break it
into widgets and other Feature-Sliced Design layers.

Its folders are neither slices nor segments, so Steiger checks nothing between them: on 2026-12-26 `history-cursor` held
63 files in one folder, `map` 44, and `history-cursor` and `ui` imported each other.

## Solution

Decided by the user on 2026-12-26 (option 1 of the choice put to them), to be done in phase 7. No change in behaviour.

| Slice | What goes there |
| --- | --- |
| `widgets/vehicle-map` | the map, legend and map controls |
| `widgets/time-controls` | track, readout, steps, Go to and the past-view panels |
| `widgets/feed-status` | status, staleness banner and latency meter |
| `entities/time-cursor` | cursor state, moves and recording history, which the widgets share |
| `entities/server-clock` | clock sync and latency readings |
| `shared` | debug metering and `use-is-wide` |
| `pages/live-vehicles` | layout and Hide interface only |

The slice names are a proposal. The cross-folder imports read on 2026-12-26 can all point downward after the move; only
the move proves it. `features` stays empty while no action is reused. ADR-tech-0029 and the design rules keep `widgets`
empty until a second page needs a block, so both change with this work. Feature-Sliced Design's own documentation
discourages `widgets`; the user took the split knowing that.
