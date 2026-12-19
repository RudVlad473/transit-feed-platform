---
created: 2026-12-18T00:00:00.000Z
title: Regroup folders so each is split by one question
area: structure
severity: maintainability
---

## Problem

Folder audit of 2026-12-18, deferred by the user until phase 05.3 closes:

- `scripts/cluster/lifecycle/` mixes the tunnel, health, the feature flag, upkeep, deploy and k3d setup: split into
  `deploy/`, `access/`, `k3d/` and `workloads/`.
- `scripts/cluster/cluster.fish` is nonprod's entry point beside `prod.fish`: rename to `nonprod.fish`.
- `scripts/generate/` is named for an activity and holds one file: rename to `schemas/`.
- `contracts/` and `schemas/` do not say how they differ.
- `docs/superpowers/` is named for a tool.

The `deploy/` item of the audit was done by quick task 261219-rej on 2026-12-19: the shared lists moved to `deploy/stacks/`.

## Solution

Move, then update the matching `router.md`.
