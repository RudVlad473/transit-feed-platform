<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike SPIKE-05: the Iceberg seams

Started 2026-12-14. Requirement SPIKE-05 (phase 5), spike C-021 of `docs/stack/SPIKES.md`. Closed 2026-12-14: measured under load (see Result); rules 2, 4 and 6 were missed, and the decisions are under Decisions.

## Question

Do the pinned PySpark 4.1.3 and Iceberg 1.12.0 commit through SeaweedFS's built-in Iceberg REST catalog under nonprod's load, does DuckDB's `iceberg` extension read the result, and what memory does each process take on the host? The result decides the built-in catalog against Lakekeeper (ADR-tech-0005).

SPIKE-05's other question, whether DuckDB reads the Parquet timetable of ADR-tech-0015 from the object store, went with MART-01, which is descoped.

## Decision rules

Written on 2026-12-14, before the measured run. Every number here is this plan's choice (05-RESEARCH.md proposed most of them without a measurement behind them), and none is moved after a reading is seen.

The idle reading comes first: the node container and each pod, with the archive queries deployed and caught up and no replay running. The load is then 1,200 reports a second through the ingest's own code, with 20 stop events a second.

| # | Rule | Met when | If missed |
| --- | --- | --- | --- |
| 1 | Commits through the built-in catalog, streaming for 30 minutes with one hard kill | No archive query or upkeep procedure fails on a commit; in each table rows equal distinct `(kafka_topic_id, kafka_partition, kafka_offset)`, and no offset is missing between the first and the last archived of a partition | Lakekeeper is tried |
| 2 | SeaweedFS memory during load and upkeep | The pod's `memory.peak` is at most 512 MiB, with no OOM kill and no restart | Lakekeeper |
| 3 | Processor memory with three queries | A limit of at most 3 GiB leaves at least 300 MiB above the pod's largest `memory.peak`, with no OOM kill | The user decides |
| 4 | Live path latency | p95 of (append time on the Clean topic minus `ingest_time`) is at most 5.5 s, and the live query's backlog does not grow | The user decides, after a second run with FAIR pools |
| 5 | Catch-up after the processor is stopped for 10 minutes | Both archive queries are caught up within 10 minutes of the new process's start, and rule 4's p95 holds meanwhile | The user decides, after a second run with FAIR pools |
| 6 | Node memory with the upkeep job beside the pipeline | The node container's largest working set is at most 90% of its cap (5,798,205,849 bytes of 6 GiB), with no new OOM kill in the node | The cap is 8 GiB (D-04) |
| 7 | DuckDB reads what Spark wrote | For each table DuckDB's set of `(kafka_topic_id, kafka_partition, kafka_offset)` equals Spark's, compared as sets | The user decides |

What the words mean:

- Working set is `memory.current` minus `inactive_file`, as the kubelet counts it, sampled from the cgroup on the server every 5 s. `memory.peak` also counts page cache. The node's `memory.peak` already stood at its 6 GiB cap before any spike code was deployed, so rule 6 reads the working set.
- A pod cannot exceed its own limit, so rule 2's `memory.peak` cannot pass SeaweedFS's 512 MiB limit; the OOM kill and restart counts are what can fail it. The largest working set is recorded beside it.
- Rule 3: the processor runs the spike with a temporary limit of 3 GiB, so that the run reads what it takes and not what the 2 GiB limit allows. The limit the record then chooses is the smallest multiple of 256 MiB, 2 GiB or more, that leaves the 300 MiB.
- Rules 4 and 5, latency windows: the steady window is from 2 minutes after the replay starts to the kill, and from 5 minutes after the kill to minute 30. The minutes after the kill and the catch-up are reported on their own. The catch-up window is from 1 minute to 10 minutes after the new process logs `processor_started`.
- Rule 4, backlog: the offsets waiting when a live batch is planned (the batch's `latestOffset` minus its `startOffset`). It does not grow when the median of the last 5 minutes of the run's first 30 is at most 2,400 reports (2 s of input, as SPIKE-06) above the median of the first 5 minutes.
- Rule 5, caught up: an archive batch ends within 144,000 offsets (2 minutes of input) of the topic's end as that batch read it.
- Rule 6 is judged with the replay's own publisher pod running, which production will not have; its working set is recorded beside the reading.
- The queries start with Spark's default scheduling. FAIR pools are tried only when rule 4 or 5 misses; when both hold, the record decides for no pools.
- The archive runs with `maxOffsetsPerTrigger` 500,000 and a 1-minute trigger. The upkeep pod runs with 1 GiB requested and a 1.5 GiB limit.

## Setup

Measured on 2026-12-14. All times are UTC.

- Server netcup-hsl (8 CPUs, 16 GB), the node container `k3d-hsl-server-0` capped at 6 GiB with no extra swap. `live-feed` was off throughout. The whole platform ran beside the spike.
- Processor image of the measured run: `refinement-processor:84348ecf…`, digest `sha256:c58785d133d9f4529f704b0e6e58ba660588a20d07a1024d9a37ac6afafbceff`, built from the committed tree plus `SPIKE-05-archive.patch`. The second run's: `refinement-processor:ad224c24…`, digest `sha256:380c8b32691e88f5f2b623c92db53c81d0d16c4eb36c5cadd304d097912a8420`, the same patch with `SPIKE_FAIR` set.
- Pods (requests, limits): processor 500m and 2 CPU, 2Gi and 3Gi (the temporary limit of rule 3); SeaweedFS 50m and 1 CPU, 256Mi and 512Mi; upkeep 250m and 1 CPU, 1Gi and 1.5Gi.
- Load: `data/hfp-vp-0800.jsonl` published to the test broker at 1,200 reports a second by a pod of the ingest's image, so that the deployed ingest consumed it as it consumes the feed. SPIKE-06 wrote to the topic itself; its script no longer matches the ingest's signature. Event times were moved onto the replay by a linear map. Every 60th report was sent a second time as an `ars` stop event (20 a second). A 60 s smoke before the run recorded 72,000 of 72,000 reports and 1,200 of 1,200 stop events.
- Archive tables `lake.spike.positions` and `lake.spike.stop_events`: the record's value and headers as bytes, topic, topic id, partition, offset and append time, partitioned by day. A real archive holds the decoded columns, so its bytes per row will differ.
- Day-sized partition for the upkeep: 238 copies of 294,270 archived rows, 70,036,260 rows with offsets of their own, written under 2026-12-13 from the developer's machine before the run (1,429 files, 3,209,868,951 bytes).
- Readings: the node and pod cgroups on the server every 5 s; a log line per micro-batch from the processor; latency from the Clean topic's append times. The harness scripts were throwaway and are not in the repository.
- The SSH tunnel to the server dropped from about 16:15 to 16:16. The replay ran in a pod and did not pause; the cgroup samples have a gap of about a minute.

## Result

First run, with Spark's default scheduling. Idle reading 15:20:30 to 15:23:00, replay from 15:23:21, 5,400,000 reports by 16:38:22 and about 800,000 more until 16:50.

| # | Rule | Reading | Verdict |
| --- | --- | --- | --- |
| 1 | No failed commit, gap or duplicate | No query and no upkeep procedure failed. One append lost a race and was retried. Rows equal distinct offsets and none is missing | **Met** |
| 2 | SeaweedFS `memory.peak` at most 512 MiB, no OOM kill, no restart | `memory.peak` 537,923,584 bytes, 1,052,672 above 512 MiB (536,870,912). 0 OOM kills, 0 restarts | **Missed** |
| 3 | A limit of at most 3 GiB leaves 300 MiB | Largest `memory.peak` of the three runs 1,843,765,248 bytes (third run); 2 GiB leaves 10,854,400 bytes less than 300 MiB, 2,304 MiB leaves 546 MiB. 0 OOM kills | **Met** (2,304 MiB) |
| 4 | Live p95 at most 5.5 s, backlog not growing | p95 5,972 ms over the steady window (6,082 before the kill, 5,725 after). Backlog median 3,449 reports in the first 5 minutes, 2,597 in minutes 25 to 30. Over minutes 2 to 15: 8,672 ms with FAIR pools (second run), 4,282 ms with a CPU limit of 4 (third run), against 5,873 | **Missed** (latency) at 2 CPUs |
| 5 | Caught up within 10 minutes, p95 holds | Both queries caught up 56 s after the new process started; p95 5,220 ms from minute 1 to 10 | **Met** |
| 6 | Node working set at most 5,798,205,849 bytes | 6,418,927,616 bytes (99.6% of the cap) with the upkeep; no new OOM kill | **Missed** (cap 8 GiB) |
| 7 | DuckDB's set equals Spark's | Equal for both tables (16:57 and 17:07) | **Met** |

### Commits, kills and sets

- First archive commit, 15:05:59: 294,269 positions in a 31 s batch and 5,655 stop events. DuckDB read 294,270 positions and 5,655 stop events at 15:06:48, rows equal to distinct keys.
- Kill 1, 15:39:06: SIGKILL to the JVM (PID 15). `restartCount` 0 to 1 within 3 s, same pod UID `f7f79fa5`, last state exit 1 `Error`, ready 51 s after the kill. Both archive batches of 15:39:00 had already committed, so it cut only the live query's batch.
- Kill 2, 16:17:02: SIGKILL to PID 16. `restartCount` 0 to 1, pod UID `0fd2b3a3`, exit 1 `Error`, ready after 45 s. Positions batch 48 (offsets 4,155,069 to 4,227,085) had been planned and not committed; the restarted query ran it again.
- 16:37:17: `Commit failed: Requirement failed: branch "main" has changed`. A streaming append lost the race with `rewrite_manifests`; Iceberg retried it and it was in at 16:37:20. No other commit error is in the logs.
- Final sets, read after the archive had drained:

| Table and topic id | Rows | Distinct offsets | First to last | Missing |
| --- | --- | --- | --- | --- |
| `positions`, the topic's | 6,611,122 | 6,611,122 | 0 to 6,611,121 | 0 |
| `positions`, `generated` | 70,036,260 | 70,036,260 | 0 to 70,036,259 | 0 |
| `stop_events` | 110,936 | 110,936 | 0 to 110,935 | 0 |

DuckDB 1.5.6 and Spark gave the same rows, distinct offsets, first, last and sum of offsets in every group. A group whose distinct offsets number last minus first plus one is one unbroken range, so equal figures mean equal sets.

### Live latency

Append time on the Clean topic minus `ingest_time`, in milliseconds.

| Window | Records | p50 | p95 | p99 |
| --- | --- | --- | --- | --- |
| Steady before the kill | 600,650 | 2,829 | 6,082 | 10,567 |
| 5 minutes after the kill | 221,015 | 11,538 | 72,244 | 76,235 |
| Steady after the kill, to minute 30 | 408,390 | 2,591 | 5,725 | 9,837 |
| Catch-up, minute 1 to 10 | 404,554 | 2,554 | 5,220 | 9,020 |
| During the upkeep | 1,265,384 | 3,980 | 128,470 | 144,210 |

The slow records sit around the archive's 1-minute commit. In the steady windows, records ingested from second 15 to 54 of a minute have a p95 between 4.0 and 4.9 s (SPIKE-06 read 4.0 to 4.4 s for its job alone); those from second 55 to 14 have 6.4 to 11.4 s. No run without the archive was made.

### Memory

Bytes. The idle reading came after the day-sized partition had been written, so SeaweedFS's peak was already at its limit then.

| Scope | Idle working set | Largest working set under load | Largest working set with upkeep | Largest `memory.peak` |
| --- | --- | --- | --- | --- |
| Node container | 5,497,524,224 | 5,956,050,944 | 6,418,927,616 | at the 6 GiB cap from before the spike |
| Processor (first run) | 1,058,091,008 | 1,553,416,192 | 1,620,635,648 | 1,697,046,528 |
| SeaweedFS | 395,698,176 | 531,726,336 (catch-up) | 473,333,760 | 537,923,584 |
| Upkeep | not running | not running | 1,205,321,728 | 1,231,265,792 |

- The node is over rule 6's line before the upkeep starts: 92.4% of the cap under load.
- SeaweedFS reached its limit and reclaimed 1,638 times (`memory.events` `max`). Its largest anonymous memory was 425,963,520 bytes. The note under the rules, that a pod's `memory.peak` cannot pass its limit, is wrong: the kernel read 1 MiB above it. The rule is judged as written.
- The node's OOM kill count stayed at 14, all from before the run.
- The processor used 1.92 to 1.94 of its 2 CPUs while loaded and was throttled for 243 to 333 s in each window of 9 to 14 minutes.

### Upkeep

One pod, 16:17:49 to 16:47:30, beside the replay and the two archive queries.

| Procedure | Seconds | Result |
| --- | --- | --- |
| `rewrite_data_files` on 2026-12-13 | 1,065 | 1,429 files into 25, 0 failed |
| `rewrite_manifests` | 75 | 69 manifests into 1 |
| `expire_snapshots`, `retain_last => 100` | 519 | nothing to delete |
| `remove_orphan_files`, `prefix_listing => true` | 98 | nothing to delete |

- Both commit kinds landed in minute 16:37: `rewrite_manifests` at 16:37:01.1 and streaming epoch 68 at 16:37:20.8. `rewrite_data_files` committed at 16:35:55.8, 33 s before epoch 67.
- The node's largest working set was 6,418,927,616 bytes, at 16:46:09.
- The pipeline stalled from about 16:36 to 16:47: live p50 117 s and p95 141 s during `expire_snapshots`, a live batch of 69 s, archive batches up to 163 s, a 1,200-row stop-event batch of 40 s. For most of `rewrite_data_files` before that, from 16:20 (after the second kill's recovery) to 16:35, the live p95 in 2-minute slices was 4.5 to 8.1 s. The upkeep row in the latency table also holds the second kill's recovery, at its start. The stall began when the node had about 60 MB of inactive file cache left, which points to memory starvation; that cause is not proven. The kernel's memory pressure on the node at 16:53 read `full avg300=5.87`. Prometheus's container was stopped and started again at 16:47:19 (exit 0, `Completed`); the events that would say why had expired. No other pod restarted during the stall.
- The upkeep pod used 0.62 of its 1 CPU on average and was throttled for 892 s.

### Second run: FAIR pools

Rule 4 was missed, so the run was repeated with `spark.scheduler.mode=FAIR` and one pool each for the live query and the two archive queries; the progress lines listed `live`, `archive_positions` and `archive_stop_events`. Replay from 17:11:48 to 17:26:52, the processor stopped until 17:36:53, then 11 minutes watched. Nothing else differs from the first run except that the tables already held its rows. Both runs are compared over the same minutes, 2 to 15 of the replay.

| Reading | First run, default | Second run, FAIR |
| --- | --- | --- |
| Live p50, p95, p99 (ms), minutes 2 to 15 | 2,846, 5,873, 8,034 | 3,574, 8,672, 12,059 |
| p95 of records from second 15 to 49 of a minute | 4,680 | 5,789 |
| p95 of records from second 50 to 14 | 7,091 | 10,475 |
| Live p95 during the catch-up (ms) | 5,220 | 5,142 |
| Positions caught up, seconds after the start | 56 | 56 |

The backlog median was 3,499 reports in the first 5 minutes and 3,917 in the last 5 of the load, within rule 4's 2,400. Largest working set: node 5,590,409,216, processor 1,583,927,296, SeaweedFS 535,953,408 (99.8% of its limit); processor `memory.peak` 1,761,554,432; no OOM kill. FAIR pools did not meet rule 4 and read worse than the default, in one run each.

### Third run: a CPU limit of 4

Not in the rules: added because the processor had used 1.88 to 1.94 of its 2 CPUs in both runs. Default scheduling, the same image as the second run with `SPIKE_FAIR` unset, limit 4 CPUs, under the replay that was still running. One window of 13 minutes, starting 3 minutes after the deploy (about 17:54 to 18:07); no kill, no stop, no upkeep.

| Reading | 2 CPUs (first run, minutes 2 to 15) | 4 CPUs |
| --- | --- | --- |
| Live p50, p95, p99 (ms) | 2,846, 5,873, 8,034 | 2,160, 4,282, 6,202 |
| p95 from second 15 to 49, and from 50 to 14 | 4,680 and 7,091 | 3,666 and 5,290 |
| CPUs used on average | 1.92 | 2.18 |
| Throttled seconds in the window | 333 | 0.3 |
| Processor `memory.peak` | 1,570,787,328 | 1,843,765,248 |

The backlog median fell from 2,681 to 2,148. With 4 CPUs rule 4 is met in this window. The node's largest working set was 5,976,199,168 bytes (92.8% of the cap).

### After the runs

The committed tree was deployed back to nonprod (no archive query, 2 CPUs, 2Gi), and the page-load browser project passed on it (11 of 11, exit 0). The tables `lake.spike.positions`, `stop_events` and `seam` were dropped with `PURGE`, and the namespace with them. The checkpoint directory `/var/lib/refinement-processor/archive/spike` (3.3 MB) is still on the claim `refinement-processor-archive`: deleting it needs `rm` in the pod, which this machine's deletion guard refuses. Plan 05-10's checkpoints are under other names.

`SPIKE-05-archive.patch` holds the queries as run: apply it, set `SPIKE_FAIR=1` in the Deployment for the second run's form, or the CPU limit to 4 for the third's. Its Deployment hunk, the temporary 3Gi limit, applies only to trees from before the decisions; on a later one use `git apply --exclude='deploy/*'`.

### Disk

Bytes per row from the `files` metadata table: 37.2 for the 1-minute streaming files of 2026-12-14 (236,343,154 bytes, 6,347,844 rows, 80 files); 45.8 for the generated day, both before the compaction (3,209,868,951 bytes) and after it (3,206,088,290 bytes).

### Not measured

- Recreating a spike topic under a running and a stopped query (05-RESEARCH.md's loss logging). The throwaway queries log no loss; plan 05-10's code is where it is testable.
- Anything at an 8 GiB cap. The node's figures were read while the 6 GiB cap was pressing on them.
- A day's worth of 1-minute commits and their snapshots: the table had fewer than 100, so `expire_snapshots` expired none.
- A CPU limit of 4 with a kill, a catch-up or the upkeep, or for longer than 13 minutes.
- SeaweedFS with a limit above 512 MiB, and SeaweedFS behind another catalog.
- The upkeep a second time: its stall was seen once.

## Decisions

Taken on 2026-12-14. Rules 2, 4 and 6 were missed. The user was shown the readings with a recommended option for each open choice and replied "i approve recommended approach".

| Decision | Value | Rests on | Decided by |
| --- | --- | --- | --- |
| Catalog | SeaweedFS's built-in Iceberg REST catalog, not Lakekeeper | Rules 1 and 7: no failed query, gap or duplicate through two hard kills and the upkeep, and DuckDB read what Spark wrote | The user, against rule 2's written consequence |
| SeaweedFS memory limit | 768 MiB, from 512 MiB | Rule 2: `memory.peak` 537,923,584 bytes, 1,052,672 above 512 MiB; working set up to 535,953,408 of 536,870,912 | The user |
| Node cap | 8 GiB, from 6 GiB (D-04) | Rule 6: 6,418,927,616 bytes with the upkeep, 99.6% of 6 GiB against at most 90%, and 92.4% under load before the upkeep | Rule 6 |
| Processor memory request and limit | 2,304 MiB, from 2 GiB | Rule 3: largest `memory.peak` 1,843,765,248 bytes; 2 GiB leaves 10,854,400 bytes less than 300 MiB | Rule 3 |
| Processor CPU limit | 4, from 2; the request stays 500m | Third run: live p95 4,282 ms against 5,873 over the same minutes, 0.3 s throttled against 333, 2.18 CPUs used | The user |
| Archive `maxOffsetsPerTrigger` and trigger | 500,000 and 1 minute | Rule 5: caught up 56 s after the start, live p95 5,220 ms meanwhile | Rule 5 |
| FAIR pools | No | Rule 4's second run: live p95 8,672 ms against 5,873 over the same minutes, one run each | The reading |
| Upkeep pod | 1 GiB requested, 1.5 GiB limit, 1 CPU | Rule 1's run: `memory.peak` 1,231,265,792 bytes, 29 minutes, throttled 892 s at 1 CPU | As measured |

What these rest on that is thin:

- **The catalog** is kept with rule 2 missed. The rule said a miss tries Lakekeeper; the user accepted the miss instead. No commit, gap or duplicate was missed, only the memory margin.
- **768 MiB has not been measured.** No run had SeaweedFS above 512 MiB, so neither what it takes with more room nor whether it reclaims less is known.
- **The CPU limit of 4** rests on one window of 13 minutes with no kill, no catch-up and no upkeep.
- **The 8 GiB cap and the values together** have had no load run. Rules 1 to 7 were read at 6 GiB.

Left to measure: the live path stalled while the upkeep ran (p95 141 s during `expire_snapshots`). The cause is not proven; memory starvation under the 6 GiB cap is the suspicion. The suggestion put to the user is to run the upkeep beside the pipeline again at 8 GiB before plan 05-14 schedules it, and that plan carries the step.

The upkeep pod's values are applied by plan 05-14, which makes the job. The offset bound and trigger are applied by plan 05-10, which writes the queries.

### Applied

Deployed and read back on 2026-12-14, 18:38 to 18:51 UTC.

- Node: `docker inspect` reads `8589934592 8589934592`; the node's capacity and allocatable are 8,589,934 KiB, and the pods' cgroup limit is 8,796,090,368 bytes (6,597,066,752 before).
- `docker update` is not enough on a running cluster. The kubelet takes its size from the meminfo file k3d wrote at the create, and held the pods to it (read before the change: 6,597,066,752 bytes). `deploy.fish` now writes that file too and stops the node once when it differs. 05-RESEARCH.md's "no cluster recreate is needed" still holds; a restart is.
- Processor: request and limit 2,304 MiB, CPU limit 4. SeaweedFS: limit 768 MiB.
- The node's restart emptied Kafka (`hfp.vehicle-position.v1` end offset 10,767,522 before, 2 after), as NONPROD.md's known limit for a server reboot says. `live-feed` was off, so it was test data. The history bucket was still there.
- The first deploy exited 1 at the services stage: the ingest started before the Schema Registry was up and Skaffold saw it backing off. The next deploy passed in 46 s and left the node running.
- Requests after the change: 5,238 MiB, 62% of the node. No ERROR line in the new processor's or SeaweedFS's log. The page-load browser project passed, 11 of 11.

The deployed values have not been measured under load: no replay ran after the change, so the live latency, the node's and SeaweedFS's memory and the upkeep are unread for this configuration. The nonprod code has no archive query yet.

## Storage on nonprod

Read on 2026-12-14, before any table was written, so this shows that the store is there and closed, not that it answers the question above.

- Image: `chrislusf/seaweedfs:4.57@sha256:ac75168c58bd25cb9a01ae7e41647373c53a20894ed5696f3aa2d17f12a29e6f` (`deploy/base/seaweedfs/`, the pod's `imageID` holds the same digest).
- Arguments: `server -dir=/data -filer -s3 -s3.port.iceberg=8181 -s3.port.lance=0 -ip=127.0.0.1 -ip.bind=127.0.0.1 -s3.ip.bind=0.0.0.0 -master.volumeSizeLimitMB=1024 -volume.max=0`.
- Pod: uid 10001, read-only root filesystem, the claim `seaweedfs-data` (20Gi asked, not enforced by local-path) at `/data`, an emptyDir at `/tmp`, memory 256Mi requested and 512Mi limit. 0 restarts at the reading.
- Keys: the Secret `seaweedfs-credentials`, made by the first deploy and unchanged by the second (same UID and resourceVersion).
- Table bucket: the first deploy created `history`; the second printed "the table bucket history exists" and created nothing; `s3tables.bucket -list -account 000000000000` shows `history` once.
- DuckDB 1.5.6 on the developer's machine, through a port-forward of 8181 and 8333, attached `s3://history` with the keys of the Secret and ran `SHOW ALL TABLES` (no tables): exit 0. The same statements with a wrong secret exited 1 with `Unauthorized_401`, and an unsigned `GET` answered 403 on both ports.

### Port check

TCP connects from the Mosquitto pod at 14:05 UTC, to the Service name for 8333 and 8181 and to the pod's address for the rest. The last column was read with the NetworkPolicy deleted for a few seconds and then applied again.

| Port | What listens | With the NetworkPolicy | Without it |
| --- | --- | --- | --- |
| 8333 | S3 | open | not probed |
| 8181 | Iceberg REST catalog | open | not probed |
| 9333 | master | not open | not open |
| 8888 | filer | not open | not open |
| 8080 | volume server | not open | not open |
| 18888 | filer gRPC | not open | not open |
| 19333 | master gRPC | not open | not probed |
| 18080 | volume server gRPC | not open | not probed |
| 18333 | S3 gateway gRPC | not open | **open** |

The bind flags keep every port but three on loopback. The third, 18333, follows `-s3.ip.bind` and SeaweedFS 4.57 has no flag of its own for it, so `deploy/base/seaweedfs/networkpolicy.yaml` admits 8333 and 8181 only. Its admin calls also refuse a remote caller while no signing key is set (`messaging_pb.SeaweedS3IamCache` `ListPolicies` and `PutIdentity`, and `LifecycleReady`, answered gRPC status 16); that was read in a local container of the same digest, not on nonprod.

### Restarts

The table bucket `history` was there after both, read with `s3tables.bucket -list`.

- `kubectl rollout restart` (the `Recreate` strategy, what a deploy with a changed pod does): rolled out in 23 s, 0 restarts.
- `kubectl delete pod`: the new pod started while the old one was still stopping, failed twice with `filer store open dir /data/filerldb2/00: resource temporarily unavailable` (exit 255) and was ready on the third start, about 30 s after the delete. `Recreate` does not govern a deleted pod, and local-path lets both mount the claim. A test that kills the store should expect this.

### Idle memory

Read at 14:06:13 UTC, 6 minutes after the pod started, with the bucket empty (`/data` 228 KiB), after two deploys and one DuckDB attach.

| Measure | Bytes | Source |
| --- | --- | --- |
| Working set | 182,546,432 (174 MiB) | kubelet stats summary |
| Resident set | 70,234,112 (67 MiB) | kubelet stats summary |
| `memory.peak` | 215,613,440 (206 MiB) | the pod's cgroup, which also held the deploys' `weed shell` runs |

The node's working set at 14:06:23 UTC was 5,012,307,968 bytes (4.67 GiB) of its 6 GiB cap. It is one reading of each, not a range.

## Commit seam

Run on 2026-12-14 at 14:38 UTC: one batch commit through nonprod's catalog, from the built processor image on the developer's machine, read back by DuckDB. It answers only whether the two clients agree through this catalog. It is not the streaming write, not from the processor's pod and not under load.

- Image: `refinement-processor:dev`, id `sha256:1932568dce8a6c527f3bb37a53fceb3f810180bc0fd21beece026e727ee23098` (PySpark 4.1.3, `iceberg-spark-runtime-4.1_2.13` and `iceberg-aws-bundle` 1.12.0).
- Run with `docker run --network host` through `kubectl port-forward` of `svc/seaweedfs` (8181, 8333): `CATALOG_URI=http://127.0.0.1:8181`, `S3_ENDPOINT=http://127.0.0.1:8333`, the two keys of the Secret passed through from the one command's environment, and dummy Kafka and registry addresses, which the snippet never uses. The whole run went through `mise run nonprod:run`.
- The snippet, on the container's standard input, once with `create` and once with `insert`. It is the spike's, not repository code.

```python
import sys

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings

spark = create_session(Settings())
if sys.argv[1] == "create":
    spark.sql("CREATE NAMESPACE lake.spike")
    spark.sql("CREATE TABLE lake.spike.seam (n INT) USING iceberg")
else:
    spark.sql("INSERT INTO lake.spike.seam VALUES (1)")
print("spark count:", spark.sql("SELECT count(*) FROM lake.spike.seam").collect()[0][0])
spark.stop()
```

DuckDB 1.5.6 read it after each step, with a catalog secret and an S3 secret (path style, no TLS) and `ATTACH 's3://history' AS lake (TYPE iceberg, ...)`, then `SELECT count(*) FROM lake.spike.seam`.

| Step | Spark count | DuckDB count | Spark seconds | DuckDB seconds |
| --- | --- | --- | --- | --- |
| Namespace and table created | 0 | 0 | 13.5 | 0.5 |
| One row inserted | 1 | 1 | 14.7 | 0.8 |

The seconds are wall-clock of each whole command (container and JVM start included for Spark), one reading each, over a port-forward to another machine, so they say nothing about commit latency in the cluster. The table `lake.spike.seam` is left in the bucket.

### Where the keys go

The session sets no key as a Spark option. PySpark puts every option on the JVM's command line, which any process can read: the first form of the session, which passed the four key options of the research probe, held the secret and the key id there twice each (counted with marker values). The AWS SDK in the JVM now reads `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from the environment, for both the catalog's SigV4 and `S3FileIO`. With the real keys, the 72 arguments of the JVM in this run held neither value.

The table above is this form of the session. Before it ran, the table and namespace of an earlier run with the key options were dropped with `DROP TABLE ... PURGE` and `DROP NAMESPACE`, which the catalog also accepted.
