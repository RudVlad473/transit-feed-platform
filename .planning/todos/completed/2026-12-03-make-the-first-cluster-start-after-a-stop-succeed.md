---
created: 2026-12-03T00:00:00.000Z
title: Make the first cluster start after a stop succeed and check the emptied topic
area: cluster
severity: minor
files:
  - scripts/cluster/lifecycle/deploy.fish
  - scripts/cluster/lifecycle/run.fish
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

2026-12-09, on nonprod (phase 04.1 plan 09): the one stop and start nonprod has is a reboot of netcup-hsl, and it
shows both items again. (1) The first `cluster.fish run -- true` after the reboot failed: `cluster hsl is not
healthy after 300 s (console answered: yes, its stream: no event in the last probe)`; at that point
`hfp-feed-ingest` and `refinement-processor` were in CrashLoopBackOff (5 restarts each) on a missing Schema
Registry subject, `hsl-entity-operator` was not ready and the registry was in `Init:0/1`. All pods were ready within
16 min of the boot, after one `cluster.fish deploy`, which itself failed at its services stage on the pods'
back-off. (2) The end offset went from 3018 to 0: Kafka's emptyDir did not survive the reboot, and the pod was
recreated about 5 min 30 s after the boot. Both inferences of the Solution are confirmed in kind, the second
(emptyDir lost) for certain. Readings and commands: `04.1-09-SUMMARY.md`, "Reboot".

## Solution

TBD. Inferences, neither verified: the crash back-off outlasted the rollout wait while the
dependencies were still starting; the Kafka pod was recreated (`hsl-dual-0` was younger than the other
recreated pods) and so lost its `emptyDir`. Confirm both before changing anything.

## Closed 2026-12-18: prod starts by itself, nonprod keeps its recovery

netcup-hsl was rebooted on 2026-12-18 and nothing was done to prod. Its first live event came 8 min 28 s after the
boot, its offsets, subjects and history rows were kept, and no start command exists to fail (`05.3-MEASUREMENTS.md`,
"Reboot"). Both items of the Problem are explained there: k3d's drain deletes the Kafka pod at shutdown and Strimzi
made it again about 5 min 35 s after the boot, and ingest and processor crash-looped while their dependencies started.

Nonprod loses its topics with its `emptyDir` by design and its recovery stays a deploy
(`docs/engineering-practices/NONPROD.md`, "Known limits").
