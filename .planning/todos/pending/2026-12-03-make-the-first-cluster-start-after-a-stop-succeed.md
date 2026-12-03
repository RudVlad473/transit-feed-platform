---
created: 2026-12-03T00:00:00.000Z
title: Make the first cluster start after a stop succeed and check the emptied topic
area: cluster
severity: minor
files:
  - scripts/cluster/up_cluster.fish
  - scripts/cluster/down_cluster.fish
  - deploy/base/hfp-feed-ingest/deployment.yaml
---

## Problem

Seen once, 2026-12-03, after `down_cluster.fish`
(`.superpowers/sdd/2026-12-03-idle-cluster-by-default/task-3-report.md`).

1. The first `up_cluster.fish` after the stop failed at stage 9: stage 6 had taken 412 s,
   `hfp-feed-ingest` was in CrashLoopBackOff (log ending in `httpx2.ConnectError: Connection refused`)
   and the 300 s rollout wait timed out. A second run passed ("up in 28 s").
2. The topic `hfp.vehicle-position.v1` seemed emptied: end offset about 7,991,663 before the stop,
   43,540 after.

## Solution

TBD. Inferences, neither verified: the crash back-off outlasted the rollout wait while the
dependencies were still starting; the Kafka pod was recreated (`hsl-dual-0` was younger than the other
recreated pods) and so lost its `emptyDir`. Confirm both before changing anything.
