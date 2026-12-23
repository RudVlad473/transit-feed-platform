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
