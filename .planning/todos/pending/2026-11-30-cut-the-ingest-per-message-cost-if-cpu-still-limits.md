---
created: 2026-11-30T21:01:02.938Z
title: Cut the ingest per-message cost if CPU still limits
area: ingest
severity: minor
files:
  - services/hfp-feed-ingest/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/normalize.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/record.py
  - deploy/base/hfp-feed-ingest/deployment.yaml
  - docs/engineering-practices/PERFORMANCE.md
---

## Problem

The PQ-12 debug session (`.planning/debug/pq-12-report-arrival-lag.md`) measured the ingest pod at 0.40 to 0.47 ms
of CPU per report in calm windows (0.88 ms in heavily throttled ones), against 0.26 to 0.31 ms for the Python
message path alone. All per-message work runs in one thread inside paho's `on_message` callback: topic and
payload parse, normalize, Avro serialize, `producer.produce`, `producer.poll(0)` and a Python delivery callback
per message. At that cost a 500 m quota gave about 1,060 to 1,250 reports/s of capacity against 1,100 to 1,550
at busy hours.

The CPU request and limit were raised on 2026-11-30 (500 m request, 1 core limit). Whether that is enough at a
busy hour is not yet measured (PQ-12 in `PERFORMANCE.md`). Only if the pod is still the limit after that
measurement is this work needed.

## Solution

TBD, and only after the busy-hour comparison (`scripts/feed/measure_ingest_threads.py` beside
`scripts/feed/measure_broker_lag.py`). The debugger's suggested directions, none tried:

1. `poll(0)` every N messages instead of after each one.
2. A counter updated in bulk, or the delivery report handled in batches, in place of a Python delivery callback
   per message.
3. Decouple the socket read from the processing (a queue and a worker), so a slow message does not stop the read.
4. Measure each change against the 0.40 to 0.47 ms baseline and at 1,500 reports/s, and pin it with a test that
   fails without it (the capacity check in the todo "Expose the ingest lag as a metric").
