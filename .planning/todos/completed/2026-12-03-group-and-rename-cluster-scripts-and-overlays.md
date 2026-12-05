---
created: 2026-12-03T18:30:00.000Z
title: Group and rename the cluster scripts and overlays under one naming standard
area: cluster
severity: minor
files:
  - scripts/cluster/
  - deploy/overlays/
  - scripts/checks/gate.fish
  - CLAUDE.md
  - README.md
  - docs/engineering-practices/CONSTITUTION.md
---

## Problem

The user finds `scripts/cluster` messy and disordered, and the overlays confusing (2026-12-03).
`scripts/cluster` is one flat folder holding lifecycle, test-mode and build/check files, with sourced
files beside commands. Three of the four overlays are apply stages of one local deploy, and their
names (`local`, `local-operators`, `local-services`) do not say so.

## Decision (user, 2026-12-03)

Do it after phase 2, as its own cleanup, once plan 02-11 has removed `tests/e2e`. Standardize the
names of the scripts and folders, so one convention covers them all.

**Start (user, 2026-12-04):** as a separate task, right after phase 2 is pushed.

## Solution

1. Write the naming standard first (folders, commands, sourced files, overlays, apply order) and
   record it in the Constitution as an agreement in words. No lint or gate check enforces it: it is
   too much code to maintain (user, 2026-12-03).
2. Starting grouping, not final: lifecycle (`up`, `down`, `open`, `close`, `with_cluster`,
   `cluster_state`), test mode (`enter_test_mode`, `leave_test_mode`, `test_mode`,
   `run_stack_tests`, `with_test_broker`), build and checks (`build_images`,
   `manage_schema_registry.py`, `check_console_assets`). Re-list the folder: phase 2 still adds files.
3. Overlay names that show the stage order, for example `local/1-operators`, `local/2-platform`,
   `local/3-services`, and `test`.
4. Split `up_cluster.fish` (313 lines on 2026-12-03: cluster creation and the whole deploy).
5. Repoint every reader (gate, `CLAUDE.md`, README, Constitution, scripts, tests), then search the
   old names until none remain.
