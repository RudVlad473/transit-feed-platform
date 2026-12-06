# refinement-processor

Reads the raw event log (`hfp.vehicle-position.v1`), leaves out a report that repeats the Vehicle's
last kept one or that implies an impossible move, and writes the rest to the Clean event log
(`hfp.vehicle-position.clean.v1`) under the same key. A kept report is the raw one with its Event
time capped at its Ingest time plus 5 s and a `rule_version` field added; no other field changes.
The rules are in `src/refinement_processor/domain/cleaning_rules.py`, the thresholds in
`project.toml` (`[cleaning]`, and `[trail] max_gap_seconds`).

It is one Spark Structured Streaming query in local mode. A per-Vehicle `transformWithState`
operator keeps what was last kept of each Vehicle in a RocksDB state store, and the checkpoint holds
it. A record that is no readable frame of the raw schema is skipped and the query goes on.

## Run

In the local cluster, from the repository root: `fish scripts/cluster/cluster.fish up`. By hand, the
image is built from the repository root and needs a Kafka broker and a Schema Registry that already
holds the subjects `<topic>-value` of both topics: the processor never registers a schema.

```bash
fish scripts/cluster/deploy/build_images.fish refinement-processor
docker run --rm -e KAFKA_BOOTSTRAP_SERVERS=<host:port> -e SCHEMA_REGISTRY_URL=<url> refinement-processor:dev
```

Settings are read from the environment; the processor holds no secret.

| Variable                  | Required |
| ------------------------- | -------- |
| `KAFKA_BOOTSTRAP_SERVERS` | yes      |
| `SCHEMA_REGISTRY_URL`     | yes      |
| `VEHICLE_POSITION_TOPIC`  | no       |
| `CLEAN_TOPIC`             | no       |
| `CHECKPOINT_DIR`          | no       |
| `HEALTH_PORT`             | no       |
| `PROJECT_SETTINGS_PATH`   | no       |

The defaults are the fields of `Settings` in `src/refinement_processor/settings.py`; `HEALTH_PORT`
is read but nothing listens on it yet. The Spark
settings SPIKE-06 passed on are constants there, except the driver's memory, which the Dockerfile
sets in `PYSPARK_SUBMIT_ARGS` because the JVM is running before a session exists.

## Test

All commands run from the repository root.

Unit tests (no Docker, any test that opens a socket fails):

```bash
uv --directory services/refinement-processor run pytest
```

Integration tests: the built image against a real Kafka and Schema Registry that the tests start and
remove. They need Docker and the image built first, and about 2.5 GB of free memory:

```bash
fish scripts/cluster/deploy/build_images.fish refinement-processor
uv --directory services/refinement-processor run pytest -m integration
```

The import contracts are `uv --directory services/refinement-processor run env PYTHONPATH=src
lint-imports --no-cache`; the rule that keeps stream input and output out of the core is an
`ast-grep` rule of the repository (`scripts/checks/ast-grep/rules/no-stream-io-in-core.yml`).

## Limits

- The checkpoint is an `emptyDir` in the cluster. A container restart keeps it; a pod deletion
  starts from the newest offsets with empty state.
- A micro-batch replayed after a restart can write some records twice (at-least-once).
- Only the latest version of the raw schema is decoded. A record written with another schema id is
  skipped, so a raw schema change needs the processor restarted to learn it.
- `spark.sql.shuffle.partitions` is fixed in the checkpoint once a query has run: changing it needs a
  new checkpoint.
