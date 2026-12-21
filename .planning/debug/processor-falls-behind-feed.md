---
status: diagnosed
trigger: "Find out why prod's refinement processor falls behind HSL's live feed, and whether it gets slower the longer it runs. Find the root cause; do not release a fix."
created: 2026-12-21T12:45:00Z
updated: 2026-12-21T14:20:00Z
---

## Current Focus

bug_class: Bohrbug. A leak of fixed size per micro-batch.
hypothesis: confirmed, see Resolution.
next_action: none (diagnose only). The fix is proposed, not applied.

## Symptoms

expected: prod's processor keeps up with HSL's live feed; newest report in the stream a few seconds old.
actual: 2026-12-21 12:15 UTC, 15 h old processor took about 1,324 records/s against a feed of about 1,414/s; 906,000 records behind; stream about 11 minutes old.
errors: none reported. hsl:report_reached_console_within_5s:ratio_1h fell to 0 on 12-20 13:00 and 12-21 07:00.
reproduction: run the processor on the live feed for hours.
started: at least 2026-12-20.

## Eliminated

- hypothesis: feed rate alone.
  evidence: batch time follows process age, not rate. Night of 12-20 (feed 105 to 170/s) batches took 2.5 to 4.1 s at 2 to 5 h of age, the same as daytime at the same age.
- hypothesis: the archive queries slow as the tables gain files.
  evidence: batch time resets with a process restart, which leaves the tables as they were, and does not drop at the 02:30 upkeep. Archive batch times before and after the 12:20 restart: positions median 8.0 and 7.6 s.
- hypothesis: state, checkpoint or local-directory growth.
  evidence: container restarts (12-19 04:25, 09:10), which keep the pod's emptyDirs, reset batch time. On nonprod state rows (about 1,325), SST bytes and bytes copied per commit (about 50 KB) stayed flat while the commit took 70% longer.
- hypothesis: heap pressure and GC.
  evidence: young and concurrent pauses 33 s of about 2,600 s on prod (1.3%); CPU of the JVM's own threads per batch flat (2.1 to 2.7 s) while batch cost grew.
- hypothesis: yesterday's memory settings (release 0.31.0).
  evidence: batch time at each age is the same for 7 processes before and 2 after (build/261221-falls-behind/byage.txt). Clean append to console stays 0.01 s; SeaweedFS CPU 0.01 to 0.02 cores after, 0.02 to 0.06 before. Archive commit time before the release is not retained, so SeaweedFS latency is not compared. No nonprod A/B of the settings was run (load 12 to 14 on 8 cores).
- hypothesis: another pipeline link is the bottleneck.
  evidence: means on 12-21: event to ingest 0.1 to 0.4 s; ingest to raw append median 5 ms, p95 34 ms (3,000 records); ingest to clean append 5 to 1,276 s (the processor); clean append to console 0.01 s. Ingest CPU-throttled in up to 39% of periods, event-to-ingest p95 still under 1.8 s. Kafka 0.15 to 0.4 cores. Processor throttled in 1% of periods.

## Evidence

- checked: Fluent Bit logs, "but spent N ms" per process, 12-18 to 12-21 (batches.py).
  found: 9 processes follow one curve: median about 1.5 s at 0.5 h, 2.5 at 2 h, 3.5 at 4 h, 4.7 at 6 h, 6.9 at 11 h, 8 to 10 at 14 h; reset by each restart.
- checked: /proc of prod's JVM, 32 min old (jvm.sh, sockets.sh).
  found: 1,834 open files, 1,493 of them loopback sockets in CLOSE_WAIT, exactly 2 per live batch (2 shuffle partitions).
- checked: Spark 4.1.3 TransformWithStateInPySparkStateServer.run(), and SPARK-58932.
  found: the accepted socket is never closed. Fixed in 4.1.4 (PyPI 2026-10-27). The diff of that file between v4.1.3 and v4.1.4 is only the close.
- checked: the JVM's child processes (spawns.sh).
  found: chmod and readlink on checkpoint files (Hadoop's local file system without libhadoop), at most 85 to 98 per batch on prod.
- checked: CPU of the JVM's waited-for children per batch, prod (table.py on prod-samples.txt).
  found: 0.54 s averaged over batches 0 to 793, then 0.84 at 930, 1.04 at 1,190, 1.33 at 1,650, 1.51 at 2,040 (4,538 open files). Own JVM threads and Python flat.
- checked: Spawn.java locally (Temurin 21), 300 spawns per step with N accepted CLOSE_WAIT sockets held.
  found: child CPU per spawn 2.6, 5.3, 6.8, 10.7, 18.4, 33.2 ms at N = 0, 1000, 2000, 4000, 8000, 16000.
- checked: A/B on nonprod on the live feed. A = committed code; B = the same plus only the state-server classes taken from Spark 4.1.4's spark-sql jar (temporary Dockerfile edit, restored). B also had the GC log line of 704dbfea.
  found: A, batches 16 to 495: open files 411 to 1,367, child CPU per batch 0.37, 0.44, 0.52, 0.54 s. B, batches 25 to 462: open files 369 to 390, child CPU per batch 0.36, 0.32, 0.30, 0.32, 0.30 s. Wall time over 25 min is noisy (load 8 to 14): medians A 2.6 to 3.0 s, B 2.4 to 2.5 s after warm-up.
- checked: query_progress lines on nonprod, committed code at cbf158e9, uptime 1 to 25 min, about 21 batches a minute (progress-nonprod.jsonl). The RocksDB fields do appear.
  found: per batch, first 5 min to minutes 19 to 23: wal_commit 93 to 149 ms, commit_offsets 89 to 140, state_commit 415 to 636, rocksdb_commit_file_sync (summed over 2 partitions) 343 to 550; flush 26 to 24, query_planning 81 to 46, latest_offset 15 to 11, state_rows 1,258 to 1,323, bytes copied 52 to 49 KB. trigger_execution did not rise in this window (JIT warm-up offsets the growth).
- checked: py4j listener thread.
  found: the two Python StreamingQueryListeners cost about 0.4 s of CPU per batch, constant. Secondary.
- checked: build/261221-window/age.sh.
  found: live events carry ingest_time (ISO), not ingest_time_ms, so age.sh reads only the opening backlog and reports its age after a 12 s window. At 12:57 it said 13.7 s when live events arrived 2.9 s (median) after ingest. Use build/261221-falls-behind/age.py.
- checked: TimeoutException lines (26 in 12-20 04h, 27 in 12-20 21h).
  found: stack frames of two events, both archive queries failing to reach seaweedfs:8333 (04:20; 21:35 at the release) and restarting. No change in batch time.
- checked: port range and file limit on prod.
  found: 28,232 ephemeral ports, 524,288 files. At 2 sockets per batch a process runs out of ports near 14,000 batches (inference from SPARK-58932; not seen here).

## Resolution

root_cause: Spark 4.1.3's transformWithState state server for PySpark never closes the socket it accepts (SPARK-58932), so the processor's JVM gains 2 open sockets per live batch; Hadoop's local file system, without libhadoop, starts about 90 subprocesses per batch to write checkpoint files, and each costs time in proportion to the JVM's open files. Batch time therefore grows with every batch until the processor cannot keep up with the feed; a restart closes the sockets.
and_gate: yes. The leak makes files pile up; the subprocesses turn open files into batch time. Removing either stops the growth. Feed rate only decides when the grown batch time becomes a backlog (10,000 records per batch: about 7 s per batch at 1,400 records/s).
candidate_causes: code/dependency = the unclosed socket (confirmed) and the subprocess per checkpoint file (confirmed); config = 2 shuffle partitions set the leak per batch; environment = memory settings, server CPU, SeaweedFS (eliminated as the cause of growth); data = feed rate (eliminated as the cause of growth).
fix (proposed, NOT applied): raise pyspark 4.1.3 to 4.1.4: the pin and uv.lock, the Dockerfile's spark-sql-kafka, spark-avro and token-provider jars with their checksums, the Dockerfile's list of replaced jar versions (netty, jackson, guava, snappy, lz4) checked against what 4.1.4 ships, and test_iceberg_pins. Only the one class of 4.1.4 was tried, not the whole release. Releasing it replaces the pod and drops the live checkpoint.
expected: open files stay near 400; batch time stays at the young-process level (about 1.5 s median at 0.5 h on prod) instead of 4.7 s at 6 h. A young processor was measured at 2,183 records/s against a feed peak of about 1,500.
verification:
- done: the leak and its count on prod; spawn cost against open files; A/B of the one class on nonprod for about 460 batches (open files and child CPU); per-phase growth on nonprod.
- not done: a run of hours with the fix, so that batch time stays flat over a day is inferred; the full 4.1.4 upgrade.
- test (suggested, not written): against the built image, run some micro-batches and count the JVM's sockets in state 08 in /proc/net/tcp and tcp6; today 2 per batch. Must be seen failing before the upgrade.
- after release: on the live feed for 6 h, query_progress wal_commit_ms, commit_offsets_ms and trigger_execution_ms stay flat.
files_changed: []

Until released: prod still leaks (l694l, started 12-21 12:20). By the curve it should fall behind again by the morning peak of 12-22 (inference). Restarting only the container keeps the pod's checkpoint, so nothing is lost; deleting the pod loses the backlog.

Nonprod at the end: live-feed off (14:16 UTC), switch-off timers removed, redeployed at a8d8e6ba, tree unchanged but for this file. Its ingest restarted once with exit 0 during the last redeploy, not looked into.

Scripts and raw output: build/261221-falls-behind/ (gitignored). Delete once the fix is verified.

Update: the whole upgrade was applied by quick task 261221-liy (`.planning/quick/261221-liy-upgrade-pyspark/`), which holds its verification. Not released to prod.
