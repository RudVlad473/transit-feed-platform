---
created: 2026-11-29T17:01:44.871Z
title: Make the ingest producer recover after a Kafka broker restart
area: ingest
severity: major
files:
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/record.py
  - services/hfp-feed-ingest/hfp_feed_ingest/settings.py
  - deploy/base/hfp-feed-ingest/deployment.yaml
---

## Problem

After the Kafka pod `hsl-dual-0` restarted, `hfp-feed-ingest` never delivered again: every log line read `delivery_failed ... _MSG_TIMED_OUT`, console-server's SSE stream carried heartbeats only, and the page showed an empty table. Only `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/hfp-feed-ingest` brought events back. Seen 2026-11-29 in plan 01-26's live smoke (its SUMMARY, deviation 1); full entry in `.planning/phases/01-thin-path/deferred-items.md` (01-26). With host memory as tight as it is, broker restarts recur, and every live run after one fails in a way that looks like a console bug. The cause was not investigated; the file list above is where to start reading, not a diagnosis.

## Solution

PARTLY DONE 2026-11-29 (commit 2024cd0): the liveness half. A produced message that waits longer than the liveness timeout (120 s) for a successful delivery report now fails `/healthz/live`, so Kubernetes restarts the pod; the new health and record cases fail without it. Still open: why the producer did not recover by itself. Not reproduced: the broker restarted twice about 15 minutes before the fix and the producer recovered alone, with only `METADATAUPDATE ... new leader-1 not found in cache` warnings in the log, so the failing case may need a longer outage than that. Read first: whether `message.timeout.ms` (librdkafka default 300 s, so a failure shows only after five minutes) should be shorter, and what the broker's advertised address is after a restart. The wiring in `__main__.py` has no test.

Original two directions, as named when it was found: find whether the producer's delivery timeout or retry settings leave it unable to reconnect, or add a liveness check that fails while deliveries keep failing so Kubernetes restarts the pod. Suggested home: Phase 2 (Live map hardening).

## Closed 2026-12-08: not reproduced, no code change

The probes are from the Phase 4 research (`04-RESEARCH.md`, run 2026-12-07 against `apache/kafka` 4.3.2 in Docker with the ingest's producer settings and confluent-kafka 2.16.2). They were not run again when this was closed.

| Fault | Result |
| --- | --- |
| Broker stopped 30 s, data kept | delivery resumed, 0 failed |
| Broker replaced by an empty one, topic re-created | delivery resumed, 0 failed |
| Combined node paused 12, 30 and 90 s | resumed each time |
| Separate controller, broker paused 14 s, 6 rounds | resumed each time (that fencing occurred was not confirmed from the controller log) |

- Topic re-creation is not the cause of the 2026-11-29 failure: the local Kafka moved to `emptyDir` on 2026-11-30 (commit `e186ab4`), after it.
- librdkafka issue 5430 (open, with an unmerged fix, 5431) describes a producer stuck on `_MSG_TIMED_OUT` after a transient `leader=-1`, logging `new leader-1 not found in cache`, the warning seen here. The code path it names is present in v2.16.0. That it caused this failure is an assumption.
- Decision: no code change. The liveness restart (a message waiting more than 120 s for its delivery, then 3 failed probes 20 s apart) stays the recovery. Shortening `message.timeout.ms` does not unstick a producer.
