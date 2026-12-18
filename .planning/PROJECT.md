# HSL transit event platform

## Provenance of this file

Created from an ingest of 28 documents (21 ADR, 4 SPEC, 3 DOC, no PRD). The user was not asked any question; the project name, the core value, the success metric and the target runtime below were derived from the intel by the roadmapper:

- Project name: the title of CONTEXT.md. The repository directory is `transit-feed-platform`.
- Core value and outcome: the prototype's "Outcome" paragraph (intel/context.md, Topic 8).
- Developer-facing success metric: the prototype's Release 1 acceptance test (intel/constraints.md, "Prototype: acceptance tests").
- Target runtime: a local k3d cluster (ADR-tech-0012) on one host of about 8 GB, 4 vCPU, 256 GB disk. The disk and memory figures are unmeasured assumptions.

ADR numbers 0001 to 0004 exist in both `docs/adr/tech/` and `docs/adr/domain/`, so every ADR is cited here with its prefix, `ADR-tech-NNNN` or `ADR-domain-NNNN`.

## What This Is

A platform that turns Helsinki Regional Transport (HSL) public live feed of vehicle reports into a governed event stream, a live map and, later, a queryable history for network planners. It is built and run by one developer with Claude as the implementer, on a local Kubernetes cluster from manifests in the repository. The vocabulary in `CONTEXT.md` is the contract for names (Feed, Timetable, Vehicle, Journey, Delay, Staleness, Vehicle age, Lane, Path, Drill, Replay and the rest).

## Core Value

A visitor opens one page and sees live HSL vehicles on a map beside a pipeline-health panel, and the page says so when the data is stale.

**Developer-facing success metric:** the Release 1 acceptance test. A cluster started with one command shows live vehicles on the map from the raw topic, and the Testcontainers end-to-end test passes (ACC-01); by the end of Release 1 the full acceptance checks in ACC-02 pass.

## Requirements

### Validated

- History capture (phase 5, 2026-12-16): `SPIKE-05`, `HIST-01`, `HIST-02`, `HIST-04`, `HIST-05`, `HIST-06`. Earlier phases are not listed here; `.planning/REQUIREMENTS.md` holds every requirement's status.

### Active

Release 1 (Live path, phases 1 to 5) is the committed scope. The 81 derived requirements, with their intel sources, are in `.planning/REQUIREMENTS.md`; 63 are Release 1 and 18 are Release 2.

- [ ] Thin path: feed to ingest to Kafka to a minimal console server to a bare map, on a one-command k3d cluster (phase 1)
- [ ] One-way doors fixed on the first path: Vehicle key, Avro schemas and compatibility mode, topic and subject names, partition count (phase 1)
- [ ] Message outcomes (Rejected, Duplicate, Late, Flagged, Ignored), reference data, Trip matching, cleaning and windowed Delay aggregates (phase 2)
- [ ] Live map with Delay colour, Staleness banner, Vehicle age, health panel, Prometheus and Grafana (phase 3)
- [ ] Six Drills in an isolated Drill lane, rate-limited, and Replay with identical output (phase 4)
- [ ] Capacity measurement and the Release 1 acceptance test, which is the Release 2 trigger (phase 5)

Release 2 (Historical path and Planner console, phases 6 to 8) is tracked and gated behind the trigger "Release 1 passes its acceptance test". Whether it stays in scope or the live map has replaced it is still an open question (see Open questions).

### Out of Scope

- A journey planner, a prediction model, or a replacement for HSL's own systems: not what this platform is for.
- Recommending retimings or any model output: the console is descriptive and the Planner decides.
- Personal data handling, accounts and per-user state: the Feed and Timetable carry vehicles and positions only.
- Connector-framework, second-stream-engine and change-data-capture variants of the ingest and processors: the locked ADRs use one engine per path; the source line is read as alternatives to those (INGEST-CONFLICTS.md, INFO).
- A true isometric camera: stays a possible spike if the tilted 3D view does not read as intended.
- Replaying vehicle positions on the map: range mode shows summaries, not positions.
- Deferred with their own triggers (not phases): alerting and the Controller persona, bunching, the Segment and Bottleneck map, event types beyond Position report, Arrival and Departure, alert delivery outside the console, cloud footprint (trigger: Release 2 runs end to end locally), the masking drill. GitOps delivery and ingress were on this list until Phase 05.3 and Phase 05 built them (`docs/adr/tech/0020` to `0022`).

## Context

- **Upstream:** HSL's public high-frequency feed over MQTT (no account, ports 1883 and 8883) and the HSL GTFS timetable zip. The sign of `dl` (negative when late), the 1-or-2 direction numbering and the Helsinki-local `oday` and `start` fields are HSL's conventions, not choices. The Feed has 14 event types; only `VP`, `ARR` and `DEP` enter (ADR-domain-0002).
- **Architecture:** five archetypes: stream-processing, etl-pipeline, bff, spa, background-jobs. The Live path runs accept, normalize, record, load-timetable, match-trip, clean, aggregate, publish-live, serve-live (Release 1). The Historical path runs write-history, build-summaries, serve-range, maintain-history, reconcile-paths (Release 2).
- **Services (named by the architecture):** `hfp-feed-ingest` (Python), `live-processor` (Java, Kafka Streams), `console-server` (Java, Spring Boot), `console-client` (React), `drill-processor`, and in Release 2 `history-processor` and `marts-processor`.
- **Release 1 memory arithmetic (not a measurement, ignores the Kubernetes control plane):** Kafka 1 GB, registry 0.4, `live-processor` 1, three small services 0.8, Prometheus and Grafana 0.5, about 3.7 GB of 8.
- **Build-order choice:** the prototype recommends a tracer bullet. The source records that the user chose it over a higher-ranked option (`steel-thread`, 88 against 86) and that one score was changed afterwards to match; the source calls that a judgment, not a finding.
- **Load and shape (single samples, assumptions):** about 810 Position reports/s average at 21:40 Helsinki on one Monday evening, about 1.2K/s peak (1.5 times average, assumed), about 300 B each, about 21 GB/day raw and 147 GB over 7 days (7-day retention assumed). Duplicates: 33% extra copies in one 20 s sample, up to 4 copies of one report, counted on the payload's `oper` and still to be re-counted on the topic's `operator_id`; the cause is not established.

## Constraints

- **Runtime:** a local Kubernetes cluster (k3d) from manifests in the repository, started with one command; one host of about 8 GB, 4 vCPU, 256 GB disk (untested for this project; the disk and memory figures are assumptions). User-imposed: "i want k8s become it's going to help us manage all the services".
- **Build order:** user-imposed: "first focusing on 1 path (let's say live path), and later bolting over historical path". Release 1 is the Live path.
- **Team:** one person, with Claude as the implementer.
- **Tech stack:** the 21 locked ADRs below.
- **Budget:** disk and memory on one host are the binding resources, not throughput. Memory has an unmeasured sum of about 7.2 GB against 8 GB, leaving the batch jobs' peak unaccounted for. On disk exhaustion the event log's retention drops first (order untested).
- **Service targets (assumed, not guarantees):** end-to-end p95 under 5 s and consumer lag under 10 s; a miss degrades the live view and raises Staleness but loses no data. The previous design pass set these, not the user.
- **Security:** ASVS V8 Authorization L2 (internet-facing console, no accounts), V4 API and Web Service L2, V13 Configuration L2, V15 Secure Coding and Architecture L2. ADR-tech-0009 and ADR-tech-0016 record their compliance as "partial, not verified against the requirement text".
- **Accessibility:** WCAG 2.2 AA; ADR-tech-0010 records compliance as "partial, not verified".
- **Compliance:** the terms of use for redistributing HSL data and for the basemap tiles were not read; attribution may be required.
- **Pins:** Kafka and every Kafka client at 4.3.2 (Kafka 4.3.0 never); every Python dependency `name==version`; `pyspark==4.1.3` with `iceberg-spark-runtime-4.1_2.13:1.12.0`; PostgreSQL 18.7 by image digest; every base image by digest.
- **Secrets:** Kubernetes Secret objects, never in images or the repository; the Feed and the tiles need no key.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Run everything as Kubernetes workloads | User-imposed | Pending |
| Live path first (Release 1), historical path bolted on afterwards (Release 2) | User-imposed; the prototype's trigger is "Release 1 passes its acceptance test" | Pending |
| Prototype kind: tracer bullet (thin path first) | Prototype recommendation; the user chose it over a higher-ranked option, one score changed afterwards to match (a judgment, margin still 2.0) | Pending |
| Roadmap: 8 phases, 5 for Release 1 and 3 gated for Release 2 | Derived by the roadmapper from the requirement clusters; the user was not asked | Pending |
| Drill and Replay surfaces belong to Release 1 | The Release 1 acceptance test requires drills 1 to 6 and a replay check, although the intel's architecture entry lists them under the Release 2 heading | Pending |
| Grace period set in phase 2 from SPIKE-03, revisable in phase 5 from SPIKE-04 | C-022 needs the stack including `live-processor`, so it cannot precede the value; the grace period is configuration, not a one-way door | Pending |
| Two-way defaults (docs/stack/DEFAULTS.md, ids C-024 to C-039) | JUnit and pytest; Kafka Streams test driver for topology tests; Testcontainers; Testing Library; Playwright; JaCoCo and coverage.py with no threshold until code exists; replay check as a plain test; Micrometer, Prometheus and Grafana; structured logs to stdout; Kubernetes Secrets; one Dockerfile per service with digest-pinned bases; plain YAML with Kustomize overlays; Gradle and uv; axe through Playwright; GitHub Actions workflow files (first gate may run locally) | Pending |
| `console-server` writes its log lines as structured JSON (D-13, Phase 4.2) | User decision, 2026-12-11; one of the two exceptions to "behaviour does not change" | Done |
| One position-flow diagram, `docs/diagrams/system/position-flow.dfd.md`, Schema Registry drawn | User, 2026-12-12: not two sources of truth | Done |

<decisions>

## Technology decisions (ADR-tech-0001 to ADR-tech-0017)

All 17 are locked: each ADR's own Status line says "accepted 2026-11-23". A later ADR that contradicts one of them is a blocker, not an auto-resolution. Source files are in `docs/adr/tech/`. Tags in parentheses are each ADR's own Release tag; an untagged ADR is used from Release 1.

- **ADR-tech-0001 (locked): Apache Kafka 4.3.2 in KRaft combined controller and broker mode is the event log.** Topics, key and partition count are fixed in the first path. The record key is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`. Replication factor 1 means a lost disk loses the log; replay needs the Feed recorded elsewhere, which the Release 2 history provides. Unwind trigger: Strimzi 1.4.0 ships Kafka 4.4.0 support, or a security fix lands only in a newer line. Exit cost: weeks.
- **ADR-tech-0002 (locked): Avro with the Confluent Schema Registry, community, self-managed.** Subjects are named per topic and the Drill lane has its own subject so the live subject's compatibility history stays clean. Compatibility mode is set explicitly per subject with a CI check. Unwind trigger: measured registry memory over budget, or a licence concern, then Karapace (same wire format and ids). Exit cost: days.
- **ADR-tech-0003 (locked): Kafka Streams (Java), pinned to broker version 4.3.2, is the live stream processor.** A plain Java service with its own Gradle build, not Spring Boot. RocksDB memory is bounded through a shared cache and write-buffer manager and measured in the capacity spike (C-022). Java admits `null` for any reference type, so nullness is checked at build time only if a tool such as NullAway is added. Unwind trigger: RocksDB or heap memory over the 1 GB budget with bounding applied. Exit cost: weeks.
- **ADR-tech-0004 (locked, Release 2): PySpark Structured Streaming 4.1.3 with `iceberg-spark-runtime-4.1_2.13:1.12.0` is the historical writer.** Spark, PySpark and the Iceberg runtime are pinned exactly and move together. The commit through the catalog is checked in spike C-021. Python has the single absence value `None`; `Optional` is checked only by a type checker. Unwind trigger: an Iceberg runtime for Spark 4.2 ships and is wanted, or local-mode memory exceeds 2 GB. Exit cost: days to a couple of weeks.
- **ADR-tech-0005 (locked, Release 2): SeaweedFS is the object store and its built-in Iceberg REST catalog is the catalog.** One `weed` process serves S3 on one port and the catalog on another; tables live in a table bucket. Unwind trigger: the Spark commit through SeaweedFS's catalog fails in spike C-021, or its memory exceeds budget, then SeaweedFS storage plus Lakekeeper (storage unchanged, only the catalog changes). Exit cost: days.
- **ADR-tech-0006 (locked, Release 2): dbt Core 1.x with `dbt-duckdb` 1.11.1 builds the summary tables.** Both pinned exactly. Unwind trigger: dbt v2's DuckDB adapter closes its extension-loading and parity gaps, or Core 1.x reaches end of life. Exit cost: days.
- **ADR-tech-0007 (locked, Release 2): PostgreSQL 18.7 is the marts store.** A StatefulSet with a volume; whether the Airflow metadata database shares the server is not decided. A fresh full backup follows the first 18.7 start. Unwind trigger: PostgreSQL 19.1 or later ships and is wanted (`pg_upgrade` or dump and restore). The marts are rebuilt from the history, so the store holds nothing irreplaceable. Exit cost: days.
- **ADR-tech-0008 (locked, Release 2): Apache Airflow 3.4.0 with LocalExecutor runs the batch jobs.** Every DAG declares its timetable explicitly and reads `logical_date` explicitly for manual runs, because a manual run's data interval is not derived from the supplied `logical_date`. Unwind trigger: memory over its budget share with executor parallelism limited, then a lighter scheduler or Kubernetes CronJobs. Exit cost: days (backfill and run history are lost).
- **ADR-tech-0009 (locked): Spring Boot 4.2.0, MVC with `SseEmitter` on virtual threads, is the serving gateway (`console-server`).** Sending uses a bounded pool, heartbeats and a drop policy for slow clients; sends to one emitter are serialised. The Kafka client is pinned to the broker version. ASVS V8 L2: compliance partial, not verified. Unwind trigger: browser connections exceed a few thousand or slow clients stall sends in the capacity spike, then WebFlux. Exit cost: days.
- **ADR-tech-0010 (locked): React with `react-map-gl` 8.1.3 (maplibre entry), `@deck.gl/maplibre` (deck.gl 9.4) and MapLibre GL JS 5 or 6 is the console.** The old `@deck.gl/mapbox` package is not used with MapLibre. WCAG 2.2 AA: compliance partial; the same vehicles are also a text table, colour is never the only carrier of Delay, Staleness is visible as text; not verified against the AA criteria. Unwind trigger: measured frame rate too low in interleaved mode, or deck.gl v10 wanted. Exit cost: days to a couple of weeks.
- **ADR-tech-0011 (locked): the OpenFreeMap public instance supplies basemap tiles.** The map shows the required attribution; the style URL is a build-time setting in `project.toml` (amended 2026-12-02). Unwind trigger: the instance is discontinued or its terms stop allowing the use, then self-host the same style from the planet files. Exit cost: hours to days.
- **ADR-tech-0012 (locked): the platform runs on Kubernetes using k3d (k3s in Docker) with Traefik and metrics-server disabled.** Ingress is deferred (C-042), so the browser reaches the gateway through a mapped port. The Kubernetes version is whatever k3s ships at 1.32 or newer. Unwind trigger: measured idle memory on this host above budget (spike C-022), then kind with the same manifests. Exit cost: hours.
- **ADR-tech-0013 (locked): Kafka is deployed with the Strimzi operator 1.3.1 as a single dual-role node.** One `KafkaNodePool` with the controller and broker roles and replication factor 1 everywhere, including internal topics. Unwind trigger: the operator's memory or a CRD version break outweighs its benefit, or Kafka 4.4 is wanted before Strimzi supports it, then a plain StatefulSet. Exit cost: a day or two.
- **ADR-tech-0014 (locked): the live stream is joined to reference data with GlobalKTables over compacted topics (Routes, Stops, a per-Operating-day resolved Trip table).** Only the Operating days in play (today and tomorrow) are published, never the full 444,330-trip set. A Journey whose Trip is not found, or found more than once, is Flagged "unmatched trip" or "ambiguous trip" and never guessed. Unwind trigger: the resolved Trip table is too large for the 1 GB budget in the capacity spike (C-022), then a co-partitioned KTable with a repartition. Exit cost: days.
- **ADR-tech-0015 (locked, Release 2): each timetable version lands as Parquet files in the object store for the marts.** The `gtfs_refresh` DAG writes one folder per feed version and dimension models are built from the versions, not from the latest file. Unwind trigger: reading the files through DuckDB from the object store fails in spike C-021, then load the dimensions into PostgreSQL. Exit cost: days.
- **ADR-tech-0016 (locked, amended 2026-12-14): the public URL is limited by Traefik's `rateLimit` and `inFlightReq` middlewares; the Bucket4j servlet filter is not built.** Per address 10 requests a second (burst 40) on each route and 4 streams, 50 streams in total; there is no state-changing endpoint. ASVS V8 L2: partial; rate limiting bounds abuse but is not authorization. Unwind trigger: a state-changing endpoint, or a second Traefik replica. Exit cost: hours.
- **ADR-tech-0017 (locked, TEST-LAYER boundary): the three boundary contracts are tested with provider-driven artifacts held in the repository.** An OpenAPI document for the REST surface, JSON Schema files for the push-stream messages, model contracts on the summary tables, and a JDBC test against a real PostgreSQL, all checked on both sides; each boundary also gets one test against the real other side running in the local cluster, not a mock. Unwind trigger: a second, independently built consumer of a boundary appears, then add Pact for that boundary. Exit cost: hours. Amended 2026-12-10 (EP-16): the event schemas are tested by the services that write and read the topics, against a real Kafka and Schema Registry, and no longer from the browser suite.

</decisions>

<decisions>

## Domain decisions (ADR-domain-0001 to ADR-domain-0004)

All 4 are locked: each ADR's own Status line says "accepted 2026-11-23". Source files are in `docs/adr/domain/`.

- **ADR-domain-0001 (locked): a Vehicle is identified by its owning Operator plus its vehicle number, that is, the topic's `operator_id` plus `vehicle_number`.** Verified against HSL's HFP documentation on 2026-11-23: the topic's `operator_id` is the operator that owns the vehicle, and HSL states that `operator_id/vehicle_number` uniquely identifies the vehicle. The payload's `oper` is the operator running the trip and is the Journey's Operating contractor; the two differ in 15% of messages. An earlier draft had the two fields the other way round; the accepted ADR replaces it.
- **ADR-domain-0002 (locked): only Position reports, Arrivals and Departures enter the platform.** The Feed carries 14 event types; the other eleven are Ignored: dropped and counted, never sent to the dead-letter topic, because they are valid and merely out of scope. A wider set later needs a new ADR, since each extra type needs its own schema.
- **ADR-domain-0003 (locked): normalize at the bridge, once, on the way in.** Delay becomes positive-is-late (the Feed's `dl` is negative when late), Direction becomes 0 or 1 (the Feed uses 1 or 2), and all instants stay UTC. Conversion to Europe/Helsinki happens in two places only: resolving a Trip from the Feed's Helsinki-local `oday` and `start`, and bucketing hours and weekdays for the console. Cost: the stored Delay does not match the raw HSL field, so a raw message and its record have opposite signs.
- **ADR-domain-0004 (locked): Drills run in a Drill lane that cannot reach the Live lane.** Faults are injected only into separate `drill.*` topics and a separate processor, and a check after every Drill confirms that the Live lane's counters and outputs did not change. Injecting faults into the real pipeline was rejected because any visitor could corrupt the live map.

</decisions>

## Open questions and unmeasured items

None of these is settled. They are carried as open; the requirement or phase that will resolve each is named.

1. Is about 810 Position reports/s (one Monday evening, 21:40 Helsinki) representative, and what is the daytime peak? The peak factor of 1.5 is assumed. Earlier samples measured 410 to 542/s late at night. (SPIKE-02)
2. Is 7 days the right raw retention, given about 147 GB against an assumed 256 GB disk? The actual free disk is unknown. (SPIKE-02, EVT-06)
3. Duplicate counts were taken on the payload's `oper` and must be re-counted on the topic's `operator_id` plus `vehicle_number`. The cause of the duplicates is not established. (SPIKE-03)
4. Are the end-to-end p95 under 5 s and lag under 10 s the right targets for a live map? The previous design pass set them. (TUNE-01)
5. Vehicle age limit 30 s and Staleness banner 10 s are assumptions, to be tuned from one measured day. (TUNE-01)
6. Are the grace period (about 60 s), the delay bound (7,200 s), the 10-minute watermark and the On time window (60 s early to 180 s late) acceptable? All assumptions. (SPIKE-03, TUNE-01)
7. Do the Historical path and the Planner console stay in scope as Release 2, or has the live map replaced them? The prototype defers them; the stories say the Planner is the end user. The roadmap carries Release 2 gated, but the question is the user's.
8. What are HSL's terms for redistributing the Feed and for using their tiles, and is attribution required? Not read.
9. Does `trips2.txt` or `trips.txt` define the canonical Timetable trips, and does any HSL feed version differ beyond the block id? Not checked. (REF-03)
10. Does the Delay sign hold for every mode? It was matched on buses and trains only. (ING-03)
11. Is the memory estimate (about 7.2 GB of 8 GB, batch jobs' peak outside it) workable, or should the Historical path run on a second host? Unmeasured. (SPIKE-04)
12. Which mechanism schedules the Release 1 Timetable refresh, given Airflow is Release 2? Not named in the intel. (REF-02)
13. Which Kafka client library does `hfp-feed-ingest` use, and how is its version pinned, given the Gradle-based pin cannot cover a Python service? (SPIKE-01, PLAT-06)
14. The convention's list of message outcomes has no entry for an accepted, unflagged message, and a Flagged message that is also Late or Duplicate would have two. The model's `accepted` counter is used. (LIVE-03)
15. Values the intel does not give: the registry compatibility mode, the StopEvent, `gtfs.*` and `drill.*` topic names, the rate-limit numbers, the region bounds for Flagged coordinates, the Planner map modes, what each Planner screen shows, and the reconciliation tolerance.
16. Release 2 has no acceptance test of its own in the intel.
17. Release 2 spike C-021 (the three Iceberg seams) has not been run; it decides the catalog and how DuckDB reads the timetable. (SPIKE-05)
18. Not verified by the ingest: versions, release dates and URLs cited in the ADRs; `botec.py` and `scripts/feed/sample_hfp.py` were not run. The intel cites `hsl-event-platform.md` (excluded by design, "section 10.1" and its step 3 are unchecked) and `PROTOTYPE.md` (no file of that name exists; the mapping to `hsl-event-platform-prototype.md` is the synthesizer's inference). Spike ids C-015 and C-019 to C-022 are defined in docs/stack/SPIKES.md, which is outside the ingest set.
19. The intel's CONVENTIONS calls both C-019 and C-022 "the capacity spike". docs/stack/SPIKES.md titles C-019 "partition count and retention" and C-022 "capacity benchmark"; this project uses docs/stack/SPIKES.md's titles.

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition:**
1. Requirements invalidated? Move to Out of Scope with reason
2. Requirements validated? Move to Validated with phase reference
3. New requirements emerged? Add to Active
4. Decisions to log? Add to Key Decisions
5. "What This Is" still accurate? Update if drifted

**After each milestone:**
1. Full review of all sections
2. Core Value check: still the right priority?
3. Audit Out of Scope: reasons still valid?
4. Update Context with current state

A change to a locked decision goes through a new ADR first; this file follows the ADR.

---
*Last updated: 2026-12-16 after Phase 5 (history capture validated)*
