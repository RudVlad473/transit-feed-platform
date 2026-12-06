# Phase 3: Refinement processor, live path - Research

**Researched:** 2026-12-06
**Domain:** PySpark Structured Streaming (stateful, Kafka and Avro), hexagonal refactor (Java and Python), contract and test cut-over
**Confidence:** MEDIUM (repository facts and tool probes HIGH; PySpark runtime behaviour, memory and latency not run)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### What "clean" means
Thresholds are the values in `project.toml`.

- **D-01:** An impossible jump is a report implying over 60 m/s from the Vehicle's last **kept** report; it is
  dropped. After 10 s with nothing kept, the next report is accepted.
- **D-02:** A report not newer than the last kept one is dropped (first copy wins). This replaces the browser's
  "same time replaces".
- **D-03:** Stale-repeat suppression (same position within 3 s) moves to the processor; the Clean event log loses
  those reports.
- **D-04:** The processor caps Event time at Ingest time plus 5 s. The cap leaves the browser and `console-server`.
- **D-05:** The browser keeps only the 10 s gap break. The speed rule leaves it. Silent-vehicle removal and trail
  length limits stay (already settled).

#### Clean event log
- **D-06:** Topic `hfp.vehicle-position.clean.v1` with its own subject: every raw field plus a required
  `rule_version`. The raw schema is unchanged. — **Reversibility:** one-way — a published topic and subject that
  consumers read.
- **D-07:** Retention 1 hour with a size cap (the raw topic's cap already takes most of the Kafka volume).
- **D-08:** Dropped reports are counted by reason and exposed to Prometheus. No dropped-reports topic.
- **D-09:** The target stays: 95% from ingest to `console-server` within 5 s, processor included (see D-12 for the
  fallback).

#### PySpark spike (SPIKE-06)
- **D-10:** Bar: at most 1.5 GB total (JVM and Python, pod memory, one streaming query).
- **D-11:** Load: 1.5 times the average rate (about 1,200 reports/s) for 10 minutes without lag growing. Measured as
  a pod in the cluster with the whole stack running.
- **D-12:** If it misses: tune first, then continue if within 2 GB and 10 s. The user chose this over stopping.
  Stopping to ask when even 2 GB or 10 s is missed is Claude's reading, stated to the user and not objected to.

#### Refactor
- **D-13:** Kinds with their own folder and suffix: enums, records, exceptions (a kind folder inside the owning
  layer). Ports, configs, controllers and filters get the suffix and live in their layer folder
  (`application/port/{in,out}`, `config/`, the adapter's folder). No `controllers/` or `filters/` folders.
- **D-14:** Python takes the same role words as class suffixes plus layer folders, `...Error` for exceptions,
  modules named by concept. No kind folders.
- **D-15:** `refinement-processor` uses the same hexagonal layout.
- **D-16:** Its `domain` may use PySpark DataFrame operations; Kafka and storage input and output stay in `adapters`.
- **D-17:** A name says what the thing is to someone who sees only the file list. Agreed names:
  `Pipeline` to `HandlePositionReportService` with `Deliver` folded into it; `StageAgeObserver` to
  `StageAgeMetrics`; `VehiclePositionEvent`/`VehicleBacklogEvent` to `...EventRecord`; `PlatformSettings` to
  `PlatformSettingsRecord`; `Origin`/`StreamEventName` to `...Enum`; `PositionReport`/`VehicleId` to `...Record`;
  nested `HistoryReplay` to `HistoryBacklogRead`, `Trail` to `VehicleTrailBuffer`, `Series` to `StageAgeSeries`,
  the two `Point` records to `TrailPointRecord` and `BacklogPointRecord`.
- **D-18:** `RecentPositions` becomes `RecentPositionsBuffer`. "Projection" was rejected as unfamiliar.

#### Folded Todos
- `2026-12-05-make-the-health-wait-require-a-record-on-the-console-stream.md`: the cluster health wait must see a
  record on the console stream, so a dead processor does not look healthy. Note: in test mode the stream is quiet
  until something is published.

### Claude's Discretion
- Names for `SendInFlight`, `Subscriber`, `OpeningEmitter` and the stream items.
- Where `RecentPositionsBuffer` lives: `application` was the last view given, not a user decision.
- The form of `rule_version`, and the size cap of D-07.

### Deferred Ideas (OUT OF SCOPE)
- rushmore establishing stereotype names per language: filed in `custom-ai-skills`
  (`.planning/todos/pending/2026-12-05-rushmore-establish-stereotype-names-per-language.md`).
- Reviewed todos, not folded: ingest producer recovery after a Kafka restart; Schema Registry restart after a Kafka
  pod deletion (fixes outside the phase goal). The other nine matches (UI features, ingest metric and cost, first
  cluster start, broker image upgrades): judged unrelated from their titles.

### Added scope from ROADMAP.md, Phase 3 (user, 2026-12-05; planned as its own wave)
- Refactor `console-server` and `hfp-feed-ingest` to hexagonal architecture with one naming standard for folders and
  files; ban nested classes and records in Java and refactor the existing ones. A type is grouped by kind in a folder
  and carries that kind as its suffix.
- Delete every `package-info.java` and `NullMarkedPackagesTest`; prove it by planting a null error in a package
  without the file and seeing the build fail.
- Enforcement: the rules in the "Enforcement" sections of the `custom-ai-skills` presets
  `web-backend-java-spring-boot.md` and `web-backend-python.md` (`03a498ba`).
- The ban's reach: every nested type in main code, enforced as in the Java preset's "No nested types" (`d383e918`);
  test code and anonymous classes are exempt.
- Diagrams under `docs/diagrams/` also show the test stand-ins (test broker and what publishes scenarios into it),
  marked as test-only in a low-key way (faded or similar); if the notation makes that awkward, mark them plainly.
- No SQL in strings: Python files never hold SQL as a string; use the DataFrame API. Ban it at linter level if
  possible; how to enforce it is decided when `refinement-processor` is planned.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SPIKE-06 | PySpark's memory and latency on the host are measured before `refinement-processor` is written | "Spike design", Pitfalls 1 to 6, Environment Availability |
| CLEAN-01 | `refinement-processor` reads the event log, removes Duplicates and impossible jumps, writes the Clean event log with `rule_version` | Patterns 1 to 4, Code Examples, Pitfalls 4 to 11 |
| CLEAN-02 | `console-server` consumes the Clean event log | Runtime State Inventory, Pitfalls 12 to 14 |
| CLEAN-03 | Event logic moves from the browser into the processor | "Rule decision order", Pitfalls 15 and 16 |

Success criteria (ROADMAP.md Phase 3): spike recorded before the processor is written; a burst with duplicates and an impossible jump gives one copy and no jump on the Clean event log with `rule_version`; `console-server` consumes the Clean log; the moved browser rules are listed and absent, view rules stay.
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- A plan touching scaffolding, tooling, CI or deploy puts `@docs/engineering-practices/CONSTITUTION.md` in its `<context>`; run `rushmore update` before shipping a phase that added or swapped such a thing.
- A rule a lint or check enforces mechanically is not restated in the Constitution (user decision 2026-12-02).
- Cluster: normally paused; run commands as `fish scripts/cluster/cluster.fish run -- <command>`. At most 2 subagents at a time. Plan-checker runs once, at most one revision.
- Tests: expected values are literals or spec values (`X-02`); arrange-act-assert (`X-03`); mutate only changed functions; `/review-tests --depth full`, `/rushmore review` (pass the preset path) and `/review-comments` at phase verification.
- Test cadence: edit = that file; before a task commit = the touched service's suite plus `fish scripts/checks/gate.fish --fast`; plan close = matching browser spec only if console client, server or deploy changed; phase close = everything once.
- No mocking (`EP-01`); a bug fix is pinned by a test that fails without it (`EP-02`); tunables in a constants or settings module (`EP-10`); closed string sets are enums (`EP-09`, `X-04`); no `utils`/`helpers` modules (`EP-12`); `uv` pins `name==version`; new scripts are fish; use `trash-put`, never `rm`; keep portfolio motive out of documents.
- A migration ends when its old home is gone: repoint every reader, delete the old artifact, search the old name.
- Isolate work and clean up; commit finished work, never push.

## Summary

The processor is a small job, but four things dominate planning. First, **the PySpark image fails the project's own vulnerability gate**: the jars of `pyspark==4.1.3` plus the Kafka and Avro connectors carry 70 HIGH/CRITICAL findings that have fixed releases (48 distinct CVEs, 2 CRITICAL), 24 of them inside shaded jars the project cannot swap, and 4.1.4 has the same 70. The user must decide the policy before the image is built. Second, `from_avro`/`to_avro` do not speak the Confluent wire format, and the Kafka and Avro connectors are not in the `pyspark` package. Third, the "last kept report" rule is sequential per Vehicle, so it needs an arbitrary stateful operator; use `transformWithState` (Row API), which needs `pandas`, `pyarrow` and `protobuf>=6.33` even without the Pandas API, and the RocksDB state store. Fourth, several existing mechanisms silently depend on "one record in, one record out, in publish order": the browser's backlog merge, the e2e sentinel, the cluster health warm-up and the event-log check script.

For the refactor, the preset's rules work as written (probed), with three adjustments: the SSE controller and broadcaster must be one adapter, import-linter cannot forbid an external *submodule* (so the I/O ban inside the processor's `domain` needs another tool), and several existing checks match package names that would pass silently after a rename. SQL strings can be banned mechanically with three `ast-grep` rules plus ruff `TID251`.

**Primary recommendation:** Wave order: (1) vulnerability-policy decision and SPIKE-06; (2) refactor wave on unchanged behaviour; (3) processor, Clean topic and schema; (4) cut-over of `console-server`, browser, health wait, e2e, diagrams, docs.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Duplicate, order, repeat, jump rules; Event-time cap | Stream processor (`refinement-processor`, domain) | — | One cleaning rule for live and later history |
| Last-kept state per Vehicle | Stream processor state store (RocksDB, checkpoint) | — | Must survive a container restart with its offsets |
| Drop counters | Stream processor (driver) | Prometheus | D-08 |
| Clean event log, retention | Event log (Kafka, Strimzi manifest) | Schema Registry | Contract boundary |
| Serving, backlog buffer, 5 s SLI | `console-server` | Prometheus | Already owns `ingest_to_console_seconds` |
| Gap break, silent-vehicle removal, trail limits | Browser | — | View rules (D-05) |
| Health wait on the stream | Cluster tooling (fish) | — | Folded todo |

## Standard Stack

### Core
| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| `pyspark` | 4.1.3 | Streaming engine | Locked pin [VERIFIED: docs/stack/CONVENTIONS.md:8 "including `pyspark==4.1.3`"]. PyPI: sdist only, 455 MB, `requires_python >=3.10`; 4.1.4 (2026-10-27) exists [VERIFIED: PyPI JSON] |
| `spark-sql-kafka-0-10_2.13` | 4.1.3 | Kafka source and sink | Not in the `pyspark` jars [VERIFIED: sdist `deps/jars` listing] |
| `spark-avro_2.13` | 4.1.3 | `from_avro`, `to_avro` | Not in the `pyspark` jars [VERIFIED: same] |
| JRE | Temurin 21 | JVM | Spark 4.1 runs on Java 17/21 [CITED: spark.apache.org/docs/4.1.1/index.html]. Copy from the already pinned and approved `eclipse-temurin:21-jre-jammy` digest of `services/console-server/Dockerfile` |
| Python | 3.13 image | Same base digest as the ingest Dockerfile | No new remote image |

Connector transitive jars [VERIFIED: Maven Central POMs]: `spark-token-provider-kafka-0-10_2.13:4.1.3`, `kafka-clients:3.9.1` (3.9.2 exists and fixes CVE-2026-35554), `commons-pool2:2.12.1`, `scala-parallel-collections_2.13:1.2.0`, `xz:1.10`. SHA-1 of the seven downloaded jars matched Central. The `kafka-clients` 4.3.2 pin (PLAT-06) names the Java services only.

### Supporting
| Library | Version | Purpose | Note |
|---------|---------|---------|------|
| `pandas` | 2.3.3 | Required by `transformWithState` on the driver (it builds the UDF with `pandas_udf`) | [VERIFIED: pyspark/sql/pandas/functions.py `require_minimum_pandas_version()`]. 3.x exists; I found no pandas-3 handling in the sources and did not test it, so stay on 2.x [ASSUMED] |
| `pyarrow` | 23.0.1 | Arrow transfer | OSV returns nothing for 23.0.1 and an advisory for 22.0.0 [VERIFIED: OSV API]. Fit with pyspark 4.1.3 [ASSUMED] |
| `protobuf` | 6.33.5 | State-server messages | **Not in any pyspark extra**; generated code calls `ValidateProtobufRuntimeVersion(... 6, 33, 0 ...)` [VERIFIED: pyspark/sql/streaming/proto/StateMessage_pb2.py] |
| `prometheus-client` | 0.26.0 | Drop counters | The Constitution names the Prometheus client for Python |
| `confluent-kafka[avro]` | 2.16.2 | `SchemaRegistryClient` for schema text and ids; load generator | Already locked |
| `ast-grep` | 0.45.3 | SQL-string ban and I/O ban in `domain` | Pin in `mise.toml` (a new tool: human approval) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `transformWithState` (Row) | `transformWithStateInPandas` | Docs: the Row API "is more suitable to handle high key cardinality use case, since the cost of conversion is considerably high for Pandas API" [CITED: structured-streaming-transform-with-state.html]. Here: about 1,200 keys, 1 to 2 rows per key per batch |
| `transformWithState` | `applyInPandasWithState` | Legacy v1 (docs call transformWithState the replacement); works with the JVM-heap state store. Fallback if RocksDB blows the memory bar |
| `transformWithState` | `dropDuplicatesWithinWatermark` + window functions | Cannot express "relative to the last *kept* report" |
| `from_avro` + header strip | ABRiS, or decoding in Python | Extra dependency, or per-record Python cost |

**Installation** (service `pyproject.toml`, a new uv workspace member):
```text
pyspark==4.1.3  pandas==2.3.3  pyarrow==23.0.1  protobuf==6.33.5  prometheus-client==0.26.0  confluent-kafka[avro]==2.16.2
```

## Package Legitimacy Audit

Seam: `gsd-tools query package-legitimacy check --ecosystem pypi`. Every package came back `SUS`, each with `unknown-downloads` (the seam got no PyPI download figures), so the verdict mostly reflects missing data. The protocol still requires the checkpoint. Names for `pandas`, `pyarrow` come from pyspark's own `requires_dist`; `protobuf` from its generated code.

| Package | Registry | Source repo (seam) | Verdict, reasons | Disposition |
|---------|----------|--------------------|------------------|-------------|
| `pyspark` | PyPI | github.com/apache/spark | SUS: unknown-downloads | Flagged, checkpoint |
| `pandas` | PyPI | none reported | SUS: too-new (latest release), unknown-downloads, no-repository | Flagged, checkpoint |
| `pyarrow` | PyPI | arrow.apache.org | SUS: unknown-downloads | Flagged, checkpoint |
| `protobuf` | PyPI | developers.google.com/protocol-buffers | SUS: unknown-downloads | Flagged, checkpoint |
| `prometheus-client` | PyPI | github.com/prometheus/client_python | SUS: unknown-downloads | Flagged, checkpoint |
| `ast-grep-cli` | PyPI | ast-grep.github.io | SUS: too-new, unknown-downloads | Not recommended; use the `mise.toml` pin |

**Removed (SLOP):** none. **Suspicious:** all of the above; one `checkpoint:human-verify` covering the set before the first install. Maven jars are outside the seam: pin each by SHA-256 and put them in the same checkpoint.

## Architecture Patterns

### System Architecture Diagram

```text
hfp.vehicle-position.v1 (Confluent-framed Avro, 1 partition)
  -> [source adapter] key, offset, value bytes
  -> [JVM] strip 5-byte header, check schema id, from_avro (PERMISSIVE)
        undecodable / unknown id -> counted, dropped
  -> [domain] cap Event time (min(event, ingest + 5 s)), narrow columns
  -> groupBy(vehicle key) -> transformWithState (Python worker <-> RocksDB state)
        sort the key's rows by Kafka offset, decide() each -> row + drop_reason (null = kept)
  -> observe(counts by reason) ---------------> StreamingQueryListener -> prometheus_client -> /metrics
  -> filter(drop_reason is null) -> rebuild record + rule_version -> to_avro + header
  -> hfp.vehicle-position.clean.v1 (LogAppendTime, 1 h)
  -> console-server consumer -> mapper -> HandlePositionReportService
        history -> RecentPositionsBuffer ; live -> SSE broadcaster -> browser (gap break only)
Schema Registry --(schema text and ids at start)--> processor ; --(deserializer)--> console-server
```

### Pattern 1: Rule decision order (pure function in `domain`)
State per Vehicle: `last_raw_ms`, `last_time_ms` (capped), `latitude`, `longitude` (nullable). Names follow the glossary's `_Avoid_` lines (`X-01`): do not call a reason "late" or "stale".

1. No state: keep.
2. Raw Event time equals `last_raw_ms`: `duplicate`.
3. Capped time `<= last_time_ms`: `not_newer`.
4. Same position and `time - last_time_ms <= 3 s`: `repeated_position` (boundary inclusive, matching the browser test "exactly the repeat limit").
5. Implied speed `> 60 m/s` and `time - last_time_ms <= 10 s`: `impossible_jump`. Exactly 60 m/s is kept; after more than 10 s anything is accepted.
6. Keep and update state.

Why both raw and capped time: comparing raw times lets one far-future clock reading block a Vehicle for good; comparing only capped times lets a copy from a fast clock look newer (each copy caps to its own Ingest time). Steps 4 and 5 measure elapsed time between capped Event times [ASSUMED: D-01 does not name the clock; see Open Questions].

A report without coordinates: pass it through steps 2 and 3, keep it, leave the stored position unchanged [ASSUMED; see Open Questions]. Speed: port the browser's equirectangular formula (`METRES_PER_DEGREE = 111195`) so behaviour does not change with the move [VERIFIED: services/console-client/src/shared/lib/equirectangular.ts, `const METRES_PER_DEGREE = 111195;`].

Thresholds [VERIFIED: project.toml:27,31,35,44]: `max_event_ahead_seconds = 5`, `max_gap_seconds = 10`, `max_speed_ms = 60`, `max_repeat_seconds = 3`. The processor image copies `project.toml` (not excluded by `.dockerignore`). Move the processor-only keys to a `[cleaning]` table and delete them from the client's `project-settings.ts`; `max_gap_seconds` is read by both sides.

`rule_version`: Avro `"int"`, no default, starting at `1`, bumped on any rule or threshold change. Size cap (D-07): `retention.bytes` 2 GB with `segment.bytes` 256 MiB. At the recorded 85 bytes per Avro message [VERIFIED: contracts/event-log.json:30 "85.0 as Avro"] one hour at 1,200/s is about 370 MB (arithmetic, not measured), and the node pool reserves 5 GB for "other topics".

### Pattern 2: Stateful operator
- `transformWithState(..., outputMode="Append", timeMode="None")`; `spark.sql.streaming.stateStore.providerClass=org.apache.spark.sql.execution.streaming.state.RocksDBStateStoreProvider` [CITED: pyspark group_ops docs 4.1.1].
- Pass only `vehicle key, partition, offset, raw_ms, time_ms, lat, lon, value bytes` through the operator, not the 18 decoded fields: fewer Python conversions.
- The processor emits **every** input row with a `drop_reason` column, so counting happens in the JVM.
- No state TTL: the key space is the fleet (1,276 Vehicles in the CONTEXT sample) plus test vehicles.
- The same transform over a batch DataFrame is wanted in phase 6; whether Python `transformWithState` runs in batch mode on 4.1 was not checked. Keeping `decide()` pure keeps that open.

### Pattern 3: Counters, health, failure
- `DataFrame.observe(name, F.count(F.when(F.col("drop_reason") == reason, 1)).alias(reason), ...)` before the filter, read in `StreamingQueryListener.onQueryProgress` from `event.progress.observedMetrics` [CITED: pyspark.sql.DataFrame.observe 4.1.1]. Export `position_reports_dropped_total{reason}`; reasons are a `StrEnum`. A replayed batch may count twice (at-least-once).
- Also export the Kafka source's offsets-behind-latest and the trigger duration from the progress object [ASSUMED metric names `maxOffsetsBehindLatest`, `durationMs`]; the spike and D-11 read them.
- Liveness: query active and a progress or idle event heard recently. Never require data (test mode is quiet). Let `query.awaitTermination()` raise so the process exits.
- One stdlib HTTP handler serves `/healthz/*` and `/metrics`. New Service (ClusterIP), Prometheus scrape job and `metric_relabel_configs` keep-list.

### Pattern 4: Kafka and checkpoint settings
| Setting | Value | Reason |
|---------|-------|--------|
| `startingOffsets` | `latest` (default for streaming) | Only applies to a new checkpoint [CITED: Kafka integration guide 4.1.1] |
| `failOnDataLoss` | `false` | Default `true` fails on "topics are deleted, or offsets are out of range" [CITED]; the local overlay's Kafka is ephemeral [VERIFIED: deploy/overlays/local/2-platform/kustomization.yaml:36 `type: ephemeral`] |
| `maxOffsetsPerTrigger` | bounded (start 5,000 to 10,000) | Bounds memory while catching up |
| trigger | `processingTime="1 second"` | Diagram: "every second or two" |
| `spark.sql.shuffle.partitions` | 1 or 2 | Default 200 would create 200 state store instances; fixed in the checkpoint once started [CITED: "Certain Spark configurations cannot be modified once a streaming query has started"] |
| checkpoint | `emptyDir` with a size limit | Survives a container restart, not a pod deletion [ASSUMED acceptable; Open Questions] |
| `spark.ui.enabled` | `false` | Memory and surface |
| `spark.sql.session.timeZone`, `TZ` | `UTC` | Avoid local-time conversion |

### Recommended Project Structure
```text
services/refinement-processor/src/refinement_processor/
  __main__.py            wiring
  settings.py            environment and tunables
  domain/                decide() and its types, cap and clean DataFrame transforms, StatefulProcessor
  application/           ports.py, the use case that joins source -> transform -> sink
  adapters/              kafka_source.py, kafka_sink.py, schema_registry.py, metrics_server.py, spark_session.py

services/hfp-feed-ingest/src/hfp_feed_ingest/
  __main__.py
  domain/                types now in models.py, split by concept
  application/           ports.py, ingest_message use case, accept, normalize, record, parsing/
  adapters/              event_log.py, mqtt_feed.py, health_server.py
  settings.py, log.py, health.py, generated/

services/console-server/src/main/java/dev/transitfeed/console/
  ConsoleServerApplication.java
  domain/records/  domain/enums/
  application/port/in/  application/port/out/  application/service/  application/records/
  adapter/in/kafka/      consumer, HistoryBacklogRead, StageAgeMetrics, StageAgeSeries, mapper
  adapter/in/web/        controller, filter, broadcaster, records/, enums/, exceptions/
  config/  config/records/
```
Notes: the preset spells the Java folder `adapter/` (today `adapters/`). `VehiclePositionConsumer` has its own name clash risk: do not call a config class `ConsumerConfig` (Kafka's). `PipelineConfig` needs a new name.

Python naming (D-14): role words are suffixes and `...Error` is for raised exceptions only; `ParseFailure` is a returned value, not an exception. Python gets no `Enum` or `Record` construct suffix (the role-word file lists none for Python). Java names without a listed word go into the Constitution as `unapproved` (`ROLE-WORDS.md`).

**Broadcaster placement (design constraint):** `VehicleStreamController` calls `VehicleStreamBroadcaster.subscribe()`, which returns `SseEmitter`. Putting them in two adapters breaks "one adapter does not use another"; an inbound port returning `SseEmitter` puts Spring into `application`. So both live in one web adapter, which implements the outbound publish and remember ports. `RecentPositionsBuffer` in `application` is allowed; the broadcaster keeps the lock.

**Nested types to flatten** [VERIFIED: `rg` over `src/main/java`]: `PlatformSettings` (4 records), `VehicleStreamBroadcaster` (`StreamItem` and 3 records, `CapacityExceededException`, `SendInFlight`, `Subscriber`, `OpeningEmitter`), `StageAgeObserver.Series`, `VehiclePositionConsumer.HistoryReplay`, `VehicleBacklogEvent` (`Vehicle`, `Point`), `RecentPositions` (`Point`, `VehicleTrail`, `Trail`). D-17 gives no name for `VehicleBacklogEvent.Vehicle` or `VehicleTrail` (suggest `BacklogVehicleRecord`, `VehicleTrailRecord`). `Subscriber` and `OpeningEmitter` capture broadcaster state (inner, non-static): extracting them is the riskiest edit, so make it its own task with the broadcaster tests run before and after. Suggested discretion names: `StreamSubscriber`, `OpeningSseEmitter`, `SendPermitLease` (record as unapproved role words), `StreamItem` with `PositionStreamItemRecord`, `BacklogStreamItemRecord`, `HeartbeatStreamItemRecord`.

### Anti-Patterns to Avoid
- Dedup in `console-server` or the browser as a safety net: CLEAN-01 puts it in the processor only.
- `F.expr`, `selectExpr`, `spark.sql`, string `filter`/`where`, DDL schema strings: use `StructType` and `Column`.
- Driver-side dict state in `foreachBatch`: not checkpointed.
- Refactor and behaviour change in one task: the existing tests are the refactor's proof.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Per-key state and recovery | A dict plus a file or topic | `transformWithState` and the checkpoint |
| Avro encode and decode | Python fastavro per record | `from_avro` / `to_avro` |
| Registry access | `urllib` calls | `SchemaRegistryClient` (already a dependency) |
| Metric exposition | Hand-written text format | `prometheus_client` |
| Layer rules (Java) | Hand-written `noClasses` per pair | `onionArchitecture()` |
| SQL-string ban | A custom AST walker | `ast-grep scan` rules |
| Load generator input | New parser | `data/hfp-vp-*.jsonl` and the topic-key regex of `load_recorded_hfp.py` |

## Enforcement (probed this session)

### ArchUnit [VERIFIED: probe with ArchUnit 1.5.1, JDK 21]
Probe: an adapter reading `config.records` under the preset's `onionArchitecture()` gives **no** violation, so adapters may take settings records. The preset's own evidence covers the violating cases. Apply the preset's three rules with `adapter("web", ...)` and `adapter("kafka", ...)`, plus the Java preset's naming and nesting rules:

```java
classes().that().areEnums().should().resideInAPackage("..enums..").andShould().haveSimpleNameEndingWith("Enum");
classes().that().areRecords().should().resideInAPackage("..records..").andShould().haveSimpleNameEndingWith("Record");
noClasses().that().areNotAnonymousClasses().should().beNestedClasses();   // import with DoNotIncludeTests
```
Add rules for D-13's other kinds: exceptions in `..exceptions..` ending `Exception`; interfaces in `application.port..` ending `Port`; `@Configuration` classes ending `Config`. Import only `dev.transitfeed.console`: the generated `dev.transitfeed.events` classes have nested builders. `ensureAllClassesAreContainedInArchitectureIgnoring("<root>", "<root>.config..")` needs the root entry for the application class.

Silent-pass traps in today's `ArchitectureTest` [VERIFIED: lines 30 to 107]: the mapper rule names `"dev.transitfeed.console.pipeline.parsing.VehiclePositionMapper"`; the `"..web.."` controller rule and the filter rule have `allowEmptyShould(true)`. Update the FQN, drop `allowEmptyShould` where classes exist, and see each new rule fail once on a planted violation.

### import-linter [VERIFIED: probes with the repo's `.venv`]
- `exhaustive_ignores` works: clean tree kept (exit 0), an unplaced module broke the contract (exit 1).
- Forbidding an external **submodule** is rejected: `Invalid forbidden module pyspark.sql.avro: subpackages of external packages are not valid.` Only top-level packages (`paho`, `confluent_kafka`, `prometheus_client`).
- Ingest: preset `layers` contract with `layers = ["__main__", "adapters", "application", "domain"]`, `exhaustive_ignores` for `settings`, `log`, `health`, `generated`, `tests`; an `independence` contract over the three adapters; `forbidden` for `paho`, `confluent_kafka` in the core. Ignored modules are unconstrained, so keep that list short. The processor gets the same three contracts.
- Move with it [VERIFIED: services/hfp-feed-ingest/pyproject.toml:83-87]: the mypy override lists `"hfp_feed_ingest.pipeline.parsing.*"`, `"hfp_feed_ingest.models"`, `"hfp_feed_ingest.settings"` with `disallow_any_expr = true`, and the file's comment says a name matching nothing passes silently. `tests/test_package_layout.py` walks `pipeline/` and must walk the new layers.

### No SQL strings [VERIFIED: probe, ast-grep 0.45.3 and ruff 0.16.8]
Neither ruff alone nor import-linter suffices: ruff `S608` caught only the f-string query, `TID251` only the imported `expr`. Three `ast-grep` rules caught the method calls, the string conditions (including `where(condition="...")`) and literal queries; `F.col("a") == "x"`, `join(on="id")`, builtin `filter()` and ordinary prose passed.

```yaml
# no-sql-entry-point
rule: {kind: call, has: {field: function, kind: attribute, has: {field: attribute, regex: "^(sql|selectExpr|expr)$"}}}
# no-sql-condition-string
rule:
  kind: call
  all:
    - has: {field: function, kind: attribute, has: {field: attribute, regex: "^(filter|where)$"}}
    - has:
        field: arguments
        has:
          any:
            - kind: string
            - {kind: keyword_argument, has: {field: value, kind: string}}
# no-sql-text
rule:
  kind: string
  regex: '(?is)^[rbfuRBFU]*["'']+\s*(select\s.+\sfrom\s|insert\s+into\s|update\s+\S+\s+set\s|delete\s+from\s|create\s+(or\s+replace\s+)?(temp\s+|temporary\s+)?(table|view)\s|merge\s+into\s|with\s+\S+\s+as\s*\()'
```
Each file also needs `id`, `language: python`, `severity: error`, `message`; `sgconfig.yml` holds `ruleDirs`. Add ruff `TID251` bans for `pyspark.sql.functions.expr` and `call_function`. **Limits:** a condition held in a variable, DDL type strings, `getattr`, SQL assembled by concatenation. A `rg` for `.sql(`, `selectExpr`, `F.expr` and query text over `scripts/` and the ingest `src/` found nothing, so the ban starts clean. The gate step must fail when it matched no Python file (house exit code 2), and the rules need `ast-grep test` cases or a pytest in `scripts/checks/tests`.

Add a fourth rule for D-16: no `readStream`, `writeStream`, `read`, `write` attribute access under `refinement_processor/domain` and `application`.

## Runtime State Inventory

| Category | Items | Action |
|----------|-------|--------|
| Stored data | Raw topic unchanged. New topic and subject (one-way). `RecentPositionsBuffer` and browser state are in memory. Prometheus keeps `stage_age_seconds{stage="after_produce"}`, whose meaning changes (now includes the processor) | Create topic and subject; document the changed reading in PERFORMANCE.md; readings before and after cut-over are not comparable |
| Live service config | Schema Registry subjects are registered by script from `contracts/event-log.json`; Prometheus config is in git | Code edit; redeploy |
| OS-registered state | None found: the repository registers a git hook path only, unaffected. Windows-side state not checked | None |
| Secrets and env vars | No secrets. New processor env settings; `console-server` topic defaults in `PlatformSettings` to `hfp.vehicle-position.v1` | Change the default |
| Build artifacts | Local `*:dev` images, k3d imported images, generated Java and Python classes, `uv.lock` | Regenerate, rebuild, import; add `refinement-processor` to `build_images.fish`, `up.fish` restart and rollout lists |

Every reader of the raw topic name to repoint or keep [VERIFIED: `rg`]: `PlatformSettings` (repoint), `VehiclePositionConsumer` Javadoc, `VehiclePositionConsumerIT` (repoint), `tests/browser/event-log.ts` (keep for raw, add Clean), `scripts/cluster/lifecycle/state.fish` and `up.fish` (add Clean), ingest manifests (keep).

## Common Pitfalls

### Pitfall 1: The image fails `gate.fish --images`
**What:** [VERIFIED: `trivy rootfs`, HIGH,CRITICAL, ignore-unfixed, DB of 2026-12-05, over the sdist jars plus the seven connector jars] 70 findings, 48 distinct, 2 CRITICAL, for 4.1.3 **and** 4.1.4. 24 sit in shaded jars (`hadoop-client-runtime-3.4.2` 13, `parquet-jackson-1.16.0` 8, `spark-core` 2, `spark-network-common` 1). 46 are in standalone jars (netty, jackson, derby, zookeeper, libthrift, jline, snappy, lz4, kafka-clients, guava). `gate.yml` runs `--images` on every push, and the rule is "A finding with a fix is fixed, not accepted". The base layers and Python packages were not scanned (no image exists).
**Avoid:** Put the decision first. Options: (1, recommended) delete jars a Kafka-to-Kafka job never loads (derby, libthrift, zookeeper, jline, netty http3/quic/dns), swap patch releases by SHA-256 (`kafka-clients` 3.9.2, `snappy-java` 1.1.10.9, `jackson` 2.21.7, `netty` 4.2.17: all four URLs resolve on Central), accept the shaded rest in `.trivyignore.yaml` with expiry and `paths`; (2) accept all with expiry; either way it overrides the written rule and needs the user. Whether Spark runs after pruning or swapping is **unverified**: the spike must run the pruned image, so the memory figure is taken on the shipped jar set.

### Pitfall 2: Python workers cannot import the service
The service is not installed (`package = false`), and the `StatefulProcessor` is pickled by reference. Set `PYTHONPATH=/app` (image) and for tests; pytest's `pythonpath` does not reach workers. [ASSUMED]

### Pitfall 3: Hardened pod
`readOnlyRootFilesystem`, uid 10001 [VERIFIED: baseline.yaml]. Spark needs writable `/tmp`, local dir, warehouse dir, checkpoint (`emptyDir`s), and Hadoop is known to fail for a uid with no `/etc/passwd` entry: add the user in the Dockerfile. [ASSUMED; the spike proves it]

### Pitfall 4: Memory settings applied too late
Set driver memory before the JVM starts (`PYSPARK_SUBMIT_ARGS="--driver-memory 640m pyspark-shell"`) [CITED: ADR-tech-0004; VERIFIED: java_gateway.py reads `PYSPARK_SUBMIT_ARGS`]. The heap is only one part: metaspace, direct buffers, RocksDB native (`spark.sql.streaming.stateStore.rocksdb.boundedMemoryUsage`, `maxMemoryUsageMB` [CITED]), Python driver with pandas, one Python worker per concurrent task.

### Pitfall 5: Row order within a key
A shuffle gives no arrival order. "First copy wins" needs the rows sorted by `(partition, offset)` inside `handleInputRows`. Test with a copy that differs in position.

### Pitfall 6: `from_avro` and the Confluent frame
Magic byte plus 4-byte schema id must be stripped and re-added; open-source `from_avro` takes a plain schema [CITED: from_avro 4.1.1]. Default parse mode fails the query on a bad record: set `mode=PERMISSIVE`, check the id against the ids registered for the raw subject, count `undecodable`, skip (the console consumer's precedent). Writing: `to_avro` with the registered schema text of the Clean subject. Behaviour for non-null Avro fields fed by nullable columns is unverified: the round-trip test must read the output with the Confluent deserializer.

### Pitfall 7: Output order across Vehicles is lost within a micro-batch
The browser specs rely on "one partition and one consumer, so everything published before it has been processed" [VERIFIED: tests/browser/feed-properties.spec.ts:35]. After `groupBy`, keys come out in partition and key order, not publish order. Publish the sentinel after a `wait_seconds` longer than a micro-batch, and keep per-Vehicle order only as the guarantee.

### Pitfall 8: The event-log check and registry script are hard-wired to phase 1
[VERIFIED: check_event_log_registry.py:34 `PHASE_OF_THIS_CHECK = 1`, 74-79 rejects `recorded for phase {n}, not phase 1`; 33 and 86-92 compute `retention.ms` as `entry["retention_days"] * MILLISECONDS_PER_DAY`; manage_schema_registry.py:44 `PHASE_OF_THIS_COMMAND = 1`, 110 skips other phases.] A phase-3 topic fails the check and its subject is never registered; one hour is 1/24 day, which likely compares as `3600000.0` against `3600000`. Change both scripts (phase set or `<=`, and a `retention_ms` or hours field) with their tests. The name `hfp.vehicle-position.clean.v1` matches `TOPIC_NAME` (the optional third segment).

### Pitfall 9: Retention and timestamp type of the Clean topic
Set `message.timestamp.type: LogAppendTime`, or `StageAgeObserver` records no `after_produce` sample (it only does for `LOG_APPEND_TIME`). `retention.ms` itself rolls the active segment [CITED: Kafka 4.3 topic configs]; `retention.bytes` deletes whole segments, hence the smaller `segment.bytes`.

### Pitfall 10: Schema drift between raw and Clean
Add `schemas/<CleanName>.avsc` (record name distinct, for example `CleanVehiclePosition`) and a check that its fields equal the raw fields plus `rule_version`. Both generators read every `schemas/*.avsc`.

### Pitfall 11: The existing load generator is destructive and sends JSON
`load_recorded_hfp.py produce` "deletes and recreates" its topic and sends JSON, not Avro. Never point it at a real topic. `data/` is in `.dockerignore`, so a load pod cannot `COPY` the recording. Also add `services/refinement-processor/**/tests` there, and note that `pyspark` is sdist only: every uncached image build and CI run downloads 455 MB and builds a wheel (`gate.yml` has a 60-minute timeout).

### Pitfall 12: Health warm-up no longer reaches the stream
Today: `{"VP":{"tst":now}}` with no coordinates, "console-server never draws it" [VERIFIED: state.fish:125-131], and health is "topic's end offset advances" (146-175). For the todo: open the SSE stream with `curl -sN --max-time`, publish while it is open, require a `vehicle-position` event (not the backlog frame, which can be minutes old). The test warm-up needs coordinates, and two identical positions within 3 s are suppressed (D-03), with `date` at one-second resolution: move the position on every turn. `wait_for_test_ingest` shares the function. Check the exact SSE line spelling against the running server. Raise the up script's memory preflight (3,500 MB today).

### Pitfall 13: Cluster start order and probes
The processor needs the topic and both subjects before it starts (stage 7 precedes stage 9). Spark start is slow: use a startup probe.

### Pitfall 14: `RecentPositions` test pins the removed cap
[VERIFIED: RecentPositions.java:57 `long time = Math.min(report.eventTime()..., report.ingestTime()...)`]. Its test at about line 67 asserts the capping; remove it with the code (D-04).

### Pitfall 15: Removing "ignore older" breaks reconnect in the browser
`EventSource` reconnects by itself into the same store, and the server sends the backlog again [VERIFIED: create-vehicle-stream.ts, vehicle-state.ts `applyReports`]. Without the older-report rule, 180 s of old points are appended after newer ones. **Recommend:** a backlog frame *replaces* the store's state (a store action), so no ordering rule is needed. Write a failing test first: apply live reports, then an older backlog. Separately, a replayed micro-batch (at-least-once) can resend a few reports to a connected browser; the live path forwards them. Accept and record it.

### Pitfall 16: Browser rules and their tests to remove
In `vehicle-state.ts`: older-event-time `continue` in `applyReports`; same-time replacement, repeat suppression and hold in `applyPoint`; the speed clause in `isJoinedToPrevious`; the `Math.min` cap. Keep the NaN guard, gap break, `removeSilentVehicles`, window and point limits. `vehicle-store.test.ts` cases for these (around lines 55 to 64, 250 to 302, 427 to 456, 528 to 552, 625, 708) are removed or rewritten, and the `vehicle-backlog.ts` comment "the server already capped it" is stale. Behaviour to look at in UAT: a standing Vehicle now adds a point about every 4 s (under the 10 s gap) and the CONTEXT concern about its trail head against the 3 s playhead is untested.

### Pitfall 17: `package-info.java` removal
Nine files, each only `@NullMarked`; `NullAway:AnnotatedPackages` is `dev.transitfeed` [VERIFIED: build.gradle.kts:87]. Proof: delete, add `static String planted() { return null; }` to one class, run `./gradlew :console-server:compileJava`, paste the `[NullAway]` error into the SUMMARY, revert. Update the texts that require the annotation: `docs/stack/CONVENTIONS.md` Totality: Java ("every Java package carries `@NullMarked`"), VER-01 in REQUIREMENTS.md, `docs/rushmore/tooling-proposals.md`. Delete after the refactor's moves, not before and again.

### Pitfall 18: Tests under `--disable-socket` and memory
py4j uses loopback sockets: Spark tests need the `integration` and `enable_socket` marks (as `test_service_integration.py:27` does). Kafka, registry and a Spark container together on a host with about 4 GB available is tight; keep the cluster stopped or the run alone.

## Code Examples

Sketches, **not executed**. API names `unix_millis`, `timestamp_millis`, `least`, `from_avro`, `to_avro` exist in the 4.1.3 sources.

```python
# domain: header strip and cap, no SQL text
payload = F.col("value").substr(F.lit(6), F.length("value") - 5)
record = from_avro(payload, writer_schema_json, {"mode": "PERMISSIVE"}).alias("record")

capped_ms = F.least(
    F.unix_millis("record.event_time"),
    F.unix_millis("record.ingest_time") + F.lit(MAX_EVENT_AHEAD_SECONDS * 1000),
)
```
```python
# domain: the operator wraps the pure rule
class CleanVehicleProcessor(StatefulProcessor):
    def init(self, handle: StatefulProcessorHandle) -> None:
        self._last = handle.getValueState("last_kept", LAST_KEPT_SCHEMA)  # a StructType

    def handleInputRows(self, key, rows, timerValues) -> Iterator[Row]:
        last = LastKept.from_state(self._last.get() if self._last.exists() else None)
        for row in sorted(rows, key=lambda r: (r["partition"], r["offset"])):
            reason, last = decide(last, report_of(row), THRESHOLDS)
            yield Row(
                key=row["key"], value=row["value"], time_ms=row["time_ms"], drop_reason=reason
            )
        self._last.update(last.to_state())
```
```python
# adapter: frame and write
framed = F.concat(
    F.lit(bytearray(b"\x00" + schema_id.to_bytes(4, "big"))),
    to_avro(F.col("clean"), clean_schema_json),
)
(
    kept.select(F.col("key"), framed.alias("value"))
    .writeStream.format("kafka")
    .outputMode("append")
    .option("kafka.bootstrap.servers", servers)
    .option("topic", CLEAN_TOPIC)
    .option("checkpointLocation", checkpoint)
    .trigger(processingTime="1 second")
    .start()
)
```

## Spike design (SPIKE-06)

- Representative throwaway job: Kafka source, header strip and `from_avro`, `transformWithState` with the real state shape and sort, `observe`, `to_avro`, Kafka sink. Same base image, jar set, pod hardening and resources as the intended service.
- Input: a separate spike topic fed about 1,200 reports/s of Avro for 10 minutes by an in-cluster generator (the Kafka listener is internal only); the live stack keeps running. Delete the spike topic and pod afterwards.
- Memory: `max_over_time(container_memory_working_set_bytes{namespace="hsl-platform", pod=~"..."}[10m])` (series already scraped [VERIFIED: prometheus.yml:42-45]) **and** the cgroup's `memory.peak` inside the pod, since 15 s scrapes miss peaks. State whether GB means 10^9 bytes. Give the pod a limit above the bar (2 Gi) so an OOM kill does not hide the figure.
- Lag: offsets behind latest at the start, middle and end; not growing is the pass.
- Latency: Clean record append time minus the input's ingest time, p95.
- Record in `docs/spikes/`, with versions, configuration, and the number of runs. Tuning knobs in order: driver memory, `local[2]` to `local[1]`, shuffle partitions, `-XX:+UseSerialGC`, `MALLOC_ARENA_MAX`, RocksDB bounds, Arrow batch size.
- Memory and latency: **no figure is known today.** I did not run Spark.

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| `applyInPandasWithState` | `transformWithState` / `transformWithStateInPandas` (Spark 4.0) | Use the new operator [CITED] |
| `pyspark` 4.1.3 as latest 4.1 | 4.1.4 released 2026-10-27; 4.2.1, 4.3.0 also on PyPI | Pin stays (Iceberg runtime is per Spark minor); no vulnerability gain from 4.1.4 |

## Assumptions Log

| # | Claim | Risk if wrong |
|---|-------|---------------|
| A1 | Elapsed time for D-01 and D-03 is between capped Event times | Different drop set; `rule_version` bump |
| A2 | Reports without coordinates are kept on the Clean log | Clean log content differs from intent |
| A3 | `emptyDir` checkpoint is acceptable (lost on pod deletion) | Gap in the Clean log and one unchecked first report per Vehicle |
| A4 | pandas 2.3.3, pyarrow 23.0.1, protobuf 6.33.5 work with pyspark 4.1.3 | Spike fails to start; repin |
| A5 | Pruned or swapped jars run | Fall back to accept-with-expiry |
| A6 | uid passwd entry, writable dirs and worker `PYTHONPATH` as described | Start-up failures in the spike |
| A7 | `observe` is not pushed past by the later filter; counts are per input row | Wrong counters; the test must assert exact counts |
| A8 | Metric names in the progress object | Different gauge wiring |
| A9 | Temurin jammy JRE runs on the bookworm Python base | Use another already approved source or ask |

## Open Questions (RESOLVED)

The answers are D-19 to D-25 of `03-CONTEXT.md`, in the order of the questions. D-19 is the user's decision; D-20 to D-25 are these recommendations, stated to the user on 2026-12-06 and not objected to.

1. **Vulnerability policy for the Spark jars** (Pitfall 1). A user decision, before SPIKE-06 builds an image.
   RESOLVED (D-19): delete the unused jars, swap in patched releases, accept the rest in `.trivyignore.yaml` narrowed by `paths` with an expiry, and record the exception in the Constitution.
2. **Clock of the 10 s and 3 s windows, and the double-time rule** (A1, Pattern 1). Recommend capped Event time; confirm.
   RESOLVED (D-20): the 10 s and 3 s windows use the capped Event time. D-20 does not name the double-time rule; plan 07 follows Pattern 1 (duplicate by raw Event time, order by capped time).
3. **Coordinate-less reports on the Clean log** (A2). Recommend keep; phase 4's "Flagged" keeps them too.
   RESOLVED (D-21): they stay on the Clean event log.
4. **Browser reconnect** (Pitfall 15). Recommend replace-on-backlog; it adds no event rule back, but confirm since D-05 lists what the browser keeps.
   RESOLVED (D-22): on reconnect the backlog replaces what the browser holds.
5. **D-12's "10 s"**: read as p95 latency (D-09's 5 s relaxed) or as lag? Recommend latency; state it in the spike record.
   RESOLVED (D-23): p95 latency, not consumer lag.
6. **4.1.3 or 4.1.4**: keep 4.1.3 unless the user wants the pin moved (HIST-04 names it).
   RESOLVED (D-24): Spark stays at 4.1.3.
7. **A new ADR** for PySpark as the live cleaning stage: ADR-tech-0003 (Kafka Streams live processor) describes descoped work and ADR-tech-0004 covers the history writer. Recommend writing one with the spike result.
   RESOLVED (D-25): a new ADR is written with the spike result (plan 02, ADR 0018).

## Environment Availability

| Dependency | Required by | Available | Version | Note |
|------------|------------|-----------|---------|------|
| Docker | images, tests | yes | 29.1.3 | |
| k3d, kubectl, kustomize | spike, deploy | yes (mise) | 5.9.0, 1.36.6, 5.8.3 | cluster containers were up; I did not touch them |
| Java | local Spark tests | yes | Temurin 21 | |
| uv | Python | yes | 0.13.1 | root `.venv` is Python 3.14.7, images are 3.13; pyspark 4.1.3 classifiers list both |
| trivy | scans | yes | 0.76.2 | |
| ast-grep | SQL ban | global only | 0.45.3 | pin in `mise.toml` for CI |
| merman-cli | diagram check | yes | 0.8.0-alpha.5 | render PNG and Read it |
| Memory | spike | about 4.0 GB available, swap used up | | a 2 GB processor pod plus a generator is tight; stop other containers |

**Blocking:** none for planning. **With fallback:** ast-grep not pinned (add to `mise.toml`).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Frameworks | pytest 9.2.0 (+ Hypothesis, import-linter), JUnit 5 + ArchUnit 1.5.1 + jetCheck, Vitest, Playwright |
| Config | `services/hfp-feed-ingest/pyproject.toml`, new `services/refinement-processor/pyproject.toml` (Wave 0), `build.gradle.kts`, `tests/browser/playwright.config.ts` |
| Quick run | `uv --directory services/refinement-processor run pytest`; `./gradlew :console-server:test --tests '<class>'`; `pnpm --dir services/console-client exec vitest run <file>` |
| Full suite | `fish scripts/checks/gate.fish --full`, then `fish scripts/cluster/cluster.fish run -- fish scripts/cluster/test_mode.fish run` |

### Phase Requirements to Test Map
| Req | Behaviour | Type | Command | Exists |
|-----|-----------|------|---------|--------|
| SPIKE-06 | Memory, lag, latency recorded | manual measurement | `docs/spikes/` record | no (Wave 0) |
| CLEAN-01 | Each rule and its boundary: equal time; older; same position at 3 s and just over; 60 m/s and over; 10 s and over; cap at +5 s and over; null coordinates | unit, pure | `pytest .../domain/tests` | no |
| CLEAN-01 | Real job against Kafka and registry: first copy wins, `rule_version`, bad record skipped, counters exact, state survives a container restart | integration (built image + Testcontainers) | `pytest -m integration` | no |
| CLEAN-01 | Burst with duplicates and an impossible jump: one copy, no jump on the Clean topic; raw keeps all | e2e | `test_mode.fish run` | extend `feed-burst.spec.ts` |
| CLEAN-02 | Consumer, mapper, metrics read the Clean record | unit + IT | `./gradlew :console-server:test` | update |
| CLEAN-02 | Topic, subject, retention recorded; schema = raw + `rule_version` | check | `pytest scripts/checks/tests` | extend |
| CLEAN-03 | Removed rules absent; backlog replaces state; gap break stays | Vitest | `vitest run` on `vehicle-store.test.ts` | rewrite |
| Todo | Health wait fails when the processor is down | manual against the cluster (scale to 0, expect failure) | `cluster.fish` | no test; script drives the real cluster |
| Refactor | Behaviour unchanged; each new architecture rule seen failing once | existing suites + planted violation | gate | existing |
| No SQL | Rules fail on bad sample, pass on clean | check test | `pytest scripts/checks/tests` | no |

Reading `rule_version` in the browser specs would need an Avro console consumer (decoding in the registry pod); keep value assertions in the processor integration test and assert keys and counts end to end.

### Sampling Rate
Per task commit: touched service suite and `gate.fish --fast`. Plan close: matching browser spec when client, server or deploy changed. Phase gate: everything once, then `review-tests --depth full`.

### Wave 0 Gaps
- [ ] Processor project, pytest config, Spark test fixture (Java, `PYTHONPATH`, socket marks)
- [ ] Gate steps: mypy, import-linter, uv lock, unit and integration pytest for the processor; `ast-grep scan`
- [ ] Clean-topic reading helper in `tests/browser/event-log.ts`
- [ ] Flake baseline of `console-server` before the move (phase 2 precedent)

## Security Domain

| ASVS | Applies | Control |
|------|---------|---------|
| V2, V3, V4 | no | No accounts; new port is ClusterIP only (`check_exposed_services` still expects only `console-server`) |
| V5 Input validation | yes | Schema-id check, `PERMISSIVE` decode, null handling, bounded `maxOffsetsPerTrigger`; JSON log lines |
| V6 Cryptography | no | Download checksums for jars |
| Dependencies and config | yes | Pinned and hashed jars, Trivy and OSV, hardened-workload component, no service account token |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Malformed record stops the query | DoS | Permissive decode, count, skip |
| Hostile Vehicle clock | Tampering | Cap before comparing |
| Vulnerable bundled jars | Elevation | Pitfall 1 decision; UI off; ClusterIP |
| Unverified jar download | Tampering | `ADD --checksum=sha256:` or equivalent |

## Diagrams and documents to change
`docs/diagrams/domain/position-flow.dfd.md` and `system/position-flow.dfd.md`: add the test broker and scenario publisher (domain diagram without tool names). Mermaid `classDef testOnly stroke-dasharray:4 4,opacity:0.5;` with dashed edges; whether the renderer honours `opacity` was not checked, so render with `merman-cli batch ... -f png` and Read the image, else label "(test only)". Update the system diagram's topic name and BUILT marks, CONSTITUTION (`rushmore update`: its layering paragraph and Router rows describe pipes and filters), CONVENTIONS, README files, PERFORMANCE.md.

## Sources

**Primary:** repository files cited above; `pyspark` 4.1.3 and 4.1.4 sdists (SHA-256 checked); Maven Central POMs; PyPI and OSV APIs; local probes (trivy, ast-grep, ruff, import-linter, ArchUnit).
**Secondary (MEDIUM):** Context7 `/websites/spark_apache` (4.1.1 pages: transformWithState, from_avro, observe, RocksDB), `/ast-grep/ast-grep.github.io`; spark.apache.org/docs/4.1.1 (Kafka integration, transform-with-state, overview) and kafka.apache.org/43 topic configs via exa. Spark pages are 4.1.1, the pin is 4.1.3.
**Not used:** `web-access` MCP (failed to connect); the research-plan, research-store and classify-confidence seams were not run, so confidence labels are my own judgment.
**Not verified:** any running Spark behaviour, memory, latency, the pruned jar set, a built image, the cluster, the NullAway proof.

## Metadata

**Confidence:** stack MEDIUM-HIGH (names and versions checked, combination not run); architecture and refactor HIGH; pitfalls HIGH where tagged VERIFIED, LOW where tagged ASSUMED.
**Valid until:** 2027-01-05; the vulnerability counts age within days.
