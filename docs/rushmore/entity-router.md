<!-- markdownlint-disable MD013 -->
<!-- Wide tables; the default 80-column line limit fails every row. -->

# Entity Router: HSL transit event platform

Stacks: **Java** (`console-server`, `:event-log-client`, `shared/configs/java/buildSrc/`: Java 17 baseline, Spring Boot 4.2.0, Kafka Streams 4.3.2), **Python** (`hfp-feed-ingest`, `refinement-processor`, the `shared/` members, `scripts/`: uv, pydantic 2.14.4, PySpark 4.1.4, DuckDB 1.5.6, FastAPI 0.168.0), **TypeScript** (`console-client`: React 19.3.1, `strict`), **Platform** (deploy, pipeline and contract files, fish scripts and task names: Strimzi 1.3.1, Kustomize 5.8.3, Flux 2.10.2, Airflow 3.4.0, dbt-duckdb 1.11.1, Avro, mise).

**Spelling rule:** a name is its words, cased the language's way. Only departures get a row.

## Departures

| Concept            | Base formula                     | Java                                       | Python                      | TypeScript | Platform                |
| ------------------ | -------------------------------- | ------------------------------------------ | --------------------------- | ---------- | ----------------------- |
| domain type        | `<noun>`                         | `<Noun>Record`                             | default                     | default    | N/A                     |
| closed set         | `<noun>`                         | `<Noun>Enum`                               | `<Noun>Enum`                | default    | N/A                     |
| message outcome    | `<outcome>`                      | `<Outcome>Record`                          | default                     | N/A        | N/A                     |
| use case           | `<verb> <noun>`                  | `<Verb><Noun>Service`                      | `<verb>_<noun>_service.py`  | N/A        | N/A                     |
| port               | `<verb> <noun>`                  | `<Verb><Noun>Port`                         | `<Verb><Noun>Port`          | N/A        | N/A                     |
| stream stage       | `<verb> <noun>` + `Processor`    | default                                    | `<Noun><Verb>ingProcessor`  | N/A        | N/A                     |
| decoded to domain  | `<noun>` + `Mapper`              | `<Noun>Mapper.toDomain`                    | `to_<noun>`                 | `to<Noun>` | N/A                     |
| settings group     | `<noun>` + `Settings`            | `<Noun>SettingsRecord`                     | default                     | N/A        | N/A                     |
| property key       | `platform <noun>`                | `platform.<noun>.<noun>`                   | N/A                         | N/A        | N/A                     |
| topology           | `<noun>` + `Topology`            | `<Service>Topology`                        | N/A                         | N/A        | N/A                     |
| wire field         | `<noun> <unit>`                  | same: `snake_case`                         | same                        | same       | same                    |
| record key         | `<operator id> <vehicle number>` | same: `<operator_id>/<vehicle_number>`     | same                        | same       | same                    |
| topic              | `<namespace> <noun> <version>`   | same: `<namespace>.<noun>[.<window>].v<N>` | same                        | N/A        | same                    |
| drill topic        | `drill` + topic                  | same: `drill.<topic>`                      | same                        | N/A        | same                    |
| read route         | `<noun>`, plural                 | same: `/api/v1/<camelNoun>s`               | same                        | same       | N/A                     |
| singleton route    | `<noun>`                         | same: `/api/v1/<camelNoun>`                | same                        | same       | N/A                     |
| action route       | `<noun> <action>`                | same: `/api/v1/<camelNoun>s:<action>`      | same                        | same       | N/A                     |
| pushed event       | `<noun> <event>`                 | same: `<noun>-<event>`                     | same                        | same       | N/A                     |
| integration test   | `<noun>` + `integration`         | `<Noun>IT`                                 | `test_<noun>_integration`   | N/A        | N/A                     |
| property test      | `<noun>` + `properties`          | `<Noun>PropertyTest`                       | `test_<noun>_properties`    | N/A        | N/A                     |
| test of one aspect | `<noun> <aspect>`                | `<Noun><Aspect>Test`                       | N/A                         | N/A        | N/A                     |
| test case          | `<behavior> <outcome>`           | default                                    | `test_<behavior>_<outcome>` | a sentence | N/A                     |
| test group (X-06)  | `<unit> <group>`                 | `<Group>`, nested in `<Unit>Test`          | `Test<Unit><Group>`         | same       | N/A                     |
| task that acts     | `<scope> <verb> <noun>`          | N/A                                        | N/A                         | N/A        | `<scope>:<verb>-<noun>` |
| task that reads    | `<scope> <noun>`                 | N/A                                        | N/A                         | N/A        | `<scope>:<noun>`        |
| unit config map    | `<unit>` + `config`              | N/A                                        | N/A                         | N/A        | `<unit>-config`         |
| metrics Service    | `<unit>` + `metrics`             | N/A                                        | N/A                         | N/A        | `<unit>-metrics`        |
| volume claim       | `<workload> <volume>`            | N/A                                        | N/A                         | N/A        | `<workload>-<volume>`   |
| environment stage  | `<order> <stage>`                | N/A                                        | N/A                         | N/A        | `<n>-<stage>`           |
| Traefik middleware | `<scope> <limit>`                | N/A                                        | N/A                         | N/A        | `<scope>-<limit>`       |
| manifest file      | `<kind>`                         | N/A                                        | N/A                         | N/A        | `<kind>.yaml`           |
| history table      | `<noun>`, plural                 | N/A                                        | same                        | N/A        | `<noun>s`               |
| feature flag       | `<mode> <noun>`                  | N/A                                        | same                        | N/A        | `<mode>-<noun>`         |

## Role words

A type's name ends in one of these, role before construct. Exempt: glossary nouns (they still take a construct word), generated code, the entry class, names a framework requires. A module of functions is named by its concept, except a Python use case module, which ends in `_service`. One use case module of the ingest departs from that: `ingest_message.py` keeps its name (Q10 of `06-14-SUMMARY.md`; a rename would move its tests' `EP-01` override).

| Word          | Language   | Means                                          | Not                          |
| ------------- | ---------- | ---------------------------------------------- | ---------------------------- |
| `Service`     | core       | carries out one use case                       | a bag of helpers             |
| `Port`        | core       | a boundary the core declares                   | the adapter behind it        |
| `Controller`  | core       | receives requests and answers them             | message intake               |
| `Consumer`    | core       | takes messages from a broker or stream         | request and response         |
| `Producer`    | core       | puts messages onto a broker or stream          | fan-out to clients           |
| `Broadcaster` | core       | sends one thing to many listeners              | a single recipient           |
| `Processor`   | core       | a stage that transforms a stream               | a use case                   |
| `Filter`      | core       | inspects or rejects in a chain                 | a query predicate            |
| `Mapper`      | core       | converts one shape into another                | deciding or storing          |
| `Buffer`      | core       | a bounded window of recent items               | a cache or store             |
| `Metrics`     | core       | records measurements                           | an observer                  |
| `Settings`    | core       | holds configuration values                     | wiring objects               |
| `Config`      | core       | wires objects                                  | holding values               |
| `Error`       | core       | a failure that is raised                       | a signal that is no failure  |
| `Record`      | Java       | a `record` type                                | a role                       |
| `Enum`        | Java       | an `enum` type                                 | a role                       |
| `Exception`   | Java       | spells `Error`                                 |                              |
| `Enum`        | Python     | an `Enum` or `StrEnum` class                   | a role                       |
| `Read`        | Java       | one pass of reading stored items               | a stored item                |
| `Series`      | Java       | values ordered in time                         | a window that drops old ones |
| `Subscriber`  | Java       | one browser connection and its send loop       | the broadcaster              |
| `Emitter`     | Java       | an `SseEmitter` subclass with a hook on attach | a producer                   |
| `Lease`       | Java       | a held permit, given back once                 | a lock                       |
| `Item`        | Java       | one of the things a subscriber sends           | a domain type                |
| `Window`      | Java       | when a buffer's next sweep is due              | a buffer                     |
| `Fixture`     | Java       | source that exists only to trip a build rule   | test data                    |
| `Validator`   | Java       | checks a message against its schema, in a test | a filter                     |
| `Factory`     | Java       | builds sample values for tests                 | production construction      |
| `Client`      | Java       | reads a server's response, in a test           | a production caller          |
| `Forwarder`   | Java       | relays TCP connections, in a test              | a producer                   |
| `Backoff`     | Java       | a wait that doubles up to a cap                | a retry count                |
| `Plugin`      | Java       | a Gradle plugin of the build, applied by id    | a library                    |
| `Payload`     | Python     | outside data as received                       | a domain type                |
| `Listener`    | Python     | is told of a framework's events                | a consumer                   |
| `Reader`      | Python     | asks a service outside for one value           | a consumer                   |
| `State`       | Python     | process-wide values that change                | settings                     |
| `Handler`     | Python     | answers the requests of an HTTP server         | a use case                   |
| `Server`      | Python     | listens on a port and holds its handler's data | the handler                  |
| `Handler`     | Java       | hands one record a consumer read to the core   | the consumer                 |
| `Reader`      | Java       | asks a service outside for one value           | a consumer                   |
| `Recorder`    | Python     | keeps what a test's subject handed it          | metrics                      |
| `Page`        | TypeScript | one screen, or its page object                 | a component                  |
| `Window`      | TypeScript | a browser window a probe looks through         | a buffer's sweep             |
| `Probe`       | TypeScript | the function `look.ts` runs in a window        | a test                       |
| `Driver`      | core       | a test's way into a system                     | production client            |
| `Stub`        | core       | stands in for an external system in a test     | a driver                     |

## Verbs

A function's name starts with one. A Java record accessor takes no `get`; `main` is exempt.

| Verbs                                    | Difference                                                      |
| ---------------------------------------- | --------------------------------------------------------------- |
| `get` / `fetch` / `load`                 | in memory / over a network / from a file                        |
| `is` / `has`                             | a state / a thing held                                          |
| `parse` / `to` / `normalize` / `extract` | raw input / change of shape / canonical form / keep valid parts |
| `send` / `publish` / `record`            | one recipient / many / a measurement or item                    |
| `handle` / `observe`                     | take an incoming event / read without changing                  |
| `validate` / `resolve`                   | raise if wrong / pick from several sources                      |
| `create` / `build` / `init`              | make a value / assemble a key / set up at start                 |
| `ensure` / `cap` / `write`               | make it exist as wanted / limit a resource / store in a file    |
| `remove` / `calculate` / `apply`         | return a smaller value / derive a number / old state to new     |
| `select` / `receive`                     | read a store / put arrivals in a store                          |
| `format` / `compare`                     | value to text / order two values                                |
| `check` / `scan`                         | judge a repository rule / walk files for one                    |

## Notes

### Checks

- `Record`, `Enum`, `Port`, `Controller`, `Filter`, `Config`, `Exception`: `ArchitectureTest` (gate `gradle-check`), the suffix only.
- Record key: `test_record_key_joins_operator_id_and_vehicle_number_with_a_slash`.
- Topic names: `check_event_log_registry.py`, the manifests and the record, not strings in code.
- TypeScript test case: `vitest/valid-title` and `playwright/valid-title`, the form only.
- Everything else is review-only.

### Task and script words

- A task scope is a singular noun for what it acts on: `nonprod`, `prod`, `gate`, `browser`, `feed`, `image`, `schema`, `probe`, `perf`, `server`, `dev`.
- Task verbs, a closed set: `build`, `check`, `close`, `open`, `deploy`, `generate`, `harden`, `bootstrap`, `log`, `look`, `measure`, `publish`, `register`, `render`, `run`, `sample`.
- `gate` has one task per mode of `gate.fish`, `browser` one per Playwright project, each `cluster.fish` subcommand one `nonprod:` task and each `prod.fish` subcommand one `prod:` task.
- Script verbs: `build`, `check`, `generate`, `log`, `measure`, `publish`, `sample`. A script whose folder names the noun is a bare verb (`scripts/cluster/deploy/publish.fish`); a sourced file is named for its concern.

### Words and names

- `calculate`, not `compute`. `fetch` never rejects when its result carries the failure; `remove` never mutates.
- A TypeScript module-level function is verb first, private ones included; closures and components are not.
- An environment variable takes no service prefix. A scenario file uses glossary field names, not wire names.
- No module is named `utils`, `helpers`, `common`, `misc` or `Constants`.
- A history table and its columns are `snake_case` (`positions`, `stop_events`, `feed_source`) and a flag key is kebab-case (`live-feed`), the form its system takes.

### Kubernetes names

- Exempt, named by an operator, an image or Kubernetes: the vendored manifests, `app.kubernetes.io/name: <unit>` on every workload, `strimzi.io/cluster`, Traefik's `web`, `websecure` and `ping`, `kube-api-access`, `AWS_*`, `SCHEMA_REGISTRY_*`, `GOMEMLIMIT`. Application config files keep their application's name (`config.yml`, `prometheus.yml`, `rules.yml`, `fluent-bit.yaml`, `mosquitto.conf`).
- Kept for what they hold or because they are immutable: Namespaces, claims, Kafka `hsl`, node pool `dual`, topics, k3d `hsl`, `hsl-prod` and `hsl-registry`, the container `hsl-front-proxy`, Secret `seaweedfs-credentials`, every workload selector.
- Prod's Flux objects are the release and its stages: `release`, `operators`, `platform`, `jobs`, `services`, `front`. A Job is its unit's words (`schema-registration`).
- A port is named for its protocol, a second port of that protocol for its purpose. A volume is named for what it holds, and a claim-backed one is its claim's suffix.
- A script global starts with its concern, `cluster_` for nonprod state, `prod_` for prod's and `stage_` for the deploy stages; `repo_root` is the repository's.
- A manifest file is its kind in lowercase; a second object of one kind in a folder is `<kind>-<qualifier>.yaml`; one kind per file.
- Every Flux `Kustomization` file is `kustomization-<name>.yaml`, since Kustomize owns `kustomization.yaml`.
- Workload, CronJob, Job, IngressRoute, Service, ServiceAccount and container names are the unit's words, so they have no row (`history-upkeep`, `console`). A rerun's Job is `<cronjob>-rerun-<date>-<epoch seconds>`, named by `scripts/cluster/lifecycle/upkeep.fish`. Init containers are a 1:1 tie and stay.
- An environment variable a service reads changes with that service's code, not here.
- Source: counted from the kustomize render of 2026-12-15.

### Not applicable yet

- Verify: `validate` covers it. Persisted removal: C-044. Persisted update: the marts load. Local mutation: state is in Kafka Streams stores (ADR-tech-0003).
- Schema upcast: `upcast_<record>` once a second schema version exists.
- `drill-processor`: no language decided. `history-processor`, `marts-processor`, DAG bodies: Release 2.

### Glossary

- Operator and contractor: `operator_id` and `operating_contractor_id`; `oper` only as an alias.
- Staleness, vehicle age, stage age: `staleness_seconds`, `vehicle_age_seconds`, `stage_age_seconds`; never bare `age` or `lag`.
- Trip and Journey: a function taking both says which. Ingest time is `ingest_time`, never `arrival_time`.
- `direction` and `delay_seconds` are converted; `raw_direction` and `raw_delay_seconds` are not. These two and `operating_contractor_id` are proposed spellings, not yet confirmed.
- Enum members of outcomes and reasons are the `CONTEXT.md` words. A type never takes an `_Avoid_` term.
