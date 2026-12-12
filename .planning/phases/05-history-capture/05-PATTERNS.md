<!-- markdownlint-disable MD013 -->

# Phase 5: History capture - Pattern Map

**Mapped:** 2026-12-12
**Files analyzed:** 36 rows below (new or modified; file names not fixed by RESEARCH.md are proposals)
**Analogs found:** 31 full or partial / 36

Path shorthands:

- `RP` = `services/refinement-processor`, `RPS` = `services/refinement-processor/src/refinement_processor`
- `IN` = `services/hfp-feed-ingest/src/hfp_feed_ingest`
- `CS` = `services/console-server/src/{main,test}/java/dev/transitfeed/console`
- `CC` = `services/console-client/src`

All analogs named here are tracked source files.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `RPS/adapters/inbound/kafka_stream.py` (archive source) | adapter | streaming | itself, `_read_raw_records` | exact |
| `RPS/adapters/inbound/decode_*.sql` + decoder (archive, all schema versions) | adapter | transform | `adapters/inbound/confluent_avro.py`, `decode_positions.sql` | role-match |
| `RPS/adapters/outbound/iceberg_table.py` + `.sql` files | adapter | streaming, batch | `adapters/outbound/kafka_stream.py`, `adapters/outbound/confluent_avro.py` + `.sql` | role-match |
| `RPS/adapters/...` topic id and loss detection | adapter | event-driven | `adapters/outbound/schema_registry.py`, `query_health.py` | partial |
| `RPS/adapters/outbound/query_health.py` (filter by live query id) | adapter | event-driven | itself | exact |
| `RPS/adapters/spark_session.py` (catalog config) | config | - | itself | exact |
| `RPS/__main__.py` (start and supervise archive queries) | wiring | event-driven | itself | exact |
| `RPS/upkeep.py` (CronJob entry point) | wiring | batch | `RPS/__main__.py` | partial |
| `RPS/settings.py`, `log.py` | config, utility | - | themselves | exact |
| `RP/Dockerfile` (two jars) | config | - | itself, `jars` stage | exact |
| `RP/pyproject.toml` (import-linter layers) | config | - | itself | exact |
| `project.toml` (`[history] days = 7`, new `[nonprod]` port) | config | - | itself | exact |
| `RPS/tests/conftest.py` + archive, restart, upkeep, wipe integration tests | test | streaming | `tests/conftest.py`, `test_cleaning_integration.py`, `test_newer_schema_integration.py` | exact |
| version-agreement unit test (HIST-04) | test | - | `tests/test_package_layout.py`, `test_settings.py` | partial |
| `deploy/base/seaweedfs/{deployment,service,pvc,serviceaccount,kustomization}.yaml` | config | file-I/O | `deploy/base/mosquitto/*`, `deploy/base/fluent-bit/pvc.yaml` | role-match |
| `deploy/base/flipt/*` | config | request-response | same | role-match |
| `deploy/base/refinement-processor/pvc.yaml`, `deployment.yaml` | config | file-I/O | `fluent-bit/pvc.yaml`; itself | exact |
| upkeep `CronJob` manifest | config | batch | `refinement-processor/deployment.yaml` (pod spec) | partial |
| `deploy/components/hardened-workload/baseline/kustomization.yaml` (CronJob) | config | - | itself | exact |
| `deploy/overlays/nonprod/2-platform/kustomization.yaml` | config | - | itself | exact |
| `IN/adapters/inbound/flag_reader.py` | adapter | polling, request-response | `IN/adapters/inbound/mqtt_feed.py` (adapter shape) | partial |
| `IN/__main__.py`, `settings.py`, `health.py`, `log.py` | wiring, config | event-driven | themselves | exact |
| `IN/adapters/inbound/mqtt_feed.py`, `adapters/outbound/event_log.py`, `application/ports/*` (`feed_source` header) | adapter, port | pub-sub | `event_log.send_rejected` headers | exact |
| ingest flag tests (stub OFREP or Flipt container) | test | request-response | `adapters/inbound/tests/test_mqtt_feed.py`, `tests/test_service_integration.py` | role-match |
| `scripts/cluster/lifecycle/deploy.fish` (stages, cap, seed flag, bucket, secret) | script | batch | itself | exact |
| `scripts/cluster/lifecycle/run.fish` (refuse when live) | script | request-response | `check_clock` in the same file | exact |
| `scripts/cluster/lifecycle/tunnel.fish`, `cluster.fish`, `mise.toml` (Flipt forward, upkeep rerun) | script | - | `run.fish` port-forward; `cluster.fish` dispatch | exact |
| `scripts/server/harden.sh` (header comment only, D-15) | script | - | itself | exact |
| `deploy/base/traefik-crds/` (vendored CRD file) | config | - | `deploy/base/strimzi-operator/` | exact |
| `deploy/base/traefik/*` (with a token and a Role) | config | request-response | `deploy/base/prometheus/*` (projected token volume, RBAC), `deploy/base/console-server/*` | role-match |
| `deploy/overlays/nonprod/4-front/*` | config | request-response | `deploy/overlays/nonprod/2-platform/kustomization.yaml` (patch after the component) | partial |
| `deploy/k3d/serverlb-nginx.tmpl` and its step in `deploy.fish` | config, script | - | the memory-limit check of `deploy.fish` stage 3, run on every deploy | partial |
| `deploy/k3d/cluster.yaml` (8g, if the spike says so) | config | - | itself | exact |
| `CC/entities/vehicle/api/use-vehicle-stream.ts` + test | hook, test | streaming | themselves | exact |
| `tests/browser/playwright.config.ts` (overridable `baseURL`) | config | - | itself | exact |
| `CC/pages/live-vehicles/ui/attribution.tsx` + `tests/browser/dsl/console/attribution.ts` (only if the user says yes) | component, test | - | themselves | exact |
| `CS/adapter/inbound/kafka/VehicleReportConsumer.java` | adapter | streaming | itself | exact |
| `VehicleReportConsumerIT.java` + TCP forwarder in `testsupport/` | test | streaming | the IT itself; no forwarder exists | partial |
| `docs/spikes/SPIKE-05-*.md` | doc | - | `docs/spikes/SPIKE-06-pyspark-live-cleaning.md` | exact |

## Pattern Assignments

### Archive source (`RPS/adapters/inbound/kafka_stream.py`, streaming)

**Analog:** same file, lines 13-27 (add a second reader; `earliest`, `includeHeaders`, own bound).

```python
return (
    spark.readStream.format("kafka")
    .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
    .option("subscribe", settings.vehicle_position_topic)
    .option("startingOffsets", "latest")
    .option("failOnDataLoss", "false")
    .option("maxOffsetsPerTrigger", MICRO_BATCH.max_offsets)
    .load()
)
```

The driver receives transforms as callables and never imports an outbound adapter (lines 30-42, contract at `pyproject.toml:83-87`). The callable types live in `application/ports/{inbound,outbound}.py`, e.g. `WritePositions = Callable[[DataFrame], StreamingQuery]`.

### Archive sink (`RPS/adapters/outbound/iceberg_table.py`, streaming)

**Analog:** `RPS/adapters/outbound/kafka_stream.py:9-19`.

```python
def write_clean_records(frame: DataFrame, settings: Settings) -> StreamingQuery:
    return (
        frame.writeStream.format("kafka")
        .outputMode("append")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("topic", settings.clean_topic)
        .option("checkpointLocation", settings.checkpoint_dir)
        .trigger(processingTime=MICRO_BATCH.trigger_interval)
        .start()
    )
```

Iceberg variant: `.format("iceberg")`, `.option("fanout-enabled", "true")`, `.toTable(...)` (RESEARCH "Streaming write"). The trigger comes from `Settings` so tests can use seconds. `writeStream` is allowed only under `adapters/` (ast-grep `no-stream-io-in-core`).

### Iceberg statements and archive decode (`.sql` files)

**Runner:** `RPS/adapters/sql_query.py:8-23`. It is the only place that may call `spark.sql` (ast-grep `no-sql-entry-point`; `no-sql-text` also rejects SQL-looking Python strings; `.filter("...")` is banned).

```python
def run_sql_file(
    session, caller_file: str, name: str, args: dict[str, object], **frames: DataFrame
) -> DataFrame:
    query = Path(caller_file).with_name(name).read_text(encoding="utf-8")
    return session.sql(query, args=args, **frames)
```

**Caller:** `adapters/outbound/confluent_avro.py:22-33` passes values as `{"header": header_bytes(clean), ...}` and the DataFrame as `kept=frame`.

Constraints for the new files:

- With a DataFrame keyword, literal braces in the file (comments included) are doubled.
- `sqlfluff` lints every `.sql` file (`gate.fish:480-488`); `CALL` needs `-- noqa: disable=all` (RESEARCH Pitfall 9).
- Table names as named parameters are not used anywhere in the repo. `IDENTIFIER(:table)`, or a literal name per file, has to be checked before the plan relies on it.

**Decode analog:** `adapters/inbound/decode_positions.sql:2-18`.

```sql
WITH framed_records AS (
    SELECT key, partition, offset,
        substring(value, 6) AS payload,
        (value IS NOT NULL AND length(value) > 5 AND substring(value, 1, 5) = :header) AS framed,
        from_avro(substring(value, 6), :raw_schema, map('mode', 'PERMISSIVE')) AS record
    FROM {frame}
)
```

It matches one schema id only. The archive needs one decode per registered version, unioned by name, with `undecoded_value` for the rest.

### Schema versions and topic id

**Analog:** `adapters/outbound/schema_registry.py:9-21`. Fetch at start, raise `LookupError` naming the subject when the answer is incomplete, return `RegisteredSchema(id, text)`.

```python
registered = registry.get_latest_version(subject)
schema = registered.schema
if registered.schema_id is None or schema is None or schema.schema_str is None:
    raise LookupError(f"the registry answered with no schema text or id for {subject}")
return RegisteredSchema(registered.schema_id, schema.schema_str)
```

`application/` and `domain/` may not import `confluent_kafka` (`pyproject.toml:95-102`), so the `AdminClient.describe_topics` call belongs in an adapter. New adapter modules go into the "adapters are independent" list (`pyproject.toml:66-79`).

### Listener and supervision

**`adapters/outbound/query_health.py:32-41`** currently treats every query as the live one:

```python
def onQueryProgress(self, event):
    self._record_observed(event.progress.observedMetrics)
    self._health.progressed()


def onQueryTerminated(self, event):
    self._health.query_stopped()
    log_event(LogEvent.QUERY_TERMINATED, query_id=str(event.id), exception=str(event.exception))
```

Filter by the live query's id. Its test builds real pyspark events from JSON (`adapters/outbound/tests/test_query_health.py`, helper `tests/progress_json.py`); extend that helper with `id` and `sources` for the filter and offset-loss cases.

**`__main__.py:53-72`** (start, SIGTERM, wait):

```python
while query.isActive and not stop_requested.is_set():
    query.awaitTermination(STOP_POLL_SECONDS)
if not stop_requested.is_set():
    query.awaitTermination()  # raises the failure, process exits non-zero
log_event(LogEvent.PROCESSOR_STOPPING)
query.stop()
spark.stop()
```

Keep this contract for the live query. Archive queries are restarted with backoff inside the loop and never end the process. The listener is registered before `run` (line 51).

**Logging** (`log.py:7-16`): add `StrEnum` members (`TOPIC_RECREATED`, `OFFSETS_LOST`) and call `log_event(event, **fields)`; fields are `str`.

### `upkeep.py` (batch entry point)

**Analog:** `__main__.py:34-36` and `51`: `Settings()`, load project.toml through a `settings.py` loader, `create_session()`, `spark.stop()`. No health server. The import-linter contract is `exhaustive = true` with `layers = ["__main__", "adapters", "application", "domain"]` (`pyproject.toml:57-64`), so a new top-level module must be added.

**`[history]` loader:** `settings.py:74-106`.

```python
class _CleaningTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)
    max_event_ahead_seconds: int


...
with path.open("rb") as file:
    document: dict[str, object] = tomllib.load(file)
project = _ProjectFile.model_validate(document)
```

`settings` is under `disallow_any_expr` (`pyproject.toml:117-126`). Test pattern: literal TOML string in `tmp_path`, plus missing-key and mistyped-key cases (`tests/test_settings.py:9-52`). Trigger interval and catalog addresses become `Settings` fields; S3 keys come from the environment (never the ConfigMap).

### `spark_session.py`

Lines 9-22: one builder chain, `.config(key, value)`, a comment where a value is fixed. Add the `spark.sql.catalog.lake.*` keys (RESEARCH "Spark catalog configuration") from `Settings`, so `create_session` takes settings; update both callers.

### `RP/Dockerfile` jars

Lines 20-24: each jar is one line in the `jars` stage, with a comment giving the approval date.

```dockerfile
ADD --checksum=sha256:<64 hex> --chmod=644 https://repo1.maven.org/maven2/<path>.jar /jars/
```

`project.toml` is already copied into the image (line 119), so upkeep can read `[history]`.

### Processor integration tests

**Analog:** `RPS/tests/conftest.py`.

- Container fixture shape with digest pin, `.with_network_aliases`, wait strategy (lines 117-149). The SeaweedFS fixture copies this; bucket creation follows the `subprocess.run` step of `registry_url` (lines 185-200).
- `processor` (lines 204-218): image `refinement-processor:dev`, `.with_envs(...)`, `mem_limit`.
- `Platform.restart_processor` (lines 319-323) restarts the same container, keeping the checkpoint. HIST-05 also needs a hard kill (`kill()` then `start()`), which does not exist yet.
- Overriding a fixture per module: `test_newer_schema_integration.py:25-35`.
- Header of each file: `pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(600)]`, with a comment giving the measured duration.
- Expected values are literals (X-02); test names are full sentences.

`processor` gets no SeaweedFS today. Once the processor starts archive queries, the existing fixtures need the catalog env, or the unreachable-SeaweedFS behaviour must keep the existing cases green.

### Manifests: SeaweedFS and Flipt

**Analog:** `deploy/base/mosquitto/{deployment,service,serviceaccount,kustomization}.yaml`.

```yaml
spec:
  replicas: 1
  selector:
    matchLabels:
      app.kubernetes.io/name: mosquitto
  template:
    metadata:
      labels:
        app.kubernetes.io/name: mosquitto
    spec:
      serviceAccountName: mosquitto
      enableServiceLinks: false
      containers:
        - name: mosquitto
          image: mosquitto:dev
          resources:
            requests: {cpu: 10m, memory: 16Mi}
            limits: {cpu: 250m, memory: 64Mi}
          readinessProbe:
            tcpSocket: {port: mqtt}
          livenessProbe:
            tcpSocket: {port: mqtt}
```

(Flow style here for brevity; the repo writes block style.) Differences: these are third-party images, so pin `name:tag@sha256:` as `schema-registry/deployment.yaml:42` does; add `strategy: {type: Recreate}` as in `refinement-processor/deployment.yaml:13-14`; add `/data` (claim) and `/tmp` mounts, since the hardened component sets a read-only root and uid 10001. Do not write a securityContext by hand.

**Claim:** `deploy/base/fluent-bit/pvc.yaml` (header comment states sizing basis and that local-path does not enforce size; `ReadWriteOnce`, `resources.requests.storage`).

**Add to** `overlays/nonprod/2-platform/kustomization.yaml:4-8` under `resources`. SeaweedFS must not become NodePort, LoadBalancer or Ingress (`gate.fish:205-228`). Every `serviceAccountName` needs a ServiceAccount in the same render (`gate.fish:230-250`, which checks Deployments only, so check the CronJob's by hand).

**Processor config:** add env literals in `base/refinement-processor/kustomization.yaml:10-17`; secrets are created at deploy time, not generated here. The archive claim mounts at a second path; the `checkpoint` emptyDir (deployment lines 73-75) stays.

### CronJob and the hardening component

`components/hardened-workload/baseline/kustomization.yaml:8-61` targets `group: apps` and `kind: Kafka` only. Add, to each of the three sources, a target of this shape:

```yaml
- select:
    kind: CronJob
  fieldPaths:
    - spec.jobTemplate.spec.template.spec.containers.*.securityContext
  options:
    create: true
```

`check_workload_spec.py:68-72,97-105` already handles CronJob and requires requests and limits (probes only for long-running kinds). The overlay `images:` entry and `imagePullPolicy` patch in `3-services/kustomization.yaml:61-70` cover Deployments; the CronJob needs the same image rewrite. It runs the processor image, so decide which stage and Skaffold render it belongs to (`3-services`).

### Ingest: `feed_source` header

**Analog:** `IN/adapters/outbound/event_log.py`. Header names are a `StrEnum` that is never renamed (lines 29-35); `_produce` already takes headers (lines 160-176); `send_rejected` builds them (line 154):

```python
headers: Headers = [(name.value, text.encode()) for name, text in texts.items()]
self._produce(self._dlq_topic, dead_letter.key, dead_letter.payload, headers)
```

`send` and `send_stop_event` (lines 123-144) pass no headers today. `Send` and `SendStopEvent` in `application/ports/outbound.py:13-17` are `(key, record)`; binding the source per client with `functools.partial` in `__main__` keeps those port types unchanged.

### Ingest: flag reader and switch

**Adapter shape:** `adapters/inbound/mqtt_feed.py:28-85`: class takes `Settings` and callbacks, `run()` blocks, `stop()` ends it. `run` connects to `self._settings.broker_address()` (line 81), so a switch needs the broker passed in, or a new `Settings` copy per consumer. `IN/__main__.py:62-75` builds one consumer and `feed.run()` once; SIGTERM calls `feed.stop()` (lines 64-67) and must also end the switching loop.

**Liveness:** `__main__.py:30` passes `idle_ends_liveness=not settings.test_environment` and `health.py:30` stores it at construction. It must follow the live mode.

**Settings:** `settings.py:56-73`. Add `flag_service_url` as optional; `TEST_BROKER` and `broker_address()` show the current choice. Poll interval is a module-level constant, like `PRODUCER_WAIT`.

**Log line:** `__main__.py:69-74` emits `broker_selected` with `host`, `port`, `test_environment`. Keep the field names and order: `deploy.fish:54` matches `"event": "broker_selected", "host": "mosquitto", *"test_environment": "true"`.

**Contracts:** add the new module to `hfp-feed-ingest/pyproject.toml` "adapters are independent" list.

**Tests:** `adapters/inbound/tests/test_mqtt_feed.py:29-93` (real broker, `threading.Event` waits, `feed.stop()` in `finally`); `tests/test_service_integration.py:54-110` runs the service as a process and reads the topic with a marker record.

### Cluster scripts

**Refusal (D-06), analog `run.fish:221-236` and `256-262`:** a function that prints `refused: <reason>` and the remedy to stderr and returns 1, called as `check_x >&2; or exit 1` in `cluster_run` (lines 252-254).

**Flipt port-forward, analog `run.fish:264-296`:**

```fish
kubectl --context $cluster_context -n $cluster_namespace port-forward --address 127.0.0.1 svc/mosquitto $port:1883 >/dev/null &
set -l forward_pid $last_pid
```

`open` returns while the forward must live on, unlike `run`; no analog for a detached, later-closed port-forward (`tunnel.fish:343-345` shows the persistent-process idiom with a control socket in `$cluster_state_dir`). The tunnel carries `$cluster_tunnel_ports` to the server's loopback (line 313), which does not reach a ClusterIP.

**Ports:** `project.toml [nonprod]` read with `read_nonprod_port <key>` (`state.fish:22-33`).

**Deploy stages, `deploy.fish`:** `stage <n> "<name>"` with `stage_total` (line 89, raise it for new stages); failures `; or exit 1`; idempotent check-then-change as at lines 104-120. Memory cap lines 113-114. Bucket creation and flag seed belong after stage 6; a Secret must exist before the SeaweedFS apply in stage 5.

**Stage 9** (`ingest_names_test_broker`, lines 49-58, and `wait_for_test_ingest`) and `health.fish:31-52` (`wait_healthy` publishes a warm-up to Mosquitto) both assume test mode. With the flag on, `wait_healthy` in `run` and `deploy` cannot use the warm-up; the flag check in `run` has to come before `wait_healthy`.

**Header comments:** every lifecycle file records "Tried" and "Not tried". Follow it.

### Server scripts

D-15 (2026-12-12): the public front is in the cluster, so nothing is installed by `bootstrap.sh` and no rule of `harden.sh` changes (a port Docker publishes passes its input chain). Only `harden.sh`'s header says so.

### Public front (D-15)

**Vendored manifest:** `deploy/base/strimzi-operator/` (header with source, tag and date; CRDs applied in `1-operators`, waited for in deploy stage 4). **Token and RBAC:** `deploy/base/prometheus/statefulset.yaml` mounts a projected token although the baseline sets `automountServiceAccountToken: false`. **Patch after the hardening component:** `2-platform/kustomization.yaml` (Fluent Bit's `supplementalGroups`). **Check-then-change on the server, every deploy:** `deploy.fish` stage 3, the memory limit and the balancer status.

### `use-vehicle-stream.ts` (reconnect)

Lines 37-98: one `useEffect` creates `new EventSource(VEHICLE_STREAM_SETTINGS.PATH)`, adds three named listeners, and the cleanup clears the interval and closes. For reconnect, move creation and listeners into a local `open()`, add an `error` listener that acts when `readyState === EventSource.CLOSED`, and clear the retry timer in cleanup. Put the delay in `vehicle-stream-settings.ts`.

**Test:** `use-vehicle-stream.test.ts` runs a real `node:http` server with the `eventsource` package (`mountHook`), fakes only `setInterval`, `clearInterval`, `Date` (line 124; add `setTimeout` if the retry uses it), and `RecordedEventSource` collects each instance in `opened`, so a second entry proves a reopen. Answer the first request with 502.

### `VehicleReportConsumer.java` (criterion 10)

Lines 272-284:

```java
try {
    records = kafka.poll(timing.pollTimeout());
} catch (RecordDeserializationException undecodable) {
    TopicPartition where = undecodable.topicPartition();
    LOG.warn("skipping an undecodable record: topic {} partition {} offset {}", where.topic(), where.partition(), undecodable.offset(), undecodable);
    kafka.seek(where, undecodable.offset() + 1);
    return;
}
```

Backoff to reuse: `waitForStop(backoff)` (263-270), `longer(backoff)` (189-192), `timing.firstBackoff()` (150). The backoff must reset after a successful poll; the one in `run()` never resets, so do not share it. `pollOnce` is per poll, so the current delay has to be held across calls.

**Test:** `VehicleReportConsumerIT.java`: the private record `EventLog` starts Kafka and the registry; `@DynamicPropertySource` sets `platform.kafka.schema-registry-url`; assertions read the SSE stream with `SseTestClient`. `consumer_startingOverARecordAlreadyOnTheTopic_handsItOnAsHistory` constructs a second `VehicleReportConsumer` by hand, which is the way to point one at a forwarder (build `settings` with a different registry URL) without a second Spring context. Method names are `subject_condition_outcome`. `record_afterForeignBytes_isStillPushed` must stay green.

## Shared Patterns

| Concern | Source | Apply to |
|---|---|---|
| Structured JSON log, `StrEnum` events | `RPS/log.py:7-16`, `IN/log.py` | all new Python events |
| Env-only settings, frozen pydantic model; fixed values as module constants | `RPS/settings.py:56-71`, `IN/settings.py:56-68` | catalog, flag, trigger settings |
| Import contracts (hexagonal layers) | each service's `pyproject.toml` `[tool.importlinter]` | every new module |
| SQL only in `.sql` via `run_sql_file` | `RPS/adapters/sql_query.py`, `scripts/checks/ast-grep/rules/` | Iceberg DDL, delete, procedures, decode |
| Digest pins | `schema-registry/deployment.yaml:42`, Dockerfile `FROM`/`ADD --checksum` | SeaweedFS, Flipt, jars (test fixtures too) |
| Hardened pod (never per manifest) | `deploy/components/hardened-workload/` | SeaweedFS, Flipt, CronJob |
| Refuse with reason and remedy | `run.fish:221-236` | flag check, any new script gate |
| Spike record: question, decision rules before the run, setup, result | `docs/spikes/SPIKE-06-pyspark-live-cleaning.md:1-40` | SPIKE-05 |

Authentication: none exists in the repository (no visitor auth by D-09). SeaweedFS keys are the first runtime credential; there is no Secret manifest or creation step to copy. `check_workload_spec.py:127-137` inspects Secret and ConfigMap objects in renders, so read it before choosing names.

## No Analog Found

| File | Role | Data Flow | Reason (use RESEARCH.md) |
|---|---|---|---|
| Traefik's routes and middlewares, the serverlb proxy template | config | request-response | no reverse proxy or TLS in the repo (Pattern 6) |
| Kubernetes Secret creation at deploy | script | - | no runtime credential exists (Pattern 1) |
| Detached port-forward for the Flipt UI | script | - | only a command-lifetime forward exists (Pattern 5) |
| TCP forwarder in `CS` testsupport | test utility | streaming | none exists (Pitfall 10) |
| OpenFeature flag reader internals | adapter | polling | no HTTP client or poller in the ingest (Pattern 5) |

## Metadata

**Search scope:** `services/`, `deploy/`, `scripts/`, `tests/browser/`, `docs/spikes/`, `project.toml`, `mise.toml`
**Not read:** ingest `health_server.py`, `deploy/base/kafka/*`, `deploy/k3d/cluster.yaml` beyond its ports lines, `scripts/checks/check_image_digests.py`
**Extraction date:** 2026-12-12
