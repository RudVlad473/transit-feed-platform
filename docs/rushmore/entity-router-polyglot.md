# Entity Router: HSL transit event platform

Frameworks: Java (version not fixed; ADR-tech-0009 says a Java 17 baseline with Java 25 supported), Spring Boot 4.2.0, Kafka Streams 4.3.2, Python (uv, pydantic, PySpark 4.1.3, dbt-duckdb 1.11.1), Airflow 3.4.0, Avro with Confluent Schema Registry, React with react-map-gl 8.1.3, Kustomize, Strimzi 1.3.1 · generated 2026-11-25 · no code exists yet, so every row is a proposal ahead of use.

A single file for a polyglot project: the cache stamp is the framework list above, and a changed pin in `docs/adr/tech/` is the trigger to regenerate. Source tiers cite each ecosystem's own convention. The citations were written from knowledge and the project's own documents, not fetched this run; each cell naming one is a claim to check before the row is relied on. A Source of `Spec:` means a project document fixes the shape.

## Role: Domain

| Entity Kind            | Phase · Form         | Convention                                                                            | Enforcement                                              | Source                             |
| ---------------------- | -------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| Java domain type       | runtime · type/class | `PascalCase` noun from `CONTEXT.md`: `Vehicle`, `Journey`, `Trip`                     | none — Checkstyle `TypeName` not wired                   | Ecosystem: Google Java Style 5.2.2 |
| Java message outcome   | runtime · type/class | sealed interface `MessageOutcome`, one record per outcome (see Notes)                 | none — the compiler checks matching, not naming          | Spec: CONVENTIONS Totality: Java   |
| Python domain type     | runtime · type/class | `PascalCase` noun from `CONTEXT.md`; a closed set is a `StrEnum` named for the set    | none — ruff installed, no config selects `N801`          | Ecosystem: PEP 8                   |
| Python message outcome | runtime · type/class | `StrEnum` `Outcome`, members `UPPER_SNAKE_CASE` of the `CONTEXT.md` words: `REJECTED` | none — `assert_never` named in `CONVENTIONS.md`, no code | Ecosystem: PEP 8                   |

### Notes

- Java message outcome: `CONVENTIONS.md` fixes three arms, `Accepted`, `Duplicate`, `Late`. `Rejected`, `Flagged` and `Ignored` are outcomes in `CONTEXT.md` that the log and counters carry; the row follows `CONVENTIONS.md` and gains arms when the processor is written.
- Glossary collision (see the check at the end): a type never takes a term from an `_Avoid_` line of `CONTEXT.md`.

## Role: Application/Orchestration

| Entity Kind             | Phase · Form         | Convention                                                    | Enforcement                              | Source                                   |
| ----------------------- | -------------------- | ------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------- |
| Kafka Streams processor | runtime · type/class | `<Stage>Processor`, stage in PascalCase: `MatchTripProcessor` | none — no naming rule found for suffixes | Framework: Kafka Streams Processor API   |
| Spring service          | runtime · type/class | `<Noun>Service`, a `@Service` bean in the `service` package   | none — ArchUnit not wired                | Ecosystem: Spring application layout     |
| Python pipeline stage   | runtime · function   | the stage verb in `snake_case`: `accept`, `record`            | none — verb set not lintable             | Spec: HIGH-LEVEL-ARCHITECTURE flow spine |

### Notes

- Kafka Streams processor: the stage names are those of `HIGH-LEVEL-ARCHITECTURE.md` (accept, normalize, record, load-timetable, match-trip, clean, aggregate, publish-live, serve-live). Only `accept` and `normalize` belong to `hfp-feed-ingest`; the rest run in `live-processor`.
- Python pipeline stage: `normalize` is a conversion and has its own Boundary-In row.

## Role: Boundary-In

| Entity Kind               | Phase · Form             | Convention                                                                      | Enforcement                                          | Source                                   |
| ------------------------- | ------------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| Java boundary mapper      | runtime · type/class     | `<Shape>Mapper`, the only user of `GenericRecord`: `VehiclePositionMapper`      | none — ArchUnit named in `CONVENTIONS.md`, not wired | Spec: CONVENTIONS Totality: Java         |
| Java database row mapper  | runtime · type/class     | `<Shape>RowMapper` implementing Spring's `RowMapper`, JDBC rows to domain types | none — ArchUnit not wired                            | Framework: Spring JDBC `RowMapper`       |
| REST controller           | runtime · type/class     | `<Resource>Controller` in the `web` package                                     | none — ArchUnit not wired                            | Ecosystem: Spring MVC layout             |
| Servlet filter            | runtime · type/class     | `<Purpose>Filter` extending `OncePerRequestFilter`: `RateLimitFilter`           | none — ArchUnit not wired                            | Framework: Spring Web                    |
| Python parsing module     | runtime · module-as-unit | `parsing/<snake_case>.py`, one parse function per payload shape                 | none — `mypy` not installed                          | Spec: CONVENTIONS Totality: Python       |
| Python parse function     | runtime · function       | `parse_<shape>`, raw bytes or text in, the pydantic model out                   | none — verb set not lintable                         | Verb vocabulary: Pure transform          |
| Python normalize function | runtime · function       | `normalize` plus the field when one: `normalize_delay`                          | none — fixtures named in `CONVENTIONS.md`, no code   | Spec: CONVENTIONS, Event log and schemas |

### Notes

- Servlet filter: the Bucket4j filter is `ADR-tech-0016`'s "own servlet filter"; it handles incoming requests, so it is Boundary-In by the perspective rule. The class name is a proposal.
- Python normalize function: `normalize` is a verb the spec fixes and the Verb table lacks (Pure transform lists `to*`, `parse*`, `format*`, `extract*`). A Java method keeps the same verb in `camelCase`.
- Java boundary mapper: its method is `toDomain`, from the Pure transform prefix `to*`.

## Role: Boundary-Out

| Entity Kind              | Phase · Form         | Convention                                             | Enforcement                  | Source                              |
| ------------------------ | -------------------- | ------------------------------------------------------ | ---------------------------- | ----------------------------------- |
| Java record publisher    | runtime · type/class | `<Noun>Publisher`, the only class calling the producer | none — ArchUnit not wired    | Derived from: Java boundary mapper  |
| Avro conversion function | runtime · function   | `to_avro` in Python, `toAvro` in Java, domain type in  | none — verb set not lintable | Verb vocabulary: Pure transform     |
| SSE emitter component    | runtime · type/class | `<Stream>Broadcaster`, holds the `SseEmitter` set      | none — ArchUnit not wired    | Derived from: Java record publisher |

### Notes

- Java record publisher and SSE emitter component: no ADR fixes either name; `ADR-tech-0009` fixes only the bounded pool, heartbeats and drop policy. Both are proposals that follow the mapper row.

## Role: Contract/Transfer

| Entity Kind         | Phase · Form                           | Convention                                                                           | Enforcement                                                  | Source                                 |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------ | -------------------------------------- |
| Avro schema file    | build-time · module-as-unit            | `schemas/<RecordName>.avsc`, record `PascalCase`, fields `snake_case`                | none — regenerate-and-diff step in `CONVENTIONS.md`, no code | Ecosystem: Avro community casing       |
| Pydantic model      | runtime · type/class                   | `PascalCase` noun; a payload from outside is `<Shape>Payload`                        | none — ruff installed, no config selects `N801`              | Ecosystem: PEP 8                       |
| OpenAPI document    | build-time · module-as-unit            | `contracts/openapi.yaml`, one per HTTP surface                                       | none — no OpenAPI linter installed                           | Ecosystem: OpenAPI file naming         |
| Push message schema | build-time · module-as-unit            | `contracts/<message>.schema.json`, `kebab-case` stem                                 | none — no JSON Schema check wired                            | Derived from: Avro schema file         |
| dbt model           | build-time · module-as-unit            | `models/<layer>/stg_<source>__<entity>.sql`; `int_`, `fct_`, `dim_` for later layers | none — sqlfluff not installed                                | Ecosystem: dbt Labs style guide        |
| Kafka topic name    | deploy/migration-time · constant/value | `<namespace>.<noun>[.<window>].v<N>`, lowercase                                      | none — CI check named in `CONVENTIONS.md`, no code           | Spec: ADR-tech-0001 and CONVENTIONS    |
| Drill topic name    | deploy/migration-time · constant/value | the Live name with a `drill.` prefix                                                 | none — no check wired                                        | Derived from: Kafka topic name         |
| Schema subject      | deploy/migration-time · constant/value | `<topic>-value`                                                                      | none — compatibility CI step, no code                        | Framework: Confluent TopicNameStrategy |
| Metric name         | runtime · constant/value               | see Notes: a counter reads `rejected_total` as exported                              | none — no Prometheus naming lint wired                       | Ecosystem: Prometheus naming practices |

### Notes

- Kafka topic name: `hfp.vehicle-position.v1` and `hfp.dlq.v1` are in the ingested documents. The older spec `docs/architecture/hsl-event-platform.md`, which is not ingested, also names `hfp.stop-event.v1`, `hfp.alert.v1` (alerts are out of scope) and `hfp.route-metrics.1m.v1`; the `.<window>` segment is there for the last. The `gtfs.*` names are open (`PROJECT.md` lists them as OPEN).
- Schema subject: the name rule is the Confluent default; the compatibility mode per subject is an open decision.
- Metric name: in Python the Prometheus client counter takes the exported name `rejected_total`. In Java, Micrometer takes a dotted name such as `rejected` and its Prometheus registry adds `_total`; that behaviour is unverified this run and must be checked before the first Java counter is named.
- dbt model: the double underscore in `stg_<source>__<entity>` is the dbt Labs convention as remembered, not fetched.

## Role: Composition/Wiring

| Entity Kind                | Phase · Form                           | Convention                                                             | Enforcement                      | Source                                       |
| -------------------------- | -------------------------------------- | ---------------------------------------------------------------------- | -------------------------------- | -------------------------------------------- |
| Kafka Streams topology     | runtime · type/class                   | one per service, `<Service>Topology`: `LiveTopology`                   | none — ArchUnit not wired        | Derived from: Kafka Streams processor        |
| Airflow DAG                | runtime · module-as-unit               | `dags/<snake_case>.py`, `dag_id` equal to the file stem                | none — no DAG lint rule wired    | Framework: Airflow DAG authoring             |
| Gradle build file          | build-time · module-as-unit            | `build.gradle.kts` per service; the Kotlin DSL is a proposal           | none — no Gradle wrapper yet     | Ecosystem: Gradle new-build default          |
| Spring configuration class | runtime · type/class                   | `<Concern>Config` in the `config` package: `RateLimitConfig`           | none — ArchUnit not wired        | Ecosystem: Spring guides                     |
| Dockerfile                 | build-time · module-as-unit            | `<service>/Dockerfile`, one per service                                | none — hadolint not installed    | Framework: Docker default file name          |
| Kustomize directory        | deploy/migration-time · module-as-unit | `deploy/base/<service>/` and `deploy/overlays/<environment>/`          | none — kubeconform not installed | Framework: Kustomize base and overlay layout |
| Kubernetes resource name   | deploy/migration-time · constant/value | the service name in `kebab-case`: `hfp-feed-ingest`                    | none — kubeconform not installed | Framework: Kubernetes object names           |
| CI workflow file           | build-time · module-as-unit            | `.github/workflows/<purpose>.yml`, `kebab-case`                        | none — actionlint not installed  | Ecosystem: GitHub Actions docs               |
| Environment variable       | runtime · constant/value               | `UPPER_SNAKE_CASE`, no service prefix; read only in the settings model | none — no check wired            | Ecosystem: Twelve-Factor config              |
| Configuration property key | runtime · constant/value               | Spring `kebab-case` keys under one `platform.` prefix                  | none — no check wired            | Framework: Spring Boot relaxed binding       |

### Notes

- Airflow DAG: only `gtfs_refresh` is named in an ingested ADR (`ADR-tech-0015`). `path_reconciliation` and `dbt_build` appear in the prototype document and `lake_maintenance` only in the older spec; no DAG id is fixed yet.
- Spring configuration class: the suffix is `Config`, not `Configuration`, so one suffix covers every such class. No existing class forces the choice.
- Environment variable: reading only in the settings model is `CONVENTIONS.md` (Totality: Python); the no-prefix choice and the `platform.` prefix are proposals.

## Role: Verification/Support

| Entity Kind                | Phase · Form                   | Convention                                                      | Enforcement                                         | Source                                   |
| -------------------------- | ------------------------------ | --------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------- |
| Java unit or topology test | dev/test-time · type/class     | `<Unit>Test` under `src/test/java`, the unit's own package      | none — Gradle not installed                         | Ecosystem: Gradle source sets, JUnit 5   |
| Java integration test      | dev/test-time · type/class     | `<Subject>IT`, Testcontainers inside                            | none — Gradle has no suffix rule                    | Derived from: Java unit or topology test |
| Python test file           | dev/test-time · module-as-unit | `test_<module>.py` in a `tests/` folder in the module's package | none — pytest finds it, no rule checks placement    | Framework: pytest discovery              |
| Test case name             | dev/test-time · function       | Python `test_<behavior>_<outcome>`; Java `<behavior>_<outcome>` | none — no naming rule wired                         | Ecosystem: pytest and JUnit practice     |
| Behaviour spec             | dev/test-time · module-as-unit | `docs/spec/<component>.qnt`, `kebab-case` stem of the component | none — checked by hand at step 7                    | Spec: the two existing specs             |
| End-to-end test            | dev/test-time · module-as-unit | `tests/e2e/<path>`, driven by Playwright or Testcontainers      | none — no suite yet                                 | Spec: DEFAULTS C-026, C-028              |
| Test map                   | dev/test-time · module-as-unit | `test-map.json` at a service root, module to tier               | none — CI script named in `CONVENTIONS.md`, no code | Spec: CONVENTIONS, Testing: traceability |
| Script                     | dev/test-time · module-as-unit | `scripts/<verb>_<noun>.py`: `sample_hfp.py`                     | none — ruff installed, no config selects `N999`     | Ecosystem: PEP 8                         |

### Notes

- Python test file: nested placement is rushmore's greenfield default (its ADR 0017); Java keeps the Gradle `src/test/java` mirror, which is that ecosystem's own split layout and wins as reflect.
- End-to-end test: the file extension is open until the frontend language is chosen.

## Role: Utility/Primitive

| Entity Kind              | Phase · Form             | Convention                                                                           | Enforcement                                     | Source           |
| ------------------------ | ------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------- | ---------------- |
| Python module (any Role) | runtime · module-as-unit | `snake_case.py` named for one concept; never `utils`, `helpers`, `common`, `misc`    | none — ruff installed, no config selects `N999` | Ecosystem: PEP 8 |
| Constants module         | runtime · module-as-unit | Python `constants.py`; Java a `final` class named for its concern, never `Constants` | none — review-only (`EP-10`)                    | Spec: EP-10      |
| Private helper           | runtime · function       | Python `_leading_underscore`, Java `private`; beside its one caller                  | none — `N802` checks case, not the underscore   | Ecosystem: PEP 8 |

### Notes

- Python module (any Role): the rule holds for every Python module whatever its Role; it sits here because the banned names are the helper-drawer names. The ruff catalog was searched for module and file name rules: `N999` checks case, `A005` stdlib shadowing, and none bans `utils`. The ban is review-only (`EP-12`).
- Constants module: a constant used by one file and not tunable stays beside it (`EP-10`).

## Identifier families

| Family                                       | Convention or reason                                                                                                                                            | Enforcement                                             | Source                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------- |
| Record key                                   | `<operator_id>/<vehicle_number>`, example `0055/01216`                                                                                                          | none — producer test named in `CONVENTIONS.md`, no code | Spec: HSL HFP documentation               |
| Fields and columns                           | `snake_case`; a reference is `<entity>_id`: `route_id`, `operator_id`                                                                                           | none — Avro and dbt checks not wired                    | Derived from: Avro schema file            |
| HTTP routes                                  | read endpoints: lowercase `kebab-case` plural nouns under `/api/v1/`; action endpoints and the SSE stream are named for the action; none is named in any source | none — contract lint not wired                          | Ecosystem: REST resource naming           |
| CLI flags                                    | long `--kebab-case`, short single letter: `--per-type`, `-s`                                                                                                    | none — no CLI lint                                      | Ecosystem: GNU long options               |
| Persisted tables                             | `snake_case`, dbt prefixes as in the dbt model row                                                                                                              | none — sqlfluff not installed                           | Ecosystem: dbt Labs style guide           |
| Object-store paths                           | one folder per feed version for the timetable (`ADR-tech-0015`); other names open                                                                               | none — no check wired                                   | Spec: ADR-tech-0015                       |
| Status and error codes                       | enum member names are the `CONTEXT.md` outcome and Flagged reason words                                                                                         | none — review-only                                      | Derived from: Java message outcome        |
| Test names                                   | see the test case name row                                                                                                                                      | none — no naming rule wired                             | Derived from: Test case name              |
| Private helpers                              | see the private helper row                                                                                                                                      | none — `N802` checks case, not the underscore           | Ecosystem: PEP 8                          |
| CLI subcommands, exit codes, correlation ids | not applicable: `sample_hfp.py` is the only CLI, has flags and no subcommands, and no source names a correlation id                                             | none                                                    | Reason: no such identifier in the sources |

## Function kinds by verb category

Rows show the Python form; a Java method uses the same verb in `camelCase` (`fetchTimetable`, Google Java Style 5.2.3).

| Category                                  | Verb and name shape                                                                            | Role · Form             | Source                    |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------- | ------------------------- |
| Retrieval, remote/IO                      | `fetch_<noun>`: `fetch_timetable`                                                              | Boundary-In · function  | Verb vocabulary           |
| Retrieval, local/sync                     | `get_<noun>`; a Java record uses the component name without `get`                              | Application · function  | Verb vocabulary           |
| Existence/state                           | `is_`, `has_`: `is_on_time`, `has_trip`                                                        | Domain · function       | Verb vocabulary           |
| Construction/creation                     | `create_<noun>`; `build_record_key` for the key; `build_` only where a builder exists          | Composition · function  | Verb vocabulary           |
| Validation/assertion                      | `validate_<shape>` raising a named outcome                                                     | Boundary-In · function  | Verb vocabulary           |
| Verify                                    | not applicable: no validate-and-return operation in the sources; `validate_` covers validation | none                    | Reason: no such operation |
| Resolve                                   | `resolve_<noun>`: `resolve_trip` from `oday` and `start`                                       | Application · function  | Verb vocabulary           |
| Pure transform: wire to project           | `parse_<shape>`, `normalize_<field>`                                                           | Boundary-In · function  | Spec: CONVENTIONS         |
| Pure transform: project to wire           | `to_avro`, `to_json`                                                                           | Boundary-Out · function | Verb vocabulary           |
| Pure transform: Avro to domain            | `<Shape>Mapper.toDomain`, domain types only                                                    | Boundary-In · function  | Verb vocabulary           |
| Pure transform: schema version to version | not applicable until a second schema version exists; then `upcast_<record>`                    | none                    | Reason: one version today |
| Side-effect command                       | `publish_<noun>`, `record_<noun>`                                                              | Boundary-Out · function | Spec: flow spine          |
| Bootstrap/initialization                  | `init_<noun>` at service start                                                                 | Composition · function  | Verb vocabulary           |
| Removal, local/sync                       | not applicable: Release 1 removes nothing locally                                              | none                    | Reason: no such operation |
| Removal, persisted/remote                 | not applicable until history upkeep (C-044)                                                    | none                    | Reason: DEFERRED C-044    |
| Update, persisted/remote                  | not applicable until the marts load (Release 2)                                                | none                    | Reason: phase 7           |
| Local mutation                            | not applicable: stream state is held by Kafka Streams stores                                   | none                    | Reason: ADR-tech-0003     |

### Notes

- Pure transform, wire to project: `normalize` flips the sign of `dl`, takes `dir` minus 1 and keeps instants in UTC, per `ADR-domain-0003`; no later stage converts again.
- Existence/state: `Late` in `CONTEXT.md` is a message outcome, not a Delay measure, so no Delay predicate is named for it; the Delay predicate is `is_on_time`.
- A GTFS row converts through `parse_<shape>` and a row model (`CONVENTIONS.md`, Totality: Python).

## Not covered, with reasons

| Entity kind                                        | Reason                                                          | Reopens when                                                      |
| -------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| Console components, hooks and component tests      | the frontend language, TypeScript or JavaScript, is not decided | the language is chosen (`DEFERRED.md` and `PROJECT.md` open item) |
| `drill-processor` code                             | its language is not decided in any ADR                          | the first phase that writes it                                    |
| `history-processor`, `marts-processor`, DAG bodies | Release 2, gated                                                | Release 1 passes its acceptance test                              |

## Glossary collision check

`CONTEXT.md` exists and was read. Each pair it keeps apart gets an answer in its own vocabulary. The raw wire names appear only as pydantic aliases at the parsing boundary; the model fields carry the spelled-out names below.

| Pair                              | Conflict                                                    | Answered by                                                                                                      |
| --------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Operator and Operating contractor | topic `operator_id` (owner) against payload `oper` (runner) | fields `operator_id` for the owner and `operating_contractor_id` for the payload `oper`; `oper` only as an alias |
| Staleness and Vehicle age         | whole Feed against one Vehicle                              | `staleness_seconds` for the Feed, `vehicle_age_seconds` for a Vehicle; bare `age` and `lag` never used           |
| Trip and Journey                  | scheduled run against what happened                         | types `Trip` and `Journey`; a function taking both says which in its name                                        |
| Direction                         | wire `dir` is 1 or 2, normalized is 0 or 1                  | field `direction` holds 0 or 1; the unnormalized value is `raw_direction`, `dir` only as an alias                |
| Delay                             | wire `dl` is negative when late                             | field `delay_seconds` is positive-is-late; the unnormalized value is `raw_delay_seconds`, `dl` only as an alias  |
| Arrival                           | Arrival report against Ingest time                          | the report is `Arrival`; Ingest time is `ingest_time`, never `arrival_time`                                      |

### Notes

- Each answer reuses the `CONTEXT.md` term and its `_Avoid_` list. `operating_contractor_id`, `raw_direction` and `raw_delay_seconds` are proposed spellings, not in any source, and need confirming.
