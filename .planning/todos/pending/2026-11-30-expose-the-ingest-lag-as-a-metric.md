---
created: 2026-11-30T21:01:02.938Z
title: Expose the ingest lag as a metric
area: ingest
severity: minor
files:
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/normalize.py
  - services/hfp-feed-ingest/hfp_feed_ingest/health.py
  - docs/engineering-practices/PERFORMANCE.md
---

## Problem

PQ-12 (reports reaching the platform about 11 s after their own timestamp) went unnoticed until someone captured
the stream by hand. The debug session `.planning/debug/pq-12-report-arrival-lag.md` ("Prevention") records why:
nothing measures the pod's arrival lag (`now - tst`, which is `ingest_time - event_time` in `normalize.py`) or
its CPU headroom against the busy-hour rate of 1,100 to 1,550 reports/s, so no check could fail.

The debugger had to build its own measuring scripts (`scripts/feed/measure_ingest_threads.py`,
`scripts/feed/measure_broker_lag.py`) to see what the pod was doing during a stall.

## Solution

TBD. Hints, none verified:

1. Record the lag per report cheaply (a histogram or a rolling median and p99 over a window) and expose it where
   the pod's health already is (`health.py`), or in the pipeline-health panel when that exists. Check the cost
   first: the pod's per-message path is about 0.40 to 0.47 ms and the todo "Cut the ingest per-message cost if
   CPU still limits" is about cutting it, so the metric must not add to it (sample one report in N, or
   aggregate once per second).
2. Decide what counts as a lag worth a warning (the 3 s playhead delay of the map and the 10 s maximum-lag limit
   of the capacity spike are the existing numbers).
3. Add a capacity check at the busy-hour rate of 1,500 reports/s, so a change that lowers the pod's headroom
   fails a check (`scripts/spikes` replay of a recorded hour, or the existing recorded-feed tools in
   `scripts/feed/`).
4. Add the result to PQ-12 in `PERFORMANCE.md` once the busy-hour comparison has been taken.

## Notes from the 2026-12-23 script audit

- Step 1 looks already met by `stage_age_seconds{stage="ingest_receipt"}`. Check before closing: `rules.yml` warns that most Event-time ages clamp to 0 on this host.
- For step 3, `build/06-measure/load/replay.py` publishes a capture to the test broker at 1,200 reports a second. `build/` is git-ignored, so copy it when picking this up.
