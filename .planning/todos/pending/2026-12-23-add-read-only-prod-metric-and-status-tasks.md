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
