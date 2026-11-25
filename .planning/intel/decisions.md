# Decisions

MODE: new. 21 entries, all locked (17 tech ADRs, 4 domain ADRs). Synthesized from the source ADRs; the manifest precedence of each is listed in SYNTHESIS.md, not repeated here.

How to read an entry:
- IDs are `ADR-tech-NNNN` and `ADR-domain-NNNN` because the two directories both number from 0001 (see the collision note in INGEST-CONFLICTS.md).
- `status: locked` means the ADR's own Status line says "accepted" and the classifier set `locked: true`. The Status line itself is inside each fence.
- `decision:` is the lines of the ADR between the DATA markers. Every line between a pair of markers is an exact, unedited line of the source file. Lines of the ADR not listed (Decision Drivers, the Pros and Cons sub-bullets, the rejected options, Sources) are omitted, not condensed. Read the source for them.
- `scope:` is the classifier's scope list, not a quotation of the source.

## ADR-tech-0001: Use Apache Kafka 4.3.2 in KRaft mode as the event log
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0001-event-log-kafka.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_aKtnlAiQ_START
# Use Apache Kafka 4.3.2 in KRaft mode as the event log
Status: accepted 2026-11-23 (user confirmed at the stack walkthrough). Source proposition: P-001 (C-001).
- **Apache Kafka 4.3.2, KRaft combined controller and broker (chosen).** Author-chosen skeleton.
## Consequences
- Topics, key and partition count are fixed in the first path. The record key is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`.
- Replication factor 1 means a lost disk loses the log; replay needs the Feed to be recorded elsewhere, which the history (Release 2) provides.
- Unwind trigger: Strimzi 1.4.0 ships with Kafka 4.4.0 support, or a security fix lands only in a newer line: upgrade the Kafka version through the operator.
- Exit cost: Kafka protocol clients are portable to any compatible broker, but topics, offsets and the Kafka Streams state are Kafka-specific; moving off Kafka means rewriting the processors and re-ingesting from the Feed. Estimated weeks.
DATA_aKtnlAiQ_END
- scope: Apache Kafka 4.3.2, KRaft, event log, record key, partition count, Strimzi, replication factor

## ADR-tech-0002: Use Avro with the Confluent Schema Registry (community, self-managed)
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0002-schema-registry-confluent.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_fVxRmPD5_START
# Use Avro with the Confluent Schema Registry (community, self-managed)
Status: accepted 2026-11-23 (user chose it at the walkthrough). Source proposition: P-002 (C-002).
- **Confluent Schema Registry, community, self-managed (chosen).**
## Consequences
- Subjects are named per topic, and the Drill lane uses its own subject so the live subject's compatibility history stays clean.
- Compatibility mode is set explicitly per subject, with a check in CI.
- Unwind trigger: measured registry memory exceeds the budget, or a licence concern arises: move to Karapace, which keeps the same wire format and schema ids.
- Exit cost: schema ids are embedded in every message, so a migration must preserve them (Karapace has an import mode that registers schemas with their original ids). Estimated days.
DATA_fVxRmPD5_END
- scope: Avro, Confluent Schema Registry, Karapace, Apicurio Registry, schema compatibility, CI compatibility check, Drill lane subject

## ADR-tech-0003: Use Kafka Streams (Java) as the live stream processor
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0003-live-stream-processor-kafka-streams.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_fp9rW26Z_START
# Use Kafka Streams (Java) as the live stream processor
Status: accepted 2026-11-23. Source proposition: P-003 (C-003).
ABSENCE: Java admits `null` for any reference type, and `Optional` is a library convention, not enforced by the compiler; nullness is checked at build time only if a tool such as NullAway is added.
- **Kafka Streams, Java, pinned to the broker version 4.3.2 (chosen).** Author-chosen skeleton.
## Consequences
- The processor is a plain Java service with its own Gradle build, not a Spring Boot application, so it keeps its own Kafka version pin.
- RocksDB memory is bounded through a shared cache and write-buffer manager, and measured in the capacity spike (C-022).
- Unwind trigger: measured RocksDB or heap memory exceeds the 1 GB budget with bounding applied: split state across more instances or reduce the grace window.
- Exit cost: Streams topologies and state are Kafka Streams specific; moving engines means rewriting the dedup and window logic against the `stream-cleaner` spec. Estimated weeks.
DATA_fp9rW26Z_END
- scope: Kafka Streams, live stream processor, Java, RocksDB memory, stream-cleaner, Kafka 4.3.2, Gradle build

## ADR-tech-0004: Use PySpark Structured Streaming 4.1.3 with Iceberg 1.12.0 as the historical writer
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0004-historical-writer-pyspark-iceberg.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_GxVjdzch_START
# Use PySpark Structured Streaming 4.1.3 with Iceberg 1.12.0 as the historical writer
Status: accepted 2026-11-23. Source proposition: P-004 (C-004). Release 2.
ABSENCE: Python has the single absence value `None`; `Optional[T]` annotations are checked only by a type checker such as mypy and are not enforced at runtime.
- **PySpark 4.1.3 with `iceberg-spark-runtime-4.1_2.13:1.12.0` (chosen).** Author-chosen skeleton.
## Consequences
- Spark, PySpark and the Iceberg runtime are pinned exactly and move together.
- The commit through the catalog is checked in spike C-021.
- Unwind trigger: an Iceberg runtime for Spark 4.2 ships and the project wants it, or local-mode memory exceeds 2 GB: reopen the version pin or the engine.
- Exit cost: the Iceberg tables are readable by any Iceberg engine; the Spark job and its checkpoint would be rewritten against another engine. Estimated days to a couple of weeks.
DATA_GxVjdzch_END
- scope: PySpark, Spark Structured Streaming, Apache Iceberg, historical writer, raw and cleaned history tables, local-mode Spark memory budget

## ADR-tech-0005: Use SeaweedFS as the object store and its built-in Iceberg REST catalog
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0005-object-store-and-catalog-seaweedfs.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_bEylgxkQ_START
# Use SeaweedFS as the object store and its built-in Iceberg REST catalog
Status: accepted 2026-11-23 (user chose it at the walkthrough). Source proposition: P-005 (C-005 and C-006 merged). Release 2.
- **SeaweedFS alone: S3 gateway plus built-in Iceberg REST catalog (chosen).** Apache 2.0 (the repository's `LICENSE` file).
## Consequences
- One `weed` process serves S3 on one port and the Iceberg catalog on another; tables live in a table bucket.
- Unwind trigger: the Spark commit through SeaweedFS's catalog fails in spike C-021, or its measured memory exceeds the budget: fall back to SeaweedFS storage plus Lakekeeper, which keeps the same storage and changes only the catalog.
- Exit cost: tables are plain Iceberg directories in S3 buckets, so any S3 client can copy them; the catalog metadata moves by registering tables in another REST catalog. Estimated days.
DATA_bEylgxkQ_END
- scope: SeaweedFS, object store, Iceberg REST catalog, Spark, DuckDB, Lakekeeper, MinIO

## ADR-tech-0006: Use dbt Core 1.x with dbt-duckdb 1.11.1 to build the summary tables
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0006-summary-build-dbt-core-duckdb.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_tvmS3cFs_START
# Use dbt Core 1.x with dbt-duckdb 1.11.1 to build the summary tables
Status: accepted 2026-11-23. Source proposition: P-007 (C-007). Release 2.
- **dbt Core 1.x with `dbt-duckdb` 1.11.1 (chosen).**
## Consequences
- dbt Core and `dbt-duckdb` are pinned exactly; the project's dbt version moves only with the pin.
- Unwind trigger: dbt v2's DuckDB adapter closes the extension-loading and parity gaps it tracks, or Core 1.x reaches its announced end of life: migrate to dbt v2.
- Exit cost: the models are SQL and Jinja; DuckDB's own blog documents moving to dbt v2. Estimated days.
DATA_tvmS3cFs_END
- scope: dbt Core 1.x, dbt-duckdb 1.11.1, summary tables, marts, DuckDB extensions, Iceberg, PostgreSQL, dbt v2

## ADR-tech-0007: Use PostgreSQL 18.7 as the marts store
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0007-marts-store-postgresql.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_LYCvDe7g_START
# Use PostgreSQL 18.7 as the marts store
Status: accepted 2026-11-23. Source proposition: P-008 (C-008). Release 2.
- **PostgreSQL 18.7 (chosen).** Author-chosen.
## Consequences
- The marts database is a StatefulSet with a volume; whether the Airflow metadata database shares the server is a deployment choice not made here.
- Take a fresh full backup after the first 18.7 start.
- Unwind trigger: PostgreSQL 19.1 or later ships and the project wants it: upgrade with `pg_upgrade` or dump and restore.
- Exit cost: the marts are rebuilt from the history, so the store itself holds nothing irreplaceable; moving to another SQL database means rewriting only the JDBC reads. Estimated days.
DATA_LYCvDe7g_END
- scope: PostgreSQL 18.7, marts store, console server JDBC reads, dbt marts, backups, StatefulSet

## ADR-tech-0008: Use Apache Airflow 3.4.0 with LocalExecutor for batch jobs
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0008-scheduler-airflow.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_5iigZ4U9_START
# Use Apache Airflow 3.4.0 with LocalExecutor for batch jobs
Status: accepted 2026-11-23. Source proposition: P-009 (C-009). Release 2.
- **Apache Airflow 3.4.0, LocalExecutor (chosen).**
## Consequences
- Every DAG declares its timetable explicitly, and reads `logical_date` explicitly for manual runs, because a manual run's data interval is not derived from the supplied `logical_date`.
- Unwind trigger: Airflow's memory exceeds its share of the budget with the executor parallelism limited: replace it with a lighter scheduler, or run the jobs as Kubernetes CronJobs.
- Exit cost: DAGs are Python and the jobs are separate scripts, so the scheduler is replaceable; the loss is backfill and run history. Estimated days.
DATA_5iigZ4U9_END
- scope: Apache Airflow 3.4.0, LocalExecutor, batch jobs, scheduler, DAG timetables, backfills

## ADR-tech-0009: Use Spring Boot 4.2.0 (MVC with SseEmitter) as the serving gateway
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0009-serving-gateway-spring-boot.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_XS90sIbY_START
# Use Spring Boot 4.2.0 (MVC with SseEmitter) as the serving gateway
Status: accepted 2026-11-23. Source proposition: P-010 (C-010).
ASVS: V8 Authorization, L2 (carried from HIGH-LEVEL-ARCHITECTURE.md Trust: an internet-facing console with state-changing endpoints and no accounts).
- **Spring Boot 4.2.0, MVC with `SseEmitter` on virtual threads (chosen).**
## Consequences
- Sending uses a bounded pool, heartbeats, and a drop policy for slow clients; sends to one emitter are serialised.
- The Kafka client version is pinned to the broker version in the gateway's build.
- ASVS-compliance: partial; Spring Security 7.2 supplies the framework, there are no accounts, and abuse protection is ADR 0016; not verified against the V8 requirement text.
- Unwind trigger: browser connections exceed a few thousand or slow clients stall sends in the capacity spike: move the push path to WebFlux.
- Exit cost: the SSE message contract (ADR 0017) is transport-level and stays the same; the controller and push code would be rewritten. Estimated days.
DATA_XS90sIbY_END
- scope: serving gateway, Spring Boot 4.2.0, SseEmitter, SSE push path, Kafka client pin, Spring WebFlux

## ADR-tech-0010: Use React with react-map-gl 8.1.3, MapLibre and @deck.gl/maplibre for the console
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0010-console-frontend-and-map-stack.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_B8bGvlqE_START
# Use React with react-map-gl 8.1.3, MapLibre and @deck.gl/maplibre for the console
Status: accepted 2026-11-23. Source proposition: P-011 (C-011).
WCAG: 2.2, AA (carried from HIGH-LEVEL-ARCHITECTURE.md Interaction: a public-facing page with a broad, unknown audience).
- **React with `react-map-gl` 8.1.3 (maplibre entry), `@deck.gl/maplibre` (deck.gl 9.4) and MapLibre GL JS 5 or 6 (chosen).**
## Consequences
- The old `@deck.gl/mapbox` package is not used with MapLibre.
- WCAG-compliance: partial. A WebGL map canvas has no accessible structure, so the same vehicles are also presented as a text table, colour is never the only carrier of Delay, and the Staleness state is visible as text; not verified against the AA criteria.
- Unwind trigger: measured frame rate with the live vehicles is too low in interleaved mode, or deck.gl v10 is wanted: reopen the rendering mode or the version.
- Exit cost: the layers are deck.gl specific and the React wrappers are thin; moving to another map renderer means rewriting the vehicle and segment layers. Estimated days to a couple of weeks.
DATA_B8bGvlqE_END
- scope: console frontend, React, react-map-gl, MapLibre, deck.gl, live vehicle map, WCAG 2.2 AA

## ADR-tech-0011: Use the OpenFreeMap public instance for basemap tiles
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0011-basemap-tiles-openfreemap.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_VikmFAvh_START
# Use the OpenFreeMap public instance for basemap tiles
Status: accepted 2026-11-23. Source proposition: P-012 (C-012).
- **OpenFreeMap public instance (chosen).**
## Consequences
- The map shows the required attribution; the style URL is configuration, so switching source needs no code change.
- Unwind trigger: the public instance is discontinued, or its terms stop allowing the use: self-host the same style from the planet files.
- Exit cost: tiles and style are standard OpenMapTiles-schema vector tiles, so switching source changes a URL and possibly the style file. Estimated hours to days.
DATA_VikmFAvh_END
- scope: basemap tiles, OpenFreeMap, 3D buildings, live map, attribution, HSL Digitransit tiles

## ADR-tech-0012: Run the platform on Kubernetes using k3d with Traefik and metrics-server disabled
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0012-local-cluster-k3d.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_YbN9E5lu_START
# Run the platform on Kubernetes using k3d with Traefik and metrics-server disabled
Status: accepted 2026-11-23. Source proposition: P-013 (C-013).
- **k3d (k3s in Docker) with Traefik and metrics-server disabled (chosen).**
## Consequences
- Ingress is deferred (C-042), so Traefik stays disabled; the browser reaches the gateway through a mapped port.
- The Kubernetes version is whatever k3s ships at 1.32 or newer.
- Unwind trigger: measured idle memory on this host is above the budget (spike C-022): switch to kind with the same manifests.
- Exit cost: manifests are plain Kubernetes; switching distribution changes cluster creation and image loading commands. Estimated hours.
DATA_YbN9E5lu_END
- scope: local Kubernetes cluster, k3d, k3s, Traefik, metrics-server, kind, minikube, WSL2, Strimzi

## ADR-tech-0013: Deploy Kafka with the Strimzi operator 1.3.1 as a single dual-role node
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0013-kafka-deployment-strimzi.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_RRBOXQya_START
# Deploy Kafka with the Strimzi operator 1.3.1 as a single dual-role node
Status: accepted 2026-11-23. Source proposition: P-014 (C-014).
- **Strimzi operator 1.3.1 (chosen).** Apache 2.0.
## Consequences
- One `KafkaNodePool` with the controller and broker roles, and replication factors of 1 everywhere including the internal topics.
- Unwind trigger: the operator's memory or a CRD version break outweighs its benefit, or Kafka 4.4 is wanted before Strimzi supports it: move to the plain StatefulSet.
- Exit cost: topics and data live on the volume and are untouched by the move; the operator's custom resources are replaced by hand-written manifests. Estimated a day or two.
DATA_RRBOXQya_END
- scope: Kafka, Strimzi operator, KafkaNodePool, single-node deployment, Kubernetes, replication factor

## ADR-tech-0014: Join the live stream to reference data with GlobalKTables over compacted topics
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0014-reference-data-globalktable.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_Iv9QhX66_START
# Join the live stream to reference data with GlobalKTables over compacted topics
Status: accepted 2026-11-23. Source proposition: P-017 (C-017).
- **GlobalKTable over compacted topics for Routes, Stops and a per-Operating-day resolved Trip table (chosen).**
## Consequences
- Only the Operating days in play (today and tomorrow) are published as resolved trips, never the full 444,330-trip set.
- A Journey whose Trip is not found, or found more than once, is Flagged "unmatched trip" or "ambiguous trip" and is never guessed (`CONTEXT.md`).
- Unwind trigger: the resolved Trip table is too large for the 1 GB budget in the capacity spike (C-022): move to the co-partitioned KTable with a repartition.
- Exit cost: the topics are the contract and stay; the join step in the topology changes. Estimated days.
DATA_Iv9QhX66_END
- scope: GlobalKTable, compacted topics, Kafka Streams, Routes, Stops, resolved Trip table, Operating day, reference data join

## ADR-tech-0015: Land each timetable version as Parquet files in the object store for the marts
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0015-timetable-path-parquet.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_v8wViDUa_START
# Land each timetable version as Parquet files in the object store for the marts
Status: accepted 2026-11-23. Source proposition: P-018 (C-018). Release 2.
- **The refresh job writes versioned Parquet files to the object store, and dbt reads them through DuckDB (chosen).**
## Consequences
- The `gtfs_refresh` DAG writes one folder per feed version, and dimension models are built from the versions, not from the latest file.
- Unwind trigger: reading the files through DuckDB from the object store fails in spike C-021: load the dimensions into PostgreSQL instead.
- Exit cost: the files are plain Parquet; the reading models change, the stored versions do not. Estimated days.
DATA_v8wViDUa_END
- scope: timetable, Parquet, object store, SeaweedFS, DuckDB, dbt, gtfs_refresh DAG, stop_times, dimension versions, marts

## ADR-tech-0016: Rate-limit the public Drill endpoints with Bucket4j in an own servlet filter
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0016-abuse-protection-bucket4j.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_U7nfEWRP_START
# Rate-limit the public Drill endpoints with Bucket4j in an own servlet filter
Status: accepted 2026-11-23. Source proposition: P-023 (C-023).
ASVS: V8 Authorization, L2 (carried from HIGH-LEVEL-ARCHITECTURE.md Trust).
- **Bucket4j 8.21.0 token bucket in an own servlet filter (chosen).**
## Consequences
- The filter keys on client address from the proxy's forwarded header, with a global ceiling on injected faults per minute.
- ASVS-compliance: partial. Rate limiting bounds abuse of an endpoint but is not authorization; not verified against the V8 requirement text.
- Unwind trigger: a second gateway replica is run: move the bucket store to a shared backend.
- Exit cost: the filter is a few classes behind one interface; replacing the library changes those classes only. Estimated hours.
DATA_U7nfEWRP_END
- scope: Bucket4j, rate limiting, Drill endpoints, servlet filter, abuse protection, gateway, Spring Boot 4.2.0

## ADR-tech-0017: Test the three boundary contracts with provider-driven artifacts held in the repository
- source: /home/andre/dev/transit-feed-platform/docs/adr/tech/0017-boundary-contract-tests.md
- status: locked
- decision: (verbatim lines of the ADR)
DATA_HgxImTlv_START
# Test the three boundary contracts with provider-driven artifacts held in the repository
Status: accepted 2026-11-23. Source proposition: P-029 (C-029).
TEST-LAYER: boundary
- **Provider-driven artifacts in the repository (chosen):** an OpenAPI document for the REST surface, JSON Schema files for the push-stream messages, model contracts on the summary tables, and a JDBC test against a real PostgreSQL, all checked on both sides.
## Consequences
- Each boundary also gets one test against the real other side running in the local cluster, not a mock.
- Unwind trigger: a second, independently built consumer of a boundary appears: add Pact for that boundary.
- Exit cost: the artifacts are standard formats (OpenAPI, JSON Schema, SQL contracts) and stay useful under any other tool. Estimated hours.
DATA_HgxImTlv_END
- scope: boundary contract tests, OpenAPI, JSON Schema, push-stream messages, summary tables, dbt model contracts, JDBC test, PostgreSQL, Pact

## ADR-domain-0001: A Vehicle is identified by its owning Operator plus its vehicle number
- source: /home/andre/dev/transit-feed-platform/docs/adr/domain/0001-vehicle-identity-is-owner-plus-number.md
- status: locked
- decision: (whole ADR, verbatim)
DATA_LKnQ2xMj_START
# A Vehicle is identified by its owning Operator plus its vehicle number
Status: accepted 2026-11-23, verified against HSL's HFP documentation the same day. The Feed has two operator values, and they differ in 15% of messages. The topic's `operator_id` is "the unique ID of the operator that owns the vehicle", and HSL states that `operator_id/vehicle_number` "uniquely identifies the vehicle" because different operators may use overlapping vehicle numbers. The payload's `oper` is "the unique ID of the operator running the trip", which can differ, for example when a service is subcontracted. So a Vehicle is the topic's `operator_id` plus `vehicle_number`, and the payload's `oper` is the Journey's Operating contractor. An earlier draft of this ADR had the two fields the other way round; this version replaces it. Source: https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/ (read 2026-11-23).
DATA_LKnQ2xMj_END
- scope: Vehicle identity, Operator, vehicle_number, operator_id, oper, Journey, Operating contractor, HSL HFP

## ADR-domain-0002: Only Position reports, Arrivals and Departures enter the platform
- source: /home/andre/dev/transit-feed-platform/docs/adr/domain/0002-only-position-arrival-departure-are-in-scope.md
- status: locked
- decision: (whole ADR, verbatim)
DATA_3sV1lW6N_START
# Only Position reports, Arrivals and Departures enter the platform
Status: accepted 2026-11-23.
The Feed carries 14 event types. Every planned screen and metric needs only position reports, arrivals and departures, so the other eleven are Ignored: dropped and counted, never sent to the dead-letter topic, because they are valid and merely out of scope. A wider set later needs a new ADR, since each extra type needs its own schema.
DATA_3sV1lW6N_END
- scope: Feed event types, position reports, arrivals, departures, Ignored events, dead-letter topic

## ADR-domain-0003: Normalize at the bridge: UTC, positive-is-late Delay, Direction 0 or 1
- source: /home/andre/dev/transit-feed-platform/docs/adr/domain/0003-normalize-at-the-bridge.md
- status: locked
- decision: (whole ADR, verbatim)
DATA_TXUGNrde_START
# Normalize at the bridge: UTC, positive-is-late Delay, Direction 0 or 1
Status: accepted 2026-11-23.
The Feed's conventions clash with the Timetable's and with how people read a delay: `dl` is negative when late, and Direction is 1 or 2 against the Timetable's 0 or 1. We convert once, on the way in. Delay becomes positive-is-late and Direction becomes 0 or 1, so nothing downstream converts again. All instants stay UTC (the Feed's `tst`, `ttarr` and `ttdep` already are). Conversion to Europe/Helsinki happens in two places only: resolving a Trip from the Feed's Helsinki-local `oday` and `start`, and bucketing hours and weekdays for the console. The cost: the stored Delay does not match the raw HSL field, so a raw message and its record have opposite signs.
DATA_TXUGNrde_END
- scope: Feed, Timetable, Delay, Direction, UTC, Europe/Helsinki, Trip resolution, console bucketing

## ADR-domain-0004: Drills run in a Drill lane that cannot reach the Live lane
- source: /home/andre/dev/transit-feed-platform/docs/adr/domain/0004-drills-run-in-an-isolated-lane.md
- status: locked
- decision: (whole ADR, verbatim)
DATA_NISOmA8i_START
# Drills run in a Drill lane that cannot reach the Live lane
Status: accepted 2026-11-23.
Fault buttons may be public, so a visitor can break things. Faults are therefore injected only into separate `drill.*` topics and a separate processor, and a check after every Drill confirms that the Live lane's counters and outputs did not change. The alternative, injecting faults into the real pipeline, would show the same recovery but lets any visitor corrupt the live map.
DATA_NISOmA8i_END
- scope: Drill lane, Live lane, fault injection, drill.* topics, separate processor, post-Drill isolation check
