# Phase 7: the measured day

<!-- markdownlint-disable MD013 -->

**Day:** Tuesday 2026-12-22, Helsinki (2026-12-21 22:00 to 2026-12-22 22:00 UTC), read from prod on 2026-12-27 between 01:04 and 01:35 UTC. Serves SPIKE-03 and TUNE-01 (D-03, D-12).

Each measurement was run once. The verdicts on TUNE-01's parameters are readings of this day. No parameter was changed.

## Results

- **Grace period that leaves under 0.1% of reports Late:** 529 s (ingest time minus event time). At today's 180 s, 0.144% are Late.
- **Duplicates on `operator_id`, `vehicle_number`, event time:** 21,382,259 extra copies, 25.96% of all reports, or 35.1% on top of the distinct messages.
- **Rate (1x, D-12):** 953 position reports/s averaged over the day. The peak was 2,218 in one second, 1,779/s over one minute (13:58 UTC) and 1,522/s over one hour (14:00 UTC, 16:00 Helsinki).

## The copy

| What | Where (git-ignored) | Rows |
| --- | --- | --- |
| Positions | `data/phase-07/positions_*.parquet`, 25 files by appended hour, 2026-12-21 22 to 2026-12-22 22 UTC | 83,467,297, of which 82,352,147 ingested in the day |
| Stop events | `data/phase-07/stop_events_*.parquet`, 25 files | 1,710,022, of which 1,687,000 ingested in the day |
| Prometheus samples, 24 h to 2026-12-22 22:00 UTC | `data/phase-07/prometheus/*.json` | staleness, ingest to console, stage age counts, processor drops |

Columns: `operator_id`, `vehicle_number`, `mode`, `event_time`, `ingest_time`, `appended_time`, `delay_seconds`, `feed_source`, `kafka_partition`, `kafka_offset`, `undecoded` (and `event_type` for stop events). No coordinates, route or stop were copied.

**Completeness of the copy:** in both tables the Kafka offsets are contiguous, with none missing and none repeated, and a row was appended at most 0.53 s after its ingest. So the hourly slices by `appended_time` lost nothing.

**Coverage of the day:** all 1,440 minutes and 86,393 of 86,400 seconds hold a position report, and the longest stretch without one was 4 s. No row is undecoded or lacks an event time, and all are `live`. 1,471 Vehicles reported.

**Why this day:** read from prod's Prometheus before the copy. Against 12-23 it had fewer reports dropped as too old (118,563 against 177,321), a lower largest staleness (43 s against 50 s), the same 135 minutes under 50 console records/s, and it is one day further from Christmas. 12-23 was not copied.

## What was filtered before the history

The history holds what the ingest wrote to Kafka, before any cleaning rule: Duplicates and Late reports are in it. These never reach it:

- Event types other than `VP`, `ARR`, `ARS` and `DEP`, and journeys that are not `ongoing`: the MQTT subscription does not ask for them.
- The modes `ubus` and `robot`, and messages with an invalid topic or payload. Their counters read 0 at the end of the day.
- Anything the broker or the connection lost. The subscription is QoS 0, so such a loss cannot be seen or counted. **Completeness against HSL's feed is not verified.**
- A message the ingest dropped for a full producer queue or a serialization failure. The ingest logs these; the logs were not read.
- A delay beyond 7,200 s: the report is kept with a null delay.

## SPIKE-03

### Lateness, positions

Ingest time minus event time over all 82,352,147 reports, Duplicates included. Exact percentiles from a millisecond histogram.

| Percentile | 1 | 50 | 90 | 95 | 99 | 99.5 | 99.9 | 99.95 | 99.99 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Seconds | 0.02 | 0.173 | 4.521 | 11.713 | 39.875 | 43.617 | 528.005 | 1141.792 | 6089.51 |

The smallest value is -2.369 s (0.20% of reports are negative, a Vehicle clock ahead) and the largest 42,977.874 s.

| Grace period, s | Late reports | Share |
| --- | --- | --- |
| 10 | 4,650,164 | 5.647% |
| 30 | 1,749,102 | 2.124% |
| 60 | 153,671 | 0.187% |
| 180 | 118,542 | 0.144% |
| 300 | 104,603 | 0.127% |
| 600 | 75,883 | 0.092% |
| 1800 | 33,634 | 0.041% |

- Under 0.1% first holds at **529 s**. The curve is flat past 60 s: going from 60 s to 600 s halves the Late share.
- Late means ingest minus event, as the processor's `too_old` rule reads it. LIVE-01's other definition (behind the newest event time of the whole Feed) was not computed.
- Cross-check: the processor's `too_old` counter rose by 118,563 in the same 24 h, against 118,542 here at 180 s.
- Stop events (1,687,000): p50 0.241 s, p99 40.0 s, p99.9 437.3 s, largest 41,643.55 s, 0.127% over 180 s.

### Duplicates

82,352,147 reports are 60,969,888 distinct messages.

| Copies of one message | 1 | 2 | 3 | 4 | 6 or more (largest 8) |
| --- | --- | --- | --- | --- | --- |
| Messages | 53,687,074 | 233,264 | 55 | 7,049,395 | 100 |

| Mode | Reports | Extra copies, share of reports |
| --- | --- | --- |
| bus | 46,866,354 | 0.0001% |
| tram | 28,198,428 | 75.0% |
| train | 4,726,738 | 0.0006% |
| metro | 2,548,286 | 9.2% |
| ferry | 12,341 | 0.49% |

- The Duplicates are almost all trams, sent four times. The cause was not established.
- Copies arrive close together: half within 0.049 s of the first, 99.9% within 1.2 s. 42 messages span more than 60 s.
- The processor's `duplicate` counter rose by 16.04 million that day, fewer than the 21.38 million here. It compares only with the Vehicle's last kept report, so a copy of a dropped report is counted under another reason. That explanation is read from `cleaning_rules.py`, not measured.

### Rates

By ingest time, positions only. Stop events add 19.5/s on average.

| Window | Reports/s | When (UTC) |
| --- | --- | --- |
| Whole day | 953.1 | |
| Peak hour | 1,521.6 | 14:00 |
| Peak 5 minutes | 1,645.6 | 14:10 |
| Peak minute | 1,778.6 | 13:58 |
| Peak second | 2,218 | |

The day's distinct messages average 705.7/s.

## TUNE-01

| Parameter | Now | What this day shows | Reading |
| --- | --- | --- | --- |
| Lateness limit | 180 s | 0.144% Late; under 0.1% needs 529 s | Misses the SPIKE-03 line; keep or change is a decision |
| Vehicle age limit | 30 s | 0.030% of gaps exceed it, see below | Not verified |
| Staleness threshold | 10 s | 21 of 17,280 samples above it | Holds on the normal day; see below |
| Delay bound | 7,200 s | Known delays reach the bound | Not verified |
| End-to-end p95 under 5 s | | 4.54 s over the day, ingest to console | Met over the day, not in every window |
| Consumer lag under 10 s | | No series for this day | Not verified |

### Vehicle age limit

Gaps between one Vehicle's arrivals, taking the first copy of each distinct message that is not Late at 180 s (60,869,910 gaps). This approximates the Clean event log: the `not_newer`, `same_position` and `impossible_jump` rules were not applied.

| Gap, s | up to 10 | 10 to 20 | 20 to 30 | 30 to 45 | 45 to 60 | 60 to 120 | 120 to 600 | over 600 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Gaps | 60,839,133 | 11,232 | 1,583 | 1,863 | 795 | 1,552 | 8,502 | 5,250 |

p50 1.0 s, p99 1.58 s, p99.9 4.39 s, p99.99 537 s. Ferries differ: their p99.9 is 360 s, with 60 gaps of 30 to 600 s.

**Not verified:** 17,962 gaps exceed 30 s, and the data cannot tell a Vehicle that went silent while running from one that ended its run and started another.

### Staleness

`staleness_seconds`, sampled every 5 s: p50 1.31 s, p95 2.92 s, p99 5.32 s, p99.9 11.2 s, largest 43.1 s. The 21 samples above 10 s form 7 episodes, the longest 9 samples (about 45 s), in the hours 00, 11, 15 and 16 UTC. Whether each was a real stall that the banner should show was not checked. The history has no ingest silence over 4 s, so the staleness arose after the ingest.

### Delay bound

| Mode | Null delay | p50 of the absolute value, s | p99 | p99.9 | p99.99 |
| --- | --- | --- | --- | --- | --- |
| bus | 0.37% | 71 | 599 | 1,200 | 5,100 |
| tram | 2.24% | 59 | 720 | 6,788 | 7,140 |
| train | 8.02% | 60 | 6,159 | 7,032 | 7,185 |
| metro, ferry | 100% | | | | |

Of 78,607,775 known delays, 417,283 exceed 3,600 s, 216,135 exceed 5,400 s and 16,365 exceed 7,000 s.

**Not verified:** the ingest nulls anything beyond 7,200 s before the history, so the values above the bound are not there, and a null can also be a delay HSL did not send. Trams and trains have values right up to the bound, so it may be cutting real reports or a bad-data cluster; this data does not separate the two.

### End-to-end latency and consumer lag

`ingest_to_console_seconds` over the day (48.48 million records, the Clean event log as console-server received it): p95 **4.54 s**, interpolated between the 3 s and 5 s buckets, with 96.9% within 5 s and 99.8% within 10 s. By 5-minute window: median p95 2.84 s, worst 15.74 s (11:55 UTC), 28 of 288 windows over 5 s, most of them between 15:00 and 16:45 UTC. It ends at console-server, not at the browser.

**Consumer lag is not verified:** `query_offsets_behind_latest` was added on 2026-12-23, after this day, and prod records no lag in seconds.

## Prod's history store during the copy

SeaweedFS's limit is 805,306,368 bytes (768 MiB).

| Reading, bytes | Anonymous (`rss`) | Working set |
| --- | --- | --- |
| Largest in the 60 min before 01:04 UTC | 585,629,696 | 792,088,576 |
| Just before the first query | 544,215,040 | 755,429,376 |
| Largest in the 40 min to 01:40 UTC, the whole copy | 596,094,976 | 794,009,600 |
| At 01:40 UTC, after | 574,963,712 | 774,733,824 |

- No restart (pod `seaweedfs-685df74f4d-xwn8t`, 0 throughout) and no OOM kill on the server (`node_vmstat_oom_kill` rose by 0).
- The working set already stood at 98% of the limit before the copy, and the copy moved it by under 2 MB. It includes page cache that the kernel can reclaim; the anonymous figure is the one that leads to an OOM kill, and it peaked at 74% of the limit.
- Prometheus shows larger values in the last 5 days, from before this work: 755,720,192 bytes anonymous in the replaced pod `seaweedfs-bdc5d79f7-qv5hm`. The todo of 2026-12-20 on the limit stands.

**How it was read:** one statement at a time, one appended hour each. The first hours ran in a DuckDB session each; the rest ran as separate statements of one session, so the catalog was read once. A watcher read the store's memory and restarts about every 30 s (`data/phase-07/memory.log`), set to stop the copy above 720,000,000 bytes anonymous, on a restart, or before the 02:30 UTC upkeep. It never fired. A session's first statement took 140 to 190 s even for a night hour; later ones took 4 to 263 s, most of them under a minute. Nothing was written to prod. Prometheus was read with `mise run prod:metric` and `kubectl get --raw` on its query API.

## Queries

Run from the repository root.

### The copy, one statement per hour

Run through `mise run prod:store -- duckdb -bail -init scripts/cluster/inspect/history.sql -f <file>`, with one such statement for each appended hour. For stop events the table is `lake.history.stop_events` and `event_type` is added.

```sql
COPY (SELECT operator_id, vehicle_number, mode, event_time, ingest_time, appended_time, delay_seconds,
             feed_source, kafka_partition, kafka_offset, undecoded_value IS NOT NULL AS undecoded
      FROM lake.history.positions
      WHERE appended_time >= TIMESTAMPTZ '2026-12-22 00:00:00+00' AND appended_time < TIMESTAMPTZ '2026-12-22 01:00:00+00')
TO 'data/phase-07/positions_20261222T00.parquet' (FORMAT parquet, COMPRESSION zstd);
```

### The Prometheus samples

One request for each of `staleness_seconds`, `ingest_to_console_seconds_bucket`, `ingest_to_console_seconds_count`, `ingest_to_console_seconds_max`, `position_reports_dropped_total` and `stage_age_seconds_count`, with the tunnel open. Prod keeps these for 7 days.

```bash
kubectl --context hsl-prod get --raw "/api/v1/namespaces/hsl-platform/services/prometheus:http/proxy/api/v1/query?query=staleness_seconds%5B24h%5D&time=2026-12-22T22:00:00Z" > data/phase-07/prometheus/staleness_seconds.json
```

### SPIKE-03 and the history's part of TUNE-01

`duckdb -bail -f <file>`. It took about 20 minutes here and spilled about 5 GB to disk.

```sql
SET TimeZone='UTC';
SET memory_limit='3GB';
SET temp_directory='data/phase-07/tmp';
SET preserve_insertion_order=false;

CREATE VIEW day AS
SELECT *, date_diff('millisecond', event_time, ingest_time) AS late_ms
FROM 'data/phase-07/positions_*.parquet'
WHERE ingest_time >= TIMESTAMPTZ '2026-12-21 22:00:00+00' AND ingest_time < TIMESTAMPTZ '2026-12-22 22:00:00+00';

-- totals
SELECT count(*) n, count(*) FILTER (event_time IS NULL) no_event_time, count(*) FILTER (undecoded) undecoded,
       count(*) FILTER (feed_source <> 'live') not_live, count(DISTINCT (operator_id, vehicle_number)) vehicles
FROM day;

-- lateness percentiles, exact
CREATE TEMP TABLE h AS SELECT late_ms, count(*) c FROM day GROUP BY late_ms;
CREATE TEMP TABLE cum AS SELECT late_ms, sum(c) OVER (ORDER BY late_ms) s, sum(c) OVER () t FROM h;
SELECT q, (SELECT min(late_ms) FROM cum WHERE s >= q * t) / 1000.0 AS seconds
FROM unnest([0.0001, 0.01, 0.5, 0.9, 0.95, 0.99, 0.995, 0.999, 0.9995, 0.9999]) u(q) ORDER BY q;
SELECT min(late_ms) / 1000.0 min_s, max(late_ms) / 1000.0 max_s, sum(c) FILTER (late_ms < 0) / sum(c) negative_share FROM h;

-- share Late by grace period
SELECT g AS grace_s, sum(c) FILTER (late_ms > g * 1000) AS late, sum(c) FILTER (late_ms > g * 1000) / sum(c) AS share
FROM h, unnest([5, 10, 20, 30, 60, 90, 120, 180, 300, 600, 900, 1800, 3600]) u(g) GROUP BY g ORDER BY g;
SELECT ceil((SELECT min(late_ms) FROM cum WHERE s > 0.999 * t) / 1000.0) AS smallest_whole_second_grace_under_0_1pct;

-- rates and silences
CREATE TEMP TABLE sec AS SELECT date_trunc('second', ingest_time) s, count(*) c FROM day GROUP BY 1;
SELECT sum(c) / 86400.0 day_avg, max(c) peak_1s, count(*) seconds_with_reports FROM sec;
SELECT max(c) / 60.0 peak_1min_avg, arg_max(m, c) at_minute, count(*) minutes_with_reports
FROM (SELECT date_trunc('minute', s) m, sum(c) c FROM sec GROUP BY 1);
SELECT max(c) / 300.0 peak_5min_avg, arg_max(m, c) at_5min
FROM (SELECT time_bucket(INTERVAL 5 MINUTE, s) m, sum(c) c FROM sec GROUP BY 1);
SELECT max(c) / 3600.0 peak_hour_avg, arg_max(m, c) at_hour
FROM (SELECT date_trunc('hour', s) m, sum(c) c FROM sec GROUP BY 1);
SELECT prev, s, epoch(s) - epoch(prev) gap_s
FROM (SELECT s, lag(s) OVER (ORDER BY s) prev FROM sec) ORDER BY gap_s DESC NULLS LAST LIMIT 5;

-- duplicates
CREATE TEMP TABLE k AS
SELECT operator_id, vehicle_number, event_time, count(*) c, min("mode") AS "mode", min(late_ms) AS first_late_ms,
       min(ingest_time) first_ingest, epoch(max(ingest_time)) - epoch(min(ingest_time)) spread_s
FROM day GROUP BY 1, 2, 3;
SELECT sum(c) reports, count(*) distinct_messages, sum(c) - count(*) duplicates,
       (sum(c) - count(*)) / sum(c) share_of_reports, (sum(c) - count(*)) / count(*) on_top_of_distinct, max(c) max_copies
FROM k;
SELECT least(c, 6) copies, count(*) messages FROM k GROUP BY 1 ORDER BY 1;
SELECT "mode", sum(c) reports, (sum(c) - count(*)) / sum(c) dup_share FROM k GROUP BY "mode" ORDER BY reports DESC;
SELECT quantile_disc(spread_s, [0.5, 0.99, 0.999]) dup_spread_s, max(spread_s) max_spread_s,
       count(*) FILTER (spread_s > 60) over_60s
FROM k WHERE c > 1;

-- gaps between one Vehicle's arrivals: distinct messages not Late at 180 s
CREATE TEMP TABLE g2 AS
SELECT "mode", epoch(first_ingest) - epoch(lag(first_ingest) OVER (PARTITION BY operator_id, vehicle_number ORDER BY first_ingest)) gap
FROM k WHERE first_late_ms <= 180000;
SELECT count(gap) gaps, quantile_disc(gap, [0.5, 0.99, 0.999, 0.9999]) q FROM g2;
SELECT CASE WHEN gap <= 10 THEN 'a <=10' WHEN gap <= 20 THEN 'b 10-20' WHEN gap <= 30 THEN 'c 20-30'
            WHEN gap <= 45 THEN 'd 30-45' WHEN gap <= 60 THEN 'e 45-60' WHEN gap <= 120 THEN 'f 60-120'
            WHEN gap <= 600 THEN 'g 120-600' ELSE 'h >600' END band,
       count(*) n, count(*) / sum(count(*)) OVER () AS share_of_gaps
FROM g2 WHERE gap IS NOT NULL GROUP BY 1 ORDER BY 1;
SELECT "mode", count(gap) gaps, quantile_disc(gap, 0.999) p999, count(*) FILTER (gap > 30 AND gap <= 600) over_30_to_600
FROM g2 GROUP BY "mode" ORDER BY gaps DESC;

-- delay
SELECT "mode", count(*) n, avg((delay_seconds IS NULL)::INT) null_share,
       quantile_disc(abs(delay_seconds), [0.5, 0.99, 0.999, 0.9999]) abs_q, min(delay_seconds) lo, max(delay_seconds) hi
FROM day GROUP BY "mode" ORDER BY n DESC;
SELECT count(delay_seconds) known, count(*) FILTER (abs(delay_seconds) > 1800) over_1800,
       count(*) FILTER (abs(delay_seconds) > 3600) over_3600, count(*) FILTER (abs(delay_seconds) > 5400) over_5400,
       count(*) FILTER (abs(delay_seconds) > 7000) over_7000
FROM day;
```

### Stop events

```sql
SET TimeZone='UTC';
CREATE VIEW s AS SELECT *, date_diff('millisecond', event_time, ingest_time) l FROM 'data/phase-07/stop_events_*.parquet';
SELECT count(*) all_rows, count(DISTINCT kafka_offset) offs, max(kafka_offset) - min(kafka_offset) + 1 span,
       max(epoch(appended_time) - epoch(ingest_time)) max_append_lag_s FROM s;
SELECT count(*) day_rows, quantile_disc(l, [0.5, 0.99, 0.999]) ms_q, max(l) / 1000.0 max_s, avg((l > 180000)::INT) late180
FROM s WHERE ingest_time >= TIMESTAMPTZ '2026-12-21 22:00:00+00' AND ingest_time < TIMESTAMPTZ '2026-12-22 22:00:00+00';
```

### Staleness and end-to-end latency

```sql
SET TimeZone='UTC';

CREATE MACRO samples(f) AS TABLE
SELECT series, to_timestamp(v[1]::DOUBLE) AS t, trim(v[2]::VARCHAR, '"')::DOUBLE AS value
FROM (
    SELECT r.metric AS series, unnest(r."values") AS v
    FROM (SELECT unnest(data.result) AS r FROM read_json(f, maximum_object_size = 200000000))
);

CREATE TEMP TABLE st AS SELECT t, value FROM samples('data/phase-07/prometheus/staleness_seconds.json') WHERE NOT isnan(value);
SELECT count(*) n, min(t), max(t), quantile_cont(value, [0.5, 0.95, 0.99, 0.999]) q, max(value) max_s,
       count(*) FILTER (value > 10) over_10, count(*) FILTER (value > 10) / count(*) share_over_10
FROM st;
SELECT count(*) episodes, max(n) longest_samples, quantile_disc(n, 0.5) median_samples
FROM (
    SELECT grp, count(*) n FROM (
        SELECT value > 10 AS over, sum(CASE WHEN value > 10 THEN 0 ELSE 1 END) OVER (ORDER BY t) AS grp FROM st
    ) WHERE over GROUP BY grp
);
SELECT date_trunc('hour', t) h, count(*) FILTER (value > 10) over_10, round(max(value), 1) max_s
FROM st GROUP BY 1 HAVING count(*) FILTER (value > 10) > 0 ORDER BY 1;

-- counter resets count as restarts from zero
CREATE TEMP TABLE b AS
SELECT CASE WHEN series.le = '+Inf' THEN 'inf'::DOUBLE ELSE series.le::DOUBLE END AS le, t, value
FROM samples('data/phase-07/prometheus/ingest_to_console_seconds_bucket.json');
CREATE TEMP TABLE inc AS
SELECT le, t, CASE WHEN p IS NULL THEN 0 WHEN value >= p THEN value - p ELSE value END AS d
FROM (SELECT le, t, value, lag(value) OVER (PARTITION BY le ORDER BY t) p FROM b);
CREATE TEMP TABLE tot AS SELECT le, sum(d) c FROM inc GROUP BY le;
SELECT le, c, c / max(c) OVER () AS cumulative_share FROM tot ORDER BY le;
SELECT arg_min(lo + (le - lo) * (0.95 * n - below) / nullif(c - below, 0), le) day_p95_s
FROM (SELECT le, c, lag(le, 1, 0) OVER (ORDER BY le) lo, lag(c, 1, 0) OVER (ORDER BY le) below, max(c) OVER () n FROM tot)
WHERE c >= 0.95 * n;

CREATE TEMP TABLE w AS SELECT time_bucket(INTERVAL 5 MINUTE, t) w, le, sum(d) c FROM inc GROUP BY 1, 2;
CREATE TEMP TABLE p AS
WITH x AS (
    SELECT w, le, c, lag(le, 1, 0) OVER (PARTITION BY w ORDER BY le) lo, lag(c, 1, 0) OVER (PARTITION BY w ORDER BY le) below,
           max(c) OVER (PARTITION BY w) n FROM w
)
SELECT w, arg_min(CASE WHEN isinf(le) THEN lo ELSE lo + (le - lo) * (0.95 * n - below) / nullif(c - below, 0) END, le) p95
FROM x WHERE c >= 0.95 * n AND n > 0 GROUP BY w;
SELECT count(*) windows, quantile_cont(p95, [0.5, 0.95]) q, max(p95) worst, count(*) FILTER (p95 > 5) over_5s FROM p;
SELECT w, round(p95, 2) p95 FROM p WHERE p95 > 5 ORDER BY w;
```
