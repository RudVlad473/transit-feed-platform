<!-- markdownlint-disable MD013 -->
<!-- The repository has no markdownlint config; the default 80-column MD013 fails every prose line and table row of this file. -->

# Constitution

Engineering architecture of the HSL transit event platform: a Python and Java service monorepo on Kafka, run on a local Kubernetes cluster from manifests in the repository. Phase 1 wrote the first code, so Sections 2 to 6 record the mechanism that is wired and each Command was run on 2026-11-27 (Section 1's Command stays `none`: its checks are the Enforcement cells of its tables). The mechanism is the contract; the product is described in `CONTEXT.md` and `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md`.

Constraints (versions, pins, test-rigor and totality rules) are listed with their enforcement in `docs/stack/CONVENTIONS.md`; this file records the mechanism that runs them and is not a second copy of the rules.

## 1. Feature Architecture

**Command:**

```bash
none
```

One directory per service under `services/`, named as the architecture names it: `hfp-feed-ingest` (Python), `live-processor` (Java, Kafka Streams, its own Gradle build), `console-server` (Java, Spring Boot), `console-client` (React, TypeScript with `strict`), `drill-processor` (language not decided), and in Release 2 `history-processor` and `marts-processor` (Python). Shared artifacts sit outside `services/`: `schemas/` (Avro source), `contracts/` (JSON Schema and the event-log record; OpenAPI when a document exists), `deploy/` (Kustomize base, overlays and components), `tests/` (`e2e/`, the Testcontainers project, and `browser/`, the Playwright project), `docs/`, and `scripts/`, grouped by purpose: `checks/` (the repository checks and their tests, run from the root `pyproject.toml`), `generate/`, `feed/` (HFP sampling and load), `cluster/` (the local cluster and image tooling) and `spikes/`.

Layering rule, per service: data from outside the process enters through one boundary class or package, is parsed over its whole shape into the project's own types, and only those types flow inward. `live-processor` and `console-server` use `<Shape>Mapper` as the only user of Avro `GenericRecord`; the Python services use a `parsing` package of pydantic models. A pipeline stage is a processor class in Java and a verb-named function in Python, one per stage of the flow spine. Dependencies point inward: boundary, then stages, then domain types; a domain type never imports a boundary class. `console-client` is laid out in Feature-Sliced Design under `src/`: the layers `app`, `pages`, `entities` and `shared` (`widgets` and `features` when a block is used by a second page), a layer imports only from layers below it, a slice is reached through its `index.ts`, and a block used by one page stays in that page's slice. Steiger holds all of it (gate step `steiger`), and the kebab-case names are held by ESLint. Project-wide numbers, each with the sample it was sized from, live in `project.toml` at the repository root; `vite.config.ts` reads it and the code uses it directly.

Seams, the shared mechanisms new code routes through rather than reimplements:

- Avro schemas are generated for Java and Python from one source file in `schemas/`; a service never hand-writes a record class. The console's message types are generated from each pushed message's schema in `contracts/` (`vehicle-position-event` and `vehicle-backlog-event`); `scripts/checks/check_schema_regen.fish` covers both and fails when any generated file differs from its source.
- The Bucket4j `RateLimitFilter` in `console-server` covers every state-changing endpoint (`ADR-tech-0016`).
- Metrics go through Micrometer in Java and the Prometheus client in Python; logs are structured lines to standard output (`docs/stack/DEFAULTS.md` C-032, C-033).
- Settings are read once, in a settings model per service, never through a bare environment read elsewhere.
- Where a concern has no seam yet (retry and backoff policy, a shared HTTP client for the timetable fetch), none is chosen; the first second use adds one.

Eight per-Role tables follow, then the identifier families, the kinds not yet covered and the glossary pairs. They are the entity kinds of `docs/rushmore/entity-router-polyglot.md`; the Notes and the verb-category walk stay in that file.

### Role: Domain

| Entity Kind            | Phase · Form         | Convention                                                                            | Enforcement                                                                                  | Source                             |
| ---------------------- | -------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------- |
| Java domain type       | runtime · type/class | `PascalCase` noun from `CONTEXT.md`: `Vehicle`, `Journey`, `Trip`                     | none — Checkstyle `TypeName` not wired                                                       | Ecosystem: Google Java Style 5.2.2 |
| Java message outcome   | runtime · type/class | sealed interface `MessageOutcome`, one record per outcome (see Notes)                 | none — the compiler checks matching, not naming                                              | Spec: CONVENTIONS Totality: Java   |
| Python domain type     | runtime · type/class | `PascalCase` noun from `CONTEXT.md`; a closed set is a `StrEnum` named for the set    | ruff `N801` (family `N` selected in the root `pyproject.toml`; gate step `ruff`)             | Ecosystem: PEP 8                   |
| Python message outcome | runtime · type/class | `StrEnum` `Outcome`, members `UPPER_SNAKE_CASE` of the `CONTEXT.md` words: `REJECTED` | none — `assert_never` in `accept.py` makes matching total under `mypy`; naming is not linted | Ecosystem: PEP 8                   |

### Role: Application/Orchestration

| Entity Kind             | Phase · Form         | Convention                                                                                                          | Enforcement                                                     | Source                                   |
| ----------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| Kafka Streams processor | runtime · type/class | `<Stage>Processor`, stage in PascalCase: `MatchTripProcessor`                                                       | none — no processor exists, no suffix rule found                | Framework: Kafka Streams Processor API   |
| Spring service          | runtime · type/class | `<Noun>Service`, a `@Service` bean in the `service` package                                                         | none — ArchUnit is wired, no rule names this kind               | Ecosystem: Spring application layout     |
| Python pipeline stage   | runtime · function   | the stage verb in `snake_case`: `accept`, `record`                                                                  | none — verb set not lintable                                    | Spec: HIGH-LEVEL-ARCHITECTURE flow spine |
| React component         | runtime · function   | `kebab-case.tsx` in the slice's `ui` segment, one exported `PascalCase` arrow-function component per file: `pages/live-vehicles/ui/vehicle-map.tsx` | ESLint `check-file/filename-naming-convention` and `prefer-arrow-functions` (gate step `eslint`) | Ecosystem: React component naming        |
| React hook              | runtime · function   | `use-<noun>.ts`, named for what it returns, in the slice's `api` segment: `entities/vehicle/api/use-vehicle-stream.ts` | ESLint `check-file/filename-naming-convention` and `react-hooks` (gate step `eslint`) | Framework: React rules of hooks          |

### Role: Boundary-In

| Entity Kind               | Phase · Form             | Convention                                                                      | Enforcement                                                                                                    | Source                                   |
| ------------------------- | ------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Java boundary mapper      | runtime · type/class     | `<Shape>Mapper`, the only user of `GenericRecord`: `VehiclePositionMapper`      | ArchUnit `ArchitectureTest.genericRecord_usedOutsideVehiclePositionMapper_failsTheBuild` (gate `gradle-check`) | Spec: CONVENTIONS Totality: Java         |
| Java database row mapper  | runtime · type/class     | `<Shape>RowMapper` implementing Spring's `RowMapper`, JDBC rows to domain types | none — ArchUnit is wired, no rule names this kind                                                              | Framework: Spring JDBC `RowMapper`       |
| REST controller           | runtime · type/class     | `<Resource>Controller` in the `web` package                                     | ArchUnit `ArchitectureTest.controllerAndFilter_withWrongSuffix_failsTheBuild` (gate `gradle-check`)            | Ecosystem: Spring MVC layout             |
| Servlet filter            | runtime · type/class     | `<Purpose>Filter` extending `OncePerRequestFilter`: `SecurityHeadersFilter`     | the same ArchUnit rule as the REST controller                                                                  | Framework: Spring Web                    |
| Python parsing module     | runtime · module-as-unit | `parsing/<snake_case>.py`, one parse function per payload shape                 | `mypy --strict` with `disallow_any_expr` on `parsing.*` (gate step `mypy`)                                     | Spec: CONVENTIONS Totality: Python       |
| Python parse function     | runtime · function       | `parse_<shape>`, raw bytes or text in, the pydantic model out                   | none — verb set not lintable                                                                                   | Verb vocabulary: Pure transform          |
| Python normalize function | runtime · function       | `normalize` plus the field when one: `normalize_delay`                          | none — `test_normalize.py` pins the conversions, the name is not checked                                       | Spec: CONVENTIONS, Event log and schemas |

### Role: Boundary-Out

| Entity Kind              | Phase · Form         | Convention                                             | Enforcement                                       | Source                              |
| ------------------------ | -------------------- | ------------------------------------------------------ | ------------------------------------------------- | ----------------------------------- |
| Java record publisher    | runtime · type/class | `<Noun>Publisher`, the only class calling the producer | none — ArchUnit is wired, no rule names this kind | Derived from: Java boundary mapper  |
| Avro conversion function | runtime · function   | `to_avro` in Python, `toAvro` in Java, domain type in  | none — verb set not lintable                      | Verb vocabulary: Pure transform     |
| SSE emitter component    | runtime · type/class | `<Stream>Broadcaster`, holds the `SseEmitter` set and the buffer whose snapshot is the first event of every connection | none — ArchUnit is wired, no rule names this kind | Derived from: Java record publisher |

### Role: Contract/Transfer

| Entity Kind             | Phase · Form                           | Convention                                                                                                                | Enforcement                                                                                                                   | Source                                 |
| ----------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Avro schema file        | build-time · module-as-unit            | `schemas/<RecordName>.avsc`, record `PascalCase`, fields `snake_case`                                                     | `scripts/checks/check_schema_regen.fish` regenerates Java and Python and diffs (gate `--full`); names are not linted          | Ecosystem: Avro community casing       |
| Pydantic model          | runtime · type/class                   | `PascalCase` noun; a payload from outside is `<Shape>Payload`                                                             | ruff `N801` (gate step `ruff`)                                                                                                | Ecosystem: PEP 8                       |
| OpenAPI document        | build-time · module-as-unit            | `contracts/openapi.yaml`, one per HTTP surface                                                                            | none — no OpenAPI document exists and no linter is installed                                                                  | Ecosystem: OpenAPI file naming         |
| Push message schema     | build-time · module-as-unit            | `contracts/<message>.schema.json`, `kebab-case` stem                                                                      | console-server's `PushContract` test validates each pushed message (the position event and the backlog frame) against it; the stem is not checked                        | Derived from: Avro schema file         |
| TypeScript message type | build-time · module-as-unit            | `services/console-client/src/shared/api/<message>.d.ts`, generated from each push message schema by `json2ts` (the `generate:contracts` script), never edited | `check_schema_regen.fish` regenerates it and diffs (gate `--full`)                                                            | Derived from: Push message schema      |
| Event log contract      | build-time · module-as-unit            | `contracts/event-log.json`, one file recording each topic's partitions, retention and the producer's partitioner          | `scripts/checks/check_event_log_registry.py` against the rendered overlay (gate `event-log-registry`)                         | Spec: REQUIREMENTS EVT-03              |
| dbt model               | build-time · module-as-unit            | `models/<layer>/stg_<source>__<entity>.sql`; `int_`, `fct_`, `dim_` for later layers                                      | none — sqlfluff not installed                                                                                                 | Ecosystem: dbt Labs style guide        |
| Kafka topic name        | deploy/migration-time · constant/value | `<namespace>.<noun>[.<window>].v<N>`, lowercase                                                                           | the name pattern in `check_event_log_registry.py` (gate `event-log-registry`)                                                 | Spec: ADR-tech-0001 and CONVENTIONS    |
| Drill topic name        | deploy/migration-time · constant/value | the Live name with a `drill.` prefix                                                                                      | the same pattern, which allows the prefix                                                                                     | Derived from: Kafka topic name         |
| Schema subject          | deploy/migration-time · constant/value | `<topic>-value`                                                                                                           | `scripts/cluster/manage_schema_registry.py register-all` and `check-compat`, run by the cluster start and the end-to-end test | Framework: Confluent TopicNameStrategy |
| Metric name             | runtime · constant/value               | see Notes: a counter reads `rejected_total` as exported                                                                   | none — no Prometheus naming lint wired                                                                                        | Ecosystem: Prometheus naming practices |

### Role: Composition/Wiring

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
| Configuration property key | runtime · constant/value               | Spring `kebab-case` keys under one `platform.` prefix: `platform.backlog.window`, `platform.backlog.max-points-per-vehicle`, `platform.backlog.min-point-spacing`, `platform.backlog.max-held-points` | none — no check wired                                                                                           | Framework: Spring Boot relaxed binding       |

### Role: Verification/Support

| Entity Kind                | Phase · Form                   | Convention                                                                                                                                                           | Enforcement                                                                                                 | Source                                   |
| -------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Java unit or topology test | dev/test-time · type/class     | `<Unit>Test` under `src/test/java`, the unit's own package                                                                                                           | `./gradlew :console-server:check` (gate step `gradle-check`); `junit-platform.properties` sets random order | Ecosystem: Gradle source sets, JUnit 5   |
| Java integration test      | dev/test-time · type/class     | `<Subject>IT`, Testcontainers inside                                                                                                                                 | none — Gradle has no suffix rule, and no `*IT` file exists yet                                              | Derived from: Java unit or topology test |
| Python test file           | dev/test-time · module-as-unit | `test_<module>.py` in a `tests/` folder in the module's package                                                                                                      | pytest with `pytest-randomly` (gate step `pytest-hfp-feed-ingest`); placement by `check_test_map.py`        | Framework: pytest discovery              |
| Console test file          | dev/test-time · module-as-unit | `<unit>.test.ts` or `<unit>.test.tsx`, kebab-case, beside the unit, run by Vitest                                                                                                | `pnpm --dir services/console-client run test` (gate step `vitest`; random order); placement is not checked  | Framework: Vitest file discovery         |
| Test case name             | dev/test-time · function       | Python `test_<behavior>_<outcome>`; Java `<behavior>_<outcome>`                                                                                                      | none — no naming rule wired                                                                                 | Ecosystem: pytest and JUnit practice     |
| End-to-end test            | dev/test-time · module-as-unit | `tests/e2e/`, the Gradle project `:tests:e2e`, Testcontainers; one class per stack                                                                                   | `./gradlew :tests:e2e:test` (gate `--e2e`)                                                                  | Spec: DEFAULTS C-026, C-028              |
| Browser end-to-end test    | dev/test-time · module-as-unit | `tests/browser/<what>.spec.ts`, Playwright against the one-command cluster; every test title carries `@live`                                                         | none — it needs the cluster and the live feed, so the gate does not run it, by design                       | Spec: DEFAULTS C-026                     |
| Test map                   | dev/test-time · module-as-unit | `test-map.json` at a service root, module to tier                                                                                                                    | `scripts/checks/check_test_map.py` (gate step `test-map`)                                                   | Spec: CONVENTIONS, Testing: traceability |
| Check script               | dev/test-time · module-as-unit | `scripts/checks/check_<what>.py` or `.fish`, exit 0 clean, 1 on a violation, 2 when it found nothing to check, tested in `scripts/checks/tests/test_check_<what>.py` | `pytest scripts/checks/tests` (gate step `pytest-checks`, `--full`)                                         | Spec: DEFAULTS C-039                     |
| Script                     | dev/test-time · module-as-unit | `scripts/<group>/<verb>_<noun>.py`: `feed/sample_hfp.py`                                                                                                             | ruff `N999` (gate step `ruff`)                                                                              | Ecosystem: PEP 8                         |
| Fish script                | dev/test-time · module-as-unit | `scripts/<group>/<verb>_<noun>.fish` with `#!/usr/bin/env fish`; no `set -e`, so each step ends `or exit 1`                                                          | none — `fish -n` is not wired                                                                               | Ecosystem: fish shell                    |

### Role: Utility/Primitive

| Entity Kind              | Phase · Form             | Convention                                                                           | Enforcement                                                    | Source           |
| ------------------------ | ------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ---------------- |
| Python module (any Role) | runtime · module-as-unit | `snake_case.py` named for one concept; never `utils`, `helpers`, `common`, `misc`    | ruff `N999` checks case; the name ban is review-only (`EP-12`) | Ecosystem: PEP 8 |
| Constants module         | runtime · module-as-unit | Python `constants.py`; Java a `final` class named for its concern, never `Constants` | none — review-only (`EP-10`)                                   | Spec: EP-10      |
| Private helper           | runtime · function       | Python `_leading_underscore`, Java `private`; beside its one caller                  | none — `N802` checks case, not the underscore                  | Ecosystem: PEP 8 |

### Identifier families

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

### Not covered, with reasons

| Entity kind                                        | Reason                                 | Reopens when                         |
| -------------------------------------------------- | -------------------------------------- | ------------------------------------ |
| `drill-processor` code                             | its language is not decided in any ADR | the first phase that writes it       |
| `history-processor`, `marts-processor`, DAG bodies | Release 2, gated                       | Release 1 passes its acceptance test |

### Glossary pairs

| Pair                              | Conflict                                                    | Answered by                                                                                                      |
| --------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Operator and Operating contractor | topic `operator_id` (owner) against payload `oper` (runner) | fields `operator_id` for the owner and `operating_contractor_id` for the payload `oper`; `oper` only as an alias |
| Staleness and Vehicle age         | whole Feed against one Vehicle                              | `staleness_seconds` for the Feed, `vehicle_age_seconds` for a Vehicle; bare `age` and `lag` never used           |
| Trip and Journey                  | scheduled run against what happened                         | types `Trip` and `Journey`; a function taking both says which in its name                                        |
| Direction                         | wire `dir` is 1 or 2, normalized is 0 or 1                  | field `direction` holds 0 or 1; the unnormalized value is `raw_direction`, `dir` only as an alias                |
| Delay                             | wire `dl` is negative when late                             | field `delay_seconds` is positive-is-late; the unnormalized value is `raw_delay_seconds`, `dl` only as an alias  |
| Arrival                           | Arrival report against Ingest time                          | the report is `Arrival`; Ingest time is `ingest_time`, never `arrival_time`                                      |

## 2. Testing Architecture

**Command:**

```bash
uv --directory services/hfp-feed-ingest run pytest
./gradlew :console-server:test
pnpm --dir services/console-client run test
```

These three run the unit and logic tests of the three services that have code. Two more suites need more than the process: `./gradlew :tests:e2e:test` (Testcontainers; gate `--e2e`) and `pnpm --dir tests/browser exec playwright test` (Playwright against the one-command cluster and the live feed; run by hand). `uv run pytest` from the repository root runs a different suite, the repository checks in `scripts/checks/tests`, because the root `pyproject.toml` sets `testpaths`; the service suite needs `--directory services/hfp-feed-ingest`, or a path that is inside the service.

- Tiers: unit and logic (JUnit 5, pytest, Vitest), topology (Kafka Streams test driver, no broker), integration (Testcontainers), boundary (the three contract tests of `ADR-tech-0017` against the real other side in the local cluster), end-to-end (Testcontainers in `tests/e2e`; Playwright against the cluster in `tests/browser`). `docs/stack/DEFAULTS.md` C-024 to C-028.
- Placement: Java keeps the Gradle layout, `src/test/java` mirroring `src/main/java`, which is that ecosystem's split convention. Python takes nested `tests/` folders in the package of the module under test (rushmore ADR 0017). The console keeps `<Unit>.test.ts(x)` beside its unit. Cross-service tests live in a top-level `tests/` tree for integration and end-to-end only, one project per toolchain: `tests/e2e` is a Gradle project, so the Node project of the browser check is its sibling `tests/browser` and not a folder inside it.
- Unit to tier: every module has a co-located test or an entry in a `test-map.json` naming its tier; a CI script fails on neither (`docs/stack/CONVENTIONS.md`, Testing: traceability).
- Rigor: the seven test-rigor rules are stated per layer in `docs/stack/CONVENTIONS.md`, with their enforcement. Black-box, 3:1 ratio, boundary values, assertion depth and oracle provenance are review-only; mutation testing is PIT and mutmut as scheduled jobs; random order is `MethodOrderer.Random` and `pytest-randomly`.
- Coverage: JaCoCo, coverage.py and the frontend runner's own, with no threshold until code exists (`docs/stack/DEFAULTS.md` C-030).
- Edit-run loop. One command runs one case, one file or the whole suite, and the whole suite is the gate of Section 5, run once per plan and not after each edit.
  - Python: `uv run --project services/hfp-feed-ingest pytest services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py::<case>` for a case, the file path alone for a file, and `uv --directory services/hfp-feed-ingest run pytest` for the suite; `-k <expression>` and `-m <marker>` select more. Java: `./gradlew :console-server:test --tests '<class>.<method>'`, `--tests '<class>'`, and `:console-server:test` for the suite; add `--rerun` to run the tests again when nothing changed, since Gradle otherwise reports them up to date. The console: `pnpm --dir services/console-client exec vitest run <file>` and `pnpm --dir services/console-client run test`. The end-to-end test: `./gradlew :tests:e2e:test`.
  - Suite wall times and case counts are not recorded here: measure them when needed. A file too slow for an edit-run loop is split, or gets a smaller tier beside it. The cluster start is in Section 6.
  - A failing run names the case and shows expected against actual (pytest and JUnit do both) and prints the path of the full log: `build/reports/tests/test/index.html` for Gradle, and `--junitxml` for pytest. A selection that matches no test fails, and both were confirmed on 2026-11-27: pytest exits with code 5 (`199 deselected`), and Gradle exits 1 with `No tests found for given includes: [dev.transitfeed.console.NoSuchTest](--tests filter)`. A passing run reports the cases it ran: pytest per file, and Gradle one `PASSED` line per case through `testLogging`, so an empty run cannot read as clean.
  - Test scratch lives on disk: `/tmp` on this host is on the ext4 disk (`df -T /tmp`, 2026-11-25), not RAM-backed. A test removes its own scratch (`EP-07`), and a RAM-backed temp directory on another host is checked before a test relies on size.
  - Each plan task names the test that proves it, so an executor runs that test and not the suite.
- How an agent verifies a change, by what changed: a unit or topology test for stream and domain logic; Testcontainers for a service against real Kafka, registry and PostgreSQL; the one-command cluster plus the end-to-end test for the thin path; `pnpm --dir tests/browser exec playwright test` against the cluster for the console (it saves a screenshot of the map, the attribution element and the table under `tests/browser/test-results/`), after any change to the console's dependencies or to the Content-Security-Policy, which the unit tests cannot see (`LESSONS_LEARNED.md`, 2026-11-27); for a change to what console-server reads from Kafka at startup or sends on connect, the running cluster: read the first event of `curl -N` on the stream (it must be `vehicle-backlog`, with its size, vehicle count and point count), after the replay line is in the pod's log; a pull request and its CI run (the remote `origin` exists; no workflow run has been read, Section 5) (`docs/stack/DEFAULTS.md` C-039); `/code-review` and GSD's reviewer, which read `docs/engineering-practices/ENGINEERING_PREFERENCES.md` through `CLAUDE.md`, before a phase is called done.

## 3. Style Architecture

**Command:**

```bash
ruff check . && ruff format --check .
uv --directory services/hfp-feed-ingest run mypy hfp_feed_ingest
./gradlew :console-server:checkstyleMain :console-server:checkstyleTest :console-server:compileJava
pnpm --dir services/console-client exec tsc --noEmit
pnpm --dir services/console-client exec steiger ./src --fail-on-warnings
pnpm --dir services/console-client run lint
pnpm --dir services/console-client run format:check
```

Python: `ruff` 0.16.8, configured under `[tool.ruff]` in the root `pyproject.toml` (line length 100, the rule families including `N` and the `W505` comment width), the one place for the Python floor. `mypy` 2.4.1 runs `--strict` with the pydantic plugin, configured under `[tool.mypy]` in `services/hfp-feed-ingest/pyproject.toml`; `disallow_any_expr` is on for `parsing.*` and the settings model, so boundary data is typed over its whole shape.

Java: Error Prone 2.53.0 with NullAway 0.14.4 runs inside `compileJava`; `MissingCasesInEnumSwitch` and the NullAway findings are errors. Checkstyle 14.4.0 holds two rules, `IllegalCatch` (no catch of `Exception` or `Throwable`) and a closed-set rule that bans a `default` label in every switch; that second rule is added enforcement, since `docs/stack/CONVENTIONS.md` names only the compiler and `MissingCasesInEnumSwitch` for closed sets, and neither stops a `default` label. ArchUnit (`ArchitectureTest`) holds the layering and suffix rules, and JUnit runs in random order. The Java formatter is still not chosen: Spotless with google-java-format is the proposal.

Frontend: TypeScript with `strict` (and `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) in `services/console-client/tsconfig.json`, checked by `tsc --noEmit`, which `pnpm run build` also runs. The message types come from their JSON Schemas by `json2ts` and are never written by hand. No `innerHTML` and no `dangerouslySetInnerHTML`; a `catch` names the error class it expects and rethrows any other. The last two are review-only.

The frontend linter and formatter are the TypeScript preset of `custom-ai-skills`, adapted in `services/console-client/eslint.config.mjs` and `.prettierrc.json`: ESLint 10.16.0 with `typescript-eslint` `strictTypeChecked` and `stylisticTypeChecked`, `react` and `react-hooks`, `import-x` (order, no cycles, no default exports), `check-file` (kebab-case files and folders), `prefer-arrow-functions`, `@stylistic` block comments and `eslint-plugin-tailwindcss` (no arbitrary value, no class outside the closed palette of `src/app/styles.css`), run with `--max-warnings 0`; Prettier 3.10.1 with 4 spaces, 120 columns and `prettier-plugin-tailwindcss`. Steiger 0.10.0 holds the Feature-Sliced Design layers. The Playwright specs of `tests/browser`, a separate project, have their own ESLint run (gate step `eslint-browser`): `eslint-plugin-playwright` 2.12.2 with its recommended rules plus `no-raw-locators` as an error, so a spec selects by role, label or text and a CSS class selector fails the lint; the one raw locator (deck.gl's canvas) and the two fixed observation windows carry a disable comment with the reason. `typescript-eslint` 8.74.0 refuses TypeScript 7.0, which ships no API, so `package.json` aliases `typescript` to `@typescript/typescript6` (the API the linter reads) and `@typescript/native` to TypeScript 7.0.2, whose `tsc` runs the type check; the alias goes when `typescript-eslint` supports TypeScript 7.1. Two files are not linted or formatted, the generated message types, and `steiger.config.ts` is exempt from the typed lint rules only, because Steiger's own types do not resolve under the TypeScript 6 API.

Comment policy: the starting position is no comment. A comment earns its place only at a different abstraction level than the code beneath it: a one-way door, an empirically observed tool behaviour pinned to a version, what is deliberately not checked. A comment that restates the code is removed. Enforcement is review, since no linter judges abstraction level. `ruff` `W505` caps the width of a comment or docstring line (`lint.pycodestyle.max-doc-length`) and is selected; it covers line width and not block length, which no tool here checks.

Total checks, by language, name their members in `docs/stack/CONVENTIONS.md` (Totality: Java and Totality: Python): the absence values (`null` in Java, `None` in Python), the failure outcomes per operation, the closed sets (`MessageOutcome`, `EventType`, `Mode`) and the boundary classes. The tools holding them are NullAway, ErrorProne, Checkstyle and ArchUnit for Java, and `mypy`, ruff `RUF013`, `BLE001`, `S110` and `RUF006`, `assert_never` and pydantic for Python; all are wired and run by `scripts/checks/gate.fish` (Section 5). A check holds only the code that exists: `live-processor` has none yet.

## 4. Security Architecture

**Command:**

```bash
gitleaks git . --no-banner --redact && gitleaks dir . --no-banner --redact
fish scripts/checks/gate.fish --scan   # OSV-Scanner, Trivy tree scan, image build and Trivy image scan
```

Secret scanning: `gitleaks` 8.30.1 over history and the working tree. On 2026-11-25 both runs found no leaks (17 commits). `.gitleaks.toml` at the root keeps the default rules and skips the git-ignored `data/` recordings, which cost 9 min of every `--fast` run before it existed; with it `gitleaks dir .` takes about 1.4 s (2026-11-29), and a planted key in an untracked file still fails it. Secrets live in Kubernetes Secret objects and never in images or the repository (`docs/stack/DEFAULTS.md` C-034); `.env` and `.env.*` are ignored with `!.env.example` kept.

Dependency and version pinning: every Python dependency is `name==version` and `uv lock --check` fails on drift; Kafka and Spark pins and the digest-pinned base images are checks listed in `docs/stack/CONVENTIONS.md` (Versions and pins).

Supply-chain scanning (hard constraint): `trivy` 0.76.2 and `osv-scanner` 2.7.1, pinned in `mise.toml`, run only through `scripts/checks/gate.fish`, so a developer and CI run the same command.

- Policy lives in two files, read by the gate and by every workflow: `trivy.yaml` (severity HIGH and CRITICAL, an unfixed finding does not fail, skipped directories) and `osv-scanner.toml`. Do not repeat a setting in a script or a workflow.
- OSV-Scanner reads every tracked lockfile of a known ecosystem (`uv.lock`, `pnpm-lock.yaml`, `gradle.lockfile`, and the others named in `gate.fish`'s `lockfiles`), so a new lockfile needs no edit. A version that has a fix is upgraded, never ignored. A transitive npm package with an advisory that has a fix is pinned past it by an exact-version `overrides` entry in `services/console-client/pnpm-workspace.yaml` (the only file pnpm 11 reads settings from), which the Dockerfile copies, and OSV-Scanner and `trivy fs` re-run over the lockfile.
- Trivy runs three ways: `trivy fs` (vulnerabilities, secrets, licences) over the tree; `trivy image` over each `services/*/Dockerfile`'s `<service>:dev` image, built by `scripts/cluster/build_images.fish`; and `trivy config`, at every severity, over the rendered overlays (`kustomize build`, written to `build/scan/`) and the Dockerfiles. Kafka's custom resource is outside Trivy's Kubernetes checks.
- An accepted finding goes in `.trivyignore.yaml` (or `osv-scanner.toml`) with a statement and an expiry (`expired_at`), narrowed by `paths` or `purls`; after the expiry the gate fails on it again. A finding with a fix is fixed, not accepted.
- A new `Dockerfile` gets scanned by the same steps with no edit. Base images are bumped by tag and digest together.

Least privilege (hard constraint): every image ends with `USER 10001:10001`, a numeric user needing no `/etc/passwd` entry, and a final stage without a package installer. Every workload gets the security context of `deploy/components/hardened-workload/` (one source, `baseline/baseline.yaml`, applied by kustomize replacements to every Deployment, StatefulSet and DaemonSet and to the pods Strimzi creates from the Kafka resource's `template`); an overlay lists that component, and a workload states only what differs (its own `ServiceAccount`, a writable `emptyDir`, and the annotation `hardening.local/init-containers: "true"` when it has init containers). No workload mounts a service account token except the vendored Strimzi operator, and no workload is bound to `cluster-admin`. The k3d API server is published on `127.0.0.1` only (`deploy/k3d/cluster.yaml`).

## 5. Architecture Enforcement

**Command:**

```bash
fish scripts/checks/gate.fish
```

A local gate runs the Commands of Sections 2 to 4 before each commit, as a plain git hook (`.githooks/pre-commit`, which runs `gate.fish --fast` and skips a commit that stages only `.planning/` files), and GitHub Actions workflow files run the same modes in CI (`docs/stack/DEFAULTS.md` C-039). The hook is off in a fresh clone: it is activated once with `git config core.hooksPath .githooks`, and in the checkout where phase 1 finished that setting was unset on 2026-11-27, so its commits ran no hook. The workflows have not been seen to run on GitHub: no run was read in phase 1, and `actionlint` checks only their syntax. A plan runs the checks of the paths it touches (Section 2: the named test, and for the console `pnpm --dir services/console-client run test` and `run build`); the gate runs once at the end of a run of plans that execute one after another, and once per plan only when plans run alone. `--fast` holds no test suite, so its pass says nothing about a change that only touches code under test (2026-11-29: five console plans each ran a 13 min `--fast` that checked none of their files).

The gate is `scripts/checks/gate.fish`, in four modes: `--fast` (static checks, including `trivy config` over the rendered overlays and the Dockerfiles; the pre-commit hook), `--full` (`--fast`, the test suites, then OSV-Scanner and `trivy fs`), `--e2e` (build the images, `trivy image` over each, then the Testcontainers test) and `--scan` (OSV-Scanner, `trivy fs`, the image build and `trivy image`). The workflows are `gate.yml` (`--full`), `thin-path-e2e.yml` (`--e2e`) and `supply-chain.yml` (`--scan`, weekly and on demand, because an advisory appears without a commit). A new scan is a gate step first and a workflow call second, never a workflow-only command.

Rules that no Command can hold are in `docs/engineering-practices/ENGINEERING_PREFERENCES.md` at the repository root and are enforced by a reviewer that did not write the code.

## 6. Deployment Architecture

**Command:**

```bash
fish scripts/cluster/up_cluster.fish
```

A k3d cluster named `hsl` started with one command, Strimzi for Kafka, plain YAML with Kustomize overlays, and one Dockerfile per service with base images pinned by digest (`ADR-tech-0012`, `ADR-tech-0013`, `docs/stack/DEFAULTS.md` C-035, C-036). The script builds the three first-party images, creates the cluster, applies the `local-operators`, `local` and `local-services` overlays in that order, registers the schema subjects and waits for the pods; it takes no argument and reads no secret. `k3d`, `kubectl` and `kustomize` are pinned in `mise.toml` and the script runs itself under `mise exec` when they are not on `PATH`. On 2026-11-27 it brought the stack up from no cluster in 552 s with the images served from Docker's layer cache, and the console answers at `http://127.0.0.1:18473`. It warns under 3,500 MB of available memory and refuses when that host port is held. The cluster is removed with `k3d cluster delete hsl`. `fish scripts/cluster/check_console_assets.fish` builds the console client and compares the `index-*.js` and `index-*.css` names of `dist/index.html` with those the cluster serves on the published port: exit 0 when they match, 1 when they differ, 2 when it could not check (run by hand after a deploy; no gate step). Manifests are Kustomize bases under `deploy/base/` and overlays under `deploy/overlays/`; every overlay lists `deploy/components/hardened-workload` (Section 4, least privilege), so a workload added to an overlay is hardened without editing its manifest, and `trivy config` in the gate fails it if it is not. Delivery to a hosted environment and GitOps are deferred (`docs/stack/DEFERRED.md` C-041, C-042).

## How to Maintain

Run `rushmore update` when one of these happens:

- A service with no code yet gets its first file (`live-processor`, `drill-processor`): add its tests and checks to the Commands of Sections 2 and 3 and to the gate, and write its Router rows.
- The Java formatter is chosen: write it into Section 3's Command and its rules, and drop the "not chosen" statement.
- A hook, workflow or gate mode is added or changed: update Section 5.
- A manifest, overlay or cluster step is added or changed: update Section 6.
- A tool or dependency source is added without a pin: add its lock artifact and a drift check to Section 4.
- A unit or code area is added that no gate Command covers: extend the gate.
- An entity kind first appears that the Router does not list (a Server Action, a new Kafka topic family, a second ADR number series): add its row.
- A `docs/adr/tech/` pin changes: regenerate `docs/rushmore/entity-router-polyglot.md`.
- A review-only rule is adopted or retired: record it in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
