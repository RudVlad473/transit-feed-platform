# hfp-feed-ingest

Subscribes to HSL's public HFP feed over MQTT, parses and normalizes each Position report, and writes
it to Kafka as a `VehiclePosition` Avro record keyed `<operator_id>/<vehicle_number>`. It logs one
JSON object per line to standard output and answers `/healthz/live` and `/healthz/ready` over HTTP.

## Run

In the local cluster, with the rest of the platform, from the repository root:

```bash
fish scripts/cluster/up_cluster.fish
```

By hand, from the repository root (the default `SCHEMA_PATH` is relative to it). This needs a Kafka
broker, and a Schema Registry that already holds the subject `<VEHICLE_POSITION_TOPIC>-value`: the
service never registers a schema.

```bash
PYTHONPATH=services/hfp-feed-ingest/src \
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
| `MQTT_TOPIC_FILTER`       | no       |
| `VEHICLE_POSITION_TOPIC`  | no       |
| `SCHEMA_PATH`             | no       |
| `HEALTH_PORT`             | no       |
| `TEST_ENVIRONMENT`        | no       |

The defaults are the fields of `Settings` in `src/hfp_feed_ingest/settings.py`.

## Test

All commands run from the repository root.

Unit tests. They need no broker and no Docker, any test that opens a socket fails, and the
integration tests are left out:

```bash
uv --directory services/hfp-feed-ingest run pytest
```

Integration tests: the service as a process against a real Mosquitto, Kafka and Schema Registry that
the tests start and remove. They need Docker, and the broker image `mosquitto:dev` built first:

```bash
fish scripts/cluster/build_images.fish mosquitto
uv --directory services/hfp-feed-ingest run pytest -m integration
```

Types:

```bash
uv --directory services/hfp-feed-ingest run mypy src/hfp_feed_ingest
```

End to end: the real image against a real broker, registry and MQTT server, driven by Testcontainers.
`--rerun` is needed because a rebuilt image is not a Gradle input.

```bash
fish scripts/cluster/build_images.fish
./gradlew :tests:e2e:test --rerun
```

## Layout

Everything below is under `src/hfp_feed_ingest/`.

| Path           | Holds                                                                 |
| -------------- | --------------------------------------------------------------------- |
| `__main__.py`  | wiring only: settings, adapters, the callbacks and SIGTERM            |
| `ingest.py`    | one feed message through `accept`, `normalize` and `record`           |
| `accept.py`    | the `accept` stage                                                    |
| `normalize.py` | the `normalize` stage                                                 |
| `record.py`    | the `record` stage: the record key and the Avro dict                  |
| `health.py`    | the health state and what each health path answers                    |
| `parsing/`     | the topic and the payload, parsed into pydantic models                |
| `models.py`    | the types more than one module shares                                 |
| `settings.py`  | the environment settings and the fixed tunables                       |
| `log.py`       | one JSON line per event                                               |
| `adapters/`    | the outside systems: `mqtt_feed`, `event_log` and `health_server`     |
| `generated/`   | the Avro models generated from `schemas/`                             |

Dependency direction:

- `models` and `settings` import nothing from the project; `log` imports only `models`.
- `parsing/` and the stage modules never import an adapter.
- An adapter imports only `models`, `settings` and `log` from the project.
- Only `__main__` imports `adapters/`.

`generated/events.py` is committed although it is generated: the service imports it at run time and
the image build runs no generator. Regenerate it with
`uv run scripts/generate/generate_python_models.py`; `scripts/checks/check_schema_regen.fish`
regenerates it and fails on a difference. Do not edit it.

## Differences from the Python layout reference

The reference is `docs/reference/architecture-presets/general-python.md` in `custom-ai-skills`.

- **Dependency direction, relaxed:** the reference has adapters and pure logic import nothing else
  from the project. Here every module, adapters included, may import the leaves `models`, `settings`
  and `log`.
- **`log.py` stays at the package root:** standard output is none of the outside systems the
  `adapters/` rule names, and an adapter calls it.
- **No project `CONTEXT.md`:** the root `CONTEXT.md` is the glossary of all services, and a second
  one would fork the terms.
- **No feature folder besides `parsing/`:** the service has one capability and each stage is one
  module, named for its stage verb. The reference itself says not to create folders in advance.
- **No per-feature `models.py`:** `parsing/` is the only feature folder. Its pydantic models stay in
  it, and the other shared types are in the package-root `models.py`.
- **Some types stay out of `models.py`:** the pydantic boundary models are validation and stay in
  `parsing/`; `Accepted` pairs two of them, so moving it would make `models.py` import parsing and
  form a cycle; the topic's `Level` positions are a private wire detail; the producer protocol and
  its callback aliases are the vendor client's shape and stay in the adapter.
- **Kafka producer options stay in the adapter, not in `settings.py`:** they are the client's own
  configuration, and the event-log registry check reads the partitioner literal from there.
- **No `import-linter` contract:** it would add a dependency and a gate step for three subpackages.
  No check holds the dependency direction; a pending todo tracks it.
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
  `scripts/checks/gate.fish`.
- **The skill layout does not apply:** the service is not a skill.
