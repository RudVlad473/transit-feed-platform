# Use SeaweedFS as the object store and its built-in Iceberg REST catalog

Status: accepted 2026-11-23 (user chose it at the walkthrough). Source proposition: P-005 (C-005 and C-006 merged). Release 2.

## Decision Drivers

- The history store must be maintained and fit one host of about 8 GB with about 0.8 GB of margin; one operator.
- Spark writes and DuckDB reads Iceberg tables through a REST catalog.
- The author-chosen MinIO community edition is archived (2026-04-25) and gets no security fixes.

## Considered Options

- **SeaweedFS alone: S3 gateway plus built-in Iceberg REST catalog (chosen).** Apache 2.0 (the repository's `LICENSE` file).
  - Pros: one process, one credential pair, no extra service or database; DuckDB's own docs and Apache Doris's docs show it working; release 4.52 on 2026-11-02.
  - Cons: memory is unverified; a Spark write through its catalog has no independent source yet (spike C-021); a separate enterprise edition exists, and some documentation sits on its website; trial-level maturity for the built-in catalog.
- **SeaweedFS storage plus Lakekeeper.** Pros: a full-spec Iceberg REST catalog with its own DuckDB docs page, tested against SeaweedFS. Cons: a second service and a required PostgreSQL 15+ catalog database.
- **Garage plus Lakekeeper.** Pros: lightest, a stated 1 GB RAM. Cons: AGPLv3; no versioning or object lock; Iceberg behaviour unverified.
- **RustFS plus Lakekeeper.** Pros: Apache 2.0, MinIO-like design. Cons: youngest, 1.0.0 on 2026-09-16.
- **MinIO frozen community source plus Lakekeeper.** Pros: familiar. Cons: archived, `dl.min.io` returns 410, security fixes are yours.
- **Ceph RGW plus Lakekeeper.** Pros: mature, wide S3 coverage. Cons: at least 4 GiB RAM per OSD, over the whole budget.

## Consequences

- One `weed` process serves S3 on one port and the Iceberg catalog on another; tables live in a table bucket.
- Unwind trigger: the Spark commit through SeaweedFS's catalog fails in spike C-021, or its measured memory exceeds the budget: fall back to SeaweedFS storage plus Lakekeeper, which keeps the same storage and changes only the catalog.
- Exit cost: tables are plain Iceberg directories in S3 buckets, so any S3 client can copy them; the catalog metadata moves by registering tables in another REST catalog. Estimated days.

Sources:
- https://github.com/SeaweedFS/seaweedfs — fetched 2026-11-23 (vendor, project README).
- https://raw.githubusercontent.com/seaweedfs/seaweedfs/master/LICENSE — fetched 2026-11-23 (primary-docs, Apache 2.0 text).
- https://www.duckdb.org/docs/1.5/core_extensions/iceberg/catalogs — fetched 2026-11-23 (primary-docs).
- https://doris.apache.org/docs/4.x/lakehouse/best-practices/doris-seaweedfs/ — fetched 2026-11-23 (independent).
- https://github.com/minio/minio/ — fetched 2026-11-23 (primary-docs, archived repository).
- https://revisit.tech/blog/minio-and-its-alternatives-revisit-your-self-hosted-s3/ — fetched 2026-11-23 (independent).
- https://docs.lakekeeper.io/docs/latest/storage-s3/ — fetched 2026-11-23 (primary-docs).
