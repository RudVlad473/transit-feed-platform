---
created: 2026-12-23T17:30:00Z
title: Make OOM kills visible in Prometheus
area: observability
severity: major
files:
  - deploy/base/prometheus/prometheus.yml
  - deploy/base/node-exporter
---

## Problem

Nothing collects OOM kills. They were read by hand from `memory.events` and the journal (about 45 calls over 5 sessions).

## Solution

Add node-exporter's vmstat collector and keep `node_vmstat_oom_kill`, and/or keep cadvisor's `container_oom_events_total`. Unconfirmed: check on nonprod that the chosen counter actually increments.

Source: `build/script-audit-2026-12-23.md`, candidate 4.

## Result (2026-12-24, quick 261223-s8x)

Added: node-exporter's vmstat collector, with `node_vmstat_oom_kill` kept. The queries for how many, when and which container are in `docs/engineering-practices/PERFORMANCE.md`, "Reading the live readings".

On nonprod: one kill of a pod of three processes (15:49:32 UTC) raised the counter from 7 to 11. The kernel's log has four "Killed process" lines for it, the first chosen process twice. The counter counts those lines, so it is one more than the processes of a killed container.

cAdvisor's `container_oom_events_total` is not kept: all its series read 0 up to 60 s after the restart, the killed container's included.

Prod has the counter only after the next release.
