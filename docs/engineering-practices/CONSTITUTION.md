<!-- markdownlint-disable MD013 -->
<!-- The repository has no markdownlint config; the default 80-column MD013 fails every prose line and table row of this file. -->

# Constitution

Engineering architecture of the HSL transit event platform: a Python and Java service monorepo on Kafka, run on a nonprod Kubernetes cluster on a rented server, deployed from manifests in the repository by a command on the developer's machine.

Section 1's Command stays `none`: its checks are the Enforcement cells of the Router's rows. The mechanism is the contract; the product is described in `CONTEXT.md` and `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md`.

Constraints (versions, pins, test-rigor and totality rules) are listed with their enforcement in `docs/stack/CONVENTIONS.md`; this file records the mechanism that runs them and is not a second copy of the rules.

## 1. Feature Architecture

**Command:**

```bash
none
```

### Layering

Why the layers are drawn this way: [LAYOUT.md](LAYOUT.md).

- One directory per service under `services/`, named as the architecture names it.
- Services: `hfp-feed-ingest` (Python), `live-processor` (Java, Kafka Streams, its own Gradle build), `console-server` (Java, Spring Boot), `console-client` (React, TypeScript with `strict`), `refinement-processor` (Python, PySpark), `drill-processor` (language not decided).
- Release 2 adds `history-processor` and `marts-processor` (Python).
- `services/mosquitto/` is not a service of the platform: it holds the Dockerfile of the test broker, which nonprod always runs (Section 6).
- Shared artifacts sit outside `services/`: `schemas/` (Avro source), `contracts/`, `deploy/`, `skaffold.yaml` (the services stage of the deploy), `tests/` (`browser/`, the Playwright project), `docs/` and `scripts/`.
- `contracts/` holds JSON Schema for the pushed messages, the server-time answer and a scenario, the event-log record, and OpenAPI when a document exists.
- `deploy/` holds the Kustomize base, overlays and components, and the k3d cluster file `deploy/k3d/cluster.yaml`.
- `scripts/` is grouped by purpose: `checks/` (run by the gate), `generate/`, `feed/` (scenario model, publisher, HFP sampling), `cluster/` (nonprod deploy, run, tunnel, images).
- `scripts/server/` is run over SSH on the rented server, in bash because a fresh server has no fish.
- `scripts/dev/` holds tools a session runs around one command or file; no gate step or deploy runs them.
- What a person runs is a mise task in `mise.toml`; the rest of `scripts/` has none.
- `scripts/feed/measure_stage_age.py` and `measure_ingest_threads.py` stay for open question PQ-12.
- Data from outside the process enters through one boundary class or package, is parsed over its whole shape into the project's own types, and only those types flow inward.
- The boundary is a `<Shape>Mapper` in `live-processor` and `console-server`, and a `parsing` package of pydantic models in the Python services.
- Dependencies point inward: adapters, then application, then domain.
- `console-server`, `hfp-feed-ingest` and `refinement-processor` are hexagonal, after the [presets](LAYOUT.md#hexagonal-presets). Where a service departs from its preset, its README says so.
- Java has `domain`, `application` (with `application/port/inbound` and `application/port/outbound`), `adapter/` and `config`. Ports, configs, controllers and filters live in their layer folder, with no `controllers/` or `filters/` folder.
- Python keeps its package under `src/<package>/` with `domain`, `application` and `adapters`: role words are class suffixes, modules are named by concept and there are no kind folders.
- Python splits `adapters/` into `inbound/` and `outbound/`, and keeps its ports in `ports/inbound.py` and `ports/outbound.py` inside the core folder. These direction folders are not kind folders.
- Inbound is what a service consumes as its work and what it is asked (reading Kafka, a health probe). Outbound is what it produces and what it asks (writing Kafka, a schema registry lookup).
- Setup shared by both sides sits directly in `adapters/` (`spark_session.py`).
- `refinement-processor`'s `application` may use DataFrame operations and import PySpark, deliberately. Kafka and storage input and output stay in `adapters/inbound` and `adapters/outbound`.
- `refinement-processor`'s Kafka adapter in `adapters/inbound` drives the use case, as an inbound adapter is given the inbound port (check: `ast-grep` rule `use-case-starts-no-query`).
- `console-client` is laid out in Feature-Sliced Design under `src/`.
- Project-wide numbers, each with the sample it was sized from, live in the root `project.toml`, as does the map style URL (`[map] style_url`). `vite.config.ts` reads the file and the code uses it directly.
- `console-server` does not read `project.toml` at run time: its own `platform.stop-event.max-event-ahead` is held equal by `StopEventSettingsTest`.
- `shared/base/` at the repository root holds the options the client and `tests/browser` share.

### Seams

- New code routes through these shared mechanisms rather than reimplementing them.
- Avro schemas are generated for Java and Python from one source file in `schemas/`; a service never hand-writes a record class.
- The console's message types are generated from the `contracts/` schemas; `check_schema_regen.fish` fails on drift.
- The Bucket4j `RateLimitFilter` in `console-server` covers every state-changing endpoint (`ADR-tech-0016`).
- Metrics go through Micrometer in Java and the Prometheus client in Python (`docs/stack/DEFAULTS.md` C-032, C-033).
- Logs are structured lines to standard output; console-server writes one Elastic Common Schema JSON object per line (`logging.structured.format.console: ecs`), message in `message`, level in `log.level`.
- console-server's metrics are on management port 8081, never on the published NodePort.
- The SLI reads `ingest_to_console_seconds`, which uses one clock, and never an age from Event time, most of which is clamped to 0 on this host.
- Settings are read once, in a settings model per service, never through a bare environment read elsewhere. The ingest's test mode is one of them, `TEST_ENVIRONMENT`.
- The test broker is fed from a scenario (`contracts/scenario.schema.json`) sent by `scripts/feed/publish_scenario.py` (by hand: `mise run feed:publish <scenario>`).
- Browser specs and manual play go through the scenario publisher rather than building HFP topics and payloads of their own.
- Exceptions to the scenario publisher: the one warm-up report of `scripts/cluster/lifecycle/health.fish`, and the ingest's integration tests, which publish to a broker they start.
- Where a concern has no seam yet (retry and backoff policy, a shared HTTP client for the timetable fetch), none is chosen; the first second use adds one.

### Role words

- A type's name ends in one of these, role before construct.
- Exempt: glossary nouns, generated code, the entry class, framework-required names.
- A glossary noun still takes the construct word the language preset requires.
- A module of functions is named by its concept.
- When no word fits, use a new one and add it here as `unapproved`.
- Meanings and sources: `references/definitions/ROLE-WORDS.md` of the `rushmore` skill. The Java `audit` compares type names with the words below.

| Word                                                               | Language   | Meaning                                                                       | Status     |
| ------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------- | ---------- |
| `Service`                                                          | core       | carries out one use case                                                      | listed     |
| `Controller`                                                       | core       | receives requests and answers them                                            | listed     |
| `Consumer`                                                         | core       | takes messages from a broker or stream                                        | listed     |
| `Filter`                                                           | core       | inspects or rejects what passes through a chain                               | listed     |
| `Mapper`                                                           | core       | converts one shape into another                                               | listed     |
| `Broadcaster`                                                      | core       | sends one thing to many listeners                                             | listed     |
| `Buffer`                                                           | core       | holds a bounded window of recent items and hands out copies                   | listed     |
| `Metrics`                                                          | core       | records measurements                                                          | listed     |
| `Error`                                                            | core       | a failure that is raised                                                      | listed     |
| `Record`, `Enum`                                                   | Java       | a `record` type, an `enum` type, spelled as the suffix                        | listed     |
| `Exception`                                                        | Java       | spells `Error`                                                                | listed     |
| `Read`, `Series`                                                   | Java       | one pass of reading stored items; values ordered in time                      | listed     |
| `Error`                                                            | Python     | spelled `...Error`                                                            | listed     |
| a core word as a PascalCase suffix, the kebab-case file ends in it | TypeScript | no spelling of `Error` is listed                                              | listed     |
| `Subscriber` (`StreamSubscriber`)                                  | Java       | one browser connection: its emitter, bounded queue and send loop              | listed     |
| `Emitter` (`OpeningSseEmitter`)                                    | Java       | a Spring `SseEmitter` subclass that runs a hook when its response is attached | listed     |
| `Lease` (`SendPermitLease`)                                        | Java       | a held send permit that is given back once                                    | listed     |
| `Producer` (`EventLogProducer`)                                    | Python     | writes records to a topic                                                     | listed     |
| `Item` (`StreamItem`)                                              | Java       | one of the closed set of things a subscriber sends                            | listed     |
| `Window` (`SweepWindow`)                                           | Java       | decides when a buffer's next sweep is due, counted in Event time              | listed     |
| `Fixture` (`SwitchDefaultFixture`)                                 | Java       | source that exists only to trip a build rule, under `src/ruleFixtures`        | listed     |
| `Validator` (`PushContractValidator`)                              | Java       | checks a message against its contract schema, in a test                       | listed     |
| `Factory` (`SamplePositionFactory`)                                | Java       | builds sample values for tests                                                | listed     |
| `Client` (`SseTestClient`)                                         | Java       | reads a server's response over its protocol, in a test                        | listed     |
| `Forwarder` (`TcpForwarder`)                                       | Java       | relays TCP connections to a target until closed, in a test                    | unapproved |
| `Processor` (`VehicleCleaningProcessor`)                           | Python     | the per-key operator Spark runs, `application/vehicle_cleaning_processor.py`  | listed     |
| `Listener` (`QueryHealthListener`)                                 | Python     | is told of a framework's events and acts on each                              | listed     |
| `State` (`HealthState`)                                            | Python     | process-wide values that change while the process runs                        | listed     |
| `Handler` (nested in `health_server`)                              | Python     | answers the requests of an HTTP server                                        | listed     |
| `Recorder` (`OutboundRecorder`)                                    | Python     | keeps what a test's subject handed it, for the assertions to read             | listed     |
| `Page` (`ConsolePage`)                                             | TypeScript | a page object of the browser tests: one page's locators and actions           | listed     |
| `Window` (`VisibleWindow`)                                         | TypeScript | a browser window a probe looks through: its page and what the page reported   | listed     |
| `Probe` (`Probe`)                                                  | TypeScript | the function `look.ts` runs in a window                                       | listed     |

### Naming rows

- Before naming a unit, read the row for its kind in [the Router](../rushmore/entity-router-polyglot.md).

## 2. Testing Architecture

**Command:**

```bash
uv --directory services/hfp-feed-ingest run pytest
uv --directory services/hfp-feed-ingest run pytest -m integration
uv --directory services/refinement-processor run pytest
uv --directory services/refinement-processor run pytest -m integration
./gradlew :console-server:test
pnpm --dir services/console-client run test
uv run pytest scripts/feed/tests
mise run browser:page-load
mise run browser:scenario-map
mise run browser:property
mise run browser:building-tiles
```

### Tiers

- Unit and logic: JUnit 5, pytest, Vitest.
- Topology: Kafka Streams test driver, no broker.
- Integration: Testcontainers.
- Boundary (contracts of `ADR-tech-0017`): the browser with the real `console-server` in the nonprod cluster, and the event schemas in the integration tests of the services that write and read the topics.
- End-to-end: Playwright in `tests/browser`, driving the page against the nonprod cluster.
- Tier choices: `docs/stack/DEFAULTS.md` C-024 to C-028.

### Layout

- Java keeps the Gradle layout, `src/test/java` mirroring `src/main/java`, that ecosystem's split convention.
- Python takes nested `tests/` folders in the package of the module under test (rushmore ADR 0017).
- The console keeps `<Unit>.test.ts(x)` beside its unit.
- A service's integration tests live inside the service.
- Cross-service tests are end-to-end only and live in the top-level `tests/` tree, one project per toolchain: `tests/browser`, a Node project.
- An end-to-end test sends its input through the test broker and asserts only what the page shows or receives (EP-16, review-only).
- What a topic, a schema or a dead letter holds is asserted by the service that writes it (EP-16).
- `tests/browser` follows the [four-layer testing preset](TESTING.md#browser-tests): cases in `specs/`, shared steps and test data in `dsl/`, protocol drivers in `drivers/`.
- `drivers/` is grouped by what it drives and `dsl/` by subject (`drivers/console/console-page.ts` is the console's page object).
- `specs/` keeps one folder per Playwright project, because the folder decides the project and its measured timeout.
- `tests/browser/fixtures.ts` builds the drivers and hands the page object to the specs.
- The one departure from the preset: a spec may use a driver directly until a second spec needs the same step, which then becomes a word in `dsl/`.
- Review only: a page object holds no assertion, a step two specs share is in `dsl/`, and titles and `dsl` words are in domain language.

### Test names

- File, case and tier names: the Verification/Support rows of [the Router](../rushmore/entity-router-polyglot.md).

### Setup

- The ingest's integration tests need the `mosquitto:dev` image; the processor's need the `refinement-processor:dev` image and about 2.5 GB of free memory.
- A browser spec belongs to a Playwright project by its folder under `tests/browser/specs/`; one outside these folders runs in none.
- `mise run browser:<project>` runs one project (`playwright test --project=<project>` through `cluster.fish run --`).
- Browser specs are run by hand, and by `mise run gate:browser` for the files it names, never by CI.
- Browser specs need `mise run nonprod:deploy` first when the working tree changed.
- `uv run pytest` from the repository root runs the scenario model's tests only; a service suite needs `--directory services/<service>`, or a path inside the service.

### Rigor

- The seven test-rigor rules are stated per layer in `docs/stack/CONVENTIONS.md`, with their enforcement.
- Black-box, 3:1 ratio, boundary values, assertion depth and oracle provenance are review-only.
- PIT and mutmut are the chosen mutation tools, and no job runs them.
- Random order is `MethodOrderer.Random`, `pytest-randomly` and Vitest's shuffle.
- Coverage tools are chosen (JaCoCo, coverage.py, the frontend runner's own; `docs/stack/DEFAULTS.md` C-030); none is wired and there is no threshold.
- Generated tests, held by no tool: many cases are for pure logic and run inside the service; a generated run that crosses a real broker or the whole stack is one of a few.
- Generated tests, held by no tool: a seed comes from the run (`conftest.py`, `build.gradle.kts`, the spec) and is printed; no seed is committed.
- Every random run prints its seed; [replay with it](TESTING.md#replaying-a-random-run).
- console-server's class and method order is random too, and that seed is not printed.
- Generated tests, held by no tool: a stack spec uses new vehicle numbers of operator 9000 in every run, and waits for a report it published last (a sentinel) instead of sleeping.
- How to verify a change depends on what changed: follow [Verifying a change](TESTING.md#verifying-a-change).

### Running

- One command runs one case, one file or the whole suite: [commands](TESTING.md#edit-run-loop).
- The whole suite, browser specs aside, runs in `gate.fish --full` (Section 5), once per plan and not after each edit.
- Each plan task names the test that proves it, so an executor runs that test and not the suite.
- A file too slow for an edit-run loop is split, or gets a smaller tier beside it.
- A failing run names the case, shows expected against actual and prints the path of the full log.
- A selection that matches no test fails. A passing run reports the cases it ran, so an empty run cannot read as clean.
- Test scratch lives on disk. A test removes its own scratch (`EP-07`).
- A RAM-backed temp directory on another host is checked before a test relies on size.
- Frame-time measurement is run by hand, with no gate step and no pass or fail: `mise run perf:frame-baseline`, `mise run perf:trace-zoom` ([how](PERFORMANCE.md)).
- Performance findings and open questions go in `PERFORMANCE.md`; a mistake made along the way goes in `LESSONS_LEARNED.md`, without its numbers.

## 3. Style Architecture

**Command:**

```bash
ruff check . && ruff format --check .
ast-grep scan
uv run sqlfluff lint $(git ls-files '*.sql')
uv --directory services/hfp-feed-ingest run mypy src/hfp_feed_ingest
uv --directory services/refinement-processor run mypy src/refinement_processor
uv --directory services/hfp-feed-ingest run env PYTHONPATH=src lint-imports --no-cache
uv --directory services/refinement-processor run env PYTHONPATH=src lint-imports --no-cache
./gradlew :console-server:checkstyleMain :console-server:checkstyleTest :console-server:compileJava
pnpm --dir services/console-client exec tsc --noEmit
pnpm --dir services/console-client exec steiger ./src --fail-on-warnings
pnpm --dir services/console-client run lint
pnpm --dir services/console-client run format:check
pnpm --dir tests/browser run lint
pnpm --dir tests/browser run format:check
pnpm --dir tests/browser exec tsc6 --noEmit
pnpm --dir shared/base exec tsc6 --noEmit
```

### Choices

- The Java formatter is not chosen: Spotless with google-java-format is the proposal.
- A `tests/` folder in a package that an import-linter contract covers has an `__init__.py`: without one `lint-imports` does not see its modules and still passes.
- A Python core takes no adapter or transport library through `importlib` or `__import__`, which the contracts do not see.
- A new library console-server's core must not see is added to `ArchitectureTest`.
- PySpark code writes set-based reshaping in `.sql` files beside the adapter that runs them, run through `adapters/sql_query.py`.
- The `ast-grep` rules in `sgconfig.yml` refuse SQL text in a Python string; what they do not see is listed in that file's header, and a review reads for it.
- `shared/base/` is the private workspace package `@transit-feed/config`, which the two TypeScript packages import by name (`workspace:*`, `tsconfig.base.json` by `extends`), adding only what is their own.
- The frontend uses no `innerHTML` and no `dangerouslySetInnerHTML`.
- The console reads its store through the bound hook (`useVehicleStore`).
- The frame loop reads the store outside React with `getState` and `subscribe`, which the zustand rules do not see, so a review reads those calls.

### Comments

- The starting position is no comment.
- A comment earns its place only at a different abstraction level than the code beneath it: a one-way door, an empirically observed tool behaviour pinned to a version, what is deliberately not checked.
- A comment that restates the code is removed.

### Totality

- A frontend `catch` names the error class it expects and rethrows any other.

### Toolchain

- `package.json` aliases `typescript` to `@typescript/typescript6` and `@typescript/native` to TypeScript 7, because `typescript-eslint` refuses 7.0, which ships no API.
- The TypeScript alias goes when `typescript-eslint` supports TypeScript 7.1.

## 4. Security Architecture

**Command:**

```bash
gitleaks git . --no-banner --redact && gitleaks dir . --no-banner --redact
mise run gate:scan   # OSV-Scanner, Trivy tree scan, image build, Trivy image scan and the remote image scan
```

### Secrets

- Secrets live in Kubernetes Secret objects and never in images or the repository (`docs/stack/DEFAULTS.md` C-034).
- The cluster's client key lives in the developer's `~/.kube/config` (`hsl-nonprod`), never in the repository.

### Dependencies

- Hard constraint: `trivy` and `osv-scanner` run only through `scripts/checks/gate.fish`, so a developer and CI run the same command.
- A version that has a fix is upgraded, never ignored.
- A transitive npm package with a fixable advisory is pinned past it by an exact-version [override](SECURITY.md#transitive-npm-advisories), then OSV-Scanner and `trivy fs` re-run over the lockfile.
- A new version of an approved artifact is adopted without asking only when every [adoption condition](SECURITY.md#adopting-a-new-version) holds; anything else needs the user's approval.
- Base images are bumped by tag and digest together.
- The findings of the `mosquitto:dev` base image are fixed by version-pinned `apk` upgrades in `services/mosquitto/Dockerfile`, not accepted.
- The `apk` upgrades of `services/mosquitto/Dockerfile` go when a base with those versions is pinned.
- A remote image (one this repository does not build) is added only by the [remote image steps](SECURITY.md#adding-a-remote-image): pinned by digest, approved by a human before install, scanned.

### Findings

- Policy lives in `trivy.yaml` and `osv-scanner.toml`, read by the gate and every workflow. Do not repeat a setting in a script or a workflow.
- An accepted finding goes in `.trivyignore.yaml` (or `osv-scanner.toml`) with a statement and an expiry (`expired_at`), narrowed by `paths` or `purls`.
- A finding with a fix is fixed, not accepted. The exceptions are the [recorded ones](SECURITY.md#exceptions-to-fix-never-accept).
- Kafka's custom resource is outside Trivy's Kubernetes checks.
- `trivy image` reads no OS and no package list from `console-client:dev` (its final stage is `busybox`), so its pass says nothing about vulnerabilities in that image.
- Some images are [not seen by the remote image scan](SECURITY.md#images-the-remote-scan-does-not-see) and are not covered.

### Hardening

- Hard constraint (least privilege): every image ends with `USER 10001:10001`, a numeric user needing no `/etc/passwd` entry, and a final stage without a package installer.
- Two recorded [exceptions](SECURITY.md#images-that-keep-a-package-installer) keep `apt` in the final stage: `hfp-feed-ingest` with `refinement-processor`, and `console-server`.
- Every overlay lists `deploy/components/hardened-workload/`, and a workload states only what differs: its own `ServiceAccount`, a writable `emptyDir`.
- A workload with init containers also states the annotation `hardening.local/init-containers: "true"`.
- No workload mounts a service account token except the vendored Strimzi operator and Prometheus.
- No workload is bound to `cluster-admin`.
- The nonprod server is reached only over SSH. `scripts/server/harden.sh` and `bootstrap.sh` hold its setup; a change to a pin there is a new approval.
- Docker's daemon default binds published ports to `127.0.0.1`, because a published port bypasses the firewall's input chain ([detail](SECURITY.md#published-ports)).
- The k3d API server, the console's NodePort and the registry are each published on `127.0.0.1` only (`deploy/k3d/cluster.yaml`).
- Skaffold is a pinned tool of the deploy (`mise.toml`).

## 5. Architecture Enforcement

**Command:**

```bash
mise run gate:fast
```

### Gates

What each gate mode runs: [GATE.md](GATE.md).

- Before each commit, `.githooks/pre-commit` runs `gate.fish --fast` (Section 3's static checks except the Gradle ones, and Section 4's secret scan).
- The hook skips a commit that stages only `.planning/` files.
- The hook is off in a fresh clone: activate it once with `git config core.hooksPath .githooks`.
- GitHub Actions workflows run the gate in CI (`docs/stack/DEFAULTS.md` C-039).
- `actionlint` checks only a workflow's syntax; whether a run passed is read with `gh run list`, never inferred from the file.
- A plan runs the checks of the paths it touches (Section 2: the named test; for the console `pnpm --dir services/console-client run test` and `run build`).
- The gate runs once at the end of a run of plans that execute one after another, and once per plan only when plans run alone.
- `--fast` holds no test suite, so its pass says nothing about a change that only touches code under test.
- The gate is `scripts/checks/gate.fish`; each mode is also a `gate:` mise task, and the hook and the workflows call the script itself.
- CI never deploys to nonprod. No workflow runs the browser specs, so the path from the feed to the map is held only by a run by hand.
- A new scan is a gate step first and a workflow call second, never a workflow-only command.

### Tooling

- An existing tool comes before a new script.
- Before a check, wrapper, downloader, generator or cluster helper is written as a script, the plan names the [existing means](GATE.md#existing-tool-before-script) that could do the job and why each falls short.
- The script is written only when none fits, and its header names what was tried.
- A new tool needs the user's approval and a pin (Section 4).
- When a tool takes over a script's job, the change that adopts the tool deletes the script.

### Review

- Rules that no Command can hold are in `docs/engineering-practices/ENGINEERING_PREFERENCES.md` and are enforced by a reviewer that did not write the code.

## 6. Deployment Architecture

**Command:**

```bash
mise run nonprod:deploy
```

### Steps

The cluster, its ports, volumes and subcommands: [NONPROD.md](NONPROD.md).

- The server is set up once; a fresh one gets `mise run server:harden <ssh host>` and then `mise run server:bootstrap <ssh host>`.
- The cluster is created by the first deploy.
- `mise run nonprod:deploy` deploys the working tree, uncommitted work included (stages in `scripts/cluster/lifecycle/deploy.fish`).
- Run a command against a healthy cluster with `mise run nonprod:run -- <command>`, which gives it the test broker at `127.0.0.1:18883`.

### Conventions

No check enforces these naming and grouping agreements.

- Strimzi runs Kafka, the manifests are plain YAML with Kustomize overlays, and each service has one Dockerfile with base images pinned by digest (`ADR-tech-0013`, `docs/stack/DEFAULTS.md` C-035, C-036).
- A thing with several operations is one entry point with subcommands, never one script per verb: `scripts/cluster/cluster.fish <deploy|run|open|close|status|metric|stream>`.
- The entry point does the shared setup once (usage, tools, repository root, sourcing) and dispatches to one function per subcommand.
- A sourced file sits in the folder of its concern (`lifecycle/`, `deploy/`), is named for what it holds and has no shebang; only what the entry point shares sits beside it (`command_line.fish`).
- No catch-all folder: nothing named `lib`, `utils`, `common` or `helpers`.
- The overlays of the nonprod deploy are `deploy/overlays/nonprod/<n>-<stage>`, numbered in apply order.
- `deploy/overlays/services` is the services stage without test mode, which `nonprod/3-services` builds on and the gate checks as a real overlay.
- A new runnable script gets a task in `mise.toml` in the same change, named `<scope>:<verb>[-<object>]` for an action and `<scope>:<noun>` for a reading (`nonprod:status`).
- The scope is a singular noun for what the task acts on, never a verb: `nonprod`, `gate`, `browser`, `feed`, `image`, `schema`, `probe`, `perf`, `server`, `dev`.
- `gate` has one task per mode of `gate.fish`, and `browser` one per Playwright project, named for it.
- The verbs are a closed set: `build`, `check`, `close`, `open`, `deploy`, `generate`, `harden`, `bootstrap`, `log`, `look`, `measure`, `publish`, `register`, `render`, `run`, `sample`.
- A reading has no verb (`frame-baseline`, `trace-zoom`, `metric`, `stream`).
- A task has a `description` that says what it does and, when it changes something outside the repository, that it does. The task calls the script and the logic stays there.
- A sourced file and a gate step get no task.
- A person, the Zed tasks (`.zed/tasks.json`) and the docs name the task.
- Every subcommand of `cluster.fish` has a mise task of its name, `nonprod:<subcommand>`.

### Cautions

- Test mode is the ingest reading a Mosquitto in the cluster instead of HSL's broker, and on nonprod it is never off.
- Nonprod is never paused: there is no command that stops it.
- Retention caps in the manifests are the rule: k3d does not enforce a claim's size.
- `deploy` and `run` share one lock, so a deploy never changes the cluster under a test run.
- `close` does not look at the lock and ends the tunnel under a running `run`.
- `status`, `metric` and `stream` take no lock, so they work while a deploy or test run holds it and while the cluster is unhealthy.
- Nothing recovers nonprod without a deploy, and there are other [known limits](NONPROD.md#known-limits), none fixed.
- A prod environment and GitOps are deferred (`docs/stack/DEFERRED.md` C-041, C-042).
- Prod comes when the app is to be public, and the live HSL feed waits for it.

## How to Maintain

Run `rushmore update` when one of these happens:

- A service with no code yet gets its first file (`live-processor`, `drill-processor`): add its tests and checks to the Commands of Sections 2 and 3 and to the gate, and write its Router rows.
- The Java formatter is chosen: write it into Section 3's Command and its rules, and drop the "not chosen" statement.
- A hook, workflow or gate mode is added or changed: update Section 5, and for a gate mode its `gate:` task in `mise.toml`.
- A script a person runs is added, renamed or deleted: add, rename or delete its task in `mise.toml` in the same change.
- A test kind, a property-testing library or the way a run prints its seed is added or changed: update Section 2 and the Router's test rows.
- A nonprod overlay, `skaffold.yaml`, `deploy/k3d/cluster.yaml` or a server script in `scripts/server/` changes: update Section 6, and Section 4 for a pin or a published port.
- The lock, the tunnel or the commands of `cluster.fish` change: update Section 6, and Section 4 for a pin or a published port.
- A prod environment is added: add its overlays, its deploy and the place the live feed runs to Sections 5 and 6, and record where the measurements that need live vehicles can run.
- A manifest, overlay or cluster step is added or changed: update Section 6.
- A third-party image is added or its pin changes: follow the remote image rule in Section 4 (no gate edit is needed).
- A tool or dependency source is added without a pin: add its lock artifact and a drift check to Section 4.
- A workload is given a service account token, a `hostPath` or a ClusterRole: record the exception and its accepted Trivy finding in Section 4, and add its wait to the deploy (Section 6).
- A `promtool` build matching the Prometheus image's minor version exists: bump the pin in `mise.toml` with its comment, and drop the [version-gap clause](GATE.md#gate-modes).
- A unit or code area is added that no gate Command covers: extend the gate.
- An entity kind first appears that the Router does not list (a Server Action, a new Kafka topic family, a second ADR number series): add its row.
- A `docs/adr/tech/` pin changes: regenerate `docs/rushmore/entity-router-polyglot.md`.
- The map style, the map or deck.gl library, the trail or playhead code, or the host's GPU path changes: re-run the headed [frame-time measurement](PERFORMANCE.md#how-to-measure), compare with the numbers recorded there, and update them there.
- A measurement that needs live vehicles cannot run on nonprod, which is in test mode: it [waits for the prod environment](PERFORMANCE.md#where-the-live-measurements-can-run).
- A review-only rule is adopted or retired: record it in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
