# Use PySpark Structured Streaming 4.1.4 with `transformWithState` and the RocksDB state store for live cleaning

Status: accepted 2026-12-06, amended 2026-12-07, 2026-12-21 and 2026-12-23. Phase 3 decisions D-10 to D-12, D-23 to D-25. Spike record: `docs/spikes/SPIKE-06-pyspark-live-cleaning.md`.

ABSENCE: Python has the single absence value `None`; `Optional[T]` annotations are checked only by a type checker such as mypy and are not enforced at runtime.

## Context

The live cleaning stage reads the raw vehicle-position topic, applies the four cleaning rules per vehicle (duplicate, not newer, repeated position, impossible jump), stamps the rule version and writes the clean topic. ADR 0003 chose Kafka Streams for a live stream processor that has since been descoped, so it does not decide this stage. ADR 0004 chose PySpark for the historical writer only. This ADR decides the engine of the live cleaning stage, which is `refinement-processor`, and records the measurement that decided it.

## Decision Drivers

- A rule compares each report with the last report kept for the same vehicle, so the engine needs per-key state that survives a restart (a checkpoint).
- At most 1.5 GB for JVM and Python together in one pod, with a fallback of 2 GB and p95 latency of 10 s after tuning (D-10 to D-12, D-23).
- 1,200 reports/s for 10 minutes without the backlog growing (D-11), beside the whole platform on one host of about 8 GB.
- The image must pass the project's vulnerability gate, with the shaded jars of Spark and Hadoop accepted by `paths` and expiry (D-19).

## Considered Options

- **PySpark Structured Streaming 4.1.3, `transformWithState` (Row API), RocksDB state store, local mode (chosen).** Author-chosen skeleton, measured in spike SPIKE-06.
  - Pros: keyed state with a checkpoint is built in; the Row API avoids the Arrow conversion cost the documentation warns about for high key counts, and this stream has about 1,250 keys with one to two rows per key per batch; ADR 0004 already puts PySpark 4.1.3 in the repository, so the version and the jar handling are shared.
  - Cons: a JVM plus Python in one pod (a 673 MB image with 274 jars); memory is set on the driver JVM before it starts; about 290 shipped jars of which a Kafka-to-Kafka job loads few, so most of the image is deleted or accepted in `shared/configs/supply-chain/.trivyignore.yaml`; the micro-batch design puts about one batch (2.3 s) of backlog and latency into every report.
- `transformWithStateInPandas`: the Pandas variant of the same operator. Not measured. The Spark documentation calls it costlier per key for a high key count, which is the wrong trade here.
- `applyInPandasWithState`: the older operator, which the documentation names `transformWithState` as the replacement for. Not measured. It runs with the JVM-heap state store and would be the fallback if RocksDB had broken the memory bar; it did not.
- `dropDuplicatesWithinWatermark` plus window functions: cannot express "relative to the last kept report", so it cannot hold three of the four rules.
- Kafka Streams (ADR 0003's engine, Java). Not measured and not researched for this stage.

## Decision

PySpark Structured Streaming 4.1.3 (D-24) with `transformWithState` (Row API) and `RocksDBStateStoreProvider` cleans the live stream, in local mode (`local[2]`) with `--driver-memory 640m` and one shuffle partition, in a pod with a 2Gi request and limit. Those are the settings the spike measured and `refinement-processor` starts from.

Amended 2026-12-07: the processor now runs two shuffle partitions, one per core, because with one a batch ran past its 1 s trigger and the live map stuttered. The user accepted the memory this costs (1.62 GB peak) and raised the processor's bar, now 1,800,000,000 bytes (`docs/engineering-practices/PERFORMANCE.md`, "Two shuffle partitions and a higher memory bar"). The 1.5 GB figures below are the spike's bar, not the current one.

Amended 2026-12-21: PySpark was raised from 4.1.3 to 4.1.4. In 4.1.3 the server that `transformWithState` opens for PySpark never closed the connection it accepted ([SPARK-58932](https://issues.apache.org/jira/browse/SPARK-58932)), so the driver gained one socket per shuffle partition with every batch and its batches grew slower until a restart. SPIKE-06's figures were measured on 4.1.3.

Amended 2026-12-23: Spark's `maxOffsetsBehindLatest` read 0 in SPIKE-06 because the spike set no `maxOffsetsPerTrigger`, so a batch ended at the newest offsets Spark had fetched when it planned it. Both kinds of query now set one (10,000 for the live query, 500,000 for each archive query), so the figure is what that bound left waiting, in the partition furthest behind. Records that arrive after the batch was planned are not in it, so a query that keeps up reads 0, and a batch planned before a restart and run again after it reports none. On nonprod on 2026-12-23 the processor's container was restarted under 1,200 reports/s: the live query's first reading was 68,958 and fell in steps to 0. With the 10,000 records of its batch that is 78,958, against 78,961 for 1,200 reports/s over the 65.801 s since the old container planned its last batch. The figure is exported as the gauge `query_offsets_behind_latest{query}` and as the field `offsets_behind_latest` of the `query_progress` log line.

## Consequences

Measured, on the shipped jar set with the platform running, at 1,200 reports/s for 600 s, twice, with identical settings and no tuning (SPIKE-06, `Verdict: PASS`):

- Memory: `memory.peak` 1,315,422,208 and 1,339,289,600 bytes, largest working set 1,238,122,496 and 1,257,897,984 bytes, against the bar of 1,500,000,000. The margin is 160 to 185 MB, or 11 to 12%.
- Backlog: reports sent and not yet consumed stayed between about 2,400 and 4,000, 3,966 to 2,502 in run 1 and 3,208 to 2,386 in run 2 from minute 1 to minute 10, and fell to 0 after the replay ended. Spark's own `maxOffsetsBehindLatest` read 0 in every batch of the spike, which set no `maxOffsetsPerTrigger` (amendment of 2026-12-23 above), so the record derives the backlog from the rows each batch read.
- Latency from the replay's send to the output topic's append: p95 4,376 ms and 3,997 ms, p99 6,143 ms and 4,974 ms, maximum 9,720 ms and 7,834 ms.
- No restart of the live ingest or console-server pod in either run.

What follows from that:

- The 1.5 GB bar holds with about 11% to spare, and the real processor adds reference data, metrics and the real schemas to the measured job. If its memory moves above 1.5 GB the plan's tuning ladder (driver memory, `local[1]`, shuffle partitions, `-XX:+UseSerialGC`, `MALLOC_ARENA_MAX`, RocksDB bounded memory, Arrow batch size) is the next step before the unwind trigger.
- The 4.0 to 4.4 s p95 to the output topic leaves 0.6 to 1.0 s of D-09's 5 s for the console-server leg, which was not measured. D-23 reads only the 10 s of D-12 as p95 latency, so this is within the decision and tight against the target.
- Spark, PySpark and the connector jars are pinned exactly and move together with ADR 0004's pin. The image's accepted findings expire on 2027-05-27 and are renewed or fixed then.
- Unwind trigger: measured memory above 2 GB or p95 latency above 10 s with the tuning ladder applied: reopen the engine.
- Exit cost: the topics, the schemas and the cleaning rules as plain functions stay; the job, its operator and its checkpoint would be rewritten against another engine. No estimate was made.

Sources:
- <https://spark.apache.org/docs/4.1.1/api/python/_modules/pyspark/sql/pandas/group_ops.html> (the `transformWithState` signature and `transformWithStateInPandas`, the 4.1.1 pages served as the closest indexed release to 4.1.3) — fetched 2026-12-06 (primary-docs).
- <https://spark.apache.org/docs/4.1.1/streaming/apis-on-dataframes-and-datasets.html> (RocksDB state store provider configuration) — fetched 2026-12-06 (primary-docs).
- `.planning/phases/03-refinement-processor-live-path/03-RESEARCH.md`, "Alternatives Considered" — quotes the Spark transform-with-state guide on the Row API and on the older operator; the guide itself was not fetched again for this ADR (secondary, this repository).
- `docs/spikes/SPIKE-06-pyspark-live-cleaning.md` — the measurement, 2026-12-06 (this repository).
