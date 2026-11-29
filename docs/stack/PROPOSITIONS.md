# Propositions

Researched 2026-11-23 from the `Decide` rows of `docs/stack/TRIAGE.md`. Weights come from `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md` (Known Constraints: one person, one host of about 8 GB, the author's chosen skeleton, Release 1 live first) and `docs/architecture/hsl-event-platform-prototype.md`. Scores are 0 to 5, higher is better for this project, and the weighted total is out of 500. A cell marked "unverified" has no fetched source behind it.

**Posture for every proposition: Adopt (open source or the project's own chosen product).** Building any of these in-house, or buying a managed service, fails the "one person, one local host" constraint, so build and buy are ruled out before research.

**Author-chosen rows (C-001 to C-004, C-007 to C-011) get a confirm pass, not a matrix:** current version, licence and maintenance status, with the chosen option as the recommendation and any found alternatives noted. Two exceptions, flagged here rather than silently:

- **C-006 (MinIO) was reclassified.** The community MinIO repository is archived (2026-04-25) and publishes no maintained build, so the author-chosen option is no longer viable. C-006 is merged with C-005 into P-005 and researched with a full matrix.
- **C-002 gains a registry-product matrix.** The author chose "Avro with a registry" but not which registry. That open choice is researched in P-002.

**C-016 (the vehicle key) is resolved by a fact, not a decision.** HSL's documentation says the topic's `operator_id` is "the unique ID of the operator that owns the vehicle", `operator_id/vehicle_number` "uniquely identifies the vehicle", and the payload's `oper` is "the operator running the trip" which can differ if the service is subcontracted. ADR 0001 had these two fields the wrong way round. It must be corrected (see Phase 5).

## P-001 Event log and broker (C-001)

Drivers: every service reads or writes it; key, partitions and topic names are one-way doors (`PROTOTYPE.md`); one host of about 8 GB; Strimzi (P-014) caps the broker version.

Posture: **Adopt (open source)**.

| Option | Version currency (x3) | Single-node fit (x3) | Lifecycle cost | Maturity/adoption | Total |
|---|:---:|:---:|---|---|:---:|
| Apache Kafka, KRaft mode, combined controller and broker | 5 | 4 | Low: one process, ZooKeeper gone | Adopt | 27 of 30 |

Rationale (non-obvious cells only):
- Version currency 5: 4.4.0 released 2026-10-22, 4.3.2 on 2026-10-23, both supported releases (Kafka downloads page).
- Single-node fit 4: Strimzi's own single-node example runs one dual-role pod, but replication factors must be set to 1 everywhere, including the internal topics, or consumer groups fail.

Verified facts: ZooKeeper mode has been removed since 4.0, so KRaft is the only mode (Kafka upgrade docs, 2026-11-23). Kafka 4.3.1 fixed a critical Kafka Streams RocksDB native memory leak (KAFKA-20616), so **4.3.0 must not be used**. The licence line was not fetched this run; Kafka is an Apache Software Foundation project.

Recommendation: **Kafka 4.3.2** in KRaft combined mode, because Strimzi 1.3.1 supports Kafka up to 4.3.2 (P-014). Move to 4.4.x when Strimzi 1.4.0 ships (its changelog lists 4.4.0 support). The topic key is the owning operator and vehicle number, per the HSL definition above.

Sources:
- https://kafka.apache.org/community/downloads/ — fetched 2026-11-23 (primary-docs). Query: "Apache Kafka latest release 4.x KRaft ZooKeeper removed Kafka Streams exactly-once release notes 2026", exa.
- https://kafka.apache.org/44/getting-started/upgrade/ — fetched 2026-11-23 (primary-docs). Same query.
- https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/ — fetched 2026-11-23 (primary-docs). Same query.
- https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/ — fetched 2026-11-23 (primary-docs). Query: "HSL high-frequency positioning HFP API documentation oper operator_id vehicle number unique vehicle id", exa.

## P-002 Event schemas, serialization and registry (C-002)

Drivers: `[boundary-spanning]` contract between ingest (Python) and every consumer (Java and Python), checked for compatibility in CI; drills 1 and 2 depend on the registry accepting a compatible change and rejecting a breaking one; one host of about 8 GB.

Posture: **Adopt (open source or community licence)**. Avro serialization is author-chosen; the registry product is the open question.

| Option | Reference behaviour (x3) | Memory and extra services (x3) | Compatibility-check default (x2) | Total |
|---|:---:|:---:|:---:|:---:|
| Confluent Schema Registry (community, self-managed) | 5 | 3 | 5 | 34 of 40 |
| Apicurio Registry 3.3.3 | 3 | 2 | 2 | 19 of 40 |
| Karapace 6.2.4 | 4 | 4 | 4 | 32 of 40 |

Correction (2026-11-23, at the walkthrough): the first draft carried a "licence openness (x2)" weight that traced to nothing in the input documents, which is not allowed. With it, Karapace led 42 to 38. It is removed; licence stays a qualitative note below.

Lifecycle-cost and maturity (qualitative): Confluent: stateless Java process plus the `_schemas` Kafka topic, no extra database; Adopt. Apicurio: needs PostgreSQL or Kafka storage and the Quarkus runtime; Trial for this use (2026 releases still filling Confluent-API gaps). Karapace: Python, state in a Kafka topic like Confluent, but its built-in backup tool was removed in 6.0.0 and it is not on PyPI (install from source or container image); Trial.

Rationale (non-obvious cells only):
- Licence (qualitative, not weighted): the Confluent server is self-hostable under the Confluent Community License, which is source-available rather than OSI open source (the client serializers are Apache 2.0); the licence only forbids offering a competing hosted service, which does not apply here. Apicurio and Karapace are Apache 2.0.
- Compatibility-check default: Apicurio's Confluent-API layer only enforces compatibility "once you configure a rule", whereas Confluent and Karapace default to BACKWARD. Drills 1 and 2 need enforcement by default.
- Memory: unverified for all three; the capacity spike (C-022) measures it.

Recommendation: **Confluent Schema Registry (community, self-managed).** It leads Karapace 34 to 32 of 40, which is under the 5-point clear-lead line, and the memory cells are unverified for all three; the user chose it at the walkthrough. Both are Confluent-wire-compatible, so a later switch to Karapace does not change the serializers. Unwind trigger: measured registry memory above the budget, or a licence concern: move to Karapace.

Sources:
- https://revisit.tech/blog/schema-registries-in-2026-revisit-confluent-schema-registry-apicurio-registry-and-karapace-before-you-ship-another-event-schema/ — fetched 2026-11-23 (independent). Query: "Schema registry comparison Confluent Schema Registry community license vs Apicurio Registry vs Karapace Apache 2.0 Avro compatibility self-hosted", exa.
- https://github.com/confluentinc/schema-registry/ — fetched 2026-11-23 (primary-docs, licence text). Same query.
- https://www.apicur.io/registry/apicurio-vs-confluent-schema-registry/ — fetched 2026-11-23 (vendor: the Apicurio project's own comparison). Same query.

## P-003 Live stream processor (C-003)

Drivers: dedup, grace and windowed delay state with exactly-once processing and restart safety (HIGH-LEVEL-ARCHITECTURE.md Concurrency, Correctness); 1 GB budget for the processor.

Posture: **Adopt (open source)**.

| Option | Fit to the stateful rules (x3) | Memory control (x2) | Lifecycle cost | Maturity/adoption | Total |
|---|:---:|:---:|---|---|:---:|
| Kafka Streams (Java), same version as the broker | 5 | 3 | Moderate: RocksDB native memory must be bounded by configuration | Adopt | 21 of 25 |

Verified facts: the DSL docs describe GlobalKTable as a full copy per instance (P-017). The Confluent memory guide says RocksDB's default block cache is 50 MB per store, with a 10 MB record cache for the whole instance, and that total off-heap memory can be bounded across stores by sharing one cache and write-buffer manager. Kafka 4.4.0 adds opt-in transactional state stores (KIP-892, off by default) so that, under exactly-once processing, a state store is no longer wiped and rebuilt on error. Java: Spark 4 needs 17 or later, and Spring Boot 4 retains a 17 baseline with first-class Java 25.

Recommendation: **Kafka Streams matching the broker version (4.3.2)**, with RocksDB memory bounded explicitly in configuration. Pin the Streams client to the broker version; Spring Boot 4.2.0's dependency management would pull Kafka 4.4.0 clients (P-010), so the processor must not inherit it.

Sources:
- https://kafka.apache.org/42/streams/developer-guide/dsl-api/ — fetched 2026-11-23 (primary-docs). Query: "Kafka Streams GlobalKTable enrichment reference data memory RocksDB static lookup join compacted topic limits large reference dataset", exa.
- https://docs.confluent.io/platform/current/streams/developer-guide/memory-mgmt.html — fetched 2026-11-23 (vendor docs for Apache Kafka Streams memory). Same query.
- https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/ — fetched 2026-11-23 (primary-docs). Query: see P-001.

## P-004 Historical writer (C-004)

Drivers: Release 2; keeps raw and cleaned history tables current from the event log with a checkpoint; 2 GB budget for local-mode Spark.

Posture: **Adopt (open source)**.

| Option | Iceberg runtime available (x3) | Memory fit (x2) | Lifecycle cost | Maturity/adoption | Total |
|---|:---:|:---:|---|---|:---:|
| PySpark Structured Streaming 4.1.3 with `iceberg-spark-runtime-4.1_2.13:1.12.0` | 5 | 2 | Moderate: JVM plus Python, a 455 MB sdist and a 48 MB runtime download on first start | Adopt | 19 of 25 |

Verified facts: Iceberg 1.12.0 (2026-09-29) ships runtimes for Spark 3.5, 4.0 and 4.1 only; Spark 4.2.0 is released but has no Iceberg runtime yet, so the Spark version must stay at 4.1.x (independent doc, checked 2026-09-30). Spark 4 needs Java 17 or later. Memory in local mode is set on the driver JVM before it starts; unverified for this workload.

Recommendation: **PySpark 4.1.3 with the Iceberg 1.12.0 runtime for Spark 4.1**, local mode, pinned exactly. Reopen when an Iceberg runtime for Spark 4.2 ships.

Sources:
- https://iceberg.apache.org/releases/ — fetched 2026-11-23 (primary-docs). Query: "Apache Spark 4 Structured Streaming Apache Iceberg runtime compatibility release 2026 PySpark local mode memory", exa.
- https://local-data-platform.readthedocs.io/en/latest/spark/ — fetched 2026-11-23 (independent; versions checked by its author 2026-09-30). Same query.
- https://codefordata.in/learn/spark/run-spark-locally — fetched 2026-11-23 (independent). Same query.

## P-005 Object store and Iceberg catalog (C-005, C-006 merged)

Merged: C-005 (Iceberg catalog product) and C-006 (object store), because one product can serve both. The two original questions stay visible in the options below.

Drivers: the history store (Release 2) must be maintained and fit one host of about 8 GB; one operator; Spark writes, DuckDB reads through the catalog (HIGH-LEVEL-ARCHITECTURE.md, prototype doc); MinIO community edition is archived and gets no security fixes.

Posture: **Adopt (open source)**.

| Option | Memory fit (x6) | Operational simplicity (x5) | Iceberg, Spark and DuckDB compatibility (x5) | Maintenance health (x4) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| A. SeaweedFS alone (S3 gateway plus built-in Iceberg REST catalog, one `weed` process) | 3 | 5 | 4 | 4 | 79 of 100 |
| B. SeaweedFS storage plus Lakekeeper catalog | 3 | 3 | 5 | 4 | 74 of 100 |
| C. Garage storage plus Lakekeeper | 5 | 3 | 2 | 3 | 67 of 100 |
| D. RustFS storage plus Lakekeeper | 3 | 3 | 3 | 2 | 56 of 100 |
| E. MinIO frozen community source plus Lakekeeper | 4 | 3 | 4 | 0 | 59 of 100 |
| F. Ceph RGW plus Lakekeeper | 0 | 1 | 4 | 5 | 45 of 100 |

Lifecycle cost and maturity (qualitative): A: one process and one credential pair; the catalog state lives in the same store, so one backup story; maturity: SeaweedFS repository dates from 2014, release 4.52 on 2026-11-02, Trial for the built-in catalog. B: Lakekeeper is a single Rust binary but needs PostgreSQL 15 or later as its catalog database, an extra database to back up; Trial. C: Garage has no versioning and no object lock, lifecycle limited to expiry, licence AGPLv3; Assess. D: RustFS 1.0.0 was published 2026-09-16, the youngest option; Assess. E: archived 2026-04-25, "no longer maintained", `dl.min.io` returns 410 for community binaries, so a snapshot you patch yourself; Hold. F: Ceph asks for at least 4 GiB of RAM per OSD, over the whole budget for this host; Adopt as a product but wrong scale.

Rationale (non-obvious cells only):
- A, memory fit 3 and B, memory fit 3: SeaweedFS memory is unverified. Its README claims `weed mini` is "auto-tuned for one node and is fine for single-node production", which is the project's own claim.
- A, compatibility 4: DuckDB's own documentation has a SeaweedFS page for the catalog and for S3 (path-style, `USE_SSL false`), and Apache Doris's docs list the same integration, which are independent of SeaweedFS. A Spark write through SeaweedFS's REST catalog was not found in an independent source, so it goes into spike C-021.
- B, compatibility 5: Lakekeeper implements the full Iceberg REST spec, has its own DuckDB page in DuckDB's docs, and tests vended credentials against SeaweedFS.
- C, compatibility 2: Lakekeeper tests vended credentials against AWS, a MinIO fork and SeaweedFS only; Garage works only through remote signing and Iceberg behaviour on it is unverified.
- E, maintenance health 0: no patches for the S3 API or signature checks after October 2025.

Recommendation: **A, SeaweedFS alone**, because it removes a whole service and a database from a host with about 0.8 GB of margin. The unwind trigger is the Spark commit spike (C-021) failing, or measured SeaweedFS memory above the budget: then fall back to **B** (SeaweedFS storage plus Lakekeeper), which keeps the same storage and changes only the catalog.

Sources:
- https://github.com/SeaweedFS/seaweedfs — fetched 2026-11-23 (vendor: the project's own README). Query: "SeaweedFS S3 Apache Iceberg Spark REST catalog Lakekeeper path-style single node memory usage docs", exa.
- https://www.duckdb.org/docs/1.5/core_extensions/iceberg/catalogs — fetched 2026-11-23 (primary-docs, independent of SeaweedFS). Query: "DuckDB iceberg extension SeaweedFS connection docs ATTACH iceberg REST catalog SeaweedFS DuckDB 1.5", exa.
- https://doris.apache.org/docs/4.x/lakehouse/best-practices/doris-seaweedfs/ — fetched 2026-11-23 (independent). Query: SeaweedFS query above.
- https://docs.lakekeeper.io/docs/latest/storage-s3/ — fetched 2026-11-23 (primary-docs). Query: SeaweedFS query above.
- https://github.com/lakekeeper/lakekeeper/blob/main/README.md — fetched 2026-11-23 (primary-docs). Query: "Lakekeeper memory footprint resource usage binary deployment Kubernetes helm PostgreSQL vs Apache Polaris memory JVM minimal deployment", exa.
- https://itsfoss.com/news/minio-moves-away-from-open-source/ — fetched 2026-11-23 (independent). Query: "MinIO community edition maintenance mode archived repository 2026 alternatives S3-compatible object storage", exa.
- https://github.com/minio/minio/ — fetched 2026-11-23 (primary-docs, the repository itself). Same query.
- https://revisit.tech/blog/minio-and-its-alternatives-revisit-your-self-hosted-s3/ — fetched 2026-11-23 (independent; dated 2026-10-05). Same query.
- https://basalthold.com/minio-alternatives/ — fetched 2026-11-23 (independent; dated 2026-11-02). Same query.
- https://iceberglakehouse.com/posts/seven-rest-catalogs-one-duckdb-script/ — fetched 2026-11-23 (independent, with a disclosed Dremio affiliation). Query: "Apache Iceberg REST catalog implementations Polaris Lakekeeper Nessie Gravitino comparison 2026 DuckDB iceberg extension read", exa.

## P-007 Summary build tool and engine (C-007)

Drivers: defines the marts and the rerun guarantee ("identical rows on rerun"); dbt is the author's choice; the engine seam to the object store and PostgreSQL is untested (spike C-021); Release 2.

Posture: **Adopt (open source)**.

| Option | Extension loading (x3) | Seam to PostgreSQL (x3) | Lifecycle cost | Maturity/adoption | Total |
|---|:---:|:---:|---|---|:---:|
| dbt Core 1.x with `dbt-duckdb` 1.11.1 | 5 | 4 | Low now; Core 1.x is on a wind-down track (1.13 is the final minor) but kept 3 to 5 years | Adopt | 27 of 30 |
| dbt v2 (OSS or full distribution), built-in DuckDB driver | 2 | 3 | Moderate: adapter parity gaps are open | Trial | 15 of 30 |

Rationale (non-obvious cells only):
- v2 extension loading 2: dbt's own docs say the bundled DuckDB driver "does not support loading DuckDB extensions", and the project needs `iceberg`, `httpfs` and PostgreSQL attach; extensions work only with a separately installed driver.
- `dbt-duckdb` PostgreSQL seam 4: its README lists `type: postgres` among attachable databases; whether a write to PostgreSQL works end to end with our pins is a spike (C-021).

Verified facts: dbt v2 reached general availability 2026-09-14 in two distributions, "dbt" (some proprietary components) and "dbt OSS" (Apache 2.0), and dbt Core 1.x remains Apache 2.0. `dbt-duckdb` 1.11.1 was released 2026-10-26 and requires `dbt-core` 1.8 or later.

Recommendation: **dbt Core 1.x with `dbt-duckdb` 1.11.1**, both pinned exactly. Reopen when dbt v2's DuckDB adapter closes the extension-loading and parity gaps it tracks. Exit cost is low: DuckDB's own post documents the migration to dbt v2.

Sources:
- https://www.duckdb.org/2026/09/22/dbt-fusion — fetched 2026-11-23 (independent: DuckDB's blog). Query: "dbt-duckdb adapter 2026 dbt Core vs dbt Fusion license status dbt-duckdb PostgreSQL write plugin", exa.
- https://docs.getdbt.com/docs/local/connect-data-platform/duckdb-setup — fetched 2026-11-23 (primary-docs). Same query.
- https://www.getdbt.com/licenses-faq — fetched 2026-11-23 (vendor, licence statement). Same query.
- https://github.com/duckdb/dbt-duckdb/ — fetched 2026-11-23 (primary-docs). Same query.
- https://pypi.org/project/dbt-duckdb/ — fetched 2026-11-23 (primary-docs). Same query.

## P-008 Marts store (C-008)

Drivers: the console server reads marts over JDBC with the time range as a `WHERE` clause; a column contract with the console server (`[boundary-spanning]`); one operator; Release 2.

Posture: **Adopt (open source)**.

| Option | Support window (x3) | JDBC fit (x3) | Lifecycle cost | Maturity/adoption | Total |
|---|:---:|:---:|---|---|:---:|
| PostgreSQL 18.7 | 5 | 5 | Low: a StatefulSet with a volume, standard backups | Adopt | 30 of 30 |

Verified facts: PostgreSQL 18 is supported until 2030-11-14, current minor 18.7 (2026-11-12); 19.0 was released 2026-11-19, four days before this run. Release 18.7 notes warn that several bugs could cause index corruption and that existing incremental backups should not be trusted, so pin 18.7 or later and take a fresh full backup. Whether the Airflow metadata database shares this server is a deployment choice not researched here.

Recommendation: **PostgreSQL 18.7**, not 19.0 (days old). Reopen at 19.1 or later.

Sources:
- https://www.postgresql.org/support/versioning/ — fetched 2026-11-23 (primary-docs). Query: "PostgreSQL current major version 18 release support policy minor releases 2026 versioning policy", exa.
- https://www.postgresql.org/docs/release/18.7/ — fetched 2026-11-23 (primary-docs). Same query.

## P-009 Scheduler for batch jobs (C-009)

Drivers: timetable refresh, summary build, history upkeep and reconciliation must be idempotent and rerunnable for a past logical date; one host of about 8 GB; Release 2.

Posture: **Adopt (open source)**.

| Option | Backfill by date (x3) | Single-host fit (x3) | Lifecycle cost | Maturity/adoption | Total |
|---|:---:|:---:|---|---|:---:|
| Apache Airflow 3.4.0, LocalExecutor | 5 | 3 | Moderate: scheduler, API server and a metadata database; LocalExecutor workers run as subprocesses of the scheduler and can look like excess memory | Adopt | 24 of 30 |

Verified facts: Airflow 3.4.0 was released 2026-11-06. Backfills run through the UI or `airflow backfill create --from-date --to-date`. **In Airflow 3 a bare cron schedule now uses `CronTriggerTimetable`, where `data_interval_start` and `data_interval_end` are equal**; contiguous day windows need `CronDataIntervalTimetable` or `create_cron_data_intervals=True`. For manually triggered runs the data interval is not derived from the supplied `logical_date`.

Recommendation: **Airflow 3.4.0 with LocalExecutor**, pinned exactly, and every DAG declares its timetable explicitly so a backfill window is contiguous and reproducible.

Sources:
- https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dag-run.html — fetched 2026-11-23 (primary-docs). Query: "Apache Airflow 3 release 2026 LocalExecutor backfill by logical date data interval changes Airflow 3.x", exa.
- https://airflow.apache.org/docs/apache-airflow/stable/installation/upgrading_to_airflow3.html — fetched 2026-11-23 (primary-docs). Same query.
- https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/executor/local.html — fetched 2026-11-23 (primary-docs). Same query.
- https://airflow.apache.org/docs/apache-airflow/stable/release_notes.html — fetched 2026-11-23 (primary-docs). Same query.

## P-010 Serving gateway and push protocol (C-010)

Drivers: the only public surface (Drill buttons and the live view); ASVS: V8 Authorization, L2 (HIGH-LEVEL-ARCHITECTURE.md Trust); `[boundary-spanning]` browser contract; at most a few hundred browser connections.

Posture: **Adopt (open source)**.

| Option | Version currency (x3) | SSE at small scale (x3) | ASVS-compliance | Total |
|---|:---:|:---:|---|:---:|
| Spring Boot 4.2.0, MVC with `SseEmitter` on virtual threads | 5 | 4 | Partial: Spring Security 7.2 provides the framework, but we have no accounts and abuse protection is a separate decision (P-023); unverified against the V8 requirement text | 27 of 30 |

Verified facts: Spring Boot 4.2.0 was released 2026-11-19; Boot 4.0 gave first-class Java 25 with a Java 17 baseline. With `SseEmitter` an idle connection holds no request thread, but `send()` blocks until the socket write completes, so a slow client can stall a shared sending loop. Two independent write-ups (2026) recommend a bounded send pool or per-client virtual threads, dropping a message when the queue is full. One load test (Tomcat 11, Java 25, Boot 4.1.1) measured 112 KB of live heap per connection at 20,000 connections; our scale is a few hundred browsers at most, so connection count is not the constraint. **Spring Boot 4.2.0's dependency management pulls Kafka 4.4.0**, which differs from the broker pin (P-001).

Recommendation: **Spring Boot 4.2.0, MVC with `SseEmitter`**, a bounded send pool, heartbeats, and a drop policy for slow clients; pin the Kafka client to the broker version. Reopen if connection counts exceed a few thousand (then evaluate WebFlux).

Sources:
- https://spring.io/blog/2026/11/19/spring-boot-4-2-0-available-now/ — fetched 2026-11-23 (primary-docs). Query: "Spring Boot latest release 2026 Spring Boot 4 SseEmitter server-sent events virtual threads Java 25 support", exa.
- https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes — fetched 2026-11-23 (primary-docs). Same query.
- https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now/ — fetched 2026-11-23 (primary-docs). Same query.
- https://tools-hut.com/articles/streaming-performance-virtual-threads-webflux.html — fetched 2026-11-23 (independent). Query: "Spring MVC SseEmitter many concurrent connections virtual threads Spring Boot server-sent events scalability vs WebFlux", exa.
- https://vuminhhoa.com/en/blog/spring-boot-sse-redis-pubsub — fetched 2026-11-23 (independent). Same query.
- https://meirong.dev/posts/spring-mvc-sse-tomcat-jetty-webflux/ — fetched 2026-11-23 (independent, one author's load test). Same query.

## P-011 Console frontend and map stack (C-011)

Drivers: the console and the live map; WCAG: 2.2, AA (public-facing page, HIGH-LEVEL-ARCHITECTURE.md Interaction); the author chose MapLibre with deck.gl in React; frame rate with about 320 moving vehicles is unmeasured.

Posture: **Adopt (open source)**.

| Option | Version currency (x3) | Interleaved 3D support (x3) | WCAG-compliance | Total |
|---|:---:|:---:|---|:---:|
| React with `react-map-gl` 8.1.3 (maplibre entry), `@deck.gl/maplibre` (deck.gl 9.4) and MapLibre GL JS 5 or 6 | 5 | 4 | Partial: a WebGL map canvas has no accessible structure; a text table of the same vehicles must sit beside it; unverified against the AA criteria | 27 of 30 |

Verified facts: react-map-gl 8.1.3 (2026-09-02) supports MapLibre v4, v5 and v6 through `react-map-gl/maplibre`. deck.gl 9.4 (2026-09-05) is expected to be the final v9 release, with v10 a larger upgrade. The `@deck.gl/maplibre` module (`MapLibreOverlay`) supports MapLibre v4.5.1, v5 and v6, interleaved mode needs WebGL2, and only one interleaved overlay may be attached to a map. With MapLibre v6 and a bundler the worker URL must be set explicitly.

Recommendation: **react-map-gl 8.1.3 with MapLibre 5 (or 6) and `@deck.gl/maplibre`**, pinned exactly; do not use the old `@deck.gl/mapbox` path with MapLibre. The frame-rate question stays open until measured.
Superseded 2026-11-29: the overlay rendering mode and the overlay package named above were replaced by a DeckGL root with a non-interleaved Map; see ADR-tech-0010 (amended 2026-11-29) and gap G-01-1 in 01-UAT.md.

Sources:
- https://deck.gl/docs/whats-new — fetched 2026-11-23 (primary-docs). Query: "deck.gl 9 MapboxOverlay interleaved MapLibre react-map-gl v8 maplibre deck.gl/mapbox latest version 2026 ScatterplotLayer ScenegraphLayer 3D buildings", exa.
- https://deck.gl/docs/api-reference/maplibre/overview — fetched 2026-11-23 (primary-docs). Same query.
- https://deck.gl/docs/developer-guide/base-maps/using-with-maplibre — fetched 2026-11-23 (primary-docs). Same query.
- https://www.npmjs.com/package/react-map-gl — fetched 2026-11-23 (primary-docs). Query: "react-map-gl v8 MapLibre usage import from react-map-gl/maplibre latest version release 2026 visgl", exa.
- https://makewithmaplibre.com/sdks/react-map-gl/ — fetched 2026-11-23 (independent, community-run). Same query.
- https://visgl.github.io/react-map-gl/docs/whats-new — fetched 2026-11-23 (primary-docs). Same query.

## P-012 Basemap tile and 3D building source (C-012)

Drivers: the live map needs a basemap with 3D buildings; free and key-free is cheapest for one operator; terms must allow the use; availability risk is acceptable for a local cluster.

Posture: **Adopt (open source, public instance)**.

| Option | No key and no sign-up (x7) | Availability risk (x5) | 3D buildings (x4) | Terms clarity (x4) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| A. OpenFreeMap public instance | 5 | 3 | 5 | 4 | 86 of 100 |
| B. OpenFreeMap self-hosted from the weekly planet files | 3 | 5 | 4 | 5 | 82 of 100 |
| C. HSL Digitransit tiles (`hsl-vector-map`) | 2 | 4 | 2 | 4 | 58 of 100 |

Lifecycle cost and maturity (qualitative): A: no hosting cost, but the operator may discontinue it without notice and offers no SLA; Trial. B: the whole production setup is open source, with weekly planet downloads as Btrfs, MBTiles and PMTiles, but needs disk and an nginx to serve it; the size of the files was not fetched; Assess. C: needs registration and a subscription key; data is CC BY with required attribution; OpenStreetMap-derived map data is under ODbL; Adopt for HSL's own apps.

Rationale (non-obvious cells only):
- A, 3D buildings 5: the site lists a "3D" style, but I did not open it or measure frame rate.
- C, 3D buildings 2: the HSL style repository was not opened, so 3D support is unverified; scored low rather than guessed.
- MapTiler was not researched and is not scored.

Verified facts: OpenFreeMap's public instance has no limits on views, no registration, no key and no cookies; commercial use is allowed; attribution "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" is required (MapLibre adds it automatically); no SLA or personalised support; its terms (updated 2026-10-14) allow discontinuing the service without notice. MIT licence for the code.

Recommendation: **A, the OpenFreeMap public instance**, with attribution shown. Unwind trigger: the service is discontinued, or its terms stop allowing the use: move to B using the same style files.

Sources:
- https://openfreemap.org/ — fetched 2026-11-23 (vendor: the service's own site). Query: "OpenFreeMap vector tiles MapLibre 3D buildings liberty style terms of use commercial no API key attribution", exa.
- https://openfreemap.org/tos/ — fetched 2026-11-23 (primary-docs, terms). Same query.
- https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md — fetched 2026-11-23 (primary-docs). Same query.
- https://digitransit.fi/en/developers/apis/4-map-api/background-map/ — fetched 2026-11-23 (primary-docs). Query: "HSL Digitransit vector map tiles API key subscription required map tiles digitransit.fi basemap terms", exa.
- https://digitransit.fi/en/developers/api-registration/ — fetched 2026-11-23 (primary-docs). Same query.
- https://digitransit.fi/en/developers/apis/7-terms-of-use/ — fetched 2026-11-23 (primary-docs). Same query.

## P-013 Container orchestration and local cluster distribution (C-013)

Drivers: the whole platform runs as Kubernetes workloads (user-imposed); one WSL2 host of about 8 GB with Release 1 estimated at 3.7 GB; Strimzi 1.3.1 needs Kubernetes 1.32 or newer.

Posture: **Adopt (open source)**. Kubernetes itself is user-imposed; the local distribution is the open choice.

| Option | Memory footprint (x4) | WSL2 and Docker fit (x2) | Built-in storage and load balancer (x2) | Startup and reset speed (x2) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| k3d (k3s in Docker) | 3 | 4 | 5 | 5 | 40 of 50 |
| k3s installed directly on the WSL2 host (added 2026-11-25) | 3 | 3 | 5 | 3 | 34 of 50 |
| kind | 3 | 4 | 2 | 4 | 32 of 50 |
| minikube (Docker driver) | 2 | 3 | 3 | 1 | 22 of 50 |

Lifecycle cost and maturity (qualitative): all three are free, open source and widely used (Adopt); the exit cost between them is low because the manifests are plain Kubernetes.

Rationale (non-obvious cells only):
- Memory 3 for k3d and kind: **the sources conflict.** A 2024 single-node test measured k3d 423 MiB, kind 463 MiB and minikube 536 MiB. A 2026 two-node test on a WSL2 host measured kind 708 MiB, k3d 1,053 MiB (with Traefik and metrics-server on; the source says disabling Traefik narrows the gap) and minikube 652 MiB. Neither was measured on this host.
- Startup: the same 2026 test measured cluster creation of 38 to 40 s for kind, 32 to 36 s for k3d and 86 to 100 s for minikube.
- k3d storage and load balancer 5: it bundles a local-path provisioner and a service load balancer, where kind has no load balancer and minikube needs `minikube tunnel`.
- Plain k3s row, added 2026-11-25 after the first pass listed only k3d, kind and minikube (the first pass recorded no reason for leaving it out; it is the same k3s distribution k3d runs, so it is a real option):
  - Memory 3: the k3s docs measured 1,596 MB for a single-node server with a Prometheus and Grafana workload and 1,428 MB for a server beside one agent with no workload (all packaged components on, AWS x86_64, k3s v1.26.5), which do not isolate an idle single node and were not measured on this host. k3d runs the same server and adds a 23 MiB load-balancer container, so the two should be close; unverified.
  - WSL2 and Docker fit 3, against k3d's 4: this host already runs systemd as PID 1 and has Docker 29.1.3, so the WSL2 systemd requirement (`[boot] systemd=true`) is no blocker. The cost is that k3s runs on containerd outside Docker, so images built with Docker must be imported into it (or k3s run with its `--docker` option), and the cluster is a system service on the WSL2 VM, not a container. Neither `k3d`, `k3s` nor `kubectl` is installed here.
  - Storage and load balancer 5: k3s bundles the local-path provisioner and ServiceLB, the same as k3d.
  - Startup and reset 3, against k3d's 5: no creation-time figure for bare k3s was found; a reset is an uninstall and reinstall of the service, where k3d's is `k3d cluster delete` then `create` in one line (32 to 36 s in the 2026 test). Unverified for k3s.
  - Result: 34 of 50 against 40 for k3d; the recommendation does not change. A measured idle-memory or reset-time figure for k3s on this host (spike C-022) could change the two unverified cells.

Recommendation: **k3d with Traefik and metrics-server disabled**, since ingress is deferred (C-042). Kubernetes version: whatever k3s ships at 1.32 or newer (a 2026 write-up ran k3s 1.36). Unwind trigger: measured idle memory on this host above the budget (spike C-022): switch to kind, which needs the same manifests.

Sources:
- https://webcodingcenter.com/kubernetes/local-kubernetes-clusters-compared--resource-footprints-on-a-four-cpu-host.html — fetched 2026-11-23 (independent, own measurements on a WSL2 host). Query: "k3d vs kind vs minikube local Kubernetes memory footprint WSL2 8GB comparison 2026", exa.
- https://oilbeater.com/en/2024/02/22/minikube-vs-kind-vs-k3d/ — fetched 2026-11-23 (independent, own measurements). Same query.
- https://kubpoint.com/kind-vs-minikube-vs-k3d/ — fetched 2026-11-23 (independent). Same query.
- https://strimzi.io/downloads/ — fetched 2026-11-23 (primary-docs, supported Kubernetes versions). Query: "Strimzi Kafka operator single node KRaft Kubernetes latest version vs Bitnami Kafka chart deprecation 2026", exa.
- https://docs.k3s.io/reference/resource-profiling — fetched 2026-11-25 (primary-docs, k3s memory figures). Direct fetch.
- https://docs.k3s.io/installation/requirements — fetched 2026-11-25 (primary-docs, k3s requirements). Direct fetch.
- https://learn.microsoft.com/en-us/windows/wsl/wsl-config — fetched 2026-11-25 (primary-docs, WSL2 systemd setting). Direct fetch.
- https://kubezilla.io/local-kubernetes-clusters-compared-kind-minikube-k3s-k3d/ — surfaced 2026-11-25 in search highlights only, page not fetched (independent: k3s installs directly on a Linux host or VM, k3d runs k3s nodes as Docker containers). Query: "k3s installed directly on a Linux host versus k3d in Docker for local development, WSL2, memory and cluster reset", exa.

## P-014 Kafka deployment on the cluster (C-014)

Drivers: stateful, storage and upgrade path are hard to change once data exists; single node, one operator; Kafka must be pinned to a version the deployment method supports.

Posture: **Adopt (open source)**.

| Option | Version currency (x3) | Operational simplicity (x5) | Memory overhead (x2) | Exit cost (x2) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| A. Strimzi operator 1.3.1 | 4 | 4 | 3 | 4 | 46 of 60 |
| B. Plain StatefulSet with the official `apache/kafka` image | 5 | 2 | 5 | 5 | 45 of 60 |
| C. Bitnami Kafka Helm chart | 0 | 1 | 4 | 1 | 15 of 60 |

Lifecycle cost and maturity (qualitative): A: Apache 2.0; an operator pod to run, rolling changes and certificates through custom resources; Strimzi 1.0 and later support only the `v1` CRD API; Adopt. B: you write the quorum formatting, storage and rolling restarts yourself; Adopt for the image. C: **the images are gone from Docker Hub** (`bitnami/kafka` returns no tags); the frozen `bitnamilegacy` copy is Kafka 4.0.0 with no patches; Hold.

Rationale (non-obvious cells only):
- A, version currency 4: Strimzi 1.3.1 (2026-11-04) supports Kafka up to 4.3.2; 4.4.0 support is in the 1.4.0 changelog, not yet released as of this fetch.
- A leads B by 1 of 60, which is a tie. Operational simplicity carries x5 because the drivers say "one operator" and "the upgrade path is hard to change once data exists"; with equal weights B would lead. They differ on what they cost: A's operator pod and CRDs against B's hand-written rolling upgrades. Confluent for Kubernetes was not researched (licence unverified) and is not scored.

Recommendation: **A, Strimzi 1.3.1**, with a single dual-role node pool and replication factors of 1, because rolling upgrades and configuration as a resource are the harder part to hand-roll for one operator. Unwind trigger: the operator's memory or a CRD version break exceeds the benefit: move to B (the data and topics are untouched).

Sources:
- https://strimzi.io/downloads/ — fetched 2026-11-23 (primary-docs). Query: "Strimzi Kafka operator single node KRaft Kubernetes latest version vs Bitnami Kafka chart deprecation 2026", exa.
- https://github.com/strimzi/strimzi-kafka-operator/releases/tag/1.3.1 — fetched 2026-11-23 (primary-docs). Same query.
- https://github.com/strimzi/strimzi-kafka-operator/blob/HEAD/CHANGELOG.md — fetched 2026-11-23 (primary-docs). Same query.
- https://prepare.sh/articles/kafka-on-kubernetes-helm-strimzi — fetched 2026-11-23 (independent, runs its own commands). Same query.
- https://kafka.apache.org/community/downloads/ — fetched 2026-11-23 (primary-docs, `apache/kafka` image). Query: see P-001.

## P-017 Reference data path to the live processor (C-017)

Drivers: the Feed has no trip id, so a Journey's Trip is found by route, Direction, start time and Operating day, a key that differs from the Vehicle key; `stop_times` is 12.9 million rows and cannot go through a compacted topic; the daily timetable refresh must not need a restart; one 1 GB budget for the processor.

Posture: **Adopt (open source)**.

| Option | Join fits the key mismatch (x7) | Local memory (x5) | Operational simplicity (x4) | Refresh without restart (x4) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| A. GlobalKTable over compacted topics for Routes, Stops and a per-Operating-day resolved Trip table | 5 | 3 | 4 | 5 | 86 of 100 |
| B. Co-partitioned KTable keyed by the Trip lookup key | 2 | 4 | 3 | 5 | 66 of 100 |
| C. External lookup service called per event | 4 | 4 | 2 | 5 | 76 of 100 |
| D. In-memory map loaded from a file at start-up | 4 | 4 | 4 | 1 | 68 of 100 |

Lifecycle cost and maturity (qualitative): A: the Kafka docs list the downsides: more local storage and more broker and network load, because the entire topic is read; Adopt. B: needs a repartition of the Vehicle-keyed stream by the lookup key; Adopt. C: a network call per event at about 810 events/s, plus one more service; Assess. D: a restart to pick up a refresh; Assess.

Rationale (non-obvious cells only):
- A, join fit 5: the Streams docs say a GlobalKTable "does not require data co-partitioning" and allows lookups "by data in the record values", which is exactly a non-key lookup.
- A, memory 3: a restart restores a RocksDB-backed GlobalKTable by reading the whole topic again; one independent report with a 500 MB table saw the main consumer's fetch rate stay low after restore. The size of one Operating day's resolved Trip table is **unverified**; only today's and tomorrow's Trips would be published.

Recommendation: **A**, publishing only the Operating days in play, never the full 444,330-trip set. Its memory is measured in spike C-022. Unwind trigger: the resolved Trip table is too large for the 1 GB budget: move to B with a repartition.

Sources:
- https://kafka.apache.org/42/streams/developer-guide/dsl-api/ — fetched 2026-11-23 (primary-docs). Query: "Kafka Streams GlobalKTable enrichment reference data memory RocksDB static lookup join compacted topic limits large reference dataset", exa.
- https://developer.confluent.io/courses/kafka-streams/joins/ — fetched 2026-11-23 (vendor docs for Apache Kafka Streams). Same query.
- https://forum.confluent.io/t/kafka-streams-main-consumer-fetch-rate-stays-low-after-globalktable-rocksdb-restore/38126 — fetched 2026-11-23 (independent, one user's report). Same query.

## P-018 Timetable path to the marts (C-018)

Drivers: the dimension rows must be new versions per Timetable change so facts join to the version valid at event time; the full timetable is 1.16 GB unzipped; Release 2; dbt reads through DuckDB.

Posture: **Adopt (open source)**.

| Option | Handles the 12.9M-row `stop_times` (x7) | Reproducible versions (x5) | Operational simplicity (x4) | Fits the dbt-on-DuckDB seams (x4) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| A. The refresh job writes versioned Parquet files to the object store; dbt reads them through DuckDB | 5 | 5 | 4 | 4 | 92 of 100 |
| B. Land the compacted topics into the Iceberg history as dimension tables | 3 | 3 | 2 | 3 | 56 of 100 |
| C. The refresh job loads the dimensions straight into the marts PostgreSQL | 4 | 3 | 3 | 3 | 67 of 100 |

Lifecycle cost and maturity (qualitative): A: files in object storage are cheap to keep and to re-read for any past version; DuckDB reading Parquet from the object store is documented for SeaweedFS (path-style, `USE_SSL false`). B: the compacted topic cannot hold `stop_times`, so it would carry only part of the data. C: keeps a second copy of the dimensions in the serving database.

Rationale (non-obvious cells only):
- A is design reasoning over the architecture's numbers and DuckDB's documentation. The end-to-end read through our pinned versions is the first hop of spike C-021.

Recommendation: **A.** Unwind trigger: reading the files through DuckDB from the object store fails in the spike: use C.

Sources:
- https://duckdb.org/docs/1.5/guides/network_cloud_storage/seaweedfs_import — fetched 2026-11-23 (primary-docs). Query: "DuckDB iceberg extension SeaweedFS connection docs ATTACH iceberg REST catalog SeaweedFS DuckDB 1.5", exa.
- https://github.com/duckdb/dbt-duckdb/ — fetched 2026-11-23 (primary-docs). Query: see P-007.
- `docs/architecture/hsl-event-platform.md` section 4.1 (the file sizes and row counts measured 2026-11-22).

## P-023 Abuse protection and rate limiting on the public Drill endpoints (C-023)

Drivers: any visitor can reach the Drill buttons; the Drill lane's isolation (ADR 0004) depends on the number of injected faults staying bounded; ASVS: V8 Authorization, L2 (HIGH-LEVEL-ARCHITECTURE.md Trust); one running instance of the gateway.

Posture: **Adopt (open source)**.

| Option | Per-client keys (x3) | In-process fit, no extra service (x3) | Spring Boot 4.2 compatibility (x2) | Maintenance (x2) | Total | ASVS-compliance |
|---|:---:|:---:|:---:|:---:|:---:|---|
| A. Bucket4j 8.21.0 token bucket in a servlet filter | 5 | 5 | 3 | 4 | 44 of 50 | Partial: rate limiting covers abuse of an endpoint but not authorization; unverified against the V8 requirement text |
| B. Resilience4j `RateLimiter` | 1 | 5 | 5 | 5 | 38 of 50 | Partial: outbound-protection tool; no per-client limit; unverified |
| C. Ingress-level limits | 3 | 3 | 5 | 3 | 34 of 50 | Unverified: no ingress controller is chosen (C-042) |
| D. Spring Cloud Gateway `RequestRateLimiter` | 5 | 2 | 3 | 4 | 35 of 50 | Unverified |

Lifecycle cost and maturity (qualitative): A: a library, no extra service, in-memory buckets are enough for one instance, a Redis or JDBC backend only when replicas multiply; Adopt. B: protects the service's own outbound calls, uses fixed cycles, per-client limits would need one limiter per client forever; Adopt for its own job. C: the Kubernetes project says the Ingress API is frozen and recommends Gateway; ingress-nginx's own status was **not verified** this run. D: needs a gateway in front of the service.

Rationale (non-obvious cells only):
- A, Spring Boot 4.2 compatibility 3: the community `bucket4j-spring-boot-starter` only had a `0.20.0-RC1` pre-release for the Boot 4.1 line when checked on 2026-10-05, so a hand-written filter without the starter is the safe form.

Recommendation: **A, Bucket4j 8.21.0 in an own servlet filter**, in-memory, keyed by client address behind the proxy's forwarded header, plus a global ceiling on injected faults per minute. Unwind trigger: a second gateway replica: switch the bucket store to a shared backend.

Sources:
- https://www.irurueta.com/backend/resilience/resilience4j-vs-bucket4j.html — fetched 2026-11-23 (independent; says it was written with AI assistance and verified on 2026-10-05). Query: "Bucket4j vs Resilience4j RateLimiter vs ingress-nginx limit-req rate limiting Spring Boot public endpoint Kubernetes 2026 ingress-nginx retirement", exa.
- https://stevenpg.com/posts/rate-limiting-spring-boot-bucket4j-redis/ — fetched 2026-11-23 (independent). Same query.
- https://resilience4j.readme.io/docs/ratelimiter — fetched 2026-11-23 (primary-docs). Same query.
- https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/ — fetched 2026-11-23 (primary-docs). Same query.

## P-029 Boundary contract test layer (C-029)

TEST-LAYER: boundary.

Drivers: three `[boundary-spanning]` contracts (browser and server, the event schemas, summary tables and server); one author owns both sides of each; mocking across a boundary is never the silent default (the stack skill's rule); Release 1 has the first two.

Posture: **Adopt (open source)**.

| Option | Fits one author owning both sides (x3) | Verifies against a real instance (x3) | Polyglot, TypeScript and JVM (x2) | Maintenance (x2) | Total |
|---|:---:|:---:|:---:|:---:|:---:|
| A. Provider-driven artifacts in the repository: an OpenAPI document and JSON Schema files checked on both sides, plus model contracts on the summary tables and a JDBC test against a real PostgreSQL | 5 | 4 | 5 | 4 | 45 of 50 |
| B. Pact, consumer-driven, including message pacts | 3 | 4 | 5 | 4 | 39 of 50 |
| C. Spring Cloud Contract | 3 | 4 | 2 | 4 | 33 of 50 |
| D. Mocks on both sides only | 5 | 0 | 5 | 5 | 35 of 50 |

Lifecycle cost and maturity (qualitative): A: one source of truth for each contract; schema-valid is weaker than compatible, so an incompatible change that stays schema-valid is not caught by schema checks alone; Adopt. B: strongest when independent consumers exist, but needs pact files or a broker for coordination, which is overhead for one author; its docs list message pacts for events; Adopt. C: most natural when the whole stack is JVM and Spring; contracts are written by hand outside the code and non-JVM clients need an external stub runner; Adopt for JVM-only teams. D: **disqualified**: it never touches the real other side.

Rationale (non-obvious cells only):
- A's model-contract part rests on dbt's contract feature; its documentation was **not fetched** this run, so that part is design reasoning, to be verified when the first mart exists.

Recommendation: **A.** Unwind trigger: a second, independently built consumer appears: add Pact (B) for that boundary. Each boundary also gets one test against the real other side running in the local cluster, not a mock.

Sources:
- https://docs.pact.io/getting_started/comparisons — fetched 2026-11-23 (primary-docs). Query: "consumer-driven contract testing Pact vs Spring Cloud Contract vs Schemathesis OpenAPI server-sent events JSON Schema contract test browser server 2026", exa.
- https://stevekinney.com/courses/enterprise-ui/api-contract-testing — fetched 2026-11-23 (independent). Same query.
- https://qaskills.sh/blog/pact-contract-testing-guide-2026 — fetched 2026-11-23 (independent). Same query.
- https://stresseur.com/blog/openapi-spec-to-contract-tests — fetched 2026-11-23 (independent). Same query.
