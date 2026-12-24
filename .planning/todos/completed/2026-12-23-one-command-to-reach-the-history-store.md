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

## Result (2026-12-24, quick 261223-s8w)

Added: `mise run nonprod:store -- <command>` and `mise run prod:store -- <command>` (`scripts/cluster/lifecycle/store.fish`), which run a program with the history store's addresses and keys in its environment, and `scripts/cluster/inspect/history.sql`, which attaches the tables in DuckDB:

```bash
mise run nonprod:store -- duckdb -init scripts/cluster/inspect/history.sql
```

The local ports are chosen by the system, so two sessions can run at once. The keys are the store's admin keys: the DuckDB session cannot write, another program can.
