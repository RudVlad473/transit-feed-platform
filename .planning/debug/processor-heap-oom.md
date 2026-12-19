---
status: diagnosed
trigger: "In prod (hsl-prod/hsl-platform), refinement-processor ran out of Java heap on 2026-12-19 at about 03:29 UTC (one query restarted), 04:25 and 09:10 UTC (process restarted). The kernel did not OOM-kill it. The nightly history-upkeep job (02:30 UTC) may be related in time; unverified. Find the root cause and propose a fix with its memory cost, given prod's node is at 7.37 of 8 GiB. Read-only; no fix applied."
created: 2026-12-19T13:41:00Z
updated: 2026-12-19T14:20:00Z
---

## Current Focus

bug_class: Bohrbug. A leak of fixed size per micro-batch; only the time of the error varies.
hypothesis: confirmed locally, see Resolution.root_cause.
next_action: none (diagnose only). The fix is proposed, not applied.

## Symptoms

expected: refinement-processor runs its three streaming queries (live-cleaning, archive-positions, archive-stop-events) without running out of heap.
actual: java.lang.OutOfMemoryError: Java heap space at about 03:29 UTC (archive-positions restarted in process), 04:25 UTC (process ended), 09:10 UTC (live-cleaning, process exit 1) on 2026-12-19. No kernel OOM kill.
errors: java.lang.OutOfMemoryError: Java heap space
reproduction: the leak reproduces locally in minutes (entry count in a class histogram); the OOM itself was not run to.
started: 2026-12-19, the first night after prod went live (2026-12-18 19:04:12 UTC)

## Eliminated

- hypothesis: the history-upkeep job (02:30 UTC) causes the heap error.
  evidence: the process that died at 09:10 started at 04:25:31, after the only upkeep run (02:30:00 to 02:35:37). The first process's CPU had already stepped up at 02:00, before the job. The job is a separate pod with its own JVM.
- hypothesis: the container limit or the node cap is involved.
  evidence: Java heap errors, exit 1, no OOMKilled. Container working set peaked at 2191 MiB of 2304.
- hypothesis: Spark's status store alone (spark.ui.enabled false still records every execution) fills the heap.
  evidence: it is capped (1000 executions, jobs, stages), reached within about an hour in prod; processes lived 4.7 to 6.6 h. It takes part of the heap (estimate 50 to 90 MiB at the cap) but is not the leak.
- hypothesis: giving from_avro a separate reader schema (avroSchema option) stops the leak.
  evidence: Leak.java with two parsed schemas and the fast reader on still keeps 19.4 KiB per read.

## Evidence

- checked: deploy/base/refinement-processor/deployment.yaml, services/refinement-processor/Dockerfile, settings.py
  found: one JVM (local[2]) runs three queries; `--driver-memory 640m`; container limit and request 2304Mi.
- checked: `kubectl logs --previous` (container of 04:25:31 to 09:10:05, kept from 06:57:53)
  found: 09:10:03 `Retried waiting for GCLocker too often allocating 524290 words`, then "Task serialization failed: java.lang.OutOfMemoryError: Java heap space" while allocating a 4 MiB broadcast chunk, query live-cleaning.
- checked: Fluent Bit log excerpts an earlier agent of this session read on the node (re-read from its transcript, not re-run, being outside the allowed verbs)
  found: 03:29:08 the same error in archive-positions. 04:25:24 to 04:25:28 errors in executor-heartbeater, stateConnectionListenerThread, archive-stop-events and spark-listener-group-appStatus, the last stopping the SparkContext.
  implication: different queries and unrelated threads fail, so whoever allocates next gets the error.
- checked: prod Prometheus, processor CPU (5 min rate)
  found: 2.2 to 2.35 cores until 01:55, 2.43 from 02:00, up to 3.56 at 04:25, 2.2 after the restart. Second process 2.2 to 2.46 before 09:10. Traffic was higher after the restart while CPU stayed at 2.2.
  implication: the climb follows process age, not load (that it is garbage collection is inference; prod has no GC log or JVM metric).
- checked: epoch and stage numbers in the logs
  found: live-cleaning epoch 8166 at 04:25:28 (checkpoint empty after the 21:46 reboot), 15366 at 09:10:03. So the first process ran about 8,200 live batches (6.6 h), the second about 7,200 (4.7 h).
- checked: local run of refinement-processor:dev with Kafka, Schema Registry, SeaweedFS, 640m heap, 200 reports/s, live trigger 200 ms, archive 5 s, class histogram each minute (build/oomdbg/run-base/)
  found: `org.apache.avro.io.FastReaderBuilder$RecordReader` instances after full GC: 45, 198, 363, 525, 617, 694 at minutes 2 to 7. 3 x live batches + 2 x archive batches gives 45, 198, 360, 522, 614, 689. Live heap 98 to 144 MiB.
  implication: one entry is kept for every task that runs from_avro (live: 1 decode task and 2 encode tasks; each archive query: 1), and none is released.
- checked: the processor's plans over a rate source and noop sink, status-store retention set to 100 (build/oomdbg/mini/low-1.txt, low-2.txt)
  found: RecordReader 952 to 1696 while retention-capped classes stayed flat; 1696 equals the from_avro tasks run (212 live batches x 4 and 425 archive batches x 2 in that topology, within a few).
- checked: build/oomdbg/leak/Leak.java, Java 21, avro-1.12.1 from the image, the real VehiclePosition and StopEvent schemas, 5000 parse-and-read cycles
  found: fast reader on (default): 19.4 and 18.8 KiB kept per cycle after full GC. Off (`-Dorg.apache.avro.fastread=false`): 0.0 KiB. Off needs later reads after the GC so the weak map drops its entries; without them a first version of the test still saw 5 to 12 KiB.
- checked: the same plans with `--driver-java-options -Dorg.apache.avro.fastread=false` (build/oomdbg/mini/fix-2.txt)
  found: after 17 live and 52 archive batches, no FastReaderBuilder instance, 6 ResolvingDecoder, 13 RecordSchema (about 178 would be held with the fast reader). Short run.
- checked: AVRO-4253 (https://issues.apache.org/jira/browse/AVRO-4253), Avro 1.12.2 release notes, Databricks Runtime 18 LTS known issues
  found: the same leak is reported against 1.12.1, unresolved (fix PR apache/avro#3774 open); 1.12.2 does not list it; Databricks gives the same flag as its workaround (https://docs.databricks.com/aws/en/release-notes/runtime/18).

## Resolution

root_cause: Apache Avro 1.12.1 (shipped with PySpark 4.1.3) keeps every fast reader it builds. Its cache is weak-keyed by schema, but the cached reader holds the schema, so no entry is ever collected (AVRO-4253). Spark's from_avro parses the schema anew in each task, so each task adds an entry of about 19 KiB. The driver heap is 640 MiB, so the process fills it after some 7,000 to 8,000 live micro-batches.

Arithmetic for prod (inference, no prod heap dump): first process about 8,200 x 3 + 780 archive tasks = 25,300 entries = 480 MiB; second 7,200 x 3 + 570 = 22,200 = 420 MiB. Add about 95 MiB of baseline live heap and 50 to 90 MiB of status store (both from local runs): 565 to 665 MiB against 640.

and_gate: the leak is sufficient on its own; the 640 MiB heap and the status store only set how soon. The 09:10 GCLocker warning is a JDK 21 behaviour that can raise the error slightly early on a nearly full heap; it is not the cause.
candidate_causes: code/dependency = the Avro cache (confirmed); config = 640m heap, default UI retention (contributing); environment = upkeep job, memory limits (eliminated); data = traffic volume (changes batch duration, not the cost per batch).

fix (proposed, NOT applied): in services/refinement-processor/Dockerfile
`ENV PYSPARK_SUBMIT_ARGS="--driver-memory 640m --driver-java-options -Dorg.apache.avro.fastread=false pyspark-shell"`
Memory cost: none added. Heap, container limit and node budget stay; the growth of 420 to 480 MiB per process life goes away. CPU cost: decode 473 to 635 ns per record (measured in isolation), negligible at a few thousand decodes a second.
Releasing it replaces the pod, which drops the live checkpoint (emptyDir), so the clean stream skips the rollout gap; the archive checkpoints are on the claim.

rejected:
- more heap: +384 MiB would need the container limit raised too (peak 2191 of 2304 MiB), take the node's upkeep peak from 7.37 to about 7.75 of 8 GiB, and only about double a process's life.
- lower status-store retention: costs nothing, but frees under 100 MiB and only delays the error.
- Avro upgrade: no released version has the fix.

verification:
- done: mechanism and entry count in the real plans; retention per entry with and without the flag; a short run with the flag.
- not done: a run to the actual OOM; any check on prod; a long run with the flag; the prod image's jars were not listed (same Dockerfile and lockfile as the local image).
- after release: the processor's CPU should stay near 2.2 cores and no heap error should appear past 8,000 live batches.
- prediction to check the diagnosis before any release: the process started 09:10:06 (stage 15003 at 14:13:40) hits the same error between about 14:45 and 16:05 UTC.
- regression test (suggested, not written): against the built image, run some micro-batches, send SIGQUIT to the JVM started with -XX:+PrintClassHistogram (the JRE has no jcmd) and assert no FastReaderBuilder$RecordReader. It must be seen failing without the flag.
files_changed: []

Scratch scripts and raw output: build/oomdbg/ (gitignored). prev.log there holds the 09:10 error, which kubelet drops at the next restart. Delete the folder once the fix is verified.
