<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike SPIKE-06: PySpark for live cleaning

Closed 2026-12-06. Requirement SPIKE-06 (phase 3, decisions D-10 to D-12, D-23 and D-25).

## Question

Can PySpark Structured Streaming 4.1.3 in local mode, with `transformWithState` (Row API) and the RocksDB state store, clean the live vehicle-position stream at 1.5 times the average rate (about 1,200 reports/s) for 10 minutes inside the pod budget, with the whole platform running beside it? D-10 sets the bar at 1.5 GB for JVM and Python together (pod memory, one streaming query). D-11 sets the load. D-12 and D-23 say what happens on a miss: tune, then continue if within 2 GB and 10 s p95 latency, otherwise stop and ask. Nothing of `refinement-processor` was written before this record.

Definitions, chosen by the plan and not derived from anywhere:

- 1 GB is 1,000,000,000 bytes (the stricter reading of D-10).
- PASS: both memory readings at most 1,500,000,000 bytes, the backlog at minute 10 not more than 2,400 reports above the backlog at minute 1 (2 s of input), and an achieved send rate of at least 1,140 reports/s (95% of 1,200).
- FALLBACK: only after tuning, memory at most 2,000,000,000 bytes and p95 latency at most 10 s.
- STOP: anything else.

## Setup

- Date: 2026-12-06. Run 1 replayed from 14:47:41 UTC and run 2 from 15:02:25 UTC, each inside one `fish scripts/cluster/cluster.fish run -- ...` call (the cluster was not held open with `open` and `close`).
- Host: 4159 MB (run 1) and 4670 MB (run 2) available at the start by `free -m`, 3653 MB and 3631 MB at the end. WSL2 host, about 8.9 GB total. No other build or test was running.
- Stack up during both runs, all in the `hsl-platform` namespace of the `k3d-hsl` cluster: `hsl-dual-0` (Kafka), `schema-registry`, `hfp-feed-ingest` (live), `console-server`, `prometheus-0`, `fluent-bit`, the Strimzi operator and entity operator. Restart counts before and after each run were equal (`console-server` 4, `hfp-feed-ingest` 9).
- Image: `refinement-processor:dev`, `sha256:cc9806693de26c352228da523f9ac901db1a97f6e38cd8a5da7e14ea5640a5a0`, the same id in both runs. PySpark 4.1.3, Temurin JRE 21.0.13.1, 274 jars in `pyspark/jars`. `trivy image --scanners vuln,secret` and `osv-scanner scan source -L uv.lock` both exit 0 on it. Changes to the shipped jar set: the Spark Connect shell directory and the Hive metastore jars deleted; netty 4.2.17.Final, jackson 2.21.7, snappy-java 1.1.10.9, guava 33.7.2-jre and `at.yawk.lz4:lz4-java` 1.11.4 added by `ADD --checksum` in place of the shipped versions.
- Pod: `live-cleaning-spike`, requests 500m CPU and 2Gi, limits 2 CPU and 2Gi (2,147,483,648 bytes), uid 10001, read-only root filesystem, `/tmp` and `/checkpoint` as emptyDirs of 512Mi each.
- Spark and JVM settings: `--driver-memory 640m` through `PYSPARK_SUBMIT_ARGS`, master `local[2]`, `spark.sql.shuffle.partitions` 1, `RocksDBStateStoreProvider`, Spark UI off, session time zone UTC, no JVM options, `MALLOC_ARENA_MAX` unset, no `maxOffsetsPerTrigger`, the default trigger (the next batch starts as soon as the last one ends). These are the defaults of the first run of the plan's tuning ladder; neither run needed a tuning step.
- Job (`run_live_cleaning_job.py`, a representative job and not the processor): Kafka source on a one-partition topic, the 5-byte Confluent header stripped, `from_avro` in PERMISSIVE mode, a per-vehicle `transformWithState` whose comparisons cost what the four cleaning rules cost (duplicate, not newer, repeated position, impossible jump), `observe` counters, the record rebuilt with a literal `rule_version`, `to_avro`, the header put back, a Kafka sink on a `LogAppendTime` topic.
- Load: the first 720,000 lines of `data/hfp-vp-0800.jsonl` (1,253 distinct vehicles, event times 2026-11-26 12:39:26 to 13:02:53 UTC) replayed through the ingest's own code from a pod of `hfp-feed-ingest:dev` at 1,200 reports/s for 600 s into a fresh input topic. `ingest_time` is stamped at replay.
- Scripts: `scripts/spikes/` (the fish driver, the job, the replay script, the latency reader and the two pod manifests), deleted in the commit that adds this file. Recover any of them with `git show b50bf18:scripts/spikes/<file>`.
- Command, both runs: `SPIKE_SKIP_BUILD=1 fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish load` (exit 0). The image had been built and imported by the `one` subcommand a few minutes before.
- Runs: 2, with identical settings. A 20 s smoke run before them and a one-report run that read a record with `rule_version` from the output topic are not counted.

## Result

| Measure                                        | Run 1                  | Run 2                  |
| ---------------------------------------------- | ---------------------- | ---------------------- |
| Achieved send rate (reports/s)                 | 1200.0                 | 1200.0                 |
| Reports sent and consumed                      | 720,000                | 720,000                |
| Records written to the output topic            | 426,324                | 426,324                |
| `memory.peak` of the job pod (bytes)           | 1,315,422,208          | 1,339,289,600          |
| Largest working set, Prometheus (bytes)        | 1,238,122,496          | 1,257,897,984          |
| Backlog at minute 1 (reports)                  | 3,966                  | 3,208                  |
| Backlog at minute 5                            | 2,878                  | 3,127                  |
| Backlog at minute 10                           | 2,502                  | 2,386                  |
| Backlog growth, minute 1 to 10                 | -1,464                 | -822                   |
| Median batch trigger execution (ms)            | 2,304                  | 2,248                  |
| Latency p50, p95, p99, max (ms)                | 2569, 4376, 6143, 9720 | 2470, 3997, 4974, 7834 |
| Spark `maxOffsetsBehindLatest`, largest of all | 0                      | 0                      |
| Pod restarts, ingest and console-server pods   | none                   | none                   |
| Script verdict                                 | PASS                   | PASS                   |

Backlog per minute, minutes 1 to 10, in reports sent and not yet consumed:

| Run | 1    | 2    | 3    | 4    | 5    | 6    | 7    | 8    | 9    | 10   |
| --- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| 1   | 3966 | 4010 | 2984 | 2955 | 2878 | 2856 | 3243 | 3126 | 2955 | 2502 |
| 2   | 3208 | 3589 | 2935 | 3085 | 3127 | 3093 | 2773 | 3068 | 2938 | 2386 |

Where the figures come from:

- Backlog is the reports the replay had sent by the end of the last batch inside the minute (1,200 times the seconds since the replay started, capped at 720,000) minus the rows every batch up to it had read. It stays around 2,400 to 4,000 reports, about one batch's worth of input (a batch takes about 2.3 s, so about 2,800 reports arrive while it runs), and falls to 0 after the replay ends. Run 2's row is what the script printed. Run 1's script printed Spark's own reading instead, which is 0 in 249 of 249 batches in both runs: with no `maxOffsetsPerTrigger` a batch ends at the latest offset fetched when it is planned, so that reading cannot be above 0 here (my reading of the behaviour, not tested separately). Run 1's row was computed afterwards from its saved log with the same formula and the log's sub-second timestamps; run 1's verdict line therefore rested on that zero, and the derived figures are what the PASS stands on for lag. Timestamps are those of the container log lines, which add a small delay after the batch ends.
- Latency is the append time of a clean record on the output topic minus that record's `ingest_time`, over all 426,324 records. It covers the replay's send to the output append and includes the job's Kafka read, the batch wait and the Kafka write, but not the console-server leg of D-09.
- `memory.peak` is read inside the job pod from `/sys/fs/cgroup/memory.peak` after the drain; the working set is `max_over_time(container_memory_working_set_bytes{...}[20m])` through the API server proxy. The larger of the two is tested against the bar. Both include page cache charged to the cgroup, so they overstate resident memory if anything.
- The run kept 426,324 of 720,000 reports in both runs. Run 2's per-rule counters: kept 426,324, duplicate 120,304, repeated_position 162,361, not_newer 10,006, impossible_jump 1,005 (sum 720,000).

## Decision

Verdict: PASS

Both runs are PASS on the plan's definitions, on the first settings, with no tuning. Memory is 1.32 and 1.34 GB against the 1.5 GB bar (88% and 89% of it, 160 to 185 MB of margin), the backlog does not grow, and the send rate was 1,200 reports/s.

The settings `refinement-processor` takes over, as the starting point of its own configuration:

| Setting                        | Value                       |
| ------------------------------ | --------------------------- |
| Spark master                   | `local[2]`                  |
| Driver memory                  | `640m`                      |
| `spark.sql.shuffle.partitions` | 1                           |
| State store                    | `RocksDBStateStoreProvider` |
| JVM flags                      | none                        |
| `MALLOC_ARENA_MAX`             | unset                       |
| Pod memory request and limit   | 2Gi and 2Gi                 |
| Pod CPU request and limit      | 500m and 2                  |

## Not measured

- Two 10-minute runs on one prefix of one recording. The runs differ by 24 MB in `memory.peak` and by 379 ms in p95 latency, which is the only spread measured. Whether 10 minutes speaks for a longer run (state growth, RocksDB compaction, a day of vehicles) is not known.
- The state held 1,253 vehicles. A fleet several times larger would grow RocksDB's state and its memory.
- p95 latency to the output topic is 4.0 to 4.4 s. D-09's target is 95% from ingest to `console-server` within 5 s, processor included, and D-23 reads only the 10 s of D-12 as p95 latency. That leaves 0.6 to 1.0 s for everything after the output topic, which this spike did not measure. The processor's trigger interval and batch size are the levers if it is not enough.
- The real processor does more than this job: the reference data, the `rule_version` bookkeeping, the metrics and the real Avro schemas. The 160 MB margin has to cover them.
- Restart recovery from the checkpoint and the behaviour under a Kafka broker stall were not exercised.
