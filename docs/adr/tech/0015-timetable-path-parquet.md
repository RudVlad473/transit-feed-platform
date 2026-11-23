# Land each timetable version as Parquet files in the object store for the marts

Status: accepted 2026-11-23. Source proposition: P-018 (C-018). Release 2.

## Decision Drivers

- Dimension rows must be new versions per timetable change so facts join to the version valid at event time and old numbers stay reproducible.
- The timetable is 1.16 GB unzipped with 12.9 million `stop_times` rows.
- dbt reads through DuckDB.

## Considered Options

- **The refresh job writes versioned Parquet files to the object store, and dbt reads them through DuckDB (chosen).**
  - Pros: handles `stop_times` without a size limit; every past version stays readable; DuckDB reading Parquet from SeaweedFS (path-style, no TLS locally) is documented.
  - Cons: the end-to-end read through the pinned versions is unproven (spike C-021); a second path from the timetable beside the Kafka reference topics.
- **Land the compacted topics into the Iceberg history as dimension tables.** Pros: one path. Cons: the compacted topic cannot hold `stop_times`, so it carries only part of the data.
- **The refresh job loads the dimensions straight into the marts PostgreSQL.** Pros: simple reads. Cons: a second copy of the dimensions in the serving database.

## Consequences

- The `gtfs_refresh` DAG writes one folder per feed version, and dimension models are built from the versions, not from the latest file.
- Unwind trigger: reading the files through DuckDB from the object store fails in spike C-021: load the dimensions into PostgreSQL instead.
- Exit cost: the files are plain Parquet; the reading models change, the stored versions do not. Estimated days.

Sources:
- https://duckdb.org/docs/1.5/guides/network_cloud_storage/seaweedfs_import — fetched 2026-11-23 (primary-docs).
- https://github.com/duckdb/dbt-duckdb/ — fetched 2026-11-23 (primary-docs).
- docs/architecture/hsl-event-platform.md section 4.1 (file sizes and row counts, measured 2026-11-22).
