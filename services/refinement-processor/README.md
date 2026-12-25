# refinement-processor

Reads the raw event log (`hfp.vehicle-position.v1`), leaves out a report ingested more than 180 s
after its Event time, one that repeats the Vehicle's last kept one or is not newer than it, and one
that implies an impossible move, and writes the rest to the Clean event log
(`hfp.vehicle-position.clean.v1`) under the same key. A kept report is the raw one with its Event
time capped at its Ingest time plus 5 s and a `rule_version` field added; no other field changes.
The rules are in `src/refinement_processor/domain/cleaning_rules.py`, the thresholds in
`project.toml` (`[cleaning]`, and `[trail] max_gap_seconds`).

The cleaning is one Spark Structured Streaming query in local mode, the live query. A per-Vehicle
`transformWithState` operator keeps what was last kept of each Vehicle in a RocksDB state store, and
the checkpoint holds it. A record that is no readable frame of the raw schema is skipped and the
query goes on.

## History

With `CATALOG_URI` set, two more queries archive the raw topic and the stop-event topic
(`hfp.stop-event.v1`) into the Iceberg tables `lake.history.positions` and
`lake.history.stop_events`, which the processor creates when they are missing. Every record is one
row, with no cleaning rule and no watermark. A row holds the value schema's fields, the record's
`feed_source` header, the topic's id, the partition, the offset and the append time. A record that
is not a readable frame of the schema version its query started with has null fields and its value
in `undecoded_value`. A field the table has no column for is not stored.

The archive never takes the live query down. An archive query that ends, or does not start because
the history store, the registry or Kafka does not answer, is logged as `archive_query_failed` and
started again after 5 s, doubling up to 300 s; a query that made progress waits 5 s again. Its
checkpoint keeps its place, so it reads on from there for as long as the topic holds the records.

The checkpoint is `<ARCHIVE_CHECKPOINT_DIR>/<table>/<topic id>`, `+` and `/` of the id written as
`-` and `_`. A topic deleted and created again, as a Kafka wipe on nonprod does, has a new id: its
archive starts a checkpoint of its own at the earliest offset, and the first such start logs
`topic_recreated` with the old id, the new one and the last offsets held for the old. A running
query's id is compared every 30 s (`TOPIC_ID_CHECK_SECONDS`) and the query is started again when it
changed; a comparison Kafka does not answer is logged as `topic_id_check_failed`. What the old topic
held and the archive had not read is lost.

Records Kafka trims past an archive query's position are lost too, and each batch that skipped
offsets is logged as `offsets_lost` with the table, the partition and the number skipped. A stop or
a kill of the processor, and a start again on the same checkpoint, adds no duplicate row: Iceberg's
sink skips a batch it already holds. This is held for a restart during a streaming commit, not
during the upkeep job's.

Each archive query is Iceberg's native streaming sink, never `foreachBatch`, which loses the check
that skips a batch the table already holds. A query reads from the earliest offset the topic still
holds, at most 500,000 offsets (`ARCHIVE_MICRO_BATCH`) every minute (`ARCHIVE_TRIGGER_INTERVAL`),
and both tables are partitioned by the day of `appended_time`. The checkpoints are on the claim
`refinement-processor-archive`. The tables are written into a lake on SeaweedFS through its
built-in Iceberg catalog, which SPIKE-05 kept (`docs/spikes/SPIKE-05-iceberg-seams.md`).

The upkeep is not the processor's: the CronJob `history-upkeep` runs `python -m
refinement_processor.upkeep` at 02:30 UTC. It deletes the days older than `[history] days` of
`project.toml`, compacts the day, rewrites the manifests, expires snapshots and removes orphan
files. `mise run nonprod:run-upkeep <YYYY-MM-DD>` runs it again for a past day and gives the same
result.

The compaction sorts the day by Ingest time, so a read of a few minutes skips the rest of the day
(`docs/spikes/C-046-history-read-path.md`), and the upkeep sets the Parquet row-group size of both
tables to 4 MiB. Its session alone compresses the shuffle with zstd (`UPKEEP_SESSION_OPTIONS`). A
day compacted before the sort came stays unsorted until it is deleted, seven days at most: a rerun
does not sort it.

### Known limits of the archive

- **A deleted archive claim with a surviving lake re-reads up to 2 days and duplicates them.** The
  checkpoint on the claim is what says which offsets are archived. Without it the queries start
  again at the earliest offset the topics still hold, which is up to 2 days back, and the records
  of that span that the lake already holds are written a second time. Nothing removes the copies.
- **Rows read between a Kafka wipe and its detection may carry the old topic id.** A running query
  compares its topic's id every 30 s and is started again when it changed; the records it reads
  from the new topic before then are written under the old id. How many rows that is was not
  counted.

### A schema that gains a field

Each archive query decodes with the latest value schema the registry holds at its start, and a
restart reads it again; the live query does the same. This departs from the plan of
`05-RESEARCH.md` (Pattern 2), which proposed one decode for every registered version: with one
decode per version, every record of an ordinary additive schema change would go to
`undecoded_value`, because no step alters an existing table, and only records written before the
change would gain, which keep their bytes either way.

- A record framed with another schema id than the one the query started with keeps its bytes in
  `undecoded_value`, with its decoded columns null, until the processor restarts.
- A field of the latest schema that the table has no column for is not stored, and a record that
  carries it is otherwise decoded as usual.
- A new field reaches the table in three steps. Add it to
  `src/refinement_processor/adapters/outbound/iceberg/create_history_tables.sql`, in the schema's order and
  before the archive columns; the field test
  (`src/refinement_processor/tests/unit/test_history_table_fields.py`) fails until that is done. A table
  that exists is left as it is, so run one `ALTER TABLE lake.history.<table> ADD COLUMN <field>
  <type>` on the existing table, which puts the column last. Then restart the processor: it reads
  the table's columns and the latest schema again at its start, and the new field is stored from
  then on.

## History reader

`python -m refinement_processor.history_reader` answers the console's questions about the past from
the two tables, with DuckDB and the live cleaning rules, and without Spark
(`docs/adr/tech/0023-history-read-path.md`). It is the same image with its own Deployment
`history-reader` and store keys that can only read.

It serves two routes on `HISTORY_API_PORT` (8000), which only console-server may reach:

- `GET /api/v1/snapshots:lookup?at=<ms since the Unix epoch>`, one past moment
  (`contracts/snapshot.schema.json`). Before the history's start it answers 404, after the
  newest recorded moment 503, and 503 while `HISTORY_CONCURRENCY` moments are being answered; each
  503 carries a `Retry-After`, and each refusal is logged with its reason.
- `GET /api/v1/recordingHistory`, the history's start, how far it is recorded and the stretches longer
  than `[history] gap_seconds` (60) in which no report was ingested
  (`contracts/recording-history.schema.json`). It answers 503 with `Retry-After` while 4 such requests
  are being answered.

The history starts at the later of the first recorded report and `[history] days` before now. The
gaps come from buckets of 10 s of Ingest time kept in memory: at its start the reader scans the
whole `positions` table, tens of seconds on a full lake, and every `HISTORY_REFRESH_SECONDS` a
thread merges the rows appended since. A failed refresh is logged as `history_refresh_failed` and
tried again. A failed first scan is logged the same way and tried again on a new attach: an attach
made before the processor had made the schema `history` never sees it.

On its `HEALTH_PORT`, `/healthz/ready` answers 200 once the lake is attached and the first scan is
merged, `/healthz/live` always. It exports no metric.

## Layout

The package under `src/refinement_processor/` is hexagonal: `domain` (the rules, the drop reasons,
the past moment and the gaps), `application` (the use cases, the live one with the stateful operator
it runs, and their ports) and `adapters`. Dependencies point inward. `__main__.py` binds the live use
case to its thresholds and its write port and hands it to `adapters/inbound/kafka_stream`, which
reads the raw topic, decodes it and calls the use case with the frame. The use case hands its result
to the write port and returns the query that port started. The Spark session is wiring at the entry
layer: `spark_session.py`, which `__main__.py` and `upkeep.py` both import. `history_reader.py` is
the reader's entry point and binds its two use cases to the DuckDB adapter.

Inbound is what the processor consumes as its work and what it is asked, outbound what it produces
and what it asks, after the "Which side" table of
`docs/reference/architecture-presets/hexagonal/README.md` in `custom-ai-skills`:

- `adapters/inbound/`: `kafka_stream` (the driver: it builds a topic's source, decodes it with the
  `.sql` files beside it and calls the use case it is given) and `history_api` (the reader's two
  routes).
- `adapters/outbound/`, grouped by what forces a file to change, each `.sql` file beside the module
  that runs it:
  - `iceberg/`, the history tables: `table` (creates them and appends to them), `upkeep` (deletes
    the expired days, compacts a day and expires the old snapshots) and `history_rows` (the reader's
    DuckDB attach and its three reads).
  - `kafka/`: `stream` (encodes the kept reports with the `.sql` file beside it and starts the query
    that writes the Clean topic) and `topic_identity` (a topic's id, and the checkpoint directory
    kept under it).
  - `query_progress/`, what reads Spark's report on a streaming query: `query_health` (a query
    listener: for the live query alone it feeds the health state and passes each batch's observed
    counts to the function `__main__` gives it, that of `drop_metrics`; it hands every query's
    progress to that of `progress_log`), `drop_metrics` (the drop counters), `progress_log` (logs
    each query's batch times and state once a minute) and `archive_progress` (the other query
    listener: logs the offsets an archive query skipped).
- Directly in `adapters/`, outside the two sides: `sql_query.py` (what both sides use: it runs the
  SQL kept in a `.sql` file beside the module that asks, the one place `spark.sql` is called) and
  `health.py` (the health state the probes report, which `query_health` feeds).
- From the shared `event_log_client` (`shared/libs/event-log/python`): the registered schema and the
  header of Confluent's wire format, and the lookup of a topic's latest registered schema.
- From the shared `service_observability` (`shared/libs/observability/python`): `health_server` answers
  the probes and the scrape; `__main__` hands it this service's `HealthState`
  (`adapters/health.py`).
- `application/ports/inbound.py` holds the use cases' signatures, which the inbound adapters are
  given (`CleanLivePositionsPort`, `ArchiveRecordsPort`, `ReadHistoryMomentPort`,
  `ReadHistoryGapsPort`); `application/ports/outbound.py` holds what they ask of the outbound side
  (`WriteCleanPositionsPort`, `WriteHistoryPort` and the reader's three fetch ports).

### Departures from the preset

The preset is `hexagonal/README.md` and `hexagonal/python.md` under
`docs/reference/architecture-presets/` in `custom-ai-skills`.

- `log.py` sits outside the layers, beside `settings.py`: the log event names are process-wide,
  used by adapters and by `__main__`. The layers contract in `pyproject.toml` names both in
  `exhaustive_ignores`. `log.py` holds only the `LogEvent` names;
  `service_observability.log_line.log_event` (`shared/libs/observability/python`) writes each line.
- There is no `parsing` package: the input is decoded by Spark's `from_avro` in
  `adapters/inbound/decode_positions.sql`, which `adapters/inbound/kafka_stream.py` runs, so that
  the use case is handed plain columns.
- `application/` imports PySpark, because the use cases build the DataFrame query and the live one
  holds the stateful operator Spark runs per Vehicle. `domain/` imports neither Spark nor the schema
  registry's client, and an import contract holds that. Reading and writing a stream stay in the
  adapters.

## Run

In the nonprod cluster, from the repository root: `mise run nonprod:deploy`. By hand, the
image is built from the repository root and needs a Kafka broker and a Schema Registry that already
holds the subjects `<topic>-value` of both topics: the processor never registers a schema.

```bash
mise run image:build refinement-processor
docker run --rm -e KAFKA_BOOTSTRAP_SERVERS=<host:port> -e SCHEMA_REGISTRY_URL=<url> refinement-processor:dev
```

Settings are read from the environment.

| Variable                  | Required           |
| ------------------------- | ------------------ |
| `KAFKA_BOOTSTRAP_SERVERS` | yes                |
| `SCHEMA_REGISTRY_URL`     | yes                |
| `VEHICLE_POSITION_TOPIC`  | no                 |
| `CLEAN_TOPIC`             | no                 |
| `STOP_EVENT_TOPIC`        | no                 |
| `CHECKPOINT_DIR`          | no                 |
| `ARCHIVE_CHECKPOINT_DIR`  | no                 |
| `ARCHIVE_TRIGGER_INTERVAL`| no                 |
| `HEALTH_PORT`             | no                 |
| `PROJECT_SETTINGS_PATH`   | no                 |
| `CATALOG_URI`             | no                 |
| `S3_ENDPOINT`             | with `CATALOG_URI` |
| `AWS_ACCESS_KEY_ID`       | with `CATALOG_URI` |
| `AWS_SECRET_ACCESS_KEY`   | with `CATALOG_URI` |
| `HISTORY_WAREHOUSE`       | no                 |

With `CATALOG_URI` set, the session holds the Iceberg REST catalog `lake` over the history store,
which the archive queries write. The two keys are the only secrets the
processor holds. The AWS SDK in the JVM reads them from the environment: they
are never Spark options, which PySpark puts on the JVM's command line.

The history reader needs `CATALOG_URI`, `S3_ENDPOINT` and the two keys too, and alone reads
`HISTORY_API_PORT` (8000), `HISTORY_CONCURRENCY` (1), `HISTORY_RETRY_AFTER_SECONDS` (5) and
`HISTORY_REFRESH_SECONDS` (10).

The defaults are the fields of `Settings` in `src/refinement_processor/settings.py`. The Spark
settings SPIKE-06 passed on are constants there, except the driver's memory, which the Dockerfile
sets in `PYSPARK_SUBMIT_ARGS` because the JVM is running before a session exists.

## Health and metrics

One HTTP port (`HEALTH_PORT`, 8080) answers three paths, started before Spark so a probe can reach
it while the JVM starts:

- `/healthz/ready` answers 200 once the live query has reported its first progress or idle event,
  and 503 before that and after it stopped. The archive queries have no part in either answer.
- `/healthz/live` answers 200 while the live query's last progress or idle event is at most 120 s
  old (`LIVENESS_TIMEOUT`) and it has not stopped. It never needs data: an integration case
  reads a processor that has been published nothing and finds it ready and live.
- `/metrics` is `position_reports_dropped_total{reason}`, one series per `DropReasonEnum` (`too_old`,
  `duplicate`, `not_newer`, `same_position`, `impossible_jump`, `undecodable`), every one exported
  at 0 from the start. A report is counted under exactly one reason; no dropped report is kept anywhere
  else.
- `/metrics` also holds `query_offsets_behind_latest{query}`, one series per streaming query
  (`live-cleaning`, `archive-positions`, `archive-stop-events`), set at the end of each batch from
  Spark's `maxOffsetsBehindLatest`: how many records the batch's bound (`maxOffsetsPerTrigger`) left
  waiting in Kafka when the batch was planned. A query has no series before its first reading, so no
  series means not known and 0 means caught up. It stays at the last reading while a batch runs and
  after a query ends, and it leaves out records that came after the batch was planned.
- Prometheus scrapes both as the job `refinement-processor`.

## Batch progress log

About once a minute for each streaming query, the processor logs `query_progress` with the query's
name, so a slow-down with uptime can be read from the stored logs. No metric or alert reads it.

- The `*_ms` fields, the files copied and the bytes copied are means per batch over the window.
  `max_trigger_execution_ms` is the slowest batch.
- The `state_*` and `rocksdb_*` fields are there for a query with state only. Rows, memory and
  sizes are those of the window's last batch.
- Every `state_*` and `rocksdb_*` value is summed over the state partitions. The times among them are
  therefore not wall time, and `state_commit_ms` can exceed `add_batch_ms`, which contains the commits.
- `uptime_seconds` counts from the processor's start to the window's start.
- `offsets_behind_latest` is the figure of the gauge `query_offsets_behind_latest`
  ([Health and metrics](#health-and-metrics)), as of the window's last batch that reported one.
- A quantity no batch of the window reported is left out of the line.
- A window holds one clock minute's batches and is written with the first batch of a later minute, so
  an idle query's last window waits for its next batch, and the window open at a stop is not written.

## Test

All commands run from the repository root.

Unit tests (no Docker, any test that opens a socket fails):

```bash
uv --directory services/refinement-processor run pytest
```

Integration tests: the built image against a real Kafka and Schema Registry that the tests start and
remove. They need Docker and the image built first, and about 2.5 GB of free memory:

```bash
mise run image:build refinement-processor
uv --directory services/refinement-processor run pytest -m integration
```

The import contracts are `uv --directory services/refinement-processor run env PYTHONPATH=src
lint-imports --no-cache`; the rule that keeps stream input and output out of the core is an
`ast-grep` rule of the repository (`scripts/checks/ast-grep/rules/no-stream-io-in-core.yml`).

## Limits

- The live query's checkpoint is an `emptyDir` in the cluster. A container restart keeps it; a pod
  deletion starts from the newest offsets with empty state. The archive queries' checkpoints are on
  a claim.
- A micro-batch replayed after a restart can write some records twice (at-least-once), and can
  count its dropped reports twice: the counters are added up from each batch's progress event.
- The counters start at 0 with every process start, as a Prometheus counter does; `rate()` and
  `increase()` read through the reset.
- Only the latest version of the raw schema is decoded. A record written with another schema id is
  skipped, so a raw schema change needs the processor restarted to learn it.
- `spark.sql.shuffle.partitions` is fixed in the checkpoint once a query has run: changing it needs a
  new checkpoint.
