<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike C-019: partition count and retention of the event log

Run 2026-11-26. Requirements SPIKE-02, EVT-03 and EVT-06. This document decides nothing: plan 01-15 puts the partition count and the retention to the human with these numbers.

## Question

From `docs/stack/SPIKES.md`: replay one recorded hour at 1x, 5x and 10x into candidate partition counts. Pass observation: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average (810 messages/s), and the retention in days that fits the free disk; the daytime rate is re-measured at 08:00 Helsinki time first.

Three things this document does not do, stated up front:

- It is not the 08:00 measurement. The recording ran from 14:55 to 16:10 Helsinki time on a Thursday afternoon (see Setup). Every rate below is an afternoon rate.
- It does not name the smallest partition count that keeps lag under 10 s at 1.5 times the rate. All four counts crossed 10 s in a few 10-second windows, and in the cells that had a host sampler those windows coincide with stalls of the whole virtual machine (see Matrix and Result for plan 01-15).
- It does not size retention from the disk of the machine it ran on. The target is a VPS with 8 GB of memory and 256 GB of disk (see Retention).

## Setup

- Run date: 2026-11-26. Times below are UTC unless marked Helsinki (EET, UTC+2).
- Recording: `data/capture-0800.status` reads `state: finished`. The capture planned for 08:00 ran from 12:55:00 UTC (14:55:00 EET) for 4,500 s and finished at 14:10:01 UTC (16:10:01 EET), 7,088,130 lines in `data/hfp-vp-0800-full.jsonl`. The file used here, `data/hfp-vp-0800.jsonl`, is its first 3,600 s: lines 1 to 5,650,608, cut in arrival order at the first line whose payload `tsi` is 1795697700 + 3600. It covers 12:55:00 to 13:55:00 UTC (14:55 to 15:55 EET). Both files are untracked: `data/` is ignored by git.
- Host: 4 vCPU (`nproc`), 8,940 MB of memory with 2,048 MB of swap (`free -m`), a WSL2 virtual machine. Available memory was 4,626 MB at the precondition check. The freehire, datastore and changedetection containers ran throughout, and other sessions used the same machine (a second Claude session and a Postgres `CREATE TABLE AS` at 90% of a core were running when looked at, 19:30 UTC). The vCPU count of the VPS is unconfirmed.
- Broker: `apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7`, one KRaft node with both roles, replication factor 1, heap 512 MB, container memory limit 2 GiB (it was 1 GiB in plans 01-03 and 01-12; see Notes), topic `compression.type` left at the broker default (`producer`). A Schema Registry container ran beside it and was not used.
- Producer (`scripts/feed/load_recorded_hfp.py produce`; the script was deleted in phase 04.2 and exists at commit `2005162`): `confluent-kafka` 2.16.2, partitioner `murmur2_random` (the value of `producer_partitioner` in `contracts/event-log.json`), `acks=all`, `linger.ms=5`, `compression.type=lz4`. The value sent is the payload JSON in compact form, not Avro. The key is the topic's `operator_id/vehicle_number`. `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py` set the same four producer options at the run date; since Phase 05.1 they are set in `shared/libs/event-log/python/src/event_log_client/producer.py`.
- Consumer (`load_recorded_hfp.py consume`, same script, commit `2005162`): one process, one thread, one consumer group per cell, `auto.offset.reset=earliest`, no commits. It decodes each JSON value and stores it in a dict per key. Lag is the receive time minus the record's `CreateTime`, which the producer stamps in `produce()`; both clocks are this host's.
- Cell: a fresh topic with the cell's partition count, the consumer started first, the producer then sending the whole recorded hour compressed by the multiplier (3,600 / multiplier seconds). A driver script in `data/spike-c019/` ran the cells one after another and wrote `data/spike-c019/p<count>-x<multiplier>.summary.json`; a second loop logged the host's pressure counters every 5 s (`psi.log`) from 17:35 UTC, after the first cell.
- Cells run, with the deviation from the plan's twelve: the user cut the matrix while it ran (the second instruction came after p1-x1.5 failed). Run: 1 partition at 1.5x, 5x and 10x, then 2, 4 and 8 partitions at 1.5x only. Not run: 2, 4 and 8 partitions at 5x and 10x. That is 6 cells, not 12, so the plan's check for 12 summary files reads 6 here. Every statement below about 5x and 10x is about one partition.

## Measured rate

All figures come from the recording's payload `tsi` (epoch seconds) read with `duckdb`, except the bytes per line (`wc -c`).

| Measure                                | Value      | Covers                                                               |
| -------------------------------------- | ---------- | -------------------------------------------------------------------- |
| Lines in the file                      | 5,650,608  | 14:55 to 15:55 Helsinki                                              |
| Average, all lines over 3,600 s        | 1,569.6 /s | arrival rate, includes 5,474 stale lines                             |
| Average, lines stamped inside the hour | 1,568.1 /s | 5,645,134 lines with `tsi` 1795697700 to 1795701299                  |
| Median second                          | 1,556 /s   | 3,600 stamped seconds                                                |
| 95th percentile second                 | 1,647 /s   | same                                                                 |
| 99th percentile second                 | 1,655 /s   | same                                                                 |
| Busiest second                         | 1,663 /s   | same                                                                 |
| Busiest minute                         | 1,598.4 /s | 15:54 to 15:55 Helsinki, the last minute of the hour                 |
| Quietest minute                        | 1,468.0 /s | 14:55 to 14:56 Helsinki, the first minute                            |
| Mean bytes per line                    | 471.0 B    | 2,661,341,149 B over 5,650,608 lines; the lines carry the MQTT topic |
| 1.5 times the average                  | 2,354 /s   | the harness sent 2,358.3 /s, see Limits                              |

The 810 messages/s planning figure is about half of this hour: 1,568 /s is 1.94 times 810, and the 1.5-times target of 2,354 /s is 2.9 times 810. The 300 B per message assumption is 64% of the 471 B per line measured, and the lines include the topic string that the product's Avro record does not carry (see Retention for the bytes the broker stores).

The rate rises across the hour (quietest minute first, busiest last), so an afternoon hour that starts at 14:55 is still climbing at 15:55. The earlier samples were 810 /s and, in C-015, 1,106 /s at about 19:12 on a Wednesday evening. Nothing here says what the daily average is: a full day is unmeasured and SPIKE-03 records one.

Stale lines: 5,474 lines (0.0969% of the file) are stamped before the first line's `tsi`, between 1 s and 2,186 s earlier (median 338 s, 99th percentile 2,133 s). The 0.08% quoted in the brief was against the 7.09 million lines of the full capture. They arrive during the hour, so the arrival rate counts them (1,569.6 /s, used for retention). The stamped rate leaves them out (1,568.1 /s). The harness moves them into the first busy second so that no message is dropped; that turns them into a burst at the start of every cell (see Limits).

Duplicates, measured on the topic's `operator_id` plus `vehicle_number` and the payload `tst`: 4,353,211 distinct messages in 5,650,608 lines, so 1,297,397 lines (22.96%) are extra copies, which is 29.8% on top of the distinct messages. The earlier sample reported 33% extra copies in one 20 s window; the denominator of that figure is not recorded, so the two are comparable only roughly. Copies come as 1, 2 or 4 (3,894,520 messages with one line, 39,338 with two, 419,353 with four, none with three); the cause was not investigated. 6,198 of the messages with copies carry different topic strings. The ingest does not drop duplicates (Phase 2 does), so the log holds all copies and the retention figures count them.

## Matrix

Each cell sent the full recorded hour compressed by the multiplier into a fresh topic. Format of a cell: maximum lag, 99th percentile lag, under 10 s, harness `rate_ok`. Under 10 s is the harness's own test: the maximum over every message below 10,000 ms.

| Partitions | 1.5x                    | 5x                      | 10x                      |
| ---------- | ----------------------- | ----------------------- | ------------------------ |
| 1          | 12.4 s, 0.95 s, no, yes | 6.2 s, 0.80 s, yes, yes | 1.03 s, 0.05 s, yes, yes |
| 2          | 20.3 s, 1.06 s, no, yes | not run                 | not run                  |
| 4          | 24.7 s, 2.37 s, no, yes | not run                 | not run                  |
| 8          | 20.8 s, 4.94 s, no, yes | not run                 | not run                  |

Detail of the six cells. `Over 3 s` and `10 s or over` count 10-second windows by their maximum lag; a cell has 264 windows at 1.5x, 96 at 5x and 60 at 10x.

| Cell    | Target /s | Achieved /s | Sent      | Read      | Delivery failed | Rejoins | p50 ms | p99 ms | Max ms | Median window p99 ms | Over 3 s | 10 s or over |
| ------- | --------- | ----------- | --------- | --------- | --------------- | ------- | ------ | ------ | ------ | -------------------- | -------- | ------------ |
| p1-x1.5 | 2,358.3   | 2,358.3     | 5,659,824 | 5,659,824 | 0               | 0       | 5      | 952    | 12,407 | 9                    | 6        | 1            |
| p1-x5   | 7,860.8   | 7,860.8     | 5,659,824 | 5,659,824 | 0               | 0       | 5      | 798    | 6,238  | 12                   | 3        | 0            |
| p1-x10  | 15,718.3  | 15,718.3    | 5,659,824 | 5,659,824 | 0               | 0       | 6      | 52     | 1,029  | 19                   | 0        | 0            |
| p2-x1.5 | 2,358.2   | 2,358.2     | 5,659,824 | 5,659,824 | 0               | 0       | 5      | 1,062  | 20,322 | 14                   | 5        | 2            |
| p4-x1.5 | 2,358.2   | 2,358.2     | 5,659,824 | 5,659,824 | 0               | 0       | 6      | 2,369  | 24,749 | 19                   | 17       | 10           |
| p8-x1.5 | 2,358.2   | 2,358.2     | 5,659,824 | 5,659,824 | 0               | 0       | 6      | 4,943  | 20,806 | 39                   | 12       | 3            |

Every cell met its target rate (`rate_ok` true), lost nothing (no delivery failure, nothing undelivered after the flush) and the consumer read every message exactly once (`Read` equals `Sent`, no re-reads, one group assignment). In `Sent`, 5,659,824 is the 5,650,608 recorded lines plus 9,216 from looping the opening of the file, because the plan's 3,600 recorded seconds are 2 s longer than the recording's 3,598 s span.

What the lag was doing between the long windows: the median 10-second window had a 99th percentile of 9 to 39 ms in every cell, and the median message waited 5 to 6 ms. Long lag came in a few windows, each a stall followed by a catch-up (for example, p2-x1.5 at 1,192 s, 1,200 s and 1,210 s after the consumer started: 5.0 s, 15.2 s, 20.3 s).

Do the stalls line up with host pressure? For the cells that were sampled, yes:

| Cell    | CPU "some" pressure | Memory "full" | I/O "full"  | Sampler gaps of 10 s or more | Window of the consumer |
| ------- | ------------------- | ------------- | ----------- | ---------------------------- | ---------------------- |
| p1-x1.5 | not sampled         | not sampled   | not sampled | not sampled                  | 2,640 s                |
| p1-x5   | 82 s                | 14.2 s        | 48.1 s      | 0                            | 960 s                  |
| p1-x10  | 70 s                | 2.0 s         | 12.8 s      | 0                            | 600 s                  |
| p2-x1.5 | 333 s               | 11.3 s        | 67.1 s      | 3                            | 2,640 s                |
| p4-x1.5 | 566 s               | 43.6 s        | 81.0 s      | 7                            | 2,640 s                |
| p8-x1.5 | 560 s               | 74.3 s        | 173.2 s     | 3                            | 2,640 s                |

The figures are the growth of the kernel's pressure counters (`/proc/pressure/{cpu,memory,io}`) over the cell. The sampler is a shell loop that sleeps 5 s, so a gap of 10 s or more means the loop itself did not run: the whole machine was not scheduling it.

- p2-x1.5, maximum 20.3 s at 18:20:42: the sampler's loop did not run for 21 s (18:20:12 to 18:20:33) and CPU pressure grew by 17.4 s in that interval. The 7.9 s window at 18:27:12 sits on a 10 s gap with 8.0 s of CPU pressure, and the 4.5 s window at 18:03:52 on 3.8 s of CPU pressure.
- p4-x1.5, maximum 24.7 s at 19:10:39: all ten windows of 10 s or more fall between 19:10:22 and 19:15:03, and in that stretch the sampler was blocked for 25 s, 23 s, 33 s and 14 s, with memory "full" pressure of up to 7.8 s and 18 to 20 s of CPU pressure per interval and thousands of swapped-out pages.
- p8-x1.5, maximum 20.8 s at 19:47:55: a 13 s sampler gap at 19:47:10 followed by about 45 s in which memory "full" pressure grew by 0.2 to 3.1 s and I/O "full" pressure by 0.6 to 3.0 s per 5 s. The other two windows of 10 s or more (13.0 s at 19:42:55, 13.3 s at 19:47:25) sit on gaps of 12 s and 13 s.
- p1-x5, maximum 6.2 s at 17:37:44: memory "full" pressure grew by 1.1 to 2.4 s and I/O "full" by 1.6 to 5.1 s in each 5 s interval from 17:37:34 to 17:37:47. The 3.6 s and 3.9 s windows sit on CPU pressure of 3.0 s and 5.7 s.
- p1-x10 had no window over 1.1 s. Its host pressure was 70 s of CPU pressure over 600 s, about the same share as p1-x5, without a stall.
- p1-x1.5 (maximum 12.4 s at 1,880 s, plus 5.6 s at 100 s and 7.0 s at 1,701 s): the host sampler was not running yet, so whether these three stalls line up with host pressure could not be told. What was recorded for that cell does not point at the broker: the broker container's memory limit was hit 0 times, its pressure counter grew by 1.5 s over the cell, and the mid-run snapshot (17:09 UTC) showed the host 81% idle with a load average of 1.4. The stalls were isolated, and p1-x5 and p1-x10 on the same partition count passed, so one cell per count is one noisy sample.

Pressure per cell also grew with the cell's position in the evening (CPU pressure 333 s, 566 s, 560 s for p2, p4, p8) while the p99 grew 1.06 s, 2.37 s, 4.94 s with the partition count. The run cannot separate the two: the partition count and the host's condition changed together.

## Key skew

Each partition's share of the messages, from the harness's dry run over the same plan (1,371 distinct keys from 12 operators, 5,659,824 planned messages, the 1.5x plan). The producer's partitioner is `murmur2_random`, as recorded in `contracts/event-log.json` (`producer_partitioner`), and the dry run places each key with the harness's own `partition_of`, a murmur2 written to match the Java client's.

| Partitions | Busiest partition | Least busy partition | Busiest against an even share |
| ---------- | ----------------- | -------------------- | ----------------------------- |
| 1          | 100.0%            | 100.0%               | 1.000                         |
| 2          | 50.42% (0)        | 49.58% (1)           | 1.008                         |
| 4          | 26.38% (0)        | 24.05% (2)           | 1.055                         |
| 8          | 13.61% (5)        | 10.64% (6)           | 1.089                         |

The busiest single key is `0040/00628` with 18,472 messages (0.33% of the hour); the next four have 14,404 to 14,408. Eight partitions with 1,371 keys leave a spread of 10.6% to 13.6%, so a partition sees up to 28% more traffic than the least busy one. The key is the topic's `operator_id` plus `vehicle_number` (ADR domain 0001), never the payload's `oper`.

## Result for plan 01-15

- Smallest count that kept lag under 10 s at 1.5 times the measured average, by the harness's test (the maximum below 10 s for the whole hour): none of 1, 2, 4 or 8. Each count had at least one window above 10 s: 12.4 s, 20.3 s, 24.7 s and 20.8 s. This rests on one cell per count, run on one evening, on a machine shared with other work. The figures behind it are the 1.5x column of the Matrix.
- Why that does not rank the counts: in the three cells that had a host sampler (p2, p4, p8) every window above 10 s coincides with a stretch in which the sampler itself did not run for 10 s or more, and the same goes for the 6.2 s window of p1-x5. For p1-x1.5 it could not be told. The sample cannot say what the maximum would have been on a quiet machine. A re-run of the three 1.5x cells (about 2 hours and 15 minutes) on a machine with nothing else running would settle it; it was not done.
- What the cells do show: one partition and the single-threaded stand-in consumer kept up with 1x, 5x and 10x of this afternoon's rate. At 10x (15,718 messages/s) the maximum lag was 1.03 s and the 99th percentile 52 ms. At 1.5x the median message waited 5 ms and the 99th percentile was 0.95 s. No cell shows throughput as the limit: `Read` equals `Sent` in all six and the lag recovered after every stall. This is about the stand-in consumer, which decodes JSON and updates a dict; it is lighter than the Kafka Streams topology that will read the topic (Avro decode, state store, Trip matching), and that cost was not measured.
- Smallest count that held at 5x: 1 (maximum 6.2 s, 99th percentile 0.80 s, during a stretch of host memory and I/O pressure). Smallest that held at 10x: 1 (maximum 1.03 s). Both are the only counts tested at those rates.
- The 99th percentile at 1.5x rose with the partition count (0.95 s, 1.06 s, 2.37 s, 4.94 s) and so did the median window's 99th percentile (9, 14, 19, 39 ms). The host's condition changed over the same period (see Matrix), so this is not evidence that more partitions are slower.
- The consumer was single-threaded. That is the worst case for many partitions and the best case for one: the real consumers (live-processor stream threads, history-processor tasks) can use more partitions than this stand-in, and nothing here measures that benefit.
- What the run supports for the decision: no throughput reason to take more than one partition at up to 10x of this afternoon's rate. Reasons for more (parallel consumers, key skew, headroom for a later rate increase) are outside what was measured, and the count is a one-way door (EVT-03). The key skew above is the cost of more: 5.5% above an even share at 4 partitions and 8.9% at 8.

## Retention

Event-log retention is a retention in days that must fit the disk of the machine that runs the platform. That machine is not this one. The target is a VPS with 8 GB of memory and 256 GB of disk (stated by the user; the VPS's vCPU count is unconfirmed). This host shows 842 GB free of 1,081 GB under `/var/lib/docker`; that is a measured fact about the wrong machine and is not used. The plan's formula, 0.5 times the free disk over the daily volume, would have printed 22 days from it, five times too many.

### Budget

All figures are decimal gigabytes. The reserves are judgment parameters, each named, and they are not measured: they set how much of the 256 GB is left for Kafka.

| Reserve                                                   | GB    | Basis                                                                                                  |
| --------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------ |
| Operating system, swap file, filesystem overhead          | 20    | judgment                                                                                               |
| k3s or k3d and every container image                      | 30    | judgment: Kafka, Strimzi, registry, Spark, Airflow, Postgres, SeaweedFS, apps                          |
| PostgreSQL data, write-ahead log, Airflow metadata        | 10    | judgment                                                                                               |
| Timetable versions and load working files                 | 5     | judgment                                                                                               |
| Prometheus, Grafana, container logs                       | 5     | judgment                                                                                               |
| Other Kafka topics (changelogs, live results, drill, DLQ) | 5     | judgment                                                                                               |
| Free-space floor, 15% of 256 GB                           | 38.4  | judgment: keeps clear of the Kubernetes disk-pressure thresholds (general knowledge, not checked here) |
| Release 2 Iceberg history on SeaweedFS                    | 60    | placeholder: no spike measures it (see below)                                                          |
| Total reserved                                            | 173.4 |                                                                                                        |
| Left for the Kafka event log                              | 82.6  | 256 − 173.4                                                                                            |
| Left before Phase 6 exists (Iceberg reserve is zero)      | 142.6 | 256 − 113.4                                                                                            |

### Formula and inputs

Retention in days = floor of the Kafka budget over the daily volume, where the daily volume = messages per second × bytes per message on disk × 86,400.

- Rate: the measured average, 1,569.6 messages/s (all 5,650,608 lines over 3,600 s), and 1.5 times it, 2,354.4 messages/s. Holding an afternoon hour's rate for 24 hours is a ceiling and not a daily average; a full day is unmeasured.
- Bytes per message on disk: `du -sb` on the topic directory inside the broker container (`docker exec spikes-kafka-1 du -sb /tmp/kafka-logs/spike.hfp.p1.x1.5-0`) after the 1-partition 1.5x cell: 778,066,680 B over 5,659,824 messages = 137.5 B. The `.log` files alone are 757,095,103 B = 133.8 B; `du` includes two preallocated 10 MB index files, which add 3.7 B per message to a one-hour topic and nothing that grows with the days. The earlier run on the 1 GiB broker gave 754,532,493 B = 133.3 B (`du`), and its log files 129.6 B. 137.5 B is used below.

### Result

| Rate                  | Messages/s | Daily volume | Days that fit 82.6 GB | Days that fit 142.6 GB (no Iceberg yet) | 7 days need |
| --------------------- | ---------- | ------------ | --------------------- | --------------------------------------- | ----------- |
| Measured average      | 1,569.6    | 18.64 GB     | 4                     | 7                                       | 130.5 GB    |
| 1.5 times the average | 2,354.4    | 27.96 GB     | 2                     | 5                                       | 195.8 GB    |

Against the architecture's 7-day assumption (810 /s × 300 B × 86,400 × 7 = 147 GB, the figure in EVT-06): with Release 2's Iceberg reserve in place, 7 days fits at neither rate. Before Phase 6 exists it fits at the average rate only (7.65 days) and not at 1.5 times. These rest on one afternoon hour's rate and on JSON-sized records, the second of which the next section corrects.

What the harness's producer settings and JSON format do to the bytes per message, compared with the real events:

- Compression and batching: the real ingest producer sets the same four options as the harness (`lz4`, `linger.ms=5`, `acks=all`, `murmur2_random`), so the compression setting matches. What differs is the batch each cell produces: bytes per message on the broker fell as the multiplier rose (1.5x: 133.8 B, 5x: 111.2 B, 10x: 104.5 B for one partition, from the `.log` files) and rose with the partition count (2: 149.3 B, 4: 170.2 B, 8: 205.2 B at 1.5x), because bigger batches compress better and more partitions cut each batch. The figure is a property of the batch a producer cuts, not of the message alone.
- Value format: the harness sends the compact payload JSON, 293.4 B per value on average, with a 10 B key. The real value is Avro in the Confluent wire format: 107.1 B on average including the 5-byte header. To measure it, a contiguous slice of 300,000 lines (lines 2,000,001 to 2,300,000) went through the ingest service's own `accept` and `normalize`, was encoded with `schemas/VehiclePosition.avsc` and sent at 2,358 messages/s with the ingest producer's settings, once as Avro and once as the harness's JSON. On disk the `.log` files hold 85.0 B per message for Avro and 131.3 B for the same slice as JSON: 0.648 times. The plan's 137.5 B is therefore about 1.6 times what an Avro record cost on one partition (85.0 B; applying the ratio to the hour gives 86.7 B).
- Not measured: Avro on more than one partition (the JSON figure rose 1.53 times from one to eight partitions), the real ingest's batching under real network arrival, and any change to the schema in later phases.

Sensitivity of the days that fit 82.6 GB to the bytes per message, at the two rates:

| Bytes per message                              | Daily volume at average | Days at average | Daily volume at 1.5x | Days at 1.5x |
| ---------------------------------------------- | ----------------------- | --------------- | -------------------- | ------------ |
| 85.0 B (Avro, one partition, slice)            | 11.53 GB                | 7               | 17.30 GB             | 4            |
| 137.5 B (the plan's step, JSON, one partition) | 18.64 GB                | 4               | 27.96 GB             | 2            |
| 205.2 B (JSON, eight partitions)               | 27.83 GB                | 2               | 41.74 GB             | 1            |

### Longest lookback the requirements need

Until Phase 6 exists Kafka is the only history, so the window has to cover what Release 1 asks of it. From `.planning/REQUIREMENTS.md`:

- Replay and Drill 6: REPLAY-01 limits a Replay to the log's retention; REPLAY-02, ACC-02 and Phase 4 success criterion 4 replay a fixed hour. The longest lookback they name is one hour. Where the fixed hour comes from is marked OPEN in REPLAY-01.
- TUNE-01 and Phase 5 criterion 3 re-check each assumed parameter against one measured day. If that day is read from the log and not from a recorded file, the lookback is 24 hours. Nothing in the requirements says which.
- Consumer recovery: LIVE-06 and PLAT-08 require a restart or a rolling update to resume from the last progress without losing state, and DRILL-01 injects a consumer crash. No requirement names an outage length to survive.
- Phase 6's history-processor starts after Phase 5 and keeps "every accepted event" from its own start; nothing asks Kafka to hold events from before it runs.

### Recommendation

- `retention.ms` = 172,800,000 (48 hours). It covers the one-hour fixed hour with a wide margin, a 24-hour measured day if it is read from the log, and 24 more hours for a consumer that is down and repaired. The 24-hour repair margin is a judgment; no requirement states it. 48 hours at 1.5 times the rate is 55.9 GB at 137.5 B per message, inside the 82.6 GB budget. At eight partitions' record sizes (205.2 B) it is 83.5 GB, just over, and the byte cap below would trim the window by about an hour.
- `retention.bytes` as a hard cap, because on the VPS the cap and not the clock stops a rate spike filling the disk. Kafka applies it per partition and deletes only closed segments, so the cap per partition = (82.6 GB − partitions × `segment.bytes`) / partitions. With the default 1 GiB segment:

| Partitions | `retention.bytes` per partition | With 256 MiB segments |
| ---------- | ------------------------------- | --------------------- |
| 1          | 81.5 GB                         | 82.3 GB               |
| 2          | 40.2 GB                         | 41.0 GB               |
| 4          | 19.6 GB                         | 20.4 GB               |
| 8          | 9.2 GB                          | 10.1 GB               |

- What the cap does under a spike: at 5 times the average (7,848 messages/s, 93.2 GB a day at 137.5 B) the 82.6 GB budget fills in 21 hours, so the window shrinks from 48 hours to about 21, which still covers a one-hour Replay. At four partitions the busiest partition (26.4% of the traffic) reaches its cap first, at 64 hours at 1.5 times the rate and 96 hours at the average, and the others hold less than the cap at that moment, so about 5% of the budget goes unused.
- EVT-06 says the event log's retention drops first when the disk fills. The byte cap is the mechanism for that. The order of the drop was not tested.

### Iceberg and Parquet: not measured

No spike measures Iceberg or Parquet bytes per day. C-021 (SPIKE-05) checks that the three hops work with the pinned versions and records each process's memory; it records no table size. So the 60 GB reserve above is a placeholder, and how many days of history it holds is open. For scale only, with the raw history keeping every event and the cleaned history keeping the 77% that are not duplicates (1.77 times one copy), a Parquet row at a fraction of the Kafka message's bytes would give:

| Parquet bytes as a fraction of Kafka's 137.5 B | Iceberg per day at the average rate | Days in 60 GB |
| ---------------------------------------------- | ----------------------------------- | ------------- |
| 1.0 (an upper bound, not an estimate)          | 33.0 GB                             | 1.8           |
| 0.5                                            | 16.5 GB                             | 3.6           |
| 0.25                                           | 8.25 GB                             | 7.3           |
| 0.1                                            | 3.3 GB                              | 18.2          |

The fractions are hypothetical; none was measured. What this leaves open is whether 256 GB can hold weeks or months of history at all, which is the reason long-term history was put in Iceberg. Adding a bytes-per-day reading to C-021 would close it.

## Limits

- One afternoon hour, 14:55 to 15:55 Helsinki, on 2026-11-26, not the 08:00 window. The rate rose across it. Nothing here covers a morning peak, a weekday morning against a weekend, or a full day.
- One cell per partition count at 1.5x, and one at 5x and 10x for one partition. The cells are one noisy sample each: p1-x1.5 failed on three isolated stalls (5.6 s at 100 s, 7.0 s at 1,701 s, 12.4 s at 1,880 s into the consumer's run) while p1-x5 and p1-x10 passed. 2, 4 and 8 partitions were not run at 5x or 10x.
- The machine was shared and under pressure at times (see Matrix), a WSL2 virtual machine with swap in use. The stalls that set the maximum lag are the machine's, in the cells that could be checked. The maximum over a long hour is the statistic most exposed to them, and the 99th percentile and the median window are far less.
- The harness sends raw JSON, larger than the Avro record on the wire (293 B against 107 B), so byte rates are conservative while decode cost is lower than the real consumer's.
- The stand-in consumer is one single-threaded process that decodes JSON and updates a dict: the worst case for many partitions, and lighter per message than the real consumers. No Kafka Streams topology, no state store, no Avro decode, no consumer group of more than one member.
- Opening burst: the harness moves the 5,474 stale lines and the partial first second (18 and 714 lines in the first two seconds) into the first busy second, so every cell begins with about 7,800 messages in a fraction of a second (8,463 messages/s planned in that second at 1.5x). It added at most 1.1 s of lag in the first window of any cell.
- Replication factor 1 and one broker: no replication cost in bytes or latency. The VPS may run more than one broker; nothing here says so.
- The produce time (`CreateTime`) is stamped when the harness calls `produce()`; a producer-side stall before the batch is sent counts as lag, as would a real producer's.
- SPIKE-04 (Phase 5) re-measures on the real stack, with the Kafka Streams consumer.

## Notes

- The smoke run on the stack found two faults in the harness, both fixed in `scripts/feed/load_recorded_hfp.py` (commits `81230fd` and `7d638eb`). The consumer started at the log's end (`latest`) and missed the opening burst: 141,615 of 142,045 messages read in a 60 s run; with `earliest` a 4-partition run read 73,924 of 73,924. With nothing committed, a consumer that lost its group membership restarted at the earliest offset and re-read the topic: the first full cell reported 10,107,731 messages read of 5,659,824 sent and a maximum lag of 2,023 s, the age of old messages. A message at or below the highest offset already taken is now counted as `reread` and kept out of the lag figures, and the summary carries `assignments`. A run in which the consumer was paused for 60 s past its session timeout read 278,716 of 278,716 with 2 assignments and 215,174 re-reads set aside, and the lag it reported was the real 61 s. The summary also carries `p50_lag_ms` and `p99_lag_ms` over every message.
- The 1 GiB broker of plans 01-03 and 01-12 was not usable for this measurement. On it the first 1-partition 1.5x cell (data kept as `data/spike-c019/pre-fix.*`) saw the broker's cgroup memory limit hit 8,166 times and 45 s of memory pressure, with stalls of 11.0 s, 11.7 s and 12.4 s in the lag windows and a 45 s coordinator timeout. The same stack had shown broker heartbeat timeouts in C-015. The broker's limit was raised to 2 GiB (heap unchanged at 512 MB) for every cell reported here, and the limit was then hit 0 times. This is a finding for the Kafka pod's memory in SPIKE-04: a 1 GiB limit with a 512 MB heap stalls at 1.5x this hour's rate on this host.
- The pre-fix cell's data are not in the Matrix. Its bytes on disk (133.3 B) are quoted in Retention as a cross-check.
- Deviations from the plan, all instructed or required: (1) 6 cells instead of 12, by the user's instruction relayed by the coordinator, after p1 failed at 1.5x; (2) retention sized from a stated 256 GB VPS budget and not from the host's free disk with the 0.5 fraction, by the user's direction; (3) the broker's memory limit of 2 GiB; (4) the two harness fixes above.
- The throwaway stack was stopped with `docker compose down -v` and `scripts/spikes/spike_stack.compose.yaml` was removed when this document was written. `scripts/feed/load_recorded_hfp.py` and `scripts/feed/capture_hfp_at.fish` stayed then; phase 04.2 deleted both, and they exist at commit `2005162`. No partition count was applied to any topic.
- Files left in `data/spike-c019/` (untracked): the six `*.summary.json`, each cell's consumer and producer logs, `*.du.txt`, `*.cgroup-*.txt`, `*.cpu.txt`, `psi.log`, the dry-run tables `dryrun-p*.json`, `avro_size.*`, the driver `run-matrix.fish`, and the first cell's `pre-fix.*` files.
