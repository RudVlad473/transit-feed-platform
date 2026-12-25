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

**Harness.** In `build/06-measure/`, gitignored and never committed; every query in a `.sql` file there. Its downloaded extensions were removed at the close of phase 6 (2026-12-25).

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

Run on 2026-12-22, times in UTC. Six rules are Met and four Missed. Three of the misses (1, 3 and 6) were the user's to decide, below.

| # | Rule | Reading | Verdict |
| --- | --- | --- | --- |
| 1 | p95 moment time at most 5.0 s at a CPU limit of 1, then 2 | p95 40,174 ms at 1 (p50 27,366, max 43,834); 30,658 ms at 2 (p50 21,530, max 34,233) | **Missed** |
| 2 | Two at once: p95 at most 8.0 s | No p95: the reader was OOM-killed at its 1 GiB limit (1,073,741,824 bytes) answering the first pair, 0 of 20 answered | **Missed** |
| 3 | Reader memory limit at most 1 GiB | Largest `memory.peak` 880,316,416 bytes, so the limit is 1,207,959,552 bytes (1,152 MiB) | **Missed** |
| 4 | Live p95 with requests at most 500 ms above the p95 before | 9,774 ms before, 7,733 ms with requests: 2,041 ms lower | **Met** |
| 5 | Nonprod node working set at most 7,730,941,132 bytes | 6,417,059,840 bytes | **Met** |
| 6 | Rule 3's limit plus prod's largest working set at most 7,972,533,043 bytes | 1,207,959,552 + 7,909,277,696 = 9,117,237,248 bytes | **Missed** |
| 7 | Lake lag p99 at most 180 s | p99 72,595 ms over 180 samples (p50 42,129, p99.9 and max 73,398) | **Met** |
| 8 | A look-ahead covering 99.9% | 99.951% of 82,840,473 reports within 60 s (30 s covers 99.746%) | **Met** (60 s) |
| 9 | Gap threshold at most 300 s | Longest stretch without a report 29,994 ms, so 60 s | **Met** (60 s) |
| 10 | Index scan times 8 at most 300 s | 6,681 ms times 8 is 53,448 ms | **Met** |
| 11 | Restart refill (informational) | 24.2 s from the container's start to the line; the replay itself 6,906 ms, 203,901 records | No verdict |
| 12 | Answer size (informational) | 2,927,468 bytes, 589,164 gzipped | No verdict |
| 13 | Halt look-back | Longest halt 102,104 s (28 h 22 min), so 1,710 minutes | No verdict |
| 14 | Reads during upkeep (informational) | p95 93,116 ms over 10 moments (p50 21,046) | No verdict |

### Settings

| Setting | Value | From |
| --- | --- | --- |
| Reader CPU limit | Not set: the user's decision | Rule 1 |
| Reader concurrency | 1 | Rule 2's "If missed" |
| Reader memory limit and request | 1,152 MiB by the rule's arithmetic, over its 1 GiB ceiling: the user's decision | Rule 3 |
| `console-server` retention | 270 s (180 + 72.6 + 10 = 262.6, rounded up to 30) | Rule 7 |
| Look-ahead | 60 s | Rule 8 |
| Gap threshold | 60 s | Rule 9 |
| Halt look-back | 1,710 minutes by the rule; see "The halt look-back" below | Rule 13 |
| Gap index | The scan fits the rule, which names no choice between a kept and a per-day index for that case | Rule 10 |

### Decisions on the missed rules

Decided by the user on 2026-12-22.

- Rule 1: the 5 s target stays. The read path is reworked and measured again before the reader is planned: a compaction that sorts, the shorter halt look-back and a faster cleaning pass, which may stop running the processor's `decide` unchanged. The trail stays 180 s.
- Rule 2: none needed, the rule sets concurrency 1.
- Rule 3: decided after the rework's memory readings.
- Rule 6: no work of this phase is pushed until the reader fits prod's memory.
- Rule 13: the look-back is 60 minutes, not the 1,710 minutes the rule gives. This changes a rule after its reading was seen.

### Where a moment's time goes (rule 1)

Medians in milliseconds. "Rest" is what is not a query: `decide` per Vehicle, the cut at T, thinning, ageing out and the JSON.

| Run | Moments | Position read | Stop-event read and pairing | Rest (median, smallest) |
| --- | --- | --- | --- | --- |
| Rule 1, CPU limit 1 | 20 | 9,735 | 9,759 | 7,010, 5,865 |
| Rule 1, CPU limit 2 | 20 | 6,522 | 6,636 | 6,853, 5,650 |
| During rule 4's requests, CPU limit 1 | 27 | 7,675 | 6,235 | 6,159, 5,300 |

- A moment reads about 470,000 positions. The part that is not a query was never under 5,300 ms, so faster reads alone do not bring this reader under rule 1's 5 s.
- The server was busy: its load average was 14 to 19 on 8 cores during these runs, against about 5 before the load, and one `docker stats` sample showed prod's node at 3.8 cores and nonprod's at 3.6. The reader was throttled by its own limit in 11 of 6,009 periods in the run at 1.
- The compacted day cannot be pruned well by time. `compact_day.sql` names no sort, and its 12 large files each span 1.8 to 10.6 hours of `ingest_time` in one row group of about 5.7 million rows. One 5-minute window read downloaded 187 MiB from 9 of 13 files. Prod's upkeep runs the same statement; prod's file layout was not read.

### The other readings

- Rule 2: the container's state read `OOMKilled`, exit 137; the kernel logged an anonymous resident set of 1,044,652 kB. The node's other pods had no OOM kill in the run.
- Rule 3: the `memory.peak` of the reader container was 754,679,808 bytes in rule 1's run at 1 CPU, 880,316,416 at 2 CPUs, 727,560,192 in the pod of rule 4's window and 617,398,272 in rule 14's. At a CPU limit of 1 alone the arithmetic gives 1,024 MiB, with 4.3 MiB to spare; the rule names the largest peak at the concurrency, so the run at 2 CPUs counts.
- Rule 4: 454,995 records before, 442,377 with requests, 410,196 after; p50 4,527, 3,709 and 2,617 ms; p95 9,774, 7,733 and 6,049 ms. The windows differ from each other by more than the 500 ms the rule allows, so the reading shows no slowdown from the reader and could not have resolved one of 500 ms. Moments took over 10 s, so the requests ran back to back: 27 in the 10 minutes, not 60.
- Rule 5: 5,792,739,328 bytes before the requests and 5,864,976,384 after. The largest of the whole run was 7,196,901,376, during the compaction.
- Rule 6: prod's Prometheus held 3 days and 23.5 hours of the 7 days (samples from 2026-12-18T15:47:57Z). The peak was at 2026-12-19T02:35:15Z, when the processor held 2,113 MiB and `history-upkeep` 1,239 MiB. Without any reader prod's peak leaves 63,255,347 bytes (60 MiB) under the rule's line, so no limit meets it. Since release 0.32.0 (the 23 hours before the reading) the peak was 7,297,753,088 bytes, which with 1 GiB is still over.
- Rule 7: retention is 270 s.
- Rule 10: 4,488 buckets of the 68.4 million rows. Rule 9's live day held 83.0 million.
- Rule 12: the moment with the largest answer of rule 1's 20 (03:20:40 of the built day): 1,342 vehicles, 63,063 points, 2,875 halts. The built day has a stop event for every 30 positions, so it overstates the halts of a live answer.
- Rule 14: all 10 moments started between 15:44:52 and 15:50:16, inside the positions rewrite, with the 1,710-minute look-back. With a 60-minute one, 10 moments started between 15:54:04 and 15:57:10, also inside it: p50 19,066 ms, p95 28,791.

### The halt look-back (rule 13)

398,717 arrivals on the live day, 10,555 without a later departure from the same Stop (left out), 388,162 paired. The longest pair, 102,104 s, is not one halt: it is an arrival whose departure was never reported, paired with the departure after a later visit. Of 3,562 pairs over an hour, 3,005 have another arrival at that Stop in between. Pairing only when the Vehicle's next stop event is that departure, a reading the rule does not ask for, gives a longest of 42,556 s (11 h 49 min), a p99.99 of 1,947 s and 12 pairs over an hour out of 377,977.

The rule's value was used in rules 1, 2, 3, 4, 12 and 14. Its cost, read on 10 moments at a CPU limit of 1 on the compacted day under the load: with a 60-minute look-back p50 14,639 ms and p95 21,188, the stop-event read's median 2,528 ms.

### The live day (rules 8, 9 and 13)

UTC day 2026-12-21 of prod's lake, read between 14:58:47 and 15:09:50. It is complete: a report in all 1,440 minutes, 82,974,025 positions, all `live`, and no offset missing in either table from the day's start to 06:00 on 12-22 (95,042,870 positions, 1,934,421 stop events). Prod's SeaweedFS held at most 665,550,848 bytes of anonymous memory during the read, with no restart.

Stretches of 2 s or longer without a report:

| From | Seconds | Cause |
| --- | --- | --- |
| 08:21:03 | 30.0 | None looked up, so not counted as an outage |
| 13:57:03 | 14.9 | None looked up, so not counted as an outage |
| 15:36:57 | 6.0 | Outage: release 0.32.0 restarted the ingest |
| 14:02:07 | 3.6 | None looked up, so not counted as an outage |

Counting any of the first three as an outage leaves rule 9 at 60 s.

### The run

| What | When |
| --- | --- |
| Day partition written | 15:17:47 to 15:37:05 |
| Replay | 15:37:17 to 17:12:21, 1,200 reports a second |
| Compaction | 15:43:28 to 16:06:59 |
| Rule 1 | moments started 16:09:34 to 16:18:27, then 16:22:26 to 16:29:22 |
| Rule 2 | 16:30:48 to 16:31:45 |
| Rules 7, 4 and 5 | 16:34:16 to 17:04:16, requests from 16:44:46 to 16:54:51 |
| Rules 10, 12 and 11 | 17:06 to 17:08 |

- Day partition: 68,400,000 positions in 1,441 files (1,602,545,402 bytes) and 2,280,024 stop events (92,447,332 bytes); the server had 173 GB free of 314 before. 5,489 positions and 177 stop events carry an `ingest_time` before 00:00, from old reports at the capture's start, and sit in the 11-25 partition.
- Compaction: positions 1,440 files to 12 in 1,329.7 s, stop events 1,440 to 1 in 80.5 s. The pod's `memory.peak` was at least 1,421,656,064 bytes of its 1.5 GiB.
- Replay: 6,843,409 reports and 114,056 stop events sent, one capture second stretched to 1.307. The capture started over at about 16:52, inside rule 4's window with requests. The rows stay in `lake.history`.

### Where the run differed from the setup

- Nonprod ran images older than the working tree (from before plan 06-05's move). Their `compact_day.sql` and `create_history_tables.sql` are identical to the tree's.
- The halts are paired in DuckDB SQL, not in Python: a 1,710-minute look-back is millions of rows. A new arrival replaces a Vehicle's open one.
- The first write of the day was stopped after one copy by the developer machine's out-of-memory guard. The tables were dropped with `PURGE` and written again.
- The harness has no web server, so the reader's memory readings do not include one.

### Tear-down

Read back after it: no object named `c046` or `measure` in `hsl-platform`, the only NetworkPolicies the platform's three, no object under a `c046/` directory in the `history` bucket, the namespaces of the catalog only `history`, `console-server`'s environment as before rule 11, the tunnel closed. Prod was only read.

## Rework

Written on 2026-12-22, after the Result above and before any reading of the reworked read path on the cluster. It follows the user's decision on rule 1. The rule table is unchanged.

### What changes

1. **Compaction sorts by time.** `rewrite_data_files` with `strategy => 'sort'` on `ingest_time`, the day as one file group, files of 128 MiB, the table property `write.parquet.row-group-size-bytes` at 4 MiB, the sort's shuffle compressed with zstd (`spark.io.compression.codec`). The options are those of Iceberg 1.12's [Spark procedures](https://iceberg.apache.org/docs/latest/spark-procedures/) and [table properties](https://iceberg.apache.org/docs/latest/configuration/), read on 2026-12-22.
2. **Halt look-back 60 minutes.**
3. **One cleaning loop** in place of `decide` per report: the same rule written inline, one Vehicle's state in local variables, the rows ordered by Vehicle and then by arrival. The rows come from DuckDB as column arrays (`numpy` 2.5.5, already in `uv.lock` and the processor's image) and become Python objects 20,000 at a time.

The 180 s trail, the 60 s warm-up, the 60 s look-ahead and what the answer holds stay. The order of the Vehicles within an answer changes (by Vehicle, not by first report).

### The loop against `decide`, on captured reports

On this machine, the whole of `data/hfp-vp-0800-full.jsonl` (7,088,130 reports, 1,375 Vehicles). The capture carries no receive time, so both comparisons ran under two ingest times: the day partition's (the later of `tst` and `tsi`, plus 200 ms), which never makes a report late, and one taken from arrival order (the median `tst` of the 1,000 reports around it, plus 200 ms), under which `decide` drops 9,922 reports as too old.

- Every report: the same reports kept, with the same capped times, under both.
- 138 whole moments (69 under each), and 3,000 streams of random reports: answers byte-identical once the Vehicles are in one order.
- The reader's own path (its SQL, its fetch, its loop) over a local database: 22 moments identical, with both ways of fetching.
- The comparison can fail: changing any one of the loop's seven constants by one makes it report a difference.

### What was tried on this machine first

| Tried | Reading | Kept |
| --- | --- | --- |
| Old path against new on one window of 470,000 reports: query, fetch and cleaning | 2.40 s to 0.88 to 0.99 s | Yes |
| Rows ordered by Vehicle and state in local variables, against a dictionary of states in arrival order | Loop 0.56 to 0.28 s, the query's sort 0.11 s dearer | Yes |
| Columns as arrays, against `fetchall` | 0.48 to 0.31 s for the fetch | Yes, in slices: peak 240 MiB against 290 MiB |
| `fetchmany` of 20,000 rows, which holds less | Peak 127 MiB, about 0.2 s slower | Not for the rules; read once on nonprod for information |
| Python's cyclic collector off during a moment | Nothing on the loop, 0.05 s on the fetch | No: it is a switch for the whole process |
| Sort with file groups of 128 MiB | The groups' time ranges overlap: each took files from all over the day. One window touched 5.5 row groups, 9.8 MiB | No |
| Sort as one file group | Files with disjoint time ranges. One 300 s window touches 4.5 row groups, 7.9 MiB of the reader's columns, against 187 MiB downloaded on nonprod before | Yes |

The sort was tried in the processor's image under the upkeep's limits (1 CPU, 1.5 GiB), on 15,200,000 positions (356 MB) in a file-system catalog. It took 202 s, reached the memory limit with no OOM kill, and its `/tmp` peaked at 1,087,856,200 bytes. The upkeep's `/tmp` volume is 512 MiB, so the compaction as reworked does not fit the upkeep as deployed.

### What counts as met

- Rules 1, 2, 3 and 14 are read again as written above, with the 60-minute look-back.
- Rule 6's arithmetic is redone with rule 3's new limit and the prod working set already recorded (7,909,277,696 bytes). Prod is not read again.
- Rules 4 and 5 are read again only if the reader's CPU limit or concurrency differs from what they were read at (1 CPU, 1 request at a time).
- Each moment records its position read (query and column arrays), its stop-event read, its cleaning (with the rows' conversion to Python), its response and the server's load average.

Read besides, with no verdict: 10 moments on the day before it is compacted, which is what a moment of the current day reads; one run with `fetchmany`; the sorted compaction's time, `memory.peak` and `/tmp`; and, on nonprod's `live` rows, how many Vehicles a moment's answer holds against how many reported in the 30 s before it. That last one is here because the age limit is measured from the newest Ingest time among the answer's reports, and a late report ingested after the moment can move it.

### Setup of the run

As the first run's, with these differences. The day is built again by the same script. The compaction pod runs the sorted statement with a 12 GiB `/tmp` volume in place of 512 MiB. The reader pod also installs the `numpy` wheel, pinned by the hash in `uv.lock`. Order: the day is written; the replay runs 2 minutes; the 10 uncompacted moments; rule 14 during the compaction; rules 1, 2 and 3; the other readings.

## Rework result

Run on 2026-12-22 on nonprod, times in UTC, after the rules above were committed (c05b1deb). The read path meets rule 1 at a CPU limit of 2, not at 1. Rule 4 read as missed at a limit of 2 and as met at 1, so rules 1 and 4 do not give one CPU limit; that is the user's to decide.

| # | Rule | Reading | Verdict |
| --- | --- | --- | --- |
| 1 | p95 moment time at most 5.0 s at a CPU limit of 1, then 2 | p95 6,279 ms at 1 (p50 5,215, max 6,769); 4,335 ms at 2 (p50 3,654, max 4,740). First run: 40,174 and 30,658 ms | **Met** (at 2) |
| 2 | Two at once: p95 at most 8.0 s | p95 8,260 ms at a CPU limit of 2 (p50 6,781, max 8,784), 20 of 20 answered, no OOM kill | **Missed** |
| 3 | Reader memory limit at most 1 GiB | Largest `memory.peak` at concurrency 1 548,679,680 bytes, so the limit is 939,524,096 bytes (896 MiB) | **Met** |
| 4 | Live p95 with requests at most 500 ms above the p95 before | At a CPU limit of 2: 3,881 ms before, 4,983 ms with requests, 1,102 ms higher. Repeat at 1: 5,858 ms before, 5,685 ms with requests, 173 ms lower | **Missed** at 2; met at 1 on the repeat |
| 5 | Nonprod node working set at most 7,730,941,132 bytes | 6,219,059,200 bytes (6,148,521,984 in the repeat). The largest of the whole run was 6,951,104,512, during the compaction | **Met** |
| 6 | Rule 3's limit plus prod's largest working set at most 7,972,533,043 bytes | 939,524,096 + 7,909,277,696 = 8,848,801,792 bytes, over by 876,268,749. Prod was not read again | **Missed** |
| 14 | Reads during upkeep (informational) | p95 15,652 ms over 10 moments (p50 11,621) at a CPU limit of 1, during the sorted compaction of the positions. First run: 28,791 ms with the 60-minute look-back | No verdict |

Rule 2 sets the concurrency to 1, as before. Rule 6 stays with the user's decision of 2026-12-22: no work of this phase is pushed until the reader fits prod's memory. Without any reader prod's recorded peak leaves 60 MiB under the line, so the rework alone cannot settle it.

### Rule 4's two windows

| Window | CPU limit | p50 | p95 | p99 | Records |
| --- | --- | --- | --- | --- | --- |
| Before | 2 | 2,175 | 3,881 | 5,118 | 449,510 |
| With requests | 2 | 2,486 | 4,983 | 7,092 | 451,951 |
| After | 2 | 2,472 | 5,075 | 6,916 | 448,038 |
| Before | 1 | 2,729 | 5,858 | 8,025 | 434,714 |
| With requests | 1 | 2,700 | 5,685 | 8,405 | 448,123 |
| After | 1 | 2,605 | 5,631 | 7,476 | 441,845 |

The quiet window after the requests at a CPU limit of 2 read higher than the one with them, and the six windows range from 3,881 to 5,858 ms. **Rule 4's reading cannot resolve an effect of 500 ms**, as in the first run: it shows no slowdown that the reader caused and cannot exclude one of up to about 1 s. By the rule as written, a CPU limit of 2 is missed and the repeat at 1 is met; a limit of 1 misses rule 1 by 1.3 s.

### Settings after the rework

| Setting | Value | From |
| --- | --- | --- |
| Reader CPU limit | Not set: the user's decision. Rule 1 needs 2, rule 4's repeat points at 1 (request 500m, as measured) | Rules 1 and 4 |
| Reader concurrency | 1 | Rule 2's "If missed" |
| Reader memory limit and request | 896 MiB, at either CPU limit | Rule 3 |
| `console-server` retention | 270 s | Rule 7, not read again |
| Look-ahead | 60 s | Rule 8 |
| Gap threshold | 60 s | Rule 9 |
| Halt look-back | 60 minutes | The user's decision on rule 13 |

### Decisions after the rework

Decided by the user on 2026-12-22.

- Reader CPU limit: 2. Rule 4's miss at 2 is treated as noise; this reads the rule otherwise than it is written. A slowdown of the live path of up to about 1 s is not excluded.
- The sorted compaction gets its own plan in phase 6.
- The age limit of a past moment is measured from the newest ingest time at or before the moment. The planner also checks `console-server`'s buffer answer for the same case.
- A moment of the current day may take longer than 5 s. Nothing is added to compact today's hours.

### Where a moment's time goes

Medians in milliseconds. The position read is the query and its column arrays; cleaning includes turning those into Python objects, which the first run counted in the position read.

| Run | CPU limit | Moments | p50 | p95 | Position read | Stop events and halts | Cleaning | Response | Server load |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rule 1 | 1 | 20 | 5,215 | 6,279 | 2,116 | 1,397 | 1,457 | 297 | 12.4 to 14.3 |
| Rule 1 | 2 | 20 | 3,654 | 4,335 | 1,340 | 893 | 1,231 | 245 | 11.7 to 13.4 |
| Rule 2, two at once | 2 | 20 | 6,781 | 8,260 | 2,686 | 1,400 | 2,537 | 279 | 12.8 to 15.9 |
| Rule 4's requests | 2 | 60 | 3,942 | 5,097 | 1,526 | 934 | 1,269 | 251 | 10.2 to 14.5 |
| Rule 4's repeat | 1 | 60 | 4,916 | 6,371 | 1,979 | 1,279 | 1,348 | 265 | 9.0 to 15.6 |
| Rule 14, during the sort | 1 | 10 | 11,621 | 15,652 | 3,786 | 6,724 | 1,652 | 336 | 16.2 to 18.2 |
| Before compaction | 1 | 10 | 8,629 | 10,106 | 2,324 | 4,523 | 1,340 | 279 | 12.4 to 16.1 |
| Before compaction | 2 | 20 | 5,253 | 6,745 | 1,691 | 2,061 | 1,348 | 279 | 13.4 to 16.4 |
| `fetchmany`, streamed | 2 | 20 | 4,502 | 5,892 | 985 | 990 | 2,296 | 242 | 12.7 to 14.5 |

- **Rule 1's margin is thin.** The 60 moments requested during rule 4's window, at the same CPU limit of 2, read p95 5,097 ms.
- **The server was busy**, at a one-minute load of 10 to 18 on 8 cores, which is where the first run stood (14 to 19).
- **One window's position read now downloads 12.2 MiB from 1 data file** in 52 requests, against 187 MiB from 9 files. The compacted day is 12 files of disjoint time ranges with 40 to 44 row groups of about 138,000 rows, and one small file of the 5,489 reports before midnight.
- **A moment of the current day does not meet 5.0 s.** The upkeep compacts a day after it has ended, so such a moment reads that day's small files. Read on the pre-compaction snapshot (1,441 files a table) p95 was 6,745 ms at a CPU limit of 2. No rule covers this case.
- Streaming the rows with `fetchmany` peaked at 432,680,960 bytes in place of 528,273,408 to 548,679,680, and was slower.

### The sorted compaction

On the built day, under the upkeep's CPU and memory limits, while the replay ran: positions 1,440 files to 12 in 1,757.8 s (first run, without the sort: 1,329.7 s), stop events 1,440 to 1 in 87.1 s. `memory.peak` 1,611,243,520 bytes, at the 1.5 GiB limit, with no OOM kill. `/tmp` was read at up to 3,465,335,324 bytes during the positions, by samples minutes apart, so the true peak may be higher. **The upkeep's `/tmp` volume is 512 MiB**, so this compaction does not run as deployed.

### The age limit at a past moment

A finding about the planned reader, not about the rework. 06-RESEARCH.md drops a Vehicle whose newest report is more than 30 s behind the newest among all of them. The read window holds reports ingested up to 60 s after the moment, so one late report among them, with an Event time before the moment, moves "the newest" past it, and nearly every Vehicle is dropped. The harness does the same, in both runs.

On nonprod's `live` rows of 2026-12-20, one moment an hour, 14 moments had reports:

| Moment | Vehicles reporting in the 30 s before | Vehicles in the answer | Reports ingested over 30 s after it |
| --- | --- | --- | --- |
| 12:07 | 672 | 4 | 129 |
| 13:07 | 677 | 531 | 0 |
| 19:07 | 575 | 2 | 142 |

The other 11 answers held 99% or more of the reporting Vehicles. 13:07 lost 146 Vehicles with no report ingested over 30 s late: a shorter delay moves "the newest" too, but which report did it was not checked. The built day has no late report, so the moment times above are of full answers.

### Where the rework run differed from its setup

- Nonprod still ran the images of the first run.
- Rule 4 missed at a CPU limit of 2, so its repeat ran a second 30-minute window. The readings on the pre-compaction snapshot, with `fetchmany` and of the download and file layout were taken between the two windows.
- The reading before compaction at a CPU limit of 2 was not in the setup. It reads the compacted day's last appended snapshot.
- The age-limit reading was taken while the compaction ran.
- The replay's capture started over at about 20:01, between the two windows.

### What the later plans must change

- **The upkeep's compaction** (no plan of this phase holds it): `compact_day.sql` with the sort as above; `write.parquet.row-group-size-bytes` on both tables, for the existing ones too; zstd shuffle; a `/tmp` volume that holds the spill, about 4.2 GB for prod's 83 million rows by scaling 3.47 GB for 68.4 million, which was not measured. Days compacted before the change stay unsorted until rewritten or deleted.
- **The reader**: the CPU limit the user decides, 896 MiB, concurrency 1; the one-loop cleaning pass, held to `decide` by a test that compares them, with the rows ordered by Vehicle and then by arrival; `numpy` as the fetch; halts paired in the query, as the harness does (pairing 60 minutes of stop events in Python was not measured); a look-back of 60 minutes.
- **The age limit**: the reader needs a definition of "the newest" that a late report cannot move, for instance the newest Ingest time at or before the moment. `console-server`'s buffer answer has to be checked against the same case.

### Tear-down

Read back after it: no pod or NetworkPolicy named `c046` or `measure` in any namespace, the only NetworkPolicies of `hsl-platform` the platform's three, no object under a `c046/` directory in the `history` bucket, the catalog's namespaces only `history`, the sampler on the server gone, the tunnel closed, the cluster lock released at 20:40. The replay's rows stay in `lake.history` with `feed_source` `test`. `console-server` was not changed in this run. Prod was not read.

## The upkeep's sort at prod's row count

Run on 2026-12-23 on nonprod, times in UTC, for plan 06-15. It reads the upkeep as deployed (`compact_day.sql` with the sort, 4 MiB row groups, zstd shuffle, 1 CPU, 1,536 MiB, a `/tmp` volume of 12 GiB) on one day of the size of prod's.

**The day** was built from nonprod's `live` rows of 2026-12-20 and 2026-12-21 (52,136,110 positions, no repeated Kafka offset), moved onto 2026-12-22 by time of day, plus a copy of 12-20 moved 7 hours on within the day: 83,728,796 positions and 1,670,825 stop events in `lake.upkeep_trial`. Each table was 1,260 files by appended time, not 1,440: neither source day has a report at the hours that landed on 21:00 to 23:59.

**The run** was a pod made from the deployed CronJob's template, calling `run_upkeep` for the two scratch tables in one session, as the job does for the real ones.

### Readings

| Reading | Value | When |
| --- | --- | --- |
| Positions, `compact_day` (all six steps) | 1,990.8 s (2,030.0 s) | 15:34:58 to 16:08:48 |
| Stop events, `compact_day` (all six steps) | 63.0 s (76.7 s) | 16:08:48 to 16:10:04 |
| Peak of `/tmp`, `du` in the pod every 5 s | 4,400,652,288 bytes, 52.6 a row | 15:49:04 |
| Peak of `/tmp`, kubelet's `usedBytes` | 4,319,862,784 bytes | first read 15:49:30 |
| `memory.peak` (limit 1,610,612,736) | 1,612,410,880 bytes; `memory.events`: `max` 1,130, `oom` 0, `oom_kill` 0; no restart | 16:10:25 |
| Largest working set of the pod | 1,359,622,144 bytes (1,297 MiB) | 15:51:29 |
| Largest working set of the node (stop line 7,730,941,132) | 6,249,803,776 bytes; 5,016,444,928 before the run | 16:09:59 |
| OOM kills on the node | None new (the counter read 3 before and after) | whole run |
| Positions after | 16 files, 2,193,577,498 bytes, 815 row groups, no two files' Ingest time ranges overlapping | |
| Stop events after | 1 file, 54,870,635 bytes, 41 row groups | |
| `write.parquet.row-group-size-bytes` | 4194304 on both scratch tables and both `lake.history` tables | |

### The volume's limit

The rule, fixed in the plan before the run: the smallest multiple of 4 GiB that is at least twice the largest `/tmp` reading, scaled to 83,000,000 rows.

4,400,652,288 / 83,728,796 × 83,000,000 = 4,362,347,930 bytes; twice that is 8,724,695,860, so **12 GiB**. The volume stays as deployed. The kubelet's reading alone would have given 8 GiB, with 25,411,317 bytes to spare: it read 80,789,504 bytes under the peak that `du` saw.

The scaled figure of 4.2 GB in "What the later plans must change" was close: 4.4 GB was measured. The job's working set of 1,297 MiB is 58 MiB above the 1,239 MiB that prod's upkeep held at the moment of its node's peak.

### Not measured

- Prod itself. The first night that sorts there is checked as [PROD.md](../engineering-practices/PROD.md#looking-at-it) says.
- Expiring snapshots and removing orphan files after a day of one-minute commits: the scratch positions had one commit an hour, and `delete_expired_days` had nothing to delete.
- A Job's deadline and retry (this was a bare pod), and the server's load during the run.
- A sorted day of nonprod's own rows: the rerun of 2026-12-22 found that day already compacted, without a sort.

### How it was run

- The source days' data files were first copied whole to this machine. Spark reading them through the `kubectl` port-forward stalled it, and a plain copy stalled it once too, so the copy was retried on a new forward.
- Afterwards: the scratch tables were dropped with their files and the namespace dropped; the catalog's namespaces read only `history`; every object of the `history` bucket was under the two real tables' directories; no trial pod, sampler, forward or local container remained.

## After the build

Read on 2026-12-25 (UTC) for plan 06-14, on the built reader in nonprod at commit `41d6b811` and, read-only, on prod. `live-feed` was off, no day was built and no setting was changed.

### The day that was timed

**Nonprod holds no sorted day of full size.** Rows and Ingest time range of each data file of `lake.history.positions`' current snapshot (`iceberg_metadata` for the files, `parquet_metadata` for `num_rows` and the `ingest_time` statistics, at 16:04:17). A day is sorted when no two of its files' ranges overlap; C-046's day size is 68,400,000 rows.

| Day        | Rows       | Files | Files overlapping an earlier one |
| ---------- | ---------- | ----- | -------------------------------- |
| 2026-12-18 | 13         | 1     | 0                                |
| 2026-12-19 | 2,225,493  | 1     | 0                                |
| 2026-12-20 | 31,592,746 | 7     | 5                                |
| 2026-12-21 | 20,543,429 | 5     | 2                                |
| 2026-12-22 | 15,200,528 | 4     | 3                                |
| 2026-12-23 | 144,051    | 1     | 0                                |
| 2026-12-24 | 245        | 1     | 0                                |

So the largest sorted day, 2026-12-19 (one file of one row group, written before the 4 MiB row groups), was taken for the memory reading, and **its times get no verdict**. The 5 s of rule 1 has not been read on the built service.

2026-12-20, the largest day nonprod holds and not sorted, was then read the same way. The plan did not ask for it; it is here because a day compacted before the release stays unsorted on prod.

### The moments

20 moments, one at a time, through `GET https://nonprod.hsl-rudvlad473.duckdns.org/api/v1/snapshots:lookup?at=<instant>` from the developer's machine, spread as rule 1 spreads them over the day's first and last `ingest_time`, `history-reader` restarted before each set.

| Reading                                   | 2026-12-19 (sorted)  | 2026-12-20 (unsorted) |
| ----------------------------------------- | -------------------- | --------------------- |
| Asked                                     | 16:18:49 to 16:19:28 | 16:21:11 to 16:23:01  |
| Rows of the day                           | 2,225,493            | 31,592,746            |
| Moments holding a Vehicle                 | 5                    | 14                    |
| p50                                       | 0.48 s               | 2.87 s                |
| p95 (19th smallest)                       | 1.86 s               | 7.30 s                |
| Slowest                                   | 4.72 s               | 12.59 s               |
| Answers of 503                            | 0                    | 0                     |
| `memory.peak`, after the start's scan     | 476,397,568          | 417,906,688           |
| `memory.peak`, after the 20 moments       | 566,747,136          | 757,796,864           |
| Left under 896 MiB (rule 3 wants 300 MiB) | 355 MiB              | **173 MiB**           |
| Reader's working set, at rest             | 364,392,448          | not read              |
| Reader's working set, largest in the run  | 462,127,104          | 591,790,080           |
| `console-server`'s working set, at rest   | 185,212,928          | not read              |
| `console-server`'s working set, largest   | 187,584,512          | 214,298,624           |
| Node's working set, largest in the run    | 5,638,696,960        | 5,791,969,280         |

`memory.peak` is `/sys/fs/cgroup/memory.peak` in the reader's pod. The working sets are `max_over_time(container_memory_working_set_bytes{...}[75s])`, `[150s]` for the second set, from nonprod's Prometheus just after each set; at rest is one reading 60 s after the start (5,519,740,928 for the node). No pod restarted and `memory.events` counted no `max` and no OOM.

**The limit of 896 MiB stands on the reading the plan named, and not on the unsorted day**, where 173 MiB were left. Nothing was changed; the user decides.

### Rule 6 for prod, redone

Prod was read at 16:09 through `mise run prod:metric`, read-only. Its newest release is of 2026-12-21 (replicas created 15:36:58).

| Term                                     | Bytes             | From                                                                                                                                      |
| ---------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Node's largest working set since release | 7,457,894,400     | `max_over_time(container_memory_working_set_bytes{id="/"}[5792m])`; reached 2026-12-23T02:56:15Z                                          |
| The reader's limit                       | 939,524,096       | 896 MiB                                                                                                                                   |
| What the sort adds to the upkeep         | 60,817,408        | 58 MiB, "The upkeep's sort at prod's row count" above                                                                                     |
| `console-server` at 270 s, upper bound   | 308,523,008       | Its limit of 536,870,912 less its 228,347,904 at the node's peak. A bound, not a measurement                                              |
| **Sum**                                  | **8,766,758,912** | Against 7,972,533,043: **missed by 794,225,869**                                                                                          |

- Without the `console-server` term the sum is 8,458,235,904, still over by 485,702,861: the verdict does not depend on the bound.
- At the node's peak the processor held 1,685,913,600, `history-upkeep` 1,276,813,312 and `console-server` 228,347,904. Against that upkeep figure the trial's job holds 79 MiB more, not 58, which changes no verdict.
- The node's peak leaves 514,638,643 bytes under the line, less than the reader held after the unsorted day.
- Over the last 7 days, as rule 6 words it, the peak is still 7,909,277,696 (2026-12-19).
- The processor was evicted several times in this period for its checkpoint volume, so the figures include stretches soon after a start.
