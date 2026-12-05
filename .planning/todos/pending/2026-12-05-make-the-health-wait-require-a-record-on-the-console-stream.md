---
created: 2026-12-05
title: Make the cluster health wait require a record on the console stream
area: cluster
files:
  - scripts/cluster/lib/cluster_state.fish
---

## Problem

`wait_healthy` calls the cluster healthy when the console answers and the topic advances. On
2026-12-05 it did so while console-server's consumer was dead and the stream empty. The consumer now
retries after a Kafka failure, but the health wait still cannot see a console that receives nothing.
A failure that is not a `KafkaException` still ends the consumer thread for good.

## Solution

TBD. Candidates: require a vehicle on the stream before reporting healthy (in test mode the stream
is quiet until something is published), or report a dead consumer thread in liveness.
