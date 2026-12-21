<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike C-046: the history read path

Started 2026-12-21. Requirement PLAN-01 (phase 6), spike C-046 of `docs/stack/SPIKES.md`.

## Question

Does the architecture of D-17 to D-20 (`.planning/phases/06-history-in-the-ui/06-CONTEXT.md`) hold on this server, and what are its numbers. The architecture is a history reader in `refinement-processor`'s image (DuckDB over the lake, the pure `decide` rule, its own Deployment, HTTP to `console-server`), with the newest moments answered from `console-server`'s buffer of cleaned positions.

## Decision rules

Written on 2026-12-21, before the measured run. Every number here is this plan's choice (06-RESEARCH.md proposed most of them without a measurement behind them), and none is moved after a reading is seen.

| # | Rule | Met when | What it sets | If missed |
| --- | --- | --- | --- | --- |
| 1 | Moment time: p95 over 20 moments spread across a compacted day-sized partition, one request at a time, of the reader-equivalent harness (DuckDB 1.5.6 window read of positions and of the halt look-back's stop events, `decide` per Vehicle, the cut at T, thinning to 3 s and 300 points, halts paired), under the replay load | p95 is at most 5.0 s with a CPU limit of 1 | The reader's CPU limit | Repeat with a CPU limit of 2; still missed, the user decides |
| 2 | Two at once: p95 with 2 requests at a time | At most 8.0 s | The reader's concurrency: 2 when met, 1 when missed | The concurrency is 1 |
| 3 | Reader memory: the smallest multiple of 128 MiB leaving at least 300 MiB above the largest `memory.peak` at the concurrency rule 2 set | That limit is at most 1 GiB | The reader's memory limit and request | The user decides |
| 4 | Live path: p95 of (append time on the Clean topic minus `ingest_time`) over 10 minutes with one moment request every 10 s | At most 0.5 s above the same p95 over the 10 minutes before them | Nothing further | Repeat at concurrency 1 and a CPU limit of 1; still missed, the user decides |
| 5 | Nonprod node: the largest working set during rule 4's window | At most 90% of 8 GiB (7,730,941,132 bytes) | Nothing further | The user decides |
| 6 | Prod headroom: rule 3's limit plus the prod node's largest working set over the last 7 days (prod's Prometheus, read-only, PROD.md) | At most 90% of 8448 MiB (7,972,533,043 bytes) | Nothing further | The user decides before any commit of this phase is pushed, since a push releases the reader to prod |
| 7 | Lake lag: p99 of (wall time minus the newest `ingest_time` in `lake.history.positions`), sampled every 10 s over 30 minutes under the replay load; p99.9 and the maximum are recorded beside it | p99 is at most 180 s | `console-server`'s retention (D-17): 180 s of trail, plus that p99, plus the reader's refresh period of its newest recorded moment (10 s), rounded up to 30 s | The user decides |
| 8 | Look-ahead for late reports (D-02 keeps nothing later than 180 s): the (ingest minus event) delay of the reports with a delay of at most 180 s, over one complete UTC day of live rows | A value of 10, 30, 60 or 180 s is at least the delay of 99.9% of those reports | The look-ahead: the smallest such value | None: 180 s covers every report in that set |
| 9 | Gap threshold (D-06): the larger of 60 s and twice the longest stretch with no ingested report on that live day outside the outages the record lists, rounded up to 10 s | It comes out at most 300 s | The gap threshold | The user decides |
| 10 | Index scan: the scan of 10 s `ingest_time` buckets over one day of the table, times 8 | At most 300 s | A kept or a per-day gap index | The user decides between a kept index and one built per day |
| 11 | Restart refill: `console-server`'s time from its start to its replay log line, with a backlog window of 270 s | Informational, no verdict | Nothing | None |
| 12 | Answer size: bytes and gzipped bytes of one moment at the busiest sampled time | Informational, no verdict | Nothing | None |
| 13 | Halt look-back: the longest halt (arrival to departure) on the live day | No verdict | The look-back: the smallest multiple of 10 minutes that is at least that halt, and at least 60 minutes. Rule 1's moments include this look-back's stop-event read | None |
| 14 | Reads during upkeep: p95 of 10 moments while `history-upkeep`'s compaction rewrites the day-sized partition (06-RESEARCH.md, Pitfall 8) | Informational, no verdict | Nothing | None |

Rule 7's retention keeps the oldest moment the buffer covers at or before the newest moment the reader answers, so in normal operation no recent moment is unanswerable by both. The 10 s refresh period is this plan's choice.

## What the words mean

- Working set and `memory.peak` are as SPIKE-05 defines them: working set is `memory.current` minus `inactive_file`, sampled from the cgroup on the server every 5 s; `memory.peak` also counts page cache.
- Warm-up is 60 s of reports before the trail, cleaned and not answered. It comes from 06-RESEARCH.md's warm-up table and is not re-measured.
- The read window of moment T is `ingest_time` in [T minus 180 s of trail minus the warm-up, T plus the look-ahead]. There is no tight upper bound on `appended_time` (06-RESEARCH.md, Pitfall 2): partitions are pruned by `appended_time` at least the window's lower bound minus 10 s, and nothing above.
- D-03: no filter on `feed_source`.
- A moment's time runs from the start of its first query to its finished JSON answer, inside the harness process. No network leg to a caller is in it.
- A p95 or p99 of n readings is the nearest-rank one: the smallest reading that at least that share of them do not exceed. Of 20 moments the p95 is the 19th smallest, of 10 the largest.
- The 20 moments: with `first` the day partition's earliest `ingest_time` plus 240 s and `last` its latest minus the look-ahead, moment i (0 to 19) is `first` + (i + 0.5) x (`last` - `first`) / 20, rounded down to 10 s. Rule 14 takes the 10 with an even i.
- Rule 2 starts the same 20 moments in pairs (i and i + 10), both at once; its p95 is over the 20 requests' times.
- A report's delay (rule 8) is `ingest_time` minus `event_time`; a negative one counts as within every value.
- An outage (rule 9) is a stretch with a known cause outside the feed: a deploy, a restart of a pod or of the server, a switch of `live-feed`. Each is listed with its cause under Result before the longest remaining stretch is taken.
- A halt (rule 13) is one Vehicle's arrival at a Stop and that Vehicle's next departure from the same Stop on the live day. An arrival with no departure is left out and counted.

## Setup

What Task 3 uses, written before any reading.

**Cluster.** Nonprod with `live-feed` off, the whole platform running beside the spike, the harness run under `mise run nonprod:run` so that no deploy can change the cluster during it.

**Live population for rules 8, 9 and 13.** Nonprod holds no complete UTC day of `live` rows (inventory below), so the source is chosen by the user at plan 06-01 Task 2 and recorded below before these three rules are read.

**The user's replies at Task 2, 2026-12-21.**

- Packages: approved, all four (`duckdb` 1.5.6, `fastapi` 0.168.0, `uvicorn` 0.56.0, `httpx` 0.29.0) and the three DuckDB extensions (`iceberg`, `httpfs`, `avro`).
- Live day: the complete UTC day 2026-12-21 of prod's lake, read-only through a port-forward, with prod's store keys held in one command's environment and never printed. This replaces the offered choice of a weekend day (12-19 or 12-20); the rules are unchanged. That day's completeness on prod has not been checked yet.

**Day-sized partition.** Built as SPIKE-05 built its day, with the columns the reader reads. Tables `lake.c046.positions` and `lake.c046.stop_events`, made from the definitions of `create_history_tables.sql` with the namespace replaced, written from the developer's machine before the run, compacted before rules 1 to 3 and dropped after the run.

- Positions: the first 3,800,000 rows of `data/hfp-vp-0800.jsonl` (40 minutes of a morning, about 1,583 rows a second), copied 18 times end to end: 68,400,000 rows over 12 hours of the UTC day 2026-11-26, from 00:00:00. SPIKE-05's day was 70,036,260 rows. The rows keep the capture's own rate, about twice the 810 a second read on the feed one evening, so every moment's window is a peak one.
- Each copy's times are moved on by 40 minutes. `ingest_time` is the later of the payload's `tst` and `tsi` plus 200 ms, `appended_time` equals it, offsets are its order, `feed_source` is `test`. At each of the 17 seams a Vehicle jumps back to the slice's start.
- Stop events: every 60th position row gives an arrival of its Vehicle there and a departure 30 s later, each pair with a Stop id of its own: about 53 stop events a second.
- One file per 30 s of the capture, 1,440 files, the number a day of 1-minute commits makes.
- The server's free disk is read before the tables are written.

**Compaction.** A pod of the processor's image with the upkeep's resources (250m and 1 CPU, 1 GiB requested and 1.5 GiB limit) runs `compact_day.sql` on both tables. Rule 14's moments run while it does.

**Replay load.** A pod of the ingest's image publishes the capture to the test broker at 1,200 reports a second, event times moved onto the run by a linear map, every 60th report sent again as an `ars` stop event (20 a second), as SPIKE-05. The deployed ingest and processor take it through their own code. Its rows land in `lake.history` with `feed_source` `test`, like every test run's, and are not removed by this plan: they age out with the upkeep's 7 days.

**Harness.** In `build/06-measure/`, gitignored and never committed; every query in a `.sql` file there.

- The reader pod `c046-measure-reader`: `python:3.13.18-slim-bookworm` at the digest of the processor's Dockerfile; `duckdb` 1.5.6 installed with its wheel pinned by SHA-256; the `iceberg`, `httpfs` and `avro` extensions copied in from files whose SHA-256 the user was shown at Task 2; the processor's `domain/cleaning_rules.py` copied unchanged. The store's keys come from the Secret `seaweedfs-credentials` by reference and are written to no file.
- CPU request 500m, limit 1 (2 in rule 1's repeat); memory request and limit 1 GiB. DuckDB `threads` equals the CPU limit and `memory_limit` is 256MB, as the research measured. One process attaches the catalog once; one moment before the measured ones is not counted; no answer is cached. Two at once are two threads of that process, each with its own cursor.
- A fresh pod for each of rules 1, 2 and 3's concurrency, so that each `memory.peak` is that run's.
- A temporary NetworkPolicy `c046-measure-seaweedfs` admits pods labelled `app.kubernetes.io/name: c046-measure` to SeaweedFS's ports 8333 and 8181, and is deleted after the run. The harness pods carry that label.
- The lake-lag sampler is a pod of its own, `c046-measure-lag`; its wall time is the one at which the query's answer arrives.
- Latency is read from the Clean topic's append times within its retention, as SPIKE-05 did.
- Rule 6 reads `max_over_time(container_memory_working_set_bytes{id="/"}[7d])` from prod's Prometheus, the query of 05.3-MEASUREMENTS.md, and records how much of the 7 days prod holds.
- Rule 10's scan runs once in the reader pod on `lake.c046.positions`.
- Rule 11 sets `PLATFORM_BACKLOG_WINDOW=270s` on nonprod's `console-server` Deployment, reads the time from the pod's start to its "replayed ... record(s) of history" line and removes the variable.

**Order.** Rules 8, 9 and 13 (they set the look-ahead, the gap threshold and the look-back); the day is written; the replay starts and runs 2 minutes; rule 14 during the compaction; rules 1, 2 and 3; rules 7, 4 and 5 in one 30-minute window (10 minutes before the requests, 10 with them, 10 after); rules 10, 12 and 11; rule 6.

**Tear-down.** `DROP TABLE ... PURGE` on both tables and `DROP NAMESPACE lake.c046`, which SPIKE-05 used, so no orphan-file removal is needed; the harness pods and the NetworkPolicy deleted; port-forwards ended.

### Inventory of nonprod's lake

Read-only, DuckDB 1.5.6 on the developer's machine through a port-forward, under `mise run nonprod:run`, on 2026-12-21. Days are UTC days of `ingest_time`. A complete day has 1,440 minutes with a report.

| Table | UTC day | Source | Rows | Minutes with a report | First and last `ingest_time` |
| --- | --- | --- | --- | --- | --- |
| positions | 2026-12-14 | test | 3 | 1 | 18:47:13 to 18:47:56 |
| positions | 2026-12-15 | live | 4,310,517 | 55 | 15:46:27 to 16:42:42 |
| positions | 2026-12-15 | test | 437 | 21 | 15:44:06 to 23:45:40 |
| positions | 2026-12-16 | test | 435 | 17 | 01:04:21 to 20:40:30 |
| positions | 2026-12-17 | test | 647 | 22 | 13:30:11 to 17:00:16 |
| positions | 2026-12-18 | test | 13 | 10 | 14:00:08 to 22:16:37 |
| positions | 2026-12-19 | live | 2,225,485 | 123 | 21:57:13 to 23:59:59 |
| positions | 2026-12-19 | test | 8 | 8 | 13:27:37 to 19:04:17 |
| positions | 2026-12-20 | live | 31,592,686 | 880 | 00:00:00 to 19:39:12 |
| positions | 2026-12-20 | test | 60 | 15 | 13:42:02 to 21:05:02 |
| positions | 2026-12-21 | live | 20,543,424 | 237 | 04:55:06 to 15:19:15 |
| positions | 2026-12-21 | test | 3 | 3 | 12:38:38 to 15:12:18 |
| stop_events | 2026-12-15 | live | 83,131 | 55 | 15:46:28 to 16:42:42 |
| stop_events | 2026-12-15 | test | 6 | 3 | 18:44:12 to 18:48:36 |
| stop_events | 2026-12-16 | test | 12 | 5 | 15:33:55 to 20:39:02 |
| stop_events | 2026-12-17 | test | 18 | 6 | 13:31:39 to 16:59:35 |
| stop_events | 2026-12-19 | live | 47,965 | 123 | 21:57:14 to 23:59:59 |
| stop_events | 2026-12-20 | live | 621,645 | 880 | 00:00:00 to 19:39:12 |
| stop_events | 2026-12-20 | test | 1 | 1 | 15:00:48 |
| stop_events | 2026-12-21 | live | 427,535 | 237 | 04:55:06 to 15:19:15 |

**Nonprod holds no complete UTC day of `live` rows**: the fullest, 2026-12-20, has a report in 880 of its 1,440 minutes and ends at 19:39. No row of either table is undecoded. The positions were read at 18:13:30Z and the stop events at 18:19:52Z, with `live-feed` off, so no live row arrived between the two. The live days hold one stop event for every 46 to 52 positions; the built day holds one for every 30.

## Result

Not run yet.
