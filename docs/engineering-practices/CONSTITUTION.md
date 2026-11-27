# Constitution

Engineering architecture of the HSL transit event platform: a Python and Java service monorepo on Kafka, run on a local Kubernetes cluster from manifests in the repository. No code exists yet, so five of six Sections record the intended mechanism and a `none` Command until the first file of their kind is written. The mechanism is the contract; the product is described in `CONTEXT.md` and `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md`.

Constraints (versions, pins, test-rigor and totality rules) are listed with their enforcement in `docs/stack/CONVENTIONS.md`; this file records the mechanism that runs them and is not a second copy of the rules.

## 1. Feature Architecture

**Command:**

```bash
none
```

One directory per service under `services/`, named as the architecture names it: `hfp-feed-ingest` (Python), `live-processor` (Java, Kafka Streams, its own Gradle build), `console-server` (Java, Spring Boot), `console-client` (React; TypeScript or JavaScript is not decided), `drill-processor` (language not decided), and in Release 2 `history-processor` and `marts-processor` (Python). Shared artifacts sit outside `services/`: `schemas/` (Avro source), `contracts/` (OpenAPI and JSON Schema), `deploy/` (Kustomize base and overlays), `docs/`, and `scripts/`, grouped by purpose: `checks/` (the repository checks and their tests, run from the root `pyproject.toml`), `generate/`, `feed/` (HFP sampling and load), `cluster/` (the local cluster and image tooling) and `spikes/`.

Layering rule, per service: data from outside the process enters through one boundary class or package, is parsed over its whole shape into the project's own types, and only those types flow inward. `live-processor` and `console-server` use `<Shape>Mapper` as the only user of Avro `GenericRecord`; the Python services use a `parsing` package of pydantic models. A pipeline stage is a processor class in Java and a verb-named function in Python, one per stage of the flow spine. Dependencies point inward: boundary, then stages, then domain types; a domain type never imports a boundary class.

Seams, the shared mechanisms new code routes through rather than reimplements:

- Avro schemas are generated for Java and Python from one source file in `schemas/`; a service never hand-writes a record class.
- The Bucket4j `RateLimitFilter` in `console-server` covers every state-changing endpoint (`ADR-tech-0016`).
- Metrics go through Micrometer in Java and the Prometheus client in Python; logs are structured lines to standard output (`docs/stack/DEFAULTS.md` C-032, C-033).
- Settings are read once, in a settings model per service, never through a bare environment read elsewhere.
- Where a concern has no seam yet (retry and backoff policy, a shared HTTP client for the timetable fetch), none is chosen; the first second use adds one.

Eight per-Role tables follow, then the identifier families, the kinds not yet covered and the glossary pairs. They are the entity kinds of `docs/rushmore/entity-router-polyglot.md`; the Notes and the verb-category walk stay in that file.

### Role: Domain

| Entity Kind            | Phase · Form         | Convention                                                                            | Enforcement                                              | Source                             |
| ---------------------- | -------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| Java domain type       | runtime · type/class | `PascalCase` noun from `CONTEXT.md`: `Vehicle`, `Journey`, `Trip`                     | none — Checkstyle `TypeName` not wired                   | Ecosystem: Google Java Style 5.2.2 |
| Java message outcome   | runtime · type/class | sealed interface `MessageOutcome`, one record per outcome (see Notes)                 | none — the compiler checks matching, not naming          | Spec: CONVENTIONS Totality: Java   |
| Python domain type     | runtime · type/class | `PascalCase` noun from `CONTEXT.md`; a closed set is a `StrEnum` named for the set    | none — ruff installed, no config selects `N801`          | Ecosystem: PEP 8                   |
| Python message outcome | runtime · type/class | `StrEnum` `Outcome`, members `UPPER_SNAKE_CASE` of the `CONTEXT.md` words: `REJECTED` | none — `assert_never` named in `docs/stack/CONVENTIONS.md`, no code | Ecosystem: PEP 8                   |

### Role: Application/Orchestration

| Entity Kind             | Phase · Form         | Convention                                                    | Enforcement                              | Source                                   |
| ----------------------- | -------------------- | ------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------- |
| Kafka Streams processor | runtime · type/class | `<Stage>Processor`, stage in PascalCase: `MatchTripProcessor` | none — no naming rule found for suffixes | Framework: Kafka Streams Processor API   |
| Spring service          | runtime · type/class | `<Noun>Service`, a `@Service` bean in the `service` package   | none — ArchUnit not wired                | Ecosystem: Spring application layout     |
| Python pipeline stage   | runtime · function   | the stage verb in `snake_case`: `accept`, `record`            | none — verb set not lintable             | Spec: HIGH-LEVEL-ARCHITECTURE flow spine |

### Role: Boundary-In

| Entity Kind               | Phase · Form             | Convention                                                                      | Enforcement                                          | Source                                   |
| ------------------------- | ------------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| Java boundary mapper      | runtime · type/class     | `<Shape>Mapper`, the only user of `GenericRecord`: `VehiclePositionMapper`      | none — ArchUnit named in `docs/stack/CONVENTIONS.md`, not wired | Spec: CONVENTIONS Totality: Java         |
| Java database row mapper  | runtime · type/class     | `<Shape>RowMapper` implementing Spring's `RowMapper`, JDBC rows to domain types | none — ArchUnit not wired                            | Framework: Spring JDBC `RowMapper`       |
| REST controller           | runtime · type/class     | `<Resource>Controller` in the `web` package                                     | none — ArchUnit not wired                            | Ecosystem: Spring MVC layout             |
| Servlet filter            | runtime · type/class     | `<Purpose>Filter` extending `OncePerRequestFilter`: `RateLimitFilter`           | none — ArchUnit not wired                            | Framework: Spring Web                    |
| Python parsing module     | runtime · module-as-unit | `parsing/<snake_case>.py`, one parse function per payload shape                 | none — `mypy` not installed                          | Spec: CONVENTIONS Totality: Python       |
| Python parse function     | runtime · function       | `parse_<shape>`, raw bytes or text in, the pydantic model out                   | none — verb set not lintable                         | Verb vocabulary: Pure transform          |
| Python normalize function | runtime · function       | `normalize` plus the field when one: `normalize_delay`                          | none — fixtures named in `docs/stack/CONVENTIONS.md`, no code   | Spec: CONVENTIONS, Event log and schemas |

### Role: Boundary-Out

| Entity Kind              | Phase · Form         | Convention                                             | Enforcement                  | Source                              |
| ------------------------ | -------------------- | ------------------------------------------------------ | ---------------------------- | ----------------------------------- |
| Java record publisher    | runtime · type/class | `<Noun>Publisher`, the only class calling the producer | none — ArchUnit not wired    | Derived from: Java boundary mapper  |
| Avro conversion function | runtime · function   | `to_avro` in Python, `toAvro` in Java, domain type in  | none — verb set not lintable | Verb vocabulary: Pure transform     |
| SSE emitter component    | runtime · type/class | `<Stream>Broadcaster`, holds the `SseEmitter` set      | none — ArchUnit not wired    | Derived from: Java record publisher |

### Role: Contract/Transfer

| Entity Kind         | Phase · Form                           | Convention                                                                           | Enforcement                                                  | Source                                 |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------ | -------------------------------------- |
| Avro schema file    | build-time · module-as-unit            | `schemas/<RecordName>.avsc`, record `PascalCase`, fields `snake_case`                | none — regenerate-and-diff step in `docs/stack/CONVENTIONS.md`, no code | Ecosystem: Avro community casing       |
| Pydantic model      | runtime · type/class                   | `PascalCase` noun; a payload from outside is `<Shape>Payload`                        | none — ruff installed, no config selects `N801`              | Ecosystem: PEP 8                       |
| OpenAPI document    | build-time · module-as-unit            | `contracts/openapi.yaml`, one per HTTP surface                                       | none — no OpenAPI linter installed                           | Ecosystem: OpenAPI file naming         |
| Push message schema | build-time · module-as-unit            | `contracts/<message>.schema.json`, `kebab-case` stem                                 | none — no JSON Schema check wired                            | Derived from: Avro schema file         |
| dbt model           | build-time · module-as-unit            | `models/<layer>/stg_<source>__<entity>.sql`; `int_`, `fct_`, `dim_` for later layers | none — sqlfluff not installed                                | Ecosystem: dbt Labs style guide        |
| Kafka topic name    | deploy/migration-time · constant/value | `<namespace>.<noun>[.<window>].v<N>`, lowercase                                      | none — CI check named in `docs/stack/CONVENTIONS.md`, no code           | Spec: ADR-tech-0001 and CONVENTIONS    |
| Drill topic name    | deploy/migration-time · constant/value | the Live name with a `drill.` prefix                                                 | none — no check wired                                        | Derived from: Kafka topic name         |
| Schema subject      | deploy/migration-time · constant/value | `<topic>-value`                                                                      | none — compatibility CI step, no code                        | Framework: Confluent TopicNameStrategy |
| Metric name         | runtime · constant/value               | see Notes: a counter reads `rejected_total` as exported                              | none — no Prometheus naming lint wired                       | Ecosystem: Prometheus naming practices |

### Role: Composition/Wiring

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

### Role: Verification/Support

| Entity Kind                | Phase · Form                   | Convention                                                      | Enforcement                                         | Source                                   |
| -------------------------- | ------------------------------ | --------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------- |
| Java unit or topology test | dev/test-time · type/class     | `<Unit>Test` under `src/test/java`, the unit's own package      | none — Gradle not installed                         | Ecosystem: Gradle source sets, JUnit 5   |
| Java integration test      | dev/test-time · type/class     | `<Subject>IT`, Testcontainers inside                            | none — Gradle has no suffix rule                    | Derived from: Java unit or topology test |
| Python test file           | dev/test-time · module-as-unit | `test_<module>.py` in a `tests/` folder in the module's package | none — pytest finds it, no rule checks placement    | Framework: pytest discovery              |
| Test case name             | dev/test-time · function       | Python `test_<behavior>_<outcome>`; Java `<behavior>_<outcome>` | none — no naming rule wired                         | Ecosystem: pytest and JUnit practice     |
| End-to-end test            | dev/test-time · module-as-unit | `tests/e2e/<path>`, driven by Playwright or Testcontainers      | none — no suite yet                                 | Spec: DEFAULTS C-026, C-028              |
| Test map                   | dev/test-time · module-as-unit | `test-map.json` at a service root, module to tier               | none — CI script named in `docs/stack/CONVENTIONS.md`, no code | Spec: CONVENTIONS, Testing: traceability |
| Script                     | dev/test-time · module-as-unit | `scripts/<group>/<verb>_<noun>.py`: `feed/sample_hfp.py`                     | none — ruff installed, no config selects `N999`     | Ecosystem: PEP 8                         |

### Role: Utility/Primitive

| Entity Kind              | Phase · Form             | Convention                                                                           | Enforcement                                     | Source           |
| ------------------------ | ------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------- | ---------------- |
| Python module (any Role) | runtime · module-as-unit | `snake_case.py` named for one concept; never `utils`, `helpers`, `common`, `misc`    | none — ruff installed, no config selects `N999` | Ecosystem: PEP 8 |
| Constants module         | runtime · module-as-unit | Python `constants.py`; Java a `final` class named for its concern, never `Constants` | none — review-only (`EP-10`)                    | Spec: EP-10      |
| Private helper           | runtime · function       | Python `_leading_underscore`, Java `private`; beside its one caller                  | none — `N802` checks case, not the underscore   | Ecosystem: PEP 8 |

### Identifier families

| Family                                       | Convention or reason                                                                                                                                            | Enforcement                                             | Source                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------- |
| Record key                                   | `<operator_id>/<vehicle_number>`, example `0055/01216`                                                                                                          | none — producer test named in `docs/stack/CONVENTIONS.md`, no code | Spec: HSL HFP documentation               |
| Fields and columns                           | `snake_case`; a reference is `<entity>_id`: `route_id`, `operator_id`                                                                                           | none — Avro and dbt checks not wired                    | Derived from: Avro schema file            |
| HTTP routes                                  | read endpoints: lowercase `kebab-case` plural nouns under `/api/v1/`; action endpoints and the SSE stream are named for the action; none is named in any source | none — contract lint not wired                          | Ecosystem: REST resource naming           |
| CLI flags                                    | long `--kebab-case`, short single letter: `--per-type`, `-s`                                                                                                    | none — no CLI lint                                      | Ecosystem: GNU long options               |
| Persisted tables                             | `snake_case`, dbt prefixes as in the dbt model row                                                                                                              | none — sqlfluff not installed                           | Ecosystem: dbt Labs style guide           |
| Object-store paths                           | one folder per feed version for the timetable (`ADR-tech-0015`); other names open                                                                               | none — no check wired                                   | Spec: ADR-tech-0015                       |
| Status and error codes                       | enum member names are the `CONTEXT.md` outcome and Flagged reason words                                                                                         | none — review-only                                      | Derived from: Java message outcome        |
| Test names                                   | see the test case name row                                                                                                                                      | none — no naming rule wired                             | Derived from: Test case name              |
| Private helpers                              | see the private helper row                                                                                                                                      | none — `N802` checks case, not the underscore           | Ecosystem: PEP 8                          |
| CLI subcommands, exit codes, correlation ids | not applicable: `sample_hfp.py` is the only CLI, has flags and no subcommands, and no source names a correlation id                                             | none                                                    | Reason: no such identifier in the sources |

### Not covered, with reasons

| Entity kind                                        | Reason                                                          | Reopens when                                                      |
| -------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| Console components, hooks and component tests      | the frontend language, TypeScript or JavaScript, is not decided | the language is chosen (`docs/stack/DEFERRED.md` and `PROJECT.md` open item) |
| `drill-processor` code                             | its language is not decided in any ADR                          | the first phase that writes it                                    |
| `history-processor`, `marts-processor`, DAG bodies | Release 2, gated                                                | Release 1 passes its acceptance test                              |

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
none
```

_Not yet established: no test exists._ The mechanism chosen, to be wired by the first phase that writes a test:

- Tiers: unit and logic (JUnit 5, pytest), topology (Kafka Streams test driver, no broker), integration (Testcontainers), boundary (the three contract tests of `ADR-tech-0017` against the real other side in the local cluster), end-to-end (Playwright against the cluster). `docs/stack/DEFAULTS.md` C-024 to C-028.
- Placement: Java keeps the Gradle layout, `src/test/java` mirroring `src/main/java`, which is that ecosystem's split convention. Python takes nested `tests/` folders in the package of the module under test (rushmore ADR 0017). Cross-service tests live in a top-level `tests/` tree for integration and end-to-end only.
- Unit to tier: every module has a co-located test or an entry in a `test-map.json` naming its tier; a CI script fails on neither (`docs/stack/CONVENTIONS.md`, Testing: traceability).
- Rigor: the seven test-rigor rules are stated per layer in `docs/stack/CONVENTIONS.md`, with their enforcement. Black-box, 3:1 ratio, boundary values, assertion depth and oracle provenance are review-only; mutation testing is PIT and mutmut as scheduled jobs; random order is `MethodOrderer.Random` and `pytest-randomly`.
- Coverage: JaCoCo, coverage.py and the frontend runner's own, with no threshold until code exists (`docs/stack/DEFAULTS.md` C-030).
- Edit-run loop, recorded at pipeline step 12 before any test exists, so each line is a rule for the first tests and not a measurement:
  - One command runs one case, one file or one tag. Python: `uv run pytest <file>::<case>`, `-k <expression>` or `-m <marker>`. Java: `./gradlew :<service>:test --tests '<class>.<method>'`, with JUnit tags configured for the tag form. The whole suite is the gate of Section 5, run once per plan and not after each edit.
  - A failing run names the case and shows expected against actual (pytest and JUnit do both) and prints the path of the full log: `build/reports/tests/test/index.html` for Gradle, and `--junitxml` for pytest. A selection that matches no test must fail, never pass: pytest exits with code 5, and Gradle's `--tests` filter errors when nothing matches (its behaviour is to be confirmed when Gradle is installed). A passing run reports the cases it ran per file, so an empty run cannot read as clean.
  - Wall times of one case, one file and the whole suite are recorded here after the first phase that has tests; none is measured yet. A file too slow for an edit-run loop is split, or gets a smaller tier beside it.
  - Test scratch lives on disk: `/tmp` on this host is on the ext4 disk (`df -T /tmp`, 2026-11-25), not RAM-backed. A test removes its own scratch (`EP-07`), and a RAM-backed temp directory on another host is checked before a test relies on size.
  - Each plan task names the test that proves it, so an executor runs that test and not the suite.
- How an agent verifies a change, by what changed: a unit or topology test for stream and domain logic; Testcontainers for a service against real Kafka, registry and PostgreSQL; the one-command cluster plus the end-to-end test for the thin path; Playwright against the cluster for the console, with a screenshot of the map and the attribution element; a pull request and its CI run once a remote exists (`docs/stack/DEFAULTS.md` C-039); `/code-review` and GSD's reviewer, which read `docs/engineering-practices/ENGINEERING_PREFERENCES.md` through `CLAUDE.md`, before a phase is called done.

## 3. Style Architecture

**Command:**

```bash
ruff check . && ruff format --check .
```

Python: `ruff` 0.16.8, configured under `[tool.ruff]` in the root `pyproject.toml` (line length 100, the rule families and the `W505` comment width), the one place for the Python floor. This Command exits 0 on the whole repository. Type checking is `mypy --strict`, not installed, and is added to this Command with the first service.

Java: no formatter or linter is chosen. The stack's documents name ErrorProne, NullAway and Checkstyle (`docs/stack/CONVENTIONS.md`, Totality: Java) and no formatter; Spotless with google-java-format is the proposal. Checkstyle (`IllegalCatch`, the closed-set switch rule) and NullAway on Error Prone are wired in `services/console-server/build.gradle.kts`; no formatter is chosen.

Frontend: _Not yet established._ The language is undecided, so no absence, failure, closed-set or boundary rule can name its tools.

Comment policy: the starting position is no comment. A comment earns its place only at a different abstraction level than the code beneath it: a one-way door, an empirically observed tool behaviour pinned to a version, what is deliberately not checked. A comment that restates the code is removed. Enforcement is review, since no linter judges abstraction level. `ruff` `W505` caps the width of a comment or docstring line (`lint.pycodestyle.max-doc-length`) and is not yet selected; it covers line width and not block length, which no tool here checks.

Total checks, by language, name their members in `docs/stack/CONVENTIONS.md` (Totality: Java and Totality: Python): the absence values (`null` in Java, `None` in Python), the failure outcomes per operation, the closed sets (`MessageOutcome`, `EventType`, `Mode`) and the boundary classes. The tools holding them are NullAway, ErrorProne and ArchUnit for Java, and `mypy`, ruff `RUF013`, `BLE001`, `S110` and `RUF006`, `assert_never` and pydantic for Python. None is wired yet; this is the first thing the Command above grows to cover.

## 4. Security Architecture

**Command:**

```bash
gitleaks git . --no-banner --redact && gitleaks dir . --no-banner --redact
fish scripts/checks/gate.fish --scan   # OSV-Scanner, Trivy tree scan, image build and Trivy image scan
```

Secret scanning: `gitleaks` 8.30.1 over history and the working tree. On 2026-11-25 both runs found no leaks (17 commits). Secrets live in Kubernetes Secret objects and never in images or the repository (`docs/stack/DEFAULTS.md` C-034); `.env` and `.env.*` are ignored with `!.env.example` kept.

Dependency and version pinning: every Python dependency is `name==version` and `uv lock --check` fails on drift; Kafka and Spark pins and the digest-pinned base images are checks listed in `docs/stack/CONVENTIONS.md` (Versions and pins).

Supply-chain scanning (hard constraint): `trivy` 0.76.2 and `osv-scanner` 2.7.1, pinned in `mise.toml`, run only through `scripts/checks/gate.fish`, so a developer and CI run the same command.

- Policy lives in two files, read by the gate and by every workflow: `trivy.yaml` (severity HIGH and CRITICAL, an unfixed finding does not fail, skipped directories) and `osv-scanner.toml`. Do not repeat a setting in a script or a workflow.
- OSV-Scanner reads every tracked lockfile of a known ecosystem (`uv.lock`, `pnpm-lock.yaml`, `gradle.lockfile`, and the others named in `gate.fish`'s `lockfiles`), so a new lockfile needs no edit. A version that has a fix is upgraded, never ignored.
- Trivy runs three ways: `trivy fs` (vulnerabilities, secrets, licences) over the tree; `trivy image` over each `services/*/Dockerfile`'s `<service>:dev` image, built by `scripts/cluster/build_images.fish`; and `trivy config`, at every severity, over the rendered overlays (`kustomize build`, written to `build/scan/`) and the Dockerfiles. Kafka's custom resource is outside Trivy's Kubernetes checks.
- An accepted finding goes in `.trivyignore.yaml` (or `osv-scanner.toml`) with a statement and an expiry (`expired_at`), narrowed by `paths` or `purls`; after the expiry the gate fails on it again. A finding with a fix is fixed, not accepted.
- A new `Dockerfile` gets scanned by the same steps with no edit. Base images are bumped by tag and digest together.

Least privilege (hard constraint): every image ends with `USER 10001:10001`, a numeric user needing no `/etc/passwd` entry, and a final stage without a package installer. Every workload gets the security context of `deploy/components/hardened-workload/` (one source, `baseline/baseline.yaml`, applied by kustomize replacements to every Deployment, StatefulSet and DaemonSet and to the pods Strimzi creates from the Kafka resource's `template`); an overlay lists that component, and a workload states only what differs (its own `ServiceAccount`, a writable `emptyDir`, and the annotation `hardening.local/init-containers: "true"` when it has init containers). No workload mounts a service account token except the vendored Strimzi operator, and no workload is bound to `cluster-admin`. The k3d API server is published on `127.0.0.1` only (`deploy/k3d/cluster.yaml`).

## 5. Architecture Enforcement

**Command:**

```bash
none
```

_Not yet established._ No hook and no CI workflow exists. The mechanism chosen: a local gate that runs the Commands of Sections 3 and 4 (and Section 2 once it has one) before each commit, as a plain git hook through `core.hooksPath`; and GitHub Actions workflow files for the same Commands in CI, written before a remote exists and run locally until one does (`docs/stack/DEFAULTS.md` C-039). Neither is written: the first phase that adds code writes them, because a gate over zero tests and one failing script has nothing to hold yet. The gate runs once per plan, not after each edit.

The gate is `scripts/checks/gate.fish`, in four modes: `--fast` (static checks, including `trivy config` over the rendered overlays and the Dockerfiles; the pre-commit hook), `--full` (`--fast`, the test suites, then OSV-Scanner and `trivy fs`), `--e2e` (build the images, `trivy image` over each, then the Testcontainers test) and `--scan` (OSV-Scanner, `trivy fs`, the image build and `trivy image`). The workflows are `gate.yml` (`--full`), `thin-path-e2e.yml` (`--e2e`) and `supply-chain.yml` (`--scan`, weekly and on demand, because an advisory appears without a commit). A new scan is a gate step first and a workflow call second, never a workflow-only command.

Rules that no Command can hold are in `docs/engineering-practices/ENGINEERING_PREFERENCES.md` at the repository root and are enforced by a reviewer that did not write the code.

## 6. Deployment Architecture

**Command:**

```bash
none
```

_Not yet established._ The mechanism chosen is a k3d cluster started with one command, Strimzi for Kafka, plain YAML with Kustomize overlays, and one Dockerfile per service with base images pinned by digest (`ADR-tech-0012`, `ADR-tech-0013`, `docs/stack/DEFAULTS.md` C-035, C-036). The one-command start is the first phase's acceptance test. No manifest exists, and `k3d`, `kubectl` and `kustomize` are not installed. Manifests are Kustomize bases under `deploy/base/` and overlays under `deploy/overlays/`; every overlay lists `deploy/components/hardened-workload` (Section 4, least privilege), so a workload added to an overlay is hardened without editing its manifest, and `trivy config` in the gate fails it if it is not. Delivery to a hosted environment and GitOps are deferred (`docs/stack/DEFERRED.md` C-041, C-042).

## How to Maintain

Run `rushmore update` when one of these happens:

- The first Python file of a service is written: wire `mypy`, ruff config and the `N` rules into Section 3's Command, and set Section 2's Command to `uv run pytest`.
- The first Gradle build exists: choose and wire the Java formatter, Checkstyle, ErrorProne and NullAway, and set Section 2's Java Command.
- The frontend language is decided: write its Section 3 rules and the console's Router rows.
- A hook or workflow file is added: fill Section 5's Command.
- A manifest or the one-command cluster start exists: fill Section 6's Command.
- An entity kind first appears that the Router does not list (a Server Action, a new Kafka topic family, a second ADR number series): add its row.
- A `docs/adr/tech/` pin changes: regenerate `docs/rushmore/entity-router-polyglot.md`.
- A review-only rule is adopted or retired: record it in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
