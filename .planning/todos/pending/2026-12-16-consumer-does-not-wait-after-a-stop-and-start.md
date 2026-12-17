---
created: 2026-12-16T00:00:00.000Z
title: The console consumer does not sleep its retry waits after a stop and start
area: console-server
severity: minor
files:
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumer.java
---

## Problem

`VehicleReportConsumer.stop` counts `stopRequested` down and `start` never makes a new latch, so after a stop and a
start `waitForStop` returns at once: the retry waits are logged but not slept. Found on 2026-12-16 while writing the
test for plan 05.1-01. Not checked: whether anything stops and starts the consumer in a running application.

By reading, not run: on a restarted consumer `waitForStop` also answers `true`, so the restart loop in `run` returns at
the first Kafka failure instead of rebuilding the consumer, and the partition wait in `awaitPartitions` gives up at the
first missing topic.

Found by the phase 05.1 review (`05.1-REVIEW.md`, WR-01), also by reading: on a restarted consumer that giving up is a
tight loop. `awaitPartitions` returns an empty list, `consume` returns normally, and `run` calls it again at once,
building a new `KafkaConsumer` each time for as long as the topic is missing or unreachable.

Phase 05.1 moves this code into the shared Java library, so read the tree as it is then.

## Request

Make the latch belong to one run of the consumer, with a test that fails without the change.
