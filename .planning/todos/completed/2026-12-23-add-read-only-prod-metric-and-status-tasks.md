---
created: 2026-12-23T17:30:00Z
title: Add read-only prod:metric and prod:status tasks
area: cluster
severity: minor
files:
  - scripts/cluster
  - mise.toml
  - docs/engineering-practices/PROD.md
---

## Problem

`nonprod:metric` and `nonprod:status` have no prod counterpart, so prod's metrics were queried by hand (26 queries at prod in 4 sessions, with the query helper redefined each time).

## Solution

`prod:metric <query> [time]` and `prod:status`, reusing `inspect/readings.fish` with the context `hsl-prod`. About 30 lines and a paragraph in PROD.md.

Source: `build/script-audit-2026-12-23.md`, candidate 2.

## Result

2026-12-24 (quick-batch item 261223-s8v):

- `mise run prod:metric '<query>' [time]` prints one line per series from prod's Prometheus, now or at a time given as RFC 3339 or Unix seconds.
- `mise run prod:status` prints the pods with readiness, restarts and UID, and before them the release Flux pulled and whether each stage is Ready and on which revision.
- The time argument is prod's only: `nonprod:metric` still takes the query alone.
