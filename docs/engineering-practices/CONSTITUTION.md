<!-- markdownlint-disable MD013 -->
<!-- The repository has no markdownlint config; the default 80-column MD013 fails every prose line and table row of this file. -->

# Constitution

Engineering architecture of the HSL transit event platform: a Python and Java service monorepo on Kafka, run on two Kubernetes clusters on one rented server from manifests in the repository: nonprod deployed by a command on the developer's machine, prod by signed releases that it pulls.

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
- `contracts/` holds JSON Schema for the pushed messages, the server-time and history answers and a scenario, the event-log record, and OpenAPI when a document exists.
- `deploy/` holds the Kustomize bases, components, stacks and overlays, and under `deploy/server/` what runs outside Kubernetes: the k3d cluster files in `deploy/server/k3d/` and the front proxy's routes and networks in `deploy/server/front-proxy/`.
- Prod's stages are `deploy/overlays/prod/`; what both environments share is `deploy/stacks/`.
- `scripts/cluster/prod.fish` sets prod's cluster up and reads it, and `scripts/cluster/deploy/publish.fish` publishes its releases.
- Before adding a file under a folder that holds a `router.md`, place it by that file ([scripts](../../scripts/router.md), [deploy](../../deploy/router.md), [shared](../../shared/router.md), [docs](../router.md)).
- What a person runs is a mise task in `mise.toml`; the rest of `scripts/` has none.
- `scripts/feed/measure_stage_age.py` and `measure_ingest_threads.py` stay for open question PQ-12.
- Data from outside the process enters through one boundary class or package, is parsed over its whole shape into the project's own types, and only those types flow inward.
- The boundary is a `<Shape>Mapper` in `live-processor` and `console-server`, and a `parsing` package of pydantic models in the Python services.
- Dependencies point inward: adapters, then application, then domain.
- `console-server`, `hfp-feed-ingest` and `refinement-processor` are hexagonal, after the [presets](LAYOUT.md#hexagonal-presets). Where a service departs from its preset, its README says so.
- Java has `domain`, `application` (with `application/port/inbound` and `application/port/outbound`), `adapter/` and `config`. Ports, configs, controllers and filters live in their layer folder, with no `controllers/` or `filters/` folder.
- In Java, use cases sit in `application/service`, and each adapter under `adapter/inbound/<system>` or `adapter/outbound/<system>`, such as `web`, `kafka` and `stream`.
- A Java record, enum or exception sits in a `records/`, `enums/` or `exceptions/` folder of its layer. The stream's own controller sits in `adapter/outbound/stream`.
- Python parse functions sit in `application/parsing`.
- Python keeps its package under `src/<package>/` with `domain`, `application` and `adapters`: role words are class suffixes, modules are named by concept (a use case module ends in `_service`) and there are no kind folders.
- Python splits `adapters/` into `inbound/` and `outbound/`, and keeps its ports in `ports/inbound.py` and `ports/outbound.py` inside the core folder. These direction folders are not kind folders.
- Inbound is what a service consumes as its work and what it is asked (reading Kafka, a health probe). Outbound is what it produces and what it asks (writing Kafka, a schema registry lookup).
- Setup shared by both adapter sides sits directly in `adapters/` (`sql_query.py`). `refinement-processor`'s Spark session is wiring at the entry layer (`spark_session.py`), since `__main__` and `upkeep` both build one.
- `refinement-processor`'s `application` may use DataFrame operations and import PySpark, deliberately. Kafka and storage input and output stay in `adapters/inbound` and `adapters/outbound`.
- A new adapter module of `refinement-processor` is added to the `adapters are independent` contract in its `pyproject.toml`, which names modules one by one.
- `refinement-processor`'s Kafka adapter in `adapters/inbound` reads and decodes, and calls the use case it is given with the frame. The use case hands its result to the write port it is given and starts no query itself (check: `ast-grep` rule `use-case-starts-no-query`).
- `console-client` is laid out in Feature-Sliced Design under `src/`.
- A UI task of `console-client` reads [DESIGN-SYSTEM-RULES.md](DESIGN-SYSTEM-RULES.md) first.
- Project-wide numbers, each with the sample it was sized from, live in the root `project.toml`, as does the map style URL (`[map] style_url`). `vite.config.ts` reads the file and the code uses it directly.
- `console-server` does not read `project.toml` at run time: its own `platform.stop-event.max-event-ahead` is held equal by `StopEventSettingsTest`.
- Code and settings that several build units use sit in `shared/`, split into `configs/` and `libs/` as its [router](../../shared/router.md) says.
- The Python workspace members are `shared/libs/event-log/python`, `shared/libs/observability/python` and `shared/libs/container-fixtures/python`; the Java project `shared/libs/event-log/java` is `:event-log-client`.
- A Python member is virtual (`package = false`): a service depends on it and puts its `src` on each of its import paths (`pythonpath`, `mypy_path`, `PYTHONPATH`) and its package into its image.
- `shared/libs/schema-registry/python/schema_registry.py` registers and checks the subjects. It is no workspace member but a script run by path: by the gate, nonprod's deploy, the test fixtures and, inside the ingest's image, prod's Job `schema-registration`.
- `shared/configs/typescript/` holds the options the client and `tests/browser` share.
- `shared/configs/java/buildSrc/` holds the Java convention plugin, and `shared/configs/java/checkstyle.xml` is the one Checkstyle file. Every Java project applies the plugin: one without it is compiled with none of the checks.

### Seams

- New code routes through these shared mechanisms rather than reimplementing them.
- The Kafka producer, Confluent's header and the latest-schema lookup come from `event_log_client`; a Java service consumes with replay through `ReplayingConsumer` and a `RecordHandler` of `:event-log-client`.
- A Python service writes its log lines and answers its probes and scrape through `service_observability`, and keeps its own event names and health state.
- Avro schemas are generated for Java and Python from one source file in `schemas/`; a service never hand-writes a record class.
- The console's message types are generated from the `contracts/` schemas; `check_schema_regen.fish` fails on drift.
- Request-rate and stream limits are Traefik middlewares in `deploy/stacks/front/`, never a servlet filter in `console-server` (amended `ADR-tech-0016`).
- The one exception is a filter that bounds the heap which answers still being written hold, whoever asks and however often: `HistoryMomentsLimitFilter`, for past moments (`ADR-tech-0016`).
- Metrics go through Micrometer in Java and the Prometheus client in Python (`docs/stack/DEFAULTS.md` C-032, C-033).
- Logs are structured lines to standard output; console-server writes one Elastic Common Schema JSON object per line (`logging.structured.format.console: ecs`), message in `message`, level in `log.level`.
- console-server's metrics are on management port 8081, never on the published NodePort.
- An alert is a Prometheus rule in `deploy/base/prometheus/rules.yml` with a case in `rules_test.yml` and a mitigation row in a note of this folder ([TIME_SYNC.md](TIME_SYNC.md)). Nothing delivers alerts yet.
- The SLI reads `ingest_to_console_seconds`, which uses one clock, and never an age from Event time, most of which is clamped to 0 on this host.
- Settings are read once, in a settings model per service, never through a bare environment read elsewhere. The ingest's start-up broker is one of them, `TEST_ENVIRONMENT`; the flag `live-feed` takes over while it runs (Section 6).
- A switch that changes while a service runs is a flag in Flipt, read through OpenFeature, never a setting that needs a restart.
- The test broker is fed from a scenario (`contracts/scenario.schema.json`) sent by `scripts/feed/publish_scenario.py` (by hand: `mise run feed:publish <scenario>`).
- Browser specs and manual play go through the scenario publisher rather than building HFP topics and payloads of their own.
- Exceptions to the scenario publisher: the one warm-up report of `scripts/cluster/lifecycle/health.fish`, and the ingest's integration tests, which publish to a broker they start.
- Where a concern has no seam yet (one retry and backoff policy, a shared HTTP client for the timetable fetch), none is chosen; the first second use adds one.

### Naming rows

- Before naming a unit, spell it from the words of [the Router](../rushmore/entity-router.md), or its departure row there.

## 2. Testing Architecture

**Command:**

```bash
uv --directory services/hfp-feed-ingest run pytest
uv --directory services/hfp-feed-ingest run pytest -m integration
uv --directory services/refinement-processor run pytest
uv --directory services/refinement-processor run pytest -m integration
uv --directory shared/libs/observability/python run pytest
shared/configs/java/gradlew -p shared/configs/java check
pnpm --dir services/console-client run test
mise run dev:check-screenshots
uv run pytest scripts/feed/tests
uv run pytest scripts/checks/tests
mise run browser:page-load
mise run browser:scenario-map
mise run browser:property
mise run browser:building-tiles
```

### Tiers

- Unit and logic: JUnit 5, pytest, Vitest.
- Console components: their stories, run by Vitest in Chromium at 1440×900 and 390×844 with axe, inside `pnpm run test` (`ADR-tech-0026`).
- Console looks: each story of `shared/ui` against a committed image of this machine, by hand and in `gate:browser`, never in CI (`ADR-tech-0027`).
- Topology: Kafka Streams test driver, no broker.
- Integration: Testcontainers.
- Boundary (contracts of `ADR-tech-0017`): the browser with the real `console-server` in the nonprod cluster, and the event schemas in the integration tests of the services that write and read the topics.
- Boundary, the history read path: `console-server` against the real history reader and store (`ADR-tech-0023`), in the integration tests of `refinement-processor`, run by `gate.fish --full`.
- End-to-end: Playwright in `tests/browser`, driving the working tree's page against the server in the nonprod cluster.
- Tier choices: `docs/stack/DEFAULTS.md` C-024 to C-028.

### Layout

- Java keeps the Gradle layout, `src/test/java` mirroring `src/main/java`, that ecosystem's split convention.
- Python takes nested `tests/` folders in the package of the module under test (rushmore ADR 0017).
- A Python `tests/` folder keeps its cases in `unit/` or `integration/`, and the `conftest.py` of an `integration/` folder marks its cases.
- A test of shared code lives in its library.
- The console keeps `<Unit>.test.ts(x)` beside its unit.
- A console component keeps `<unit>.stories.tsx` beside it; the images of the visual comparison are in `services/console-client/visual/baselines/<viewport>/`.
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

- File, case and tier names: the Verification/Support rows of [the Router](../rushmore/entity-router.md).

### Setup

- The ingest's integration tests need the `mosquitto:dev` image; the processor's need the `refinement-processor:dev` and `console-server:dev` images and about 2.5 GB of free memory.
- Container fixtures that both Python services use live in `shared/libs/container-fixtures/python` (`transit_testing`); each `integration/conftest.py` imports them by name.
- The console's suite needs Playwright's Chromium: `pnpm --dir services/console-client exec playwright install --only-shell chromium`.
- A browser spec belongs to a Playwright project by its folder under `tests/browser/specs/`; one outside these folders runs in none.
- `mise run browser:<project>` runs one project (`playwright test --project=<project>` through `cluster.fish run --`).
- Browser specs are run by hand, and by `mise run gate:browser` for the files it names, never by CI.
- The page under test is the working tree's, never one a server hosts: the suite builds it and serves it on this machine (`pnpm --dir services/console-client run preview`), against nonprod's server ([how](TESTING.md#browser-tests)).
- Browser specs need `mise run nonprod:deploy` first when a service or a manifest changed.
- `uv run pytest` from the repository root runs the scenario model's and the repository checks' tests only; a service suite needs `--directory services/<service>`, or a path inside the service.

### Rigor

- The seven test-rigor rules are stated per layer in `docs/stack/CONVENTIONS.md`, with their enforcement.
- Black-box, 3:1 ratio, boundary values, assertion depth and oracle provenance are review-only.
- PIT and mutmut are the chosen mutation tools, and no job runs them.
- Random order is `MethodOrderer.Random`, `pytest-randomly` and Vitest's shuffle.
- Coverage tools are chosen (JaCoCo, coverage.py, the frontend runner's own; `docs/stack/DEFAULTS.md` C-030); none is wired and there is no threshold.
- Generated tests, held by no tool: many cases are for pure logic and run inside the service; a generated run that crosses a real broker or the whole stack is one of a few.
- Generated tests, held by no tool: a seed comes from the run (`conftest.py`, `build.gradle.kts`, the spec) and is printed; no seed is committed.
- Every random run prints its seed; [replay with it](TESTING.md#replaying-a-random-run).
- Java's class and method order is random too, in console-server and `:event-log-client`, and that seed is not printed.
- Generated tests, held by no tool: a stack spec uses new vehicle numbers of operator 9000 in every run, and waits for a report it published last (a sentinel) instead of sleeping.
- How to verify a change depends on what changed: follow [Verifying a change](TESTING.md#verifying-a-change).

### Running

- One command runs one case, one file or the whole suite: [commands](TESTING.md#edit-run-loop).
- The whole suite, browser specs aside, runs in `gate.fish --full` (Section 5), once per plan and not after each edit.
- Java is checked with `shared/configs/java/gradlew -p shared/configs/java check` over every project: a check of console-server alone compiles the library and runs none of its tests or checks.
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
uv run sqlfluff lint --config shared/configs/python/.sqlfluff $(git ls-files '*.sql')
uv --directory services/hfp-feed-ingest run mypy src/hfp_feed_ingest
uv --directory services/refinement-processor run mypy src/refinement_processor
uv --directory shared/libs/container-fixtures/python run mypy src/transit_testing
uv --directory shared/libs/event-log/python run mypy src/event_log_client
uv --directory shared/libs/observability/python run mypy src/service_observability
uv --directory services/hfp-feed-ingest run env PYTHONPATH=src:../../shared/libs/event-log/python/src:../../shared/libs/observability/python/src:../../shared/libs/container-fixtures/python/src lint-imports --no-cache
uv --directory services/refinement-processor run env PYTHONPATH=src:../../shared/libs/event-log/python/src:../../shared/libs/observability/python/src:../../shared/libs/container-fixtures/python/src lint-imports --no-cache
shared/configs/java/gradlew -p shared/configs/java checkstyleMain checkstyleTest compileJava
pnpm --dir services/console-client exec tsc --noEmit
pnpm --dir services/console-client exec steiger ./src --fail-on-warnings
pnpm --dir services/console-client run lint
pnpm --dir services/console-client run format:check
pnpm --dir tests/browser run lint
pnpm --dir tests/browser run format:check
pnpm --dir tests/browser exec tsc6 --noEmit
pnpm --dir shared/configs/typescript exec tsc6 --noEmit
```

### Choices

- The Java formatter is not chosen: Spotless with google-java-format is the proposal.
- A Python core takes no adapter or transport library through `importlib` or `__import__`, which the contracts do not see.
- A new library console-server's core must not see is added to `ArchitectureTest`.
- PySpark and DuckDB code writes set-based reshaping in `.sql` files beside the adapter that runs them; PySpark's run through `adapters/sql_query.py`, which imports Spark, so DuckDB's adapter reads its own.
- The `ast-grep` rules in `sgconfig.yml` refuse SQL text in a Python string; what they do not see is listed in that file's header, and a review reads for it.
- `shared/configs/typescript/` is the private workspace package `@transit-feed/config`, which the two TypeScript packages import by name (`workspace:*`, `tsconfig.base.json` by `extends`), adding only what is their own.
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
gitleaks git . --log-opts="--diff-merges=first-parent --full-history --all" --no-banner --redact --config shared/configs/supply-chain/.gitleaks.toml && gitleaks dir . --no-banner --redact --config shared/configs/supply-chain/.gitleaks.toml
mise run gate:scan   # OSV-Scanner, Trivy tree scan, image build, Trivy image scan and the remote image scan
```

### Secrets

- Secrets live in Kubernetes Secret objects and never in images or the repository (`docs/stack/DEFAULTS.md` C-034).
- Each cluster's client key lives in the developer's `~/.kube/config` (`hsl-nonprod`, `hsl-prod`), never in the repository.
- The images and releases on ghcr.io are [public](SECURITY.md#public-packages): nothing secret goes into either.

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

- Policy lives in `shared/configs/supply-chain/trivy.yaml` and `shared/configs/supply-chain/osv-scanner.toml`, which every command is passed by `--config`. Do not repeat a setting in a script or a workflow.
- An accepted finding goes in `shared/configs/supply-chain/.trivyignore.yaml` (or `shared/configs/supply-chain/osv-scanner.toml`) with a statement and an expiry (`expired_at`), narrowed by `paths` or `purls`.
- A finding with a fix is fixed, not accepted. The exceptions are the [recorded ones](SECURITY.md#exceptions-to-fix-never-accept): shaded jars of the processor image (the Iceberg runtime jar among them), the Flipt image, the Flux controller images, the `node-exporter` image, and the registry image.
- Kafka's custom resource is outside Trivy's Kubernetes checks.
- Some images are [not seen by the remote image scan](SECURITY.md#images-the-remote-scan-does-not-see) and are not covered.

### Hardening

- Hard constraint (least privilege): every image ends with `USER 10001:10001`, a numeric user needing no `/etc/passwd` entry, and a final stage without a package installer.
- Two recorded [exceptions](SECURITY.md#images-that-keep-a-package-installer) keep `apt` in the final stage: `hfp-feed-ingest` with `refinement-processor`, and `console-server`.
- Every overlay and stack lists `deploy/components/hardened-workload/`, and a workload states only what differs: its own `ServiceAccount`, a writable `emptyDir`.
- Two exceptions: `deploy/stacks/platform/` is never rendered alone, so its includers list the component; a front stage takes it from `deploy/stacks/front/` and adds routes only.
- A workload with init containers also states the annotation `hardening.local/init-containers: "true"`.
- No workload mounts a service account token except the Strimzi operator, Prometheus, Traefik and prod's two Flux controllers. Their accepted Trivy findings are in `shared/configs/supply-chain/.trivyignore.yaml`.
- No workload is bound to `cluster-admin`, with one exception: prod's Flux `kustomize-controller` ([why](../adr/tech/0022-gitops-flux-oci-releases.md)).
- Only the job `publish` of `gate.yml` has `id-token: write`: its token [signs the releases](SECURITY.md#signed-releases) prod admits.
- The job `page` of `gate.yml` has `contents: write` and nothing else, to move the branch prod's page is built from; it checks nothing out and uses no action ([why](SECURITY.md#the-page-on-vercel)).
- The server's firewall accepts SSH only. Ports 80 and 443 are the exception, because Docker publishes them past its input chain. `scripts/server/harden.sh` and `bootstrap.sh` hold the setup.
- A change to a pin in a server script is a new approval.
- Docker's daemon default binds published ports to `127.0.0.1`, because a published port bypasses the firewall's input chain ([detail](SECURITY.md#published-ports)).
- Each cluster's API server, and nonprod's `console-server` NodePort and registry, are published on `127.0.0.1` only.
- The front proxy `hsl-front-proxy`, a container outside both clusters, is the one listener on the public address. It passes HTTPS to a cluster by host name ([decision](../adr/tech/0021-front-proxy-traefik-passthrough.md)).
- The front proxy shares a Docker network with each cluster's node only, never a k3d network (`deploy/server/front-proxy/networks.yaml`); `prod:bootstrap` checks the members.
- A public URL ends at Traefik in namespace `hsl-front`, which reaches `console-server` through an ExternalName Service and reads the visitor's address from the front proxy.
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
- `gate.fish` names each shared Python member by hand (its mypy step, its tests, its path for the import contracts), so a new member is added there.
- The matrix of `gate.yml` lists the parts of `--full` by hand and no check compares them, so a part added to `gate.fish` is added to the matrix in the same change.
- The gate is `scripts/checks/gate.fish`; each mode is also a `gate:` mise task, and the hook and the workflows call the script itself.
- CI never deploys to nonprod. No workflow runs the browser specs, so the path from the feed to the map is held only by a run by hand.
- After `gate` passes on `main`, CI publishes a release, which prod applies by itself: what is not meant for prod is not pushed to `main`.
- The job `page` then moves `console-prod` to the released commit and is red until prod's page names it, unless the branch is already past that commit. A red `page` follows a release that has already gone out ([repair](PROD.md#the-page-on-vercel)).
- `gate.yml` is not renamed casually: its run number orders the releases, and its path is in the signing identity ([repair](PROD.md#if-the-signing-identity-changes)).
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

Each cluster, its ports, volumes and commands: [NONPROD.md](NONPROD.md) and [PROD.md](PROD.md).

- The server is set up once; a fresh one gets `mise run server:harden <ssh host>` and then `mise run server:bootstrap <ssh host>`.
- Nonprod's cluster is created by its first deploy.
- `mise run nonprod:deploy` deploys the working tree, uncommitted work included (stages in `scripts/cluster/lifecycle/deploy.fish`).
- The console's page is no part of that deploy: `mise run nonprod:deploy-page` puts the last commit's page on nonprod's Vercel address ([the console's page](NONPROD.md#the-consoles-page)).
- Run a command against a healthy cluster with `mise run nonprod:run -- <command>`, which gives it the test broker at `127.0.0.1:18883` and refuses while the flag `live-feed` is on or unreadable; `mise run nonprod:live-feed on <minutes>` turns the flag on for that long, and `off` ends it.
- Run the history upkeep again for a past day with `mise run nonprod:run-upkeep <YYYY-MM-DD>`.
- Read the archived history with `mise run nonprod:store -- <command>` or `mise run prod:store -- <command>`, which give the command the store's addresses and admin keys (`duckdb -init scripts/cluster/inspect/history.sql` attaches the tables).
- `mise run nonprod:open` also forwards Flipt's page to `127.0.0.1:18080`, and `close` ends it.
- Prod is set up once by `mise run prod:bootstrap`, after nonprod's first deploy; it is safe to run again. `mise run prod:status` and `mise run prod:metric '<query>' [time]` look at it.
- A release whose workload needs a Secret that `prod:bootstrap` makes is pushed only after that command has run again.
- Prod's only deploy is a push to `main`: Flux in `hsl-prod` pulls the release and applies `operators`, `platform`, `jobs`, `services` and `front` in turn.
- The same push moves prod's page on Vercel, a few minutes apart from the server's rollout: a change of the API works with the page of the release before and after it ([page](PROD.md#the-page-on-vercel)).
- Roll prod back with `git revert` and a push ([what that keeps](PROD.md#rolling-back)).

### Conventions

No check enforces these naming and grouping agreements.

- Strimzi runs Kafka, the manifests are plain YAML with Kustomize overlays, and each service that runs on a cluster has one Dockerfile with base images pinned by digest (`ADR-tech-0013`, `docs/stack/DEFAULTS.md` C-035, C-036).
- A thing with several operations is one entry point with subcommands, never one script per verb: `scripts/cluster/cluster.fish <subcommand>`, `scripts/cluster/prod.fish <subcommand>`.
- The entry point does the shared setup once (usage, tools, repository root, sourcing) and dispatches to one function per subcommand.
- No catch-all folder: nothing named `lib`, `utils`, `common` or `helpers`. The one exception is `shared/libs/`, which only groups the shared libraries, each in a folder named for the one thing it knows about ([router](../../shared/router.md)).
- A new runnable script gets a task in `mise.toml` in the same change, named as the task rows of [the Router](../rushmore/entity-router.md) say.
- A task has a `description` that says what it does and, when it changes something outside the repository, that it does. The task calls the script and the logic stays there.
- A sourced file and a gate step get no task.
- A script that only a workflow runs gets no task and says why in its header: `scripts/cluster/deploy/publish.fish`, since a release from a person's machine would skip the gate.
- A person and the docs name the task.

### Cautions

- Test mode is the ingest reading a Mosquitto in the cluster instead of HSL's broker. Nonprod starts in it, and the flag `live-feed` (Flipt, off by default) switches the ingest to HSL's broker while it runs.
- A deploy keeps the flag where it was left. `run` refuses while the flag is on or cannot be read, so a test never runs against live data.
- Every archived row carries its source (`feed_source`, live or test), so one can be shown without the other.
- Nonprod is never paused: there is no command that stops it.
- Retention caps in the manifests are the rule: k3d does not enforce a claim's size.
- `refinement-processor` archives both raw topics to Iceberg tables in a lake on SeaweedFS, with the archive's checkpoints on a claim, so a deploy or a crash leaves no gap while the raw topics still hold the data.
- A Kafka wipe on nonprod loses what was not yet archived, and the loss is logged (`topic_recreated`, `offsets_lost`).
- The CronJob `history-upkeep` compacts and expires the tables daily; `[history] days` in `project.toml` is how many days it keeps.
- `deploy`, `run`, `run-upkeep`, `live-feed on` and `prod:bootstrap` share one lock, so a deploy never changes the cluster under a test run or the upkeep.
- `close` does not look at the lock and ends the tunnel under a running `run`.
- `status`, `metric`, `stream` and `store`, and prod's `status`, `metric` and `store`, take no lock, so they work while a deploy or test run holds it and while the cluster is unhealthy; of these only the command `store` runs may write.
- `live-feed off` takes no lock either, so the feed can be ended at any time.
- Nothing recovers nonprod without a deploy, and there are other [known limits](NONPROD.md#known-limits), none fixed.
- `deploy/base/`, `deploy/components/` and `deploy/stacks/` are both environments': try a Kubernetes, operator or Traefik change on nonprod before pushing it.
- A change to a field the API server fills in, such as a Deployment's `strategy`, is tried by applying it over the old object: a new object accepts what a live one refuses.
- What prod may run is held by the gate steps `no-flag-service-in-prod`, `no-ephemeral-kafka-in-prod` and `no-prunable-data-in-prod` ([GATE.md](GATE.md#gate-modes)).
- Prod is checked by the `page-load` cases against its public URL ([how](PROD.md#looking-at-it)); the cases that need the test broker stay on nonprod.
- Prod comes back from a server reboot with no command ([what it loses](PROD.md#a-reboot)).
- A measurement that needs live vehicles can read prod, which is always live ([where](PERFORMANCE.md#where-the-live-measurements-can-run)).

## How to Maintain

Run `rushmore update` when one of these happens:

- A service with no code yet gets its first file (`live-processor`, `drill-processor`): add its tests and checks to the Commands of Sections 2 and 3 and to the gate, and its column to the Router.
- The Java formatter is chosen: write it into Section 3's Command and its rules, and drop the "not chosen" statement.
- A folder is added under `shared/`: place it by `shared/router.md`, update Sections 1 to 3, and add a Python member to the gate and each consumer's import paths, or a Gradle project to `shared/configs/java/settings.gradle.kts` with the convention plugin.
- A hook, workflow or gate mode is added or changed: update Section 5, and for a gate mode its `gate:` task in `mise.toml`.
- A script a person runs is added, renamed or deleted: add, rename or delete its task in `mise.toml` in the same change.
- A test kind, a property-testing library or the way a run prints its seed is added or changed: update Section 2 and, where a test name departs, the Router.
- An overlay, a stack, `skaffold.yaml`, a k3d file, a front proxy file or a server script in `scripts/server/` changes: update Section 6, and Section 4 for a pin or a published port.
- The lock, the tunnel or the commands of `cluster.fish` or `prod.fish` change: update Section 6, and Section 4 for a pin or a published port.
- A stage is added under `deploy/overlays/prod/`: add its Flux `Kustomization` in `0-flux`, and the stage to the overlay lists and steps of `gate.fish`.
- The Flux pin changes: export `deploy/base/flux/` again, re-apply its two image digests, and move `flux2` in `mise.toml` with them.
- The SeaweedFS pin changes: recheck the table bucket hook in `deploy/base/seaweedfs/`, which reads the output of `weed shell`; what `s3.json` there allows (`test_history_store_identity_integration.py`); and that the store still starts without the reader's Secret, which no test holds.
- A manifest, overlay or cluster step is added or changed: update Section 6.
- `services/console-client/vercel.json` or a setting of a Vercel project changes: update Section 6 and the page's section of the two runbooks.
- The k3d pin changes: recheck the meminfo value that `scripts/cluster/lifecycle/k3d_cluster.fish` writes, which copies what that k3d version writes.
- The Traefik pin changes: replace the vendored file in `deploy/base/traefik-crds/` with the CRD file of the same tag. The front proxy runs the same image, so the next `mise run prod:bootstrap` makes it again, and both public URLs drop for a moment.
- A third-party image is added or its pin changes: follow the remote image rule in Section 4 (no gate edit is needed).
- A tool or dependency source is added without a pin: add its lock artifact and a drift check to Section 4.
- A workload is given a service account token, a `hostPath` or a ClusterRole: record the exception and its accepted Trivy finding in Section 4, and add its wait to the deploy (Section 6).
- A `promtool` build matching the Prometheus image's minor version exists: bump the pin in `mise.toml` with its comment, and drop the [version-gap clause](GATE.md#gate-modes).
- A unit or code area is added that no gate Command covers: extend the gate.
- A name appears that the Router's words and departure rows cannot spell: add the word or the departure.
- A `docs/adr/tech/` pin changes: regenerate its stack's column in `docs/rushmore/entity-router.md`.
- The map style, the map or deck.gl library, the trail or playhead code, or the host's GPU path changes: re-run the headed [frame-time measurement](PERFORMANCE.md#how-to-measure), compare with the numbers recorded there, and update them there.
- A measurement that needs live vehicles reads prod, or runs on nonprod with `live-feed` on, outside `nonprod:run`, which refuses meanwhile: [where](PERFORMANCE.md#where-the-live-measurements-can-run).
- A review-only rule is adopted or retired: record it in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
