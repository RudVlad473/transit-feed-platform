<!-- markdownlint-disable MD013 -->
<!-- One wide table; the default 80-column line limit fails every row. -->

# Entity Router: HSL transit event platform

Stacks: **Java** (`console-server`: Java 17 baseline, Spring Boot 4.2.0, Kafka Streams 4.3.2), **Python** (`hfp-feed-ingest`, `refinement-processor`, `scripts/`: uv, pydantic 2.14.4, PySpark 4.1.3), **TypeScript** (`console-client`: React 19.3.1, `strict`), **Platform** (deploy, pipeline and contract files, fish scripts and task names: Strimzi 1.3.1, Airflow 3.4.0, dbt-duckdb 1.11.1, Avro, mise).

Only names this project defines are listed. A concept or cell that follows its language or framework is `default` or absent.

| Role         | Concept                                    | Base formula                     | Java                                       | Python                                  | TypeScript                | Platform                  |
| ------------ | ------------------------------------------ | -------------------------------- | ------------------------------------------ | --------------------------------------- | ------------------------- | ------------------------- |
| Domain       | domain type                                | `<noun>`                         | `<Noun>Record`                             | default                                 | default                   | N/A                       |
| Domain       | closed set                                 | `<noun>`                         | `<Noun>Enum`                               | default                                 | default                   | N/A                       |
| Domain       | message outcome                            | `<outcome>`                      | `<Outcome>Record`                          | `<Outcome>`                             | N/A                       | N/A                       |
| Domain       | quantity with a unit                       | `<noun> <unit>`                  | `<noun><Unit>`                             | `<noun>_<unit>`                         | `<noun><Unit>`            | N/A                       |
| Domain       | yes/no question                            | `is`, `has` + `<noun>`           | `is<State>`                                | `is_<state>`, `has_<noun>`              | `is<State>`, `has<Noun>`  | N/A                       |
| Domain       | number from numbers                        | `calculate <noun>`               | N/A                                        | `calculate_<noun>`                      | `calculate<Noun>`         | N/A                       |
| Domain       | state transition                           | `apply <noun>`                   | N/A                                        | N/A                                     | `apply<Noun>`             | N/A                       |
| Application  | use case                                   | `<verb> <noun>`                  | `<Verb><Noun>Service`                      | `<verb>_<noun>.py`                      | N/A                       | N/A                       |
| Application  | inbound port                               | `<verb> <noun>`                  | `<Verb><Noun>Port`                         | `<Verb><Noun>`                          | N/A                       | N/A                       |
| Application  | outbound port                              | `<verb> <noun>`                  | `<Verb><Noun>Port`                         | `<Verb><Noun>`                          | N/A                       | N/A                       |
| Application  | bounded window of items                    | `<qualifier> <noun>` + `Buffer`  | `<Qualifier><Noun>Buffer`                  | `<Qualifier><Noun>Buffer`               | `<Qualifier><Noun>Buffer` | N/A                       |
| Application  | stream stage                               | `<verb> <noun>` + `Processor`    | `<Verb><Noun>Processor`                    | `<Noun><Verb>ingProcessor`              | N/A                       | N/A                       |
| Application  | screen                                     | `<noun>` + `Page`                | N/A                                        | N/A                                     | `<Noun>Page`              | N/A                       |
| Application  | local retrieval                            | `get <noun>`                     | `get<Noun>`                                | `get_<noun>`                            | `get<Noun>`               | N/A                       |
| Application  | local removal                              | `remove <noun>`                  | `remove<Noun>`                             | N/A                                     | `remove<Noun>`            | N/A                       |
| Application  | resolution from several sources            | `resolve <noun>`                 | `resolve<Noun>`                            | `resolve_<noun>`                        | N/A                       | N/A                       |
| Application  | store read                                 | `select <noun>`                  | N/A                                        | N/A                                     | `select<Noun>`            | N/A                       |
| Application  | store action                               | `receive <noun>`                 | N/A                                        | N/A                                     | `receive<Noun>`           | N/A                       |
| Application  | reading taken without changing its subject | `observe <noun>`                 | `observe<Noun>`                            | `observe_<noun>`                        | N/A                       | N/A                       |
| Boundary-In  | request adapter                            | `<noun>` + `Controller`          | `<Noun>Controller`                         | `<Noun>Controller`                      | N/A                       | N/A                       |
| Boundary-In  | message intake                             | `<noun>` + `Consumer`            | `<Noun>Consumer`                           | `<Noun>Consumer`                        | N/A                       | N/A                       |
| Boundary-In  | request filter                             | `<noun>` + `Filter`              | `<Noun>Filter`                             | `<Noun>Filter`                          | N/A                       | N/A                       |
| Boundary-In  | one incoming event taken                   | `handle <noun>`                  | `handle<Noun>`                             | `handle_<noun>`                         | N/A                       | N/A                       |
| Boundary-In  | parse raw input                            | `parse <noun>`                   | `parse<Noun>`                              | `parse_<noun>`                          | `parse<Noun>`             | N/A                       |
| Boundary-In  | convert a decoded shape                    | `to <noun>`                      | `<Noun>Mapper.toDomain`                    | `to_<noun>`                             | `to<Noun>`                | N/A                       |
| Boundary-In  | unconverted value                          | `raw <noun>`                     | `raw<Noun>`                                | `raw_<noun>`                            | `raw<Noun>`               | N/A                       |
| Boundary-In  | remote retrieval                           | `fetch <noun>`                   | `fetch<Noun>`                              | `fetch_<noun>`                          | `fetch<Noun>`             | N/A                       |
| Boundary-In  | file read into typed values                | `load <noun>`                    | N/A                                        | `load_<noun>`                           | N/A                       | N/A                       |
| Boundary-In  | validation that raises                     | `validate <noun>`                | `validate<Noun>`                           | `validate_<noun>`                       | N/A                       | N/A                       |
| Boundary-In  | canonical form                             | `normalize <noun>`               | `normalize<Noun>`                          | `normalize_<noun>`                      | N/A                       | N/A                       |
| Boundary-In  | valid parts of unchecked input             | `extract <noun>`                 | N/A                                        | `extract_<noun>`                        | `extract<Noun>`           | N/A                       |
| Boundary-Out | message send                               | `<noun>` + `Producer`            | `<Noun>Producer`                           | `<Noun>Producer`                        | N/A                       | N/A                       |
| Boundary-Out | fan-out to listeners                       | `<noun>` + `Broadcaster`         | `<Noun>Broadcaster`                        | `<Noun>Broadcaster`                     | N/A                       | N/A                       |
| Boundary-Out | adapter module                             | `<system>`                       | `<system>`                                 | `<system>.py`                           | N/A                       | N/A                       |
| Boundary-Out | convert to a wire format                   | `to <format>`                    | `to<Format>`                               | `to_<format>`                           | N/A                       | N/A                       |
| Boundary-Out | value to text                              | `format <noun>`                  | N/A                                        | `format_<noun>`                         | `format<Noun>`            | N/A                       |
| Boundary-Out | send to many                               | `publish <noun>`                 | `publish<Noun>`                            | `publish_<noun>`                        | N/A                       | N/A                       |
| Boundary-Out | send to one                                | `send <noun>`                    | `send<Noun>`                               | `send_<noun>`                           | N/A                       | N/A                       |
| Boundary-Out | record a measurement or item               | `record <noun>`                  | `record<Noun>`                             | `record_<noun>`                         | `record<Noun>`            | N/A                       |
| Contract     | wire field                                 | `<noun> <unit>`                  | same: `snake_case`                         | same                                    | same                      | same                      |
| Contract     | reference to a record                      | `<noun> id`                      | `<noun>Id`                                 | `<noun>_id`                             | `<noun>Id`                | same: `<noun>_id`         |
| Contract     | record key                                 | `<operator id> <vehicle number>` | same: `<operator_id>/<vehicle_number>`     | same                                    | same                      | same                      |
| Contract     | outside payload model                      | `<noun>` + `Payload`             | N/A                                        | `<Noun>Payload`                         | N/A                       | N/A                       |
| Contract     | topic name                                 | `<namespace> <noun> <version>`   | same: `<namespace>.<noun>[.<window>].v<N>` | same                                    | N/A                       | same                      |
| Contract     | drill topic name                           | `drill` + topic                  | same: `drill.<topic>`                      | same                                    | N/A                       | same                      |
| Contract     | HTTP read route                            | `<noun>`, plural                 | same: `/api/v1/<kebab-noun>s`              | same                                    | same                      | N/A                       |
| Contract     | HTTP action or stream route                | `<verb>` or `<noun>`             | same: `/api/v1/<noun>/<action>`            | same                                    | same                      | N/A                       |
| Contract     | log event name                             | `<noun> <past participle>`       | N/A                                        | `<noun>_<participle>`                   | N/A                       | N/A                       |
| Contract     | pushed event name                          | `<noun> <event>`                 | same: `<noun>-<event>`                     | same                                    | same                      | N/A                       |
| Composition  | configuration class                        | `<noun>` + `Config`              | `<Noun>Config`                             | N/A                                     | N/A                       | N/A                       |
| Composition  | settings group                             | `<noun>` + `Settings`            | `<Noun>SettingsRecord`                     | `<Noun>Settings`                        | N/A                       | N/A                       |
| Composition  | configuration property key                 | `platform` + `<noun>`            | `platform.<noun>.<noun>`                   | N/A                                     | N/A                       | N/A                       |
| Composition  | side folder                                | `inbound`, `outbound`            | `inbound`, `outbound`                      | `inbound/`, `outbound/`                 | N/A                       | N/A                       |
| Composition  | topology                                   | `<noun>` + `Topology`            | `<Service>Topology`                        | N/A                                     | N/A                       | N/A                       |
| Composition  | construction                               | `create <noun>`                  | `create<Noun>`                             | `create_<noun>`                         | `create<Noun>`            | N/A                       |
| Composition  | initialization at start                    | `init <noun>`                    | `init<Noun>`                               | `init_<noun>`                           | N/A                       | N/A                       |
| Composition  | deployed resource                          | `<service>`                      | N/A                                        | N/A                                     | N/A                       | `<service>`               |
| Composition  | task that acts                             | `<scope> <verb> <noun>`          | N/A                                        | N/A                                     | N/A                       | `<scope>:<verb>[-<noun>]` |
| Composition  | task that reads                            | `<scope> <noun>`                 | N/A                                        | N/A                                     | N/A                       | `<scope>:<noun>`          |
| Verification | metrics recorder                           | `<noun>` + `Metrics`             | `<Noun>Metrics`                            | `<Noun>Metrics`                         | N/A                       | N/A                       |
| Verification | integration test file                      | `<noun>` + `integration`         | `<Subject>IT.java`                         | `test_<subject>_integration.py`         | N/A                       | N/A                       |
| Verification | property test file                         | `<noun>` + `properties`          | `<Subject>PropertyTest.java`               | `test_<subject>_properties.py`          | N/A                       | N/A                       |
| Verification | test of one aspect                         | `<noun> <aspect>` + `Test`       | `<Unit><Aspect>Test.java`                  | N/A                                     | N/A                       | N/A                       |
| Verification | test case                                  | `<behavior> <outcome>`           | `<behavior>_<outcome>`                     | `test_<behavior>_<outcome>`             | `<outcome sentence>`      | N/A                       |
| Verification | protocol driver                            | `<noun>` + `Driver`              | `<Noun>Driver`                             | `<Noun>Driver`                          | `<Noun>Driver`            | N/A                       |
| Verification | external system stand-in                   | `<noun>` + `Stub`                | `<Noun>Stub`                               | `<Noun>Stub`                            | `<Noun>Stub`              | N/A                       |
| Verification | check script                               | `check <noun>`                   | N/A                                        | `check_<noun>.py`                       | N/A                       | `check_<noun>.fish`       |
| Utility      | sort comparator                            | `compare <noun>`                 | N/A                                        | N/A                                     | `compare<By>`             | N/A                       |
| any          | folder collecting one role                 | `<role>`, plural                 | `<role>s`                                  | `<role>s/`                              | `<role>s/`                | N/A                       |
| any          | exit code of a check                       | fixed                            | N/A                                        | 0 clean, 1 violation, 2 nothing checked | N/A                       | same                      |

## Notes

### Checks

- Java domain type, closed set, port, controller, filter, configuration class, side folder: `ArchitectureTest` (gate `gradle-check`), suffix or layer only.
- Record key: `test_record_key_joins_operator_id_and_vehicle_number_with_a_slash`.
- Topic names: `check_event_log_registry.py`, the manifests and the record, not strings in code.
- TypeScript test case: `vitest/valid-title` and `playwright/valid-title`, the form only.
- Everything else is review-only.

### Task names

- A scope is a singular noun for what the task acts on: `nonprod`, `gate`, `browser`, `feed`, `image`, `schema`, `probe`, `perf`, `server`, `dev`.
- Task verbs, a closed set: `build`, `check`, `close`, `open`, `deploy`, `generate`, `harden`, `bootstrap`, `log`, `look`, `measure`, `publish`, `register`, `render`, `run`, `sample`.
- `gate` has one task per mode of `gate.fish`, `browser` one per Playwright project, and each `cluster.fish` subcommand one `nonprod:` task, named for it.

### Words and verbs

- `record_key` builds the key, named for what it returns. A Java record accessor takes no `get`.
- `calculate`, not `compute`. `fetch` never rejects when its result carries the failure; `remove` never mutates.
- A TypeScript module-level function is verb first, private ones included; closures and components are not.
- Script verbs: `build`, `check`, `generate`, `log`, `measure`, `publish`, `sample`; check scripts also `scan` and `load`.
- A script whose folder names the noun is a bare verb; a sourced or imported file is named for its concern.
- An environment variable takes no service prefix. A scenario file uses glossary field names, not wire names.
- No module is named `utils`, `helpers`, `common`, `misc` or `Constants`.

### Not applicable yet

- Verify: `validate_` covers it. Local removal in Python: Release 1 removes nothing.
- Persisted removal: waits for C-044. Persisted update: waits for the marts load. Local mutation: state is in Kafka Streams stores (ADR-tech-0003).
- Schema upcast: `upcast_<record>` once a second schema version exists.
- `drill-processor`: no language decided. `history-processor`, `marts-processor`, DAG bodies: Release 2.

### Names that follow the glossary

- Operator and contractor: `operator_id` and `operating_contractor_id`; `oper` only as an alias.
- Staleness, vehicle age, stage age: `staleness_seconds`, `vehicle_age_seconds`, `stage_age_seconds`; never bare `age` or `lag`.
- Trip and Journey: a function taking both says which in its name. Ingest time is `ingest_time`, never `arrival_time`.
- `direction` and `delay_seconds` are converted; `raw_direction` and `raw_delay_seconds` are not.
- `operating_contractor_id`, `raw_direction` and `raw_delay_seconds` are proposed spellings, not yet confirmed.
- Enum members of outcomes and reasons are the `CONTEXT.md` words. A type never takes an `_Avoid_` term.
