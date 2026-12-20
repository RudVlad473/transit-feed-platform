---
created: 2026-12-20T16:00:00Z
title: Find what SeaweedFS's OOM kills in prod lost, and fix its memory limit
area: cluster
severity: major
files:
  - .planning/phases/05.3-prod-environment/deferred-items.md
---

## Problem

Prod's SeaweedFS was OOM killed at its own 768 MiB limit on 2026-12-19 21:11 and 2026-12-20 04:20 UTC,
and peaked at 743 MiB in a later 75 minutes. Whether the killed writes lost history is not checked: the
verifier's full-table query did not finish and was stopped to spare the store.

## Solution

Check for missing Kafka offsets in the history around both times, in bounded queries. Then size the
limit from a measurement; the node's cap does not affect it.
