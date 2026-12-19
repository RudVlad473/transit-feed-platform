---
created: 2026-12-18T22:20:00.000Z
title: Give the cluster nodes time to finish their drain at shutdown
area: cluster
severity: minor
files:
  - scripts/server/bootstrap.sh
  - deploy/server/k3d/cluster-prod.yaml
---

## Problem

Seen once, at the reboot of netcup-hsl on 2026-12-18 (`05.3-MEASUREMENTS.md`, "Reboot"; prose only, no test
re-checks it). On SIGTERM each k3d node's
entrypoint drains the node, and Docker force-kills the container after 10 s (`Container failed to exit within 10s of
signal 15 - using the force`). Both nodes were killed. Prod's drain had deleted its last pod 0.06 s before the kill,
and SeaweedFS was not yet among the deleted pods.

Nothing was lost: Kafka had closed cleanly and no history row was missing. A shutdown with more to write would be cut
off while Kafka or SeaweedFS is still writing.

## Solution

TBD, none tried. A longer stop timeout for the node containers is the direct fix. Find where Docker takes it for a
container k3d made (the container's own stop timeout, or the daemon's), then prove it with a reboot or a
`docker stop` of nonprod's node and read the drain's end in `docker logs`.
