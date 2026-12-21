# hfp-feed-ingest

Subscribes to HSL's public HFP feed over MQTT, parses and normalizes each report, and writes it to
Kafka as an Avro record keyed `<operator_id>/<vehicle_number>`: a Position report (`vp`) as a
`VehiclePosition`, and a stop report (`arr`, `ars` or `dep`) as a `StopEvent` on
`hfp.stop-event.v1`. It logs one JSON object per line to standard output and answers
`/healthz/live`, `/healthz/ready` and `/metrics` over HTTP, on one port.

It subscribes to `/hfp/v2/journey/ongoing/<type>/#` for those four types only. The filters follow
`EventType` and are not configurable.

Each message gets one outcome. Accepted is recorded as above. Ignored (an event type or a mode the
platform does not take) is logged and dropped. Rejected goes to `hfp.dlq.v1`: the value is the
payload as received, cut at 8,192 bytes, with the headers `reason`, `mqtt_topic`, `ingest_time` and
`payload_bytes`.

`/metrics` counts `rejected_total` by `reason`, `ignored_total` by `event_type` and `ignored_mode_total` by `mode`.

## Run

In the nonprod cluster, with the rest of the platform, from the repository root (nonprod starts in
test mode, so the ingest reads the test broker until the flag `live-feed` is turned on):

```bash
mise run nonprod:deploy
```

## The feed flag

The broker is chosen while the service runs. The ingest reads the boolean flag `live-feed` from
Flipt through OpenFeature's OFREP provider every 3 seconds (`FLAG_POLL_SECONDS`): on, it reads HSL's
broker (`MQTT_HOST`, `MQTT_PORT`), off, the test broker (`TEST_BROKER_HOST`, `TEST_BROKER_PORT`),
and it reconnects when the answer changes. A read that fails keeps the broker the service has and
is logged as `flag_unread`. Until the first answer it reads the broker `TEST_ENVIRONMENT` names (the
test broker when true, HSL's when false). With no `FLAG_SERVICE_URL` the flag is not read and that
broker stays. Every record carries the header `feed_source`, `live` or `test`, from the broker that
delivered it, so the archive can tell them apart. The decision is in `ADR-tech-0019`.

By hand, from the repository root (the default `SCHEMA_PATH` is relative to it). This needs a Kafka
broker, and a Schema Registry that already holds the subjects `<VEHICLE_POSITION_TOPIC>-value` and
`<STOP_EVENT_TOPIC>-value`: the service never registers a schema.

```bash
PYTHONPATH=services/hfp-feed-ingest/src:shared/libs/event-log/python/src:shared/libs/observability/python/src \
KAFKA_BOOTSTRAP_SERVERS=<host:port> \
SCHEMA_REGISTRY_URL=<url> \
uv run --project services/hfp-feed-ingest python -m hfp_feed_ingest
```

Settings are read from the environment. The service holds no secret and reads no `.env` file.

| Variable                  | Required |
| ------------------------- | -------- |
| `KAFKA_BOOTSTRAP_SERVERS` | yes      |
| `SCHEMA_REGISTRY_URL`     | yes      |
| `MQTT_HOST`               | no       |
| `MQTT_PORT`               | no       |
| `VEHICLE_POSITION_TOPIC`  | no       |
| `DLQ_TOPIC`               | no       |
| `STOP_EVENT_TOPIC`        | no       |
| `SCHEMA_PATH`             | no       |
| `HEALTH_PORT`             | no       |
| `TEST_ENVIRONMENT`        | no       |
| `TEST_BROKER_HOST`        | no       |
| `TEST_BROKER_PORT`        | no       |
| `FLAG_SERVICE_URL`        | no       |

The defaults are the fields of `Settings` in `src/hfp_feed_ingest/settings.py`.

## Test

All commands run from the repository root.

Each `tests/` folder keeps its cases in a `unit/` or an `integration/` folder. The `conftest.py` of
an `integration/` folder marks its cases as integration tests and allows them sockets.

Unit tests. They need no broker and no Docker, any test that opens a socket fails, and the
integration tests are left out:

```bash
uv --directory services/hfp-feed-ingest run pytest
```

Integration tests: the service as a process, and the event log and MQTT adapters on their own,
against a real Mosquitto, Kafka and Schema Registry that the tests start and remove. They need
Docker, and the broker image `mosquitto:dev` built first:

```bash
mise run image:build mosquitto
uv --directory services/hfp-feed-ingest run pytest -m integration
```

Types:

```bash
uv --directory services/hfp-feed-ingest run mypy src/hfp_feed_ingest
```

Import direction (gate step `import-linter`):

```bash
uv --directory services/hfp-feed-ingest run env \
    PYTHONPATH=src:../../shared/libs/event-log/python/src:../../shared/libs/observability/python/src \
    lint-imports --no-cache
```

The path from the feed to the map, through the built images, is covered by the browser specs in
`tests/browser`, which run against the nonprod cluster.

## Layout

Everything below is under `src/hfp_feed_ingest/`.

| Path                              | Holds                                                             |
| --------------------------------- | ----------------------------------------------------------------- |
| `__main__.py`                     | wiring only: settings, adapters, the callbacks and SIGTERM        |
| `domain/`                         | the types more than one module shares, one module per concept     |
| `application/ingest_message.py`   | the use case: one feed message to the port its outcome names      |
| `application/accept.py`           | the `accept` stage                                                |
| `application/normalize.py`        | the `normalize` stage                                             |
| `application/record.py`           | the `record` stage: the record's key and its send                 |
| `application/dead_letter.py`      | the dead-letter record of a Rejected message                      |
| `application/ports/inbound.py`    | `IngestMessagePort`: what the use case offers its callers         |
| `application/ports/outbound.py`   | the outbound ports, as function types                             |
| `application/parsing/`            | the topic and the payload, parsed into pydantic models            |
| `adapters/inbound/`               | `mqtt_feed`                                                       |
| `adapters/outbound/`              | `event_log` (its `drop_reason` beside it) and `ingest_metrics`    |
| `adapters/health.py`              | the health state the probes report                                |
| `settings.py`                     | the environment settings and the fixed tunables                   |
| `log.py`                          | the `LogEvent` names, and nothing else                            |
| `generated/`                      | the Avro models generated from `schemas/`                         |

Each log line is written by `service_observability.log_line.log_event`
(`shared/libs/observability/python`); `log.py` holds the event names the ingest passes to it. The health
paths and `/metrics` are served by `service_observability.health_server`, which `__main__` hands
this service's `HealthState` (`adapters/health.py`).

The `event_log` adapter picks the topic by the record's type, writes the headers and logs what is
dropped. The Kafka client's configuration, the one retry on a full queue and the value serializers
come from `event_log_client.producer` (`shared/libs/event-log/python`): `__main__` builds them and hands
the adapter a `KeyedProducer` and one `AvroTopic` per record type.

The shape is hexagonal (`docs/reference/architecture-presets/hexagonal/python.md` in
`custom-ai-skills`): `__main__` builds the adapters and hands them to the use case, which receives
what it needs from outside as arguments (`GetTimePort`, `SendPositionPort`, `SendStopEventPort`,
`SendDeadLetterPort`, `RecordRejectedPort`, `RecordIgnoredPort`). `MqttFeedConsumer` takes the Consumer role
word; its module is named for the system it talks to, as are the other adapters.

Inbound is what the service consumes as its work and what it is asked, outbound what it produces and
what it asks, after the "Which side" table of
`docs/reference/architecture-presets/hexagonal/README.md` in `custom-ai-skills`; the core folder
stays `application`.

Dependency direction, held by seven `lint-imports` contracts in `pyproject.toml`:

- `layers`: `__main__`, then `adapters`, then `application`, then `domain`; each imports only what is
  below it, and a module in the package that is no layer fails (`exhaustive`). `settings`, `log`,
  `generated` and `tests` are listed in `exhaustive_ignores`.
- `independence`: no adapter module imports another.
- `forbidden`: nothing in `adapters/inbound` imports from `adapters/outbound`.
- `forbidden`: nothing in `adapters/outbound` imports from `adapters/inbound`.
- `forbidden`: `application` and `domain` import none of `paho`, `confluent_kafka`,
  `prometheus_client`, `event_log_client` and `service_observability.health_server`. The two shared
  packages are root packages of the contracts, so their own imports are followed too.
- `forbidden`: `log` and `settings`, which are no layer, import no adapter.
- `forbidden`: `adapters/health.py` imports nothing from `adapters/inbound` or `adapters/outbound`.

The contracts see static imports only: `importlib`, `__import__` or an object handed in at run time
passes. The tests under `application/` are held by them too, so a test that needs an adapter,
`confluent_kafka` or `event_log_client` lives in the package's `tests/`. A folder with a module in it
needs its `__init__.py`: without one `lint-imports` does not see its modules and still passes, and
ruff `INP001` fails on such a folder.

`generated/events.py` is committed although it is generated: the service imports it at run time and
the image build runs no generator. Regenerate it with
`mise run schema:generate-python-models`; `scripts/checks/check_schema_regen.fish`
regenerates it and fails on a difference. Do not edit it.

## Differences from the Python layout reference

The reference is `docs/reference/architecture-presets/hexagonal/python.md` in `custom-ai-skills`,
and `general-python.md` for everything it does not state.

- **`log.py` and `settings.py` stay at the package root, outside the layers:** event names are none
  of the outside systems the `adapters/` rule names, and the settings are read once and handed down.
  They are `exhaustive_ignores` of the `layers` contract. `log.py` holds only the `LogEvent` names,
  so it imports nothing from the project.
- **`application/` imports `log` and `settings`, which are outside the layers:** the use case writes
  a log line for a message it does not record, and the parsing, normalizing and dead-letter steps
  read their fixed values. Both modules are in the `exhaustive_ignores` of the `layers` contract, where
  `hexagonal/python.md` in `custom-ai-skills` puts a module that is no layer, so the contract does
  not order them against the core.
- **The service answers no requests beyond the health and metrics paths:** the preset is for an HTTP
  service; this one is a consumer, so `adapters/inbound/mqtt_feed.py` is the way in and the use case
  is `ingest_message`.
- **No project `CONTEXT.md`:** the root `CONTEXT.md` is the glossary of all services, and a second
  one would fork the terms.
- **`application/parsing/` holds the pydantic boundary models:** they are validation, so they stay
  with the use case, and `Accepted` pairs two of them. The topic's `Level` positions are a private
  wire detail. `DropReason` (`adapters/outbound/drop_reason.py`) stays with the `event_log`
  adapter, which alone logs it.
- **Tests sit in a `tests/` folder beside their module:** the preset leaves test placement to
  `general-python.md`, whose rule this follows, so the unit tests of the use case are in
  `application/tests/unit/`.
- **Kafka producer options are in the shared library, not in `settings.py`:** they are the client's
  own configuration. `event_log_client.producer` sets them, and the event-log registry check reads
  the partitioner literal from there.
- **No `.env.example`:** the service has no secret and reads no `.env` file, so an example nothing
  reads would go stale. `.env` is still ignored.
- **No `scripts/` folder:** the service has no operator tool; repository tools are in `/scripts`.
- **No `docs/` or `data/` folder:** decisions are in the root `docs/`, and the service writes no
  file.
- **Generated code is committed:** see Layout.
- **No `.gitignore` of its own:** the root one covers the service.
- **No project `CONSTITUTION.md`:** the repository's `docs/engineering-practices/CONSTITUTION.md`
  covers it.
- **Python 3.13, not 3.14:** 3.14 is the floor of the reference's own repository. Here the ruff
  target, the pin check and the base images are on 3.13.
- **No `moon.yml`:** that is the reference repository's tooling; here the gate is
  `scripts/checks/gate.fish` (`mise run gate:fast`).
- **The skill layout does not apply:** the service is not a skill.
