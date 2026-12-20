---
created: 2026-12-20T16:00:00Z
title: Stop prod:bootstrap applying uncommitted Flux files to prod
area: cluster
severity: major
files:
  - scripts/cluster/lifecycle/prod_bootstrap.fish
  - .planning/phases/05.3-prod-environment/deferred-items.md
---

## Problem

`mise run prod:bootstrap` applies the working tree's `deploy/overlays/prod/0-flux` to prod when `release`
is not Ready, as just after a restart. On 2026-12-20 the tree matched `origin/main`, so nothing changed;
uncommitted edits would have reached prod without the gate or a signature.

## Solution

Apply that stage from the released commit, or refuse when it differs from `origin/main`.
