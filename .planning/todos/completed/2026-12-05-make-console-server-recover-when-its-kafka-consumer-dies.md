---
created: 2026-12-05
title: Make console-server recover or fail when its Kafka consumer dies
area: console
files:
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumer.java:88
  - scripts/cluster/cluster_state.fish
---

## Problem

Seen on 2026-12-05. After a node restart, `hsl-kafka-bootstrap` did not resolve when console-server
started (16:28:02Z), `new KafkaConsumer` threw, and the consumer thread ended. The uncaught-exception
handler only logs and sets `running = false`. The pod stayed Running and Ready and served an empty
vehicle stream, so the map showed nothing until `kubectl rollout restart deploy/console-server`
more than 40 minutes later.

`wait_healthy` called the cluster healthy during that time: it checks that the console answers and
that the topic advances, not that the console receives records. The handler dates from `5b71325`
(2026-11-25).

## Solution

TBD. Candidates: retry the consumer's construction and loop, or report the dead consumer in liveness
so Kubernetes restarts the pod. Consider having `wait_healthy` require a record on the stream.
Related: the ingest and Schema Registry restart todos of 2026-11-29 and 2026-12-01.
