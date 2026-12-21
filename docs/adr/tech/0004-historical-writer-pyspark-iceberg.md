# Use PySpark Structured Streaming 4.1.4 with Iceberg 1.12.0 as the historical writer

Status: accepted 2026-11-23, amended 2026-12-21. Source proposition: P-004 (C-004). Release 2.

Amended 2026-12-21: PySpark was raised from 4.1.3 to 4.1.4 ([ADR-tech-0018](0018-live-cleaning-pyspark.md) says why). The text below names the version that was considered and measured.

ABSENCE: Python has the single absence value `None`; `Optional[T]` annotations are checked only by a type checker such as mypy and are not enforced at runtime.

## Decision Drivers

- Keeps the raw and cleaned history tables current from the event log with a checkpoint (architecture Flow Spine stage 10).
- A 2 GB budget for local-mode Spark on one host of about 8 GB.
- Iceberg ships one Spark runtime jar per Spark minor version.

## Considered Options

- **PySpark 4.1.3 with `iceberg-spark-runtime-4.1_2.13:1.12.0` (chosen).** Author-chosen skeleton.
  - Pros: Iceberg 1.12.0 (2026-09-29) ships a runtime for Spark 4.1; Spark 4 supports Structured Streaming with checkpoints.
  - Cons: Spark 4.2.0 is released but has no Iceberg runtime, so the version must stay at 4.1.x; a JVM plus Python, a 455 MB PySpark sdist and a 48 MB runtime download on first start; memory in local mode is set on the driver JVM before it starts and is unmeasured here.
- No other engine was researched: the historical writer is the author's chosen skeleton.

## Consequences

- Spark, PySpark and the Iceberg runtime are pinned exactly and move together.
- The commit through the catalog was tried in spike C-021 (SPIKE-05, 2026-12-14, `docs/spikes/SPIKE-05-iceberg-seams.md`): PySpark 4.1.3 with the 1.12.0 runtime committed through SeaweedFS's built-in catalog under 1,200 reports a second, through two hard kills, with no gap and no duplicate row, and DuckDB read the same sets. The archive is two queries inside `refinement-processor`, not a separate writer.
- Unwind trigger: an Iceberg runtime for Spark 4.2 ships and the project wants it, or local-mode memory exceeds 2 GB: reopen the version pin or the engine.
- Exit cost: the Iceberg tables are readable by any Iceberg engine; the Spark job and its checkpoint would be rewritten against another engine. Estimated days to a couple of weeks.

Sources:
- https://iceberg.apache.org/releases/ — fetched 2026-11-23 (primary-docs).
- https://local-data-platform.readthedocs.io/en/latest/spark/ — fetched 2026-11-23 (independent).
- https://codefordata.in/learn/spark/run-spark-locally — fetched 2026-11-23 (independent).
