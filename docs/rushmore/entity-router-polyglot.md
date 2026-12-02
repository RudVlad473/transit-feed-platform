<!-- markdownlint-disable MD013 MD024 -->
<!-- The repository has no markdownlint config. The default 80-column MD013 fails every row, and MD024 fails the repeated "Notes" headings, one per Role. -->

# Entity Router: HSL transit event platform

Frameworks: Java (version not fixed; ADR-tech-0009 says a Java 17 baseline with Java 25 supported), Spring Boot 4.2.0, Kafka Streams 4.3.2, Python (uv, pydantic, PySpark 4.1.3, dbt-duckdb 1.11.1), Airflow 3.4.0, Avro with Confluent Schema Registry, React with react-map-gl 8.1.3 (TypeScript, `strict`), Kustomize, Strimzi 1.3.1 · generated 2026-11-25 · updated 2026-11-27 after phase 1, the first phase with code: the Enforcement column now names what is wired and run.

A single file for a polyglot project: the cache stamp is the framework list above, and a changed pin in `docs/adr/tech/` is the trigger to regenerate. Source tiers cite each ecosystem's own convention. The citations were written from knowledge and the project's own documents, not fetched; each cell naming one is a claim to check before the row is relied on. A Source of `Spec:` means a project document fixes the shape. An Enforcement cell that names a check names one that was run on 2026-11-27 and read; `none` is followed by why.

## Role: Domain

| Entity Kind            | Phase · Form         | Convention                                                                            | Enforcement                                                                                  | Source                             |
| ---------------------- | -------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------- |
| Java domain type       | runtime · type/class | `PascalCase` noun from `CONTEXT.md`: `Vehicle`, `Journey`, `Trip`                     | none — Checkstyle `TypeName` not wired                                                       | Ecosystem: Google Java Style 5.2.2 |
| Java message outcome   | runtime · type/class | sealed interface `MessageOutcome`, one record per outcome (see Notes)                 | none — the compiler checks matching, not naming                                              | Spec: CONVENTIONS Totality: Java   |
| Python domain type     | runtime · type/class | `PascalCase` noun from `CONTEXT.md`; a closed set is a `StrEnum` named for the set    | ruff `N801` (family `N` selected in the root `pyproject.toml`; gate step `ruff`)             | Ecosystem: PEP 8                   |
| Python message outcome | runtime · type/class | `StrEnum` `Outcome`, members `UPPER_SNAKE_CASE` of the `CONTEXT.md` words: `REJECTED` | none — `assert_never` in `accept.py` makes matching total under `mypy`; naming is not linted | Ecosystem: PEP 8                   |
| Python types module    | runtime · module-as-unit | the package-root `models.py`: the records, enums and errors more than one module shares; no I/O, and no project import except another models module | none — review-only                                      | Spec: Python layout reference      |

### Notes

- Java message outcome: `docs/stack/CONVENTIONS.md` fixes three arms, `Accepted`, `Duplicate`, `Late`. `Rejected`, `Flagged` and `Ignored` are outcomes in `CONTEXT.md` that the log and counters carry; the row follows `docs/stack/CONVENTIONS.md` and gains arms when the processor is written.
- Glossary collision (see the check at the end): a type never takes a term from an `_Avoid_` line of `CONTEXT.md`.

## Role: Application/Orchestration

| Entity Kind             | Phase · Form         | Convention                                                                                                          | Enforcement                                                     | Source                                   |
| ----------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| Kafka Streams processor | runtime · type/class | `<Stage>Processor`, stage in PascalCase: `MatchTripProcessor`                                                       | none — no processor exists, no suffix rule found                | Framework: Kafka Streams Processor API   |
| Spring service          | runtime · type/class | `<Noun>Service`, a `@Service` bean in the `service` package                                                         | none — ArchUnit is wired, no rule names this kind               | Ecosystem: Spring application layout     |
| Python pipeline stage   | runtime · function   | the stage verb in `snake_case`: `accept`, `record`                                                                  | none — verb set not lintable                                    | Spec: HIGH-LEVEL-ARCHITECTURE flow spine |
| React component         | runtime · function   | `PascalCase.tsx`, one exported function component per file, in a folder named for its feature: `map/VehicleMap.tsx` | none — no frontend linter is chosen; `tsc` does not check names | Ecosystem: React component naming        |
| React hook              | runtime · function   | `use<Noun>.ts`, named for what it returns: `useVehicleStream`                                                       | none — no frontend linter is chosen                             | Framework: React rules of hooks          |

### Notes

- Kafka Streams processor: the stage names are those of `HIGH-LEVEL-ARCHITECTURE.md` (accept, normalize, record, load-timetable, match-trip, clean, aggregate, publish-live, serve-live). Only `accept` and `normalize` belong to `hfp-feed-ingest`; the rest run in `live-processor`.
- Python pipeline stage: `normalize` is a conversion and has its own Boundary-In row.
- React component and hook: the folders `map/`, `table/`, `stream/` and `config/` under `services/console-client/src/` are the existing layout. ESLint with typed rules is the likely tool (`tooling-proposals.md`).

## Role: Boundary-In

| Entity Kind               | Phase · Form             | Convention                                                                      | Enforcement                                                                                                    | Source                                   |
| ------------------------- | ------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Java boundary mapper      | runtime · type/class     | `<Shape>Mapper`, the only user of `GenericRecord`: `VehiclePositionMapper`      | ArchUnit `ArchitectureTest.genericRecord_usedOutsideVehiclePositionMapper_failsTheBuild` (gate `gradle-check`) | Spec: CONVENTIONS Totality: Java         |
| Java database row mapper  | runtime · type/class     | `<Shape>RowMapper` implementing Spring's `RowMapper`, JDBC rows to domain types | none — ArchUnit is wired, no rule names this kind                                                              | Framework: Spring JDBC `RowMapper`       |
| REST controller           | runtime · type/class     | `<Resource>Controller` in the `web` package                                     | ArchUnit `ArchitectureTest.controllerAndFilter_withWrongSuffix_failsTheBuild` (gate `gradle-check`)            | Ecosystem: Spring MVC layout             |
| Servlet filter            | runtime · type/class     | `<Purpose>Filter` extending `OncePerRequestFilter`: `SecurityHeadersFilter`     | the same ArchUnit rule as the REST controller                                                                  | Framework: Spring Web                    |
| Python parsing module     | runtime · module-as-unit | `parsing/<snake_case>.py`, one parse function per payload shape                 | `mypy --strict` with `disallow_any_expr` on `parsing.*` (gate step `mypy`)                                     | Spec: CONVENTIONS Totality: Python       |
| Python parse function     | runtime · function       | `parse_<shape>`, raw bytes or text in, the pydantic model out                   | none — verb set not lintable                                                                                   | Verb vocabulary: Pure transform          |
| Python normalize function | runtime · function       | `normalize` plus the field when one: `normalize_delay`                          | none — `test_normalize.py` pins the conversions, the name is not checked                                       | Spec: CONVENTIONS, Event log and schemas |

### Notes

- Servlet filter: the Bucket4j filter is `ADR-tech-0016`'s "own servlet filter"; it handles incoming requests, so it is Boundary-In by the perspective rule. `SecurityHeadersFilter` is the filter that exists; `RateLimitFilter` is Phase 3.
- Python normalize function: `normalize` is a verb the spec fixes and the Verb table lacks (Pure transform lists `to*`, `parse*`, `format*`, `extract*`). A Java method keeps the same verb in `camelCase`.
- Java boundary mapper: its method is `toDomain`, from the Pure transform prefix `to*`.

## Role: Boundary-Out

| Entity Kind              | Phase · Form         | Convention                                             | Enforcement                                       | Source                              |
| ------------------------ | -------------------- | ------------------------------------------------------ | ------------------------------------------------- | ----------------------------------- |
| Java record publisher    | runtime · type/class | `<Noun>Publisher`, the only class calling the producer | none — ArchUnit is wired, no rule names this kind | Derived from: Java boundary mapper  |
| Avro conversion function | runtime · function   | `to_avro` in Python, `toAvro` in Java, domain type in  | none — verb set not lintable                      | Verb vocabulary: Pure transform     |
| Python adapter module    | runtime · module-as-unit | `adapters/<snake_case>.py` named for what it talks to (`event_log.py`, `mqtt_feed.py`), the only code importing that system's client library; only the entry point imports `adapters/` | none — review-only | Spec: Python layout reference |
| SSE emitter component    | runtime · type/class | `<Stream>Broadcaster`, holds the `SseEmitter` set      | none — ArchUnit is wired, no rule names this kind | Derived from: Java record publisher |

### Notes

- Java record publisher and SSE emitter component: no ADR fixes either name; `ADR-tech-0009` fixes only the bounded pool, heartbeats and drop policy. Both are proposals that follow the mapper row; `VehicleStreamBroadcaster` follows the second.

## Role: Contract/Transfer

| Entity Kind             | Phase · Form                           | Convention                                                                                                                | Enforcement                                                                                                                   | Source                                 |
| ----------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Avro schema file        | build-time · module-as-unit            | `schemas/<RecordName>.avsc`, record `PascalCase`, fields `snake_case`                                                     | `scripts/checks/check_schema_regen.fish` regenerates Java and Python and diffs (gate `--full`); names are not linted          | Ecosystem: Avro community casing       |
| Pydantic model          | runtime · type/class                   | `PascalCase` noun; a payload from outside is `<Shape>Payload`                                                             | ruff `N801` (gate step `ruff`)                                                                                                | Ecosystem: PEP 8                       |
| OpenAPI document        | build-time · module-as-unit            | `contracts/openapi.yaml`, one per HTTP surface                                                                            | none — no OpenAPI document exists and no linter is installed                                                                  | Ecosystem: OpenAPI file naming         |
| Push message schema     | build-time · module-as-unit            | `contracts/<message>.schema.json`, `kebab-case` stem                                                                      | console-server's `PushContract` test validates each pushed message against it; the stem is not checked                        | Derived from: Avro schema file         |
| TypeScript message type | build-time · module-as-unit            | `services/console-client/src/contracts/<message>.d.ts`, generated from the push message schema by `json2ts`, never edited | `check_schema_regen.fish` regenerates it and diffs (gate `--full`)                                                            | Derived from: Push message schema      |
| Event log contract      | build-time · module-as-unit            | `contracts/event-log.json`, one file recording each topic's partitions, retention and the producer's partitioner          | `scripts/checks/check_event_log_registry.py` against the rendered overlay (gate `event-log-registry`)                         | Spec: REQUIREMENTS EVT-03              |
| dbt model               | build-time · module-as-unit            | `models/<layer>/stg_<source>__<entity>.sql`; `int_`, `fct_`, `dim_` for later layers                                      | none — sqlfluff not installed                                                                                                 | Ecosystem: dbt Labs style guide        |
| Kafka topic name        | deploy/migration-time · constant/value | `<namespace>.<noun>[.<window>].v<N>`, lowercase                                                                           | the name pattern in `check_event_log_registry.py` (gate `event-log-registry`)                                                 | Spec: ADR-tech-0001 and CONVENTIONS    |
| Drill topic name        | deploy/migration-time · constant/value | the Live name with a `drill.` prefix                                                                                      | the same pattern, which allows the prefix                                                                                     | Derived from: Kafka topic name         |
| Schema subject          | deploy/migration-time · constant/value | `<topic>-value`                                                                                                           | `scripts/cluster/manage_schema_registry.py register-all` and `check-compat`, run by the cluster start and the end-to-end test | Framework: Confluent TopicNameStrategy |
| Metric name             | runtime · constant/value               | see Notes: a counter reads `rejected_total` as exported                                                                   | none — no Prometheus naming lint wired                                                                                        | Ecosystem: Prometheus naming practices |

### Notes

- Kafka topic name: `hfp.vehicle-position.v1` and `hfp.dlq.v1` are in the ingested documents. The older spec `docs/architecture/hsl-event-platform.md`, which is not ingested, also names `hfp.stop-event.v1`, `hfp.alert.v1` (alerts are out of scope) and `hfp.route-metrics.1m.v1`; the `.<window>` segment is there for the last. The `gtfs.*` names are open (`PROJECT.md` lists them as OPEN).
- Schema subject: the name rule is the Confluent default; the compatibility mode per subject is recorded in `contracts/event-log.json`.
- Metric name: in Python the Prometheus client counter takes the exported name `rejected_total`. In Java, Micrometer takes a dotted name and its Prometheus registry exports it with dots as underscores and `_total` added to a counter: the counter registered as `stage.age.clamped` is exported as `stage_age_clamped_total`, pinned by `StageAgeObserverTest`; a timer such as `stage.age` is exported as `stage_age_seconds`.
- dbt model: the double underscore in `stg_<source>__<entity>` is the dbt Labs convention as remembered, not fetched.
- TypeScript message type: the type is generated and nothing validates a message against it in the browser; the page parses the pushed text and relies on the type, and console-server is the validating party.

## Role: Composition/Wiring

| Entity Kind                | Phase · Form                           | Convention                                                                                                                                   | Enforcement                                                                                                     | Source                                       |
| -------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Kafka Streams topology     | runtime · type/class                   | one per service, `<Service>Topology`: `LiveTopology`                                                                                         | none — no topology exists; ArchUnit is wired, no rule names this kind                                           | Derived from: Kafka Streams processor        |
| Airflow DAG                | runtime · module-as-unit               | `dags/<snake_case>.py`, `dag_id` equal to the file stem                                                                                      | none — no DAG lint rule wired                                                                                   | Framework: Airflow DAG authoring             |
| Gradle build file          | build-time · module-as-unit            | `build.gradle.kts` per Gradle project; the Kotlin DSL is a proposal                                                                          | none — the wrapper exists, the file name is not checked                                                         | Ecosystem: Gradle new-build default          |
| Spring configuration class | runtime · type/class                   | `<Concern>Config` in the `config` package: `BroadcastConfig`                                                                                 | none — ArchUnit is wired, no rule names this kind                                                               | Ecosystem: Spring guides                     |
| Dockerfile                 | build-time · module-as-unit            | `<service>/Dockerfile`, one per service                                                                                                      | hadolint (gate step `hadolint`)                                                                                 | Framework: Docker default file name          |
| pnpm settings file         | build-time · module-as-unit            | `services/console-client/pnpm-workspace.yaml`, the only file pnpm 11 reads settings from; exact-version `overrides`                          | OSV-Scanner and `trivy fs` over the lockfile; the image build's `pnpm install --frozen-lockfile`                | Framework: pnpm settings                     |
| Kustomize directory        | deploy/migration-time · module-as-unit | `deploy/base/<service>/`, `deploy/overlays/<environment>/` (`local-operators`, `local`, `local-services`) and `deploy/components/<concern>/` | `kubeconform` and `check_workload_spec.py` over each rendered overlay (gate steps `workload-*`)                 | Framework: Kustomize base and overlay layout |
| Kafka topic manifest       | deploy/migration-time · module-as-unit | `deploy/base/kafka/topics.yaml`, one `KafkaTopic` per topic, `metadata.name` the topic name                                                  | `check_event_log_registry.py` compares it with `contracts/event-log.json` (gate `event-log-registry`)           | Framework: Strimzi `KafkaTopic`              |
| Kubernetes resource name   | deploy/migration-time · constant/value | the service name in `kebab-case`: `hfp-feed-ingest`                                                                                          | none — `kubeconform` checks schema validity, not names                                                          | Framework: Kubernetes object names           |
| Tool pin file              | build-time · module-as-unit            | `mise.toml` at the root, one `name = "x.y.z"` line per command line tool, exact versions                                                     | none — review-only; `check_python_pins.py` covers Python pins only                                              | Framework: mise configuration                |
| Git hook                   | build-time · module-as-unit            | `.githooks/<hook>`, a fish script that runs `scripts/checks/gate.fish`; enabled by `git config core.hooksPath .githooks`                     | none — a checkout without that setting runs no hook, and this one did not during phase 1                        | Framework: git hooks                         |
| CI workflow file           | build-time · module-as-unit            | `.github/workflows/<purpose>.yml`, `kebab-case`; each calls a mode of the gate                                                               | actionlint checks syntax, not names (gate step `actionlint`); the workflows have not been seen to run on GitHub | Ecosystem: GitHub Actions docs               |
| Environment variable       | runtime · constant/value               | `UPPER_SNAKE_CASE`, no service prefix; read only in the settings model                                                                       | none — no check wired                                                                                           | Ecosystem: Twelve-Factor config              |
| Configuration property key | runtime · constant/value               | Spring `kebab-case` keys under one `platform.` prefix                                                                                        | none — no check wired                                                                                           | Framework: Spring Boot relaxed binding       |

### Notes

- Airflow DAG: only `gtfs_refresh` is named in an ingested ADR (`ADR-tech-0015`). `path_reconciliation` and `dbt_build` appear in the prototype document and `lake_maintenance` only in the older spec; no DAG id is fixed yet.
- Spring configuration class: the suffix is `Config`, not `Configuration`, so one suffix covers every such class. No existing class forces the choice.
- Environment variable: reading only in the settings model is `docs/stack/CONVENTIONS.md` (Totality: Python); the no-prefix choice and the `platform.` prefix are proposals.
- Kustomize directory: `deploy/components/hardened-workload/` is applied by every overlay (Constitution Section 4); the gate's `trivy config` step fails a workload that lacks it.

## Role: Verification/Support

| Entity Kind                | Phase · Form                   | Convention                                                                                                                                                           | Enforcement                                                                                                 | Source                                   |
| -------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Java unit or topology test | dev/test-time · type/class     | `<Unit>Test` under `src/test/java`, the unit's own package                                                                                                           | `./gradlew :console-server:check` (gate step `gradle-check`); `junit-platform.properties` sets random order | Ecosystem: Gradle source sets, JUnit 5   |
| Java integration test      | dev/test-time · type/class     | `<Subject>IT`, Testcontainers inside                                                                                                                                 | none — Gradle has no suffix rule, and no `*IT` file exists yet                                              | Derived from: Java unit or topology test |
| Python test file           | dev/test-time · module-as-unit | `test_<module>.py` in a `tests/` folder in the module's package                                                                                                      | pytest with `pytest-randomly` (gate step `pytest-hfp-feed-ingest`); placement is not checked                | Framework: pytest discovery              |
| Console test file          | dev/test-time · module-as-unit | `<Unit>.test.ts` or `<Unit>.test.tsx` beside the unit, run by Vitest                                                                                                 | `pnpm --dir services/console-client run test` (gate step `vitest`; random order); placement is not checked  | Framework: Vitest file discovery         |
| Test case name             | dev/test-time · function       | Python `test_<behavior>_<outcome>`; Java `<behavior>_<outcome>`                                                                                                      | none — no naming rule wired                                                                                 | Ecosystem: pytest and JUnit practice     |
| End-to-end test            | dev/test-time · module-as-unit | `tests/e2e/`, the Gradle project `:tests:e2e`, Testcontainers; one class per stack                                                                                   | `./gradlew :tests:e2e:test` (gate `--e2e`)                                                                  | Spec: DEFAULTS C-026, C-028              |
| Browser end-to-end test    | dev/test-time · module-as-unit | `tests/browser/<what>.spec.ts`, Playwright against the one-command cluster; every test title carries `@live`                                                         | none — it needs the cluster and the live feed, so the gate does not run it, by design                       | Spec: DEFAULTS C-026                     |
| Check script               | dev/test-time · module-as-unit | `scripts/checks/check_<what>.py` or `.fish`, exit 0 clean, 1 on a violation, 2 when it found nothing to check, tested in `scripts/checks/tests/test_check_<what>.py` | `pytest scripts/checks/tests` (gate step `pytest-checks`, `--full`)                                         | Spec: DEFAULTS C-039                     |
| Script                     | dev/test-time · module-as-unit | `scripts/<group>/<verb>_<noun>.py`: `feed/sample_hfp.py`                                                                                                             | ruff `N999` (gate step `ruff`)                                                                              | Ecosystem: PEP 8                         |
| Fish script                | dev/test-time · module-as-unit | `scripts/<group>/<verb>_<noun>.fish` with `#!/usr/bin/env fish`; no `set -e`, so each step ends `or exit 1`                                                          | none — `fish -n` is not wired                                                                               | Ecosystem: fish shell                    |

### Notes

- Python test file: nested placement is rushmore's greenfield default (its ADR 0017); Java keeps the Gradle `src/test/java` mirror, which is that ecosystem's own split layout and wins as reflect.
- End-to-end test and browser end-to-end test: they are two projects on purpose. `tests/e2e` is a Gradle project, and a Node project does not live inside it; the Playwright project is its sibling `tests/browser`.
- Check script: `scripts/checks/gate.fish` is the one command that runs them (Constitution Section 5).

## Role: Utility/Primitive

| Entity Kind              | Phase · Form             | Convention                                                                           | Enforcement                                                    | Source           |
| ------------------------ | ------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ---------------- |
| Python module (any Role) | runtime · module-as-unit | `snake_case.py` named for one concept; never `utils`, `helpers`, `common`, `misc`    | ruff `N999` checks case; the name ban is review-only (`EP-12`) | Ecosystem: PEP 8 |
| Constants module         | runtime · module-as-unit | Python: a tunable in the service's `settings.py`, a vocabulary a `StrEnum` in `models.py`, a private detail in its module; Java a `final` class named for its concern, never `Constants` | none — review-only (`EP-10`) | Spec: EP-10, Python layout reference |
| Private helper           | runtime · function       | Python `_leading_underscore`, Java `private`; beside its one caller                  | none — `N802` checks case, not the underscore                  | Ecosystem: PEP 8 |
| TypeScript constant object | runtime · module-as-unit | an `UPPER_SNAKE_CASE` `as const` object (enum or constant group), one per file, the file `kebab-case.ts` named for it: `pages/live-vehicles/config/trail-style.ts` | ESLint `no-restricted-syntax` for a second object and `check-file` for the file name's case (gate step `eslint`; run on 2026-12-02, the first seen red); no check ties the file's name to the object's | Spec: X-05       |

### Notes

- Python module (any Role): the rule holds for every Python module whatever its Role; it sits here because the banned names are the helper-drawer names. The ruff catalog was searched for module and file name rules: `N999` checks case, `A005` stdlib shadowing, and none bans `utils`. The ban is review-only (`EP-12`).
- Constants module: a constant used by one file and not tunable stays beside it (`EP-10`).

## Identifier families

| Family                         | Convention or reason                                                                                                                                                        | Enforcement                                                                                | Source                                    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Record key                     | `<operator_id>/<vehicle_number>`, example `0055/01216`                                                                                                                      | `test_record_key_joins_operator_id_and_vehicle_number_with_a_slash` in `test_record.py`    | Spec: HSL HFP documentation               |
| Fields and columns             | `snake_case`; a reference is `<entity>_id`: `route_id`, `operator_id`                                                                                                       | none — the regeneration diff holds generated names, not the source schemas'; dbt not wired | Derived from: Avro schema file            |
| HTTP routes                    | read endpoints: lowercase `kebab-case` plural nouns under `/api/v1/`; action endpoints and the SSE stream are named for the action: `/api/v1/vehicle-positions/stream`      | none — contract lint not wired                                                             | Ecosystem: REST resource naming           |
| CLI flags                      | long `--kebab-case`, short single letter: `--per-type`, `-s`                                                                                                                | none — no CLI lint                                                                         | Ecosystem: GNU long options               |
| CLI subcommands and exit codes | subcommands are `kebab-case` verbs (`register-all`, `check-compat` in `manage_schema_registry.py`); a check script exits 0 clean, 1 on a violation, 2 when it found nothing | none — review-only                                                                         | Spec: DEFAULTS C-039                      |
| Persisted tables               | `snake_case`, dbt prefixes as in the dbt model row                                                                                                                          | none — sqlfluff not installed                                                              | Ecosystem: dbt Labs style guide           |
| Object-store paths             | one folder per feed version for the timetable (`ADR-tech-0015`); other names open                                                                                           | none — no check wired                                                                      | Spec: ADR-tech-0015                       |
| Status and error codes         | enum member names are the `CONTEXT.md` outcome and Flagged reason words                                                                                                     | none — review-only                                                                         | Derived from: Java message outcome        |
| Test names                     | see the test case name row                                                                                                                                                  | none — no naming rule wired                                                                | Derived from: Test case name              |
| Private helpers                | see the private helper row                                                                                                                                                  | none — `N802` checks case, not the underscore                                              | Ecosystem: PEP 8                          |
| Correlation ids                | not applicable: no source names a correlation id                                                                                                                            | none                                                                                       | Reason: no such identifier in the sources |

## Function kinds by verb category

Rows show the Python form (TypeScript has its own subsection after the table); a Java method uses the same verb in `camelCase` (`fetchTimetable`, Google Java Style 5.2.3).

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

### TypeScript (`console-client`)

A TypeScript function is `camelCase`, verb first, the verb from the table below. A name that starts with a noun (`trailColour`, `metresBetween`) is wrong: it hides which category the function is in. Source for every row: Verb vocabulary, except where a row says otherwise.

| Category                         | Verb and name shape                                                                                     | Examples                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Retrieval, remote/IO             | `fetch<Noun>`, async, never rejects when its result type carries the failure                            | `fetchBasemapStyle`                                                 |
| Retrieval, local/sync            | `get<Noun>`: a lookup or a derivation of one value from its argument                                    | `getTrailColour`, `getBuildingHeight`, `getVehicleKey`              |
| Existence/state                  | `is<State>`, `has<Noun>`                                                                                | `isHidden3d`, `isDebugRequested`                                    |
| Construction/creation            | `create<Noun>`                                                                                          | `createPlayhead`, `createVehicleStore`, `createFrameWindow`         |
| Pure transform                   | `parse<Shape>` for text or unknown in, `format<Shape>` for a value to text                              | `parseBacklog`, `formatMetrics`                                     |
| Removal, local/sync              | `remove<Noun>`, returning the smaller value; never mutating                                             | `removeSilentVehicles`, `removeStyleLayers`                         |
| Computation (derived, see Notes) | `calculate<Noun>`: a number from numbers, no state                                                      | `calculateMedian`, `calculatePercentile`, `calculateDistanceMetres` |
| State transition                 | `apply<Noun>`: old state and an input in, new state out (Derived from `applyReports`, the reducer shape) | `applyReports`                                                      |
| Store selector                   | `select<Noun>`: a read of a store's state (Ecosystem: the selector idiom of state libraries)            | `selectSnapshot`, `selectTrails`                                    |
| Ordering (derived, see Notes)    | `compare<By>`: a sort comparator returning a number                                                     | `compareByKey`, `compareByTimeThenKey`                              |
| Extraction                       | `extract<Noun>`: the valid parts of an unchecked value (Pure transform: `extract*`)                     | `extractTimedPoints`                                                |
| React hook                       | `use<Noun>`, see the React hook row                                                                     | `useVehicleStream`                                                  |

Not applicable here: Update, persisted/remote and Side-effect command (the page writes nothing); Local mutation (state is immutable and moves by `apply<Noun>`).

### Notes

- TypeScript Computation: the Verb table has no category for a number computed from numbers, and `to*`, `parse*`, `format*` and `extract*` do not fit it. `calculate<Noun>` is Derived from the three functions that needed it; the gap in the shared table is reported upstream.
- TypeScript scope: the verb-first rule binds every module-level function, exported or private (decided 2026-12-02 after the Rushmore review found 14 private helpers named `byKey`, `figure`, `radians`). A closure inside a function or a component body is a local and is not bound. React components are `PascalCase` nouns and are not bound.
- TypeScript Ordering: `compare<By>` is Derived from the two comparators that needed it; the Verb table has no category for a sort comparator.
- TypeScript file names: a file is named for its function in `kebab-case` (`fetch-basemap-style.ts`), so renaming the verb renames the file.
- Pure transform, wire to project: `normalize` flips the sign of `dl`, takes `dir` minus 1 and keeps instants in UTC, per `ADR-domain-0003`; no later stage converts again.
- Existence/state: `Late` in `CONTEXT.md` is a message outcome, not a Delay measure, so no Delay predicate is named for it; the Delay predicate is `is_on_time`.
- A GTFS row converts through `parse_<shape>` and a row model (`docs/stack/CONVENTIONS.md`, Totality: Python).

## Not covered, with reasons

| Entity kind                                        | Reason                                 | Reopens when                         |
| -------------------------------------------------- | -------------------------------------- | ------------------------------------ |
| `drill-processor` code                             | its language is not decided in any ADR | the first phase that writes it       |
| `history-processor`, `marts-processor`, DAG bodies | Release 2, gated                       | Release 1 passes its acceptance test |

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
