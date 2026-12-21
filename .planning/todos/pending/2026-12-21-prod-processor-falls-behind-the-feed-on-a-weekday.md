---
created: 2026-12-21T12:25:00Z
title: Prod's processor falls behind the feed, so the live map is minutes old
area: pipeline
severity: major
files:
  - services/refinement-processor/src/refinement_processor/settings.py
  - deploy/base/refinement-processor/deployment.yaml
---

## Problem

Read on prod, 2026-12-21 12:15 to 12:17 UTC:

- The feed put 96,139 records on `hfp.vehicle-position.v1` in 68 s (about 1,414/s).
- The live query took 90,000 (about 1,324/s): 10,000 per batch (`MICRO_BATCH.max_offsets`), median batch
  8.3 s against a 1 s trigger.
- It was 906,000 records behind, and `/api/v1/vehicle-positions/stream` carried reports about 11 minutes old.
- The processor used about 2 cores with `master="local[2]"`.

`hsl:report_reached_console_within_5s:ratio_1h` on prod fell to 0 by 07:00. It did the same on both clusters on
2026-12-20 (0 at 13:00), before `MALLOC_ARENA_MAX` and the Java settings were deployed, so those did not start it;
whether they add to it is not measured. Today nonprod, on the live feed 04:55 to 07:05 with the same code, held
0.86 to 0.93 while prod fell to 0; why they differ is not known.

## Tried, 2026-12-21

- Prod's processor pod deleted at 12:20 UTC: the newest report in the stream went from about 11 minutes old to
  12 s, and was 13 s old at 12:39.
- Nonprod on the live feed, catch-up after one container stop, checkpoint offsets as the measure. Current code:
  2,183 records/s over 23 full batches, median batch 3.6 s. `local[4]`, 4 shuffle partitions and `minPartitions`
  4: 1,894 records/s over 33 batches, 3.7 s, and the pod held about 400 MiB more. Not kept. The server's load
  average was 15 on 8 cores with both processors on the live feed, so more task slots had no CPU to use.
- A fresh processor therefore has headroom over the feed, and prod's, 15 hours old, did not: it seems to slow
  down with uptime (heap pressure, or the archive queries slowing as the tables gain files until the 02:30
  upkeep; neither is checked).

## Cause and fix

The slow-down was Spark 4.1.3 leaving a socket open per task (SPARK-58932); see
`.planning/debug/processor-falls-behind-feed.md`. PySpark 4.1.4 went to prod in release 0.32.0 on 2026-12-21.
Four minutes after it started: 379 open files, 1 socket in CLOSE_WAIT, live batches 1.6 s on average, median
ingest-to-arrival 1.6 s.

## Solution

Left: at 21:40 UTC on 2026-12-21 or later (at least 6 hours of that pod), read its `query_progress` lines. Batch
time, `wal_commit_ms` and `commit_offsets_ms` should be flat and CLOSE_WAIT still near 0. Then close this todo.
Phase 05.3's UAT item 2 was passed ahead of this reading, by the user's acceptance.
