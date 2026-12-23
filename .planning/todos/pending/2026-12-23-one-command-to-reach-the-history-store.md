---
created: 2026-12-23T17:30:00Z
title: One command to reach the history store, with a committed DuckDB attach file
area: cluster
severity: minor
files:
  - scripts/cluster
---

## Problem

Reading the store's keys, forwarding its ports and attaching DuckDB was rewritten at least 7 times in 5 sessions.

## Solution

`cluster.fish store -- <command>`, with the keys only in the command's environment, and one `history.sql` for `duckdb -init`. Default to nonprod and make prod explicit: prod's store has little memory headroom. Spark through a single port-forward wedges it.

Source: `build/script-audit-2026-12-23.md`, candidate 3.
