# Phase 3: Refinement processor, live path - Pattern Map

**Mapped:** 2026-12-06
**Analogs:** all are git-tracked files (taken from `git ls-files`).
**Read basis:** excerpts cite files read this session. Rows marked "(not read)" name an analog by file listing only.

Path prefixes: `ING` = `services/hfp-feed-ingest/src/hfp_feed_ingest`, `CS` = `services/console-server/src/main/java/dev/transitfeed/console`, `CST` = the matching `src/test/java/dev/transitfeed/console`, `RP` = `services/refinement-processor/src/refinement_processor`, `CL` = `services/console-client/src`.

## File Classification

### New: `refinement-processor`

| New file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `services/refinement-processor/pyproject.toml` | config | - | `services/hfp-feed-ingest/pyproject.toml` | exact |
| `services/refinement-processor/Dockerfile` | config | - | ingest Dockerfile + `services/console-server/Dockerfile` (JRE digest) | partial |
| `services/refinement-processor/conftest.py`, `README.md` | test/doc | - | same files in ingest | exact |
| `RP/__main__.py` | wiring | streaming | `ING/__main__.py` | role |
| `RP/settings.py` | config | - | `ING/settings.py` | exact |
| `RP/domain/` (`decide`, types) | model | transform | `ING/models.py`, `ING/health.py` (pure, clock injected) | role |
| `RP/domain/` (DataFrame transforms, `StatefulProcessor`) | service | streaming | none | none |
| `RP/application/` (ports, use case) | service | streaming | `ING/pipeline/pipeline.py`, `pipeline/record.py` | role |
| `RP/adapters/` Kafka source, sink, Spark session | adapter | streaming | `ING/adapters/event_log.py` (settings and registry only) | partial |
| `RP/adapters/schema_registry.py` | adapter | request-response | `ING/adapters/event_log.py` `from_settings` | role |
| `RP/adapters/metrics_server.py`, health state | adapter | request-response | `ING/adapters/health_server.py`, `ING/health.py` | exact |
| logging module | utility | - | `ING/log.py` | exact |
| `RP/**/tests/`, integration `conftest.py` | test | streaming | `ING/tests/conftest.py`, `ING/tests/test_service_integration.py` | role |
| `tests/test_package_layout.py` | test | file-I/O | `ING/tests/test_package_layout.py` | exact |
| `schemas/<Clean name>.avsc` | model | - | `schemas/VehiclePosition.avsc` | exact |
| schema = raw + `rule_version` check and test | check | file-I/O | `scripts/checks/check_event_log_registry.py` + its test | role |
| `deploy/base/refinement-processor/{deployment,kustomization,serviceaccount}.yaml` | config | - | `deploy/base/hfp-feed-ingest/` | exact |
| its metrics `service.yaml` | config | - | `deploy/base/console-server/service-metrics.yaml` | exact |
| `sgconfig.yml`, `ast-grep` rules and tests | config | file-I/O | none; gate wrapper pattern below | none |
| spike job, load generator, `docs/spikes/<record>.md` | script/doc | streaming | `scripts/feed/load_recorded_hfp.py`, `docs/spikes/C-019-partitions-and-retention.md` (not read) | partial |
| new ADR (D-25) | doc | - | `docs/adr/tech/0004-historical-writer-pyspark-iceberg.md` (not read) | role |

### Modified

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | workspace member (line 22 `members`), ruff `known-first-party`, `extend-exclude`, `TID251` |
| `.dockerignore` | add `services/refinement-processor/**/tests` (line 8 is the ingest form) |
| `.trivyignore.yaml`, `mise.toml`, `project.toml` | D-19 entries, `ast-grep` pin, `[cleaning]` table |
| `scripts/checks/gate.fish` | mypy, import-linter, uv lock, pytest, `ast-grep` steps |
| `scripts/cluster/deploy/{build_images,image_import}.fish`, `lifecycle/{state,up}.fish` | new image, topic, health wait, restart and rollout lists, memory preflight |
| `scripts/cluster/test_mode/overlay.fish` | warm-up shares the health logic |
| `contracts/event-log.json`, `deploy/base/kafka/topics.yaml` | Clean topic and subject |
| `scripts/checks/check_event_log_registry.py`, `scripts/cluster/deploy/manage_schema_registry.py` + tests | phase constant and sub-day retention |
| `deploy/base/prometheus/prometheus.yml`, overlays | scrape job, resources |
| `CS/**`, `CST/**`, `ArchitectureTest.java` | hexagonal move; consume Clean log |
| `ING/**`, its `pyproject.toml` | hexagonal move, contracts, mypy overrides |
| `CL/entities/vehicle/model/{vehicle-state,vehicle-store,vehicle-backlog}.ts` + test, `CL/entities/vehicle/api/create-vehicle-stream.ts`, `CL/shared/config/project-settings.ts` | remove event rules, backlog replaces state |
| `tests/browser/{event-log.ts,feed-burst.spec.ts,feed-properties.spec.ts}` | Clean topic reader, assertions |
| Delete: `package-info.java` (all), `NullMarkedPackagesTest.java`, `pipeline/Deliver.java` | D-17, ROADMAP |
| Diagrams, CONSTITUTION, CONVENTIONS, REQUIREMENTS (VER-01), PERFORMANCE, `docs/rushmore/tooling-proposals.md`, READMEs | see RESEARCH |

## Pattern Assignments

### Wiring: `RP/__main__.py`
**Analog:** `ING/__main__.py`. Module docstring names the test that runs it as a process. One `main()`: build `Settings()`, health state, adapters, start the HTTP server on a daemon thread, run the blocking loop, shut down.

```python
    health_server = serve_health(partial(health_response, health), settings.health_port)
    Thread(target=health_server.serve_forever, daemon=True).start()
    ...
    def on_sigterm(signal_number: int, frame: FrameType | None) -> None:
        feed.stop()

    signal.signal(signal.SIGTERM, on_sigterm)
```
For the processor the blocking call is `query.awaitTermination()` and SIGTERM stops the query.

### `RP/settings.py`
**Analog:** `ING/settings.py` lines 1-60. Fixed tunables are module constants; environment values are fields of a frozen model, upper-case field names with no prefix.

```python
Port = Annotated[int, Field(ge=1, le=65535)]
NonEmpty = Annotated[str, Field(min_length=1)]

class Settings(BaseSettings):
    model_config = SettingsConfigDict(frozen=True)
    kafka_bootstrap_servers: NonEmpty
    schema_registry_url: NonEmpty
    vehicle_position_topic: str = "hfp.vehicle-position.v1"
    schema_path: str = "schemas/VehiclePosition.avsc"
    health_port: Port = 8080
    test_environment: bool = False
```

### `RP/domain/` types and `decide()`
**Analog:** `ING/models.py`: `StrEnum` for closed sets (drop reasons), frozen dataclasses, "No I/O, and no import from the project".

```python
class DropReason(StrEnum):
    QUEUE_FULL = "queue_full"
    SERIALIZATION_FAILED = "serialization_failed"

@dataclass(frozen=True)
class ParseFailure:
    reason: FailureReason
```
D-14 splits `models.py` by concept; do not copy the catch-all module name.

### `RP/application/`
**Analog:** `ING/pipeline/pipeline.py` and `record.py`. Effects are passed in as typed callables.

```python
Send = Callable[[str, dict[str, object]], None]
"""Takes a record key and the record as an Avro dict."""

def ingest_message(topic: str, payload: bytes, *, clock: Clock, send: Send) -> None:
```
Tests drive it with a list-appending lambda and literal expectations (`ING/pipeline/tests/test_pipeline.py`); no mocks.

### Registry adapter
**Analog:** `ING/adapters/event_log.py`, `from_settings`. Fetch the subject at start so a missing subject stops the process; never auto-register.

```python
        registry = SchemaRegistryClient({"url": settings.schema_registry_url})
        registry.get_latest_version(f"{settings.vehicle_position_topic}-value")
        serializer = AvroSerializer(
            registry,
            Path(settings.schema_path).read_text(encoding="utf-8"),
            conf={"auto.register.schemas": False, "use.latest.version": True},
        )
```
The same file shows the adapter idiom: a `Protocol` (`Producing`) for the client surface so a test can drive unreachable branches, and drop-and-log with an enum reason.

### Health, metrics and logging
**Analogs:** `ING/adapters/health_server.py` (whole file, stdlib `ThreadingHTTPServer`, `respond: Callable[[str], tuple[HTTPStatus, bytes]]`, silent `log_message`); `ING/health.py` (`HealthState(clock, liveness_timeout, idle_ends_liveness=...)`).

```python
    match urlsplit(path).path:
        case "/healthz/live":
            healthy = state.is_live()
        case "/healthz/ready":
            healthy = state.is_ready()
        case _:
            return HTTPStatus.NOT_FOUND, b"unknown"
```
`/metrics` is one more path; the existing `respond` signature sets no Content-Type, so extend it for Prometheus exposition. `ING/log.py`:

```python
def log_event(event: LogEvent, **fields: str) -> None:
    print(json.dumps({"event": event, **fields}), flush=True)
```
Another service cannot import these (`package = false`), so the processor gets its own copy.

### `services/refinement-processor/pyproject.toml`
**Analog:** ingest `pyproject.toml`. Copy: `name==version` pins, `package = false`, mypy `strict = true`, and:

```toml
[tool.pytest.ini_options]
addopts = "--import-mode=importlib --disable-socket -m 'not integration'"
markers = ["integration: runs against real containers, needs Docker"]
timeout = 180
required_plugins = ["pytest-timeout"]
testpaths = ["src"]
pythonpath = ["src"]

[tool.importlinter]
root_package = "..."
include_external_packages = true

[[tool.importlinter.contracts]]
type = "forbidden"
source_modules = ["hfp_feed_ingest.pipeline"]
forbidden_modules = ["hfp_feed_ingest.adapters", "paho", "confluent_kafka"]
```
`disallow_any_expr` overrides list module names; a name matching nothing passes silently, so update them with every move. The new `layers` contracts are in RESEARCH "Enforcement".

### Dockerfile
**Analog:** ingest Dockerfile. Header comment gives the build command (context is the repo root); both bases carry tag and digest.

```dockerfile
ENV UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY services/hfp-feed-ingest/pyproject.toml services/hfp-feed-ingest/pyproject.toml
RUN uv sync --frozen --no-dev --package hfp-feed-ingest
...
RUN rm -rf /usr/local/lib/python3.13/site-packages/pip* /usr/local/bin/pip*
...
COPY schemas /app/schemas
USER 10001:10001
```
Also copy its Debian `--only-upgrade` layer (lines 24-35). `uv sync --package` needs every workspace member's `pyproject.toml` the lock refers to; check whether the ingest Dockerfile needs a new `COPY` line once the member is added (not verified). JRE source: `eclipse-temurin:21-jre-jammy@sha256:a8bff88f760e87e0c8844f8461f807c203fd5e8f78c951c843024647e965eaf5`.

### Deployment manifests
**Analog:** `deploy/base/hfp-feed-ingest/deployment.yaml`. Header comment, `replicas: 1`, `strategy: {type: Recreate}`, `serviceAccountName`, `enableServiceLinks: false`, `imagePullPolicy: Never`, `envFrom` a `configMapGenerator` ConfigMap (in `deploy/overlays`, with a comment that none is a credential), probes on a named `health` port. Security context is not written per manifest: it comes from `deploy/components/hardened-workload` (uid 10001, `readOnlyRootFilesystem: true`). Metrics Service: `service-metrics.yaml`, `type: ClusterIP`. ServiceAccount: four lines, `kind` and `metadata.name`.

Prometheus job (from `prometheus.yml`):
```yaml
  - job_name: console-server
    metrics_path: /actuator/prometheus
    scrape_interval: 5s
    static_configs:
      - targets: ["console-server-metrics:8081"]
    metric_relabel_configs:
      - source_labels: [__name__]
        regex: stage_age_.*|ingest_to_console_.*|staleness_seconds
        action: keep
```

### Clean topic and contract
**Analog:** `deploy/base/kafka/topics.yaml` (comment block, `strimzi.io/cluster: hsl`, `cleanup.policy: delete`, `min.insync.replicas: 1`, `message.timestamp.type: LogAppendTime`) and the first entry of `contracts/event-log.json` `topics` and `subjects` (`created_in_phase`, `source`, `decision`, `register_in_phase`, `compatibility: BACKWARD_TRANSITIVE`).

Hard-wired: `check_event_log_registry.py` has `PHASE_OF_THIS_CHECK = 1` (used in `check_manifest_topic`, `check_recorded_topics`, `check_subjects`) and `retention_days * MILLISECONDS_PER_DAY`; `manage_schema_registry.py:44,106-121` has `PHASE_OF_THIS_COMMAND = 1` in `phase_one_subjects`.

Test pattern for check scripts: `scripts/checks/tests/test_check_event_log_registry.py` lines 19-100 build records and manifests with `recorded_topic`/`kafka_topic`/`Fixture`, run the script through the `run_check` fixture (`check_harness.py`) and assert `returncode`. Existing test at line 244 (`topic_recorded_for_a_later_phase_fails`) changes meaning with the phase constant.

### Gate steps
**Analog:** `scripts/checks/gate.fish`. One function per check, registered with `step NAME CMD`; a check that finds nothing fails.

```fish
function check_types
    uv --directory services/hfp-feed-ingest run mypy src/hfp_feed_ingest
end

function check_imports
    uv --directory services/hfp-feed-ingest run env PYTHONPATH=src lint-imports --no-cache
end

function lint_dockerfiles
    set -l files (dockerfiles)
    if test (count $files) -eq 0
        echo "lint_dockerfiles: no Dockerfile found, so nothing was checked" >&2
        return 1
    end
    hadolint $files
end
```
`check_trivy_images` picks up the new Dockerfile automatically (image `<dir name>:dev`), but `build_images.fish:19` has a literal service list.

### `.trivyignore.yaml` (D-19)
**Analog:** the `vulnerabilities:` block from line 101: `id`, `paths` (exact jar path in the image), folded `statement` (artifact, version, fixed version, why unfixable here, "Narrowed by `paths`"), `expired_at`. The file header says "a finding that can be fixed is fixed", so its wording needs the D-19 exception.

### Integration tests
**Analog:** `ING/tests/conftest.py` and `test_service_integration.py`.
- `pytestmark = [pytest.mark.integration, pytest.mark.enable_socket]`
- Ryuk registration (`register_with_ryuk`), digest-pinned `apache/kafka:4.3.2` and `cp-schema-registry:8.4.1` containers; subjects registered by running `manage_schema_registry.py register-all`.
- The service runs as a subprocess with an explicit environment, waited on via `/healthz/ready`.
- Output read with `Consumer.assign(... OFFSET_BEGINNING)` and `AvroDeserializer`.
- `Platform.recorded` uses a marker record to know processing caught up. It relies on publish order; the processor does not keep order across Vehicles within a micro-batch, so wait per key or publish the marker after a micro-batch.
- The fixtures are not importable across services; decide to copy or relocate them.
- Hypothesis seeding: `services/hfp-feed-ingest/conftest.py`.

### Spike load generator
**Analog:** `scripts/feed/load_recorded_hfp.py`: PEP 723 `uv run --script` header, `TOPIC_KEY` regex for the key, rate multiplier and duration. It sends JSON and deletes and recreates its topic; use a spike topic only.

## Refactor assignments (Java)

No hexagonal analog exists in the repo. The target is RESEARCH "Recommended Project Structure" plus the Java preset. What follows is the current code to move.

| Today | Becomes | Notes from the source |
|---|---|---|
| `CS/pipeline/Pipeline.java` + `Deliver.java` | `application/service/HandlePositionReportService` | `switch (origin) { case HISTORY -> remember.accept(report); case LIVE -> publish.accept(report); }`, no default label. `Pipeline` takes the Avro record and calls the mapper; the mapper moves to `adapter/in/kafka`, so the service takes the domain record |
| `CS/pipeline/parsing/VehiclePositionMapper.java` | `adapter/in/kafka/` | only Avro-to-domain converter; takes the Clean record class |
| `CS/model/*` | `domain/records`, `domain/enums` | |
| `CS/adapters/kafka/VehiclePositionConsumer.java` | `adapter/in/kafka/` | nested `HistoryReplay` (from line "static final class HistoryReplay") to `HistoryBacklogRead`; imports `config.PlatformSettings` |
| `CS/adapters/kafka/StageAgeObserver.java` | `StageAgeMetrics`, `StageAgeSeries` | records `after_produce` only for `LOG_APPEND_TIME` |
| `CS/adapters/stream/*` | `adapter/in/web/` (+ `records/`, `enums/`, `exceptions/`) | one web adapter, per RESEARCH |
| `CS/adapters/stream/RecentPositions.java` | `application/.../RecentPositionsBuffer` | line 57 `Math.min(event, ingest)` is removed (D-04), as a separate behaviour task; nested `Point`, `VehicleTrail`, `Trail` |
| `CS/config/PipelineConfig.java`, `BroadcastConfig.java`, `PlatformSettings.java` | `config/`, `config/records/` | |

Config bean idiom to keep:
```java
@Configuration(proxyBeanMethods = false)
public class PipelineConfig {
    @Bean
    Pipeline pipeline(VehicleStreamBroadcaster broadcaster) {
        return new Pipeline(broadcaster::remember, broadcaster::publish);
    }
```
Wire record idiom (`VehiclePositionEvent`): `@JsonInclude(ALWAYS)`, `@JsonProperty("snake_case")` per component, `static from(PositionReport)`.

Settings record idiom (`PlatformSettings`): `@Validated`, `@DefaultValue`, constraint annotations per component. Line with `@DefaultValue("hfp.vehicle-position.v1") String vehiclePositionTopic` is repointed to the Clean topic.

`VehicleStreamBroadcaster.java` nested types: `StreamItem` with three records (42-49), `CapacityExceededException` (52-63), `SendInFlight` (201-211, uses `sendPermits`), `Subscriber` (213-428), `OpeningEmitter` inside it (220-234, writes `opened`, calls `isEmpty`, `startDrainIfIdle`). `Subscriber` reads `settings`, `subscribers`, `subscriberCount`, `backlogPointsHeld`, `sendExecutor`, `sendPermits`, `LOG`: extraction needs these passed in. The exhaustive switch in `toFrame` (415-427) must stay without a default. `VehicleStreamController.java:4` imports the nested exception.

`SecurityHeadersFilter.java` moves to the web adapter and imports the settings record.

### `ArchitectureTest.java`
**Analog:** itself. Keep the shape (`ArchRule` + `.because(...)` + `check`, `DO_NOT_INCLUDE_TESTS`, test names `x_whenY_failsTheBuild` style) and the `@RequestParam` rule. Replace the `pipeline..` and `model..` rules with the preset's `onionArchitecture()`. Traps: the FQN `...pipeline.parsing.VehiclePositionMapper` and `allowEmptyShould(true)` on the mapper, controller and filter rules pass silently after a rename.

## Refactor assignments (ingest)

| Today | Becomes |
|---|---|
| `ING/pipeline/{accept,normalize,record,pipeline}.py`, `pipeline/parsing/` | `application/` |
| `ING/models.py` | `domain/`, split by concept |
| `ING/adapters/*` | stay |
| `tests/test_package_layout.py` (walks `PIPELINE` only) | walk each layer folder |

Also repoint `--ingest-record` default in `check_event_log_registry.py` if `adapters/event_log.py` moves, and the `test_check_*` fixtures that name it.

## Client and cluster changes

**`vehicle-state.ts`** (own analog; pure reducer):
- Remove: the older-`event_time` `continue` in `applyReports`; the same-time replacement and the repeat/hold block in `applyPoint`; the speed clause in `isJoinedToPrevious` (then `calculateDistanceMetres` import is unused here); the `Math.min` cap.
- Keep: NaN guard, gap break, limits, `removeSilentVehicles`.

**Backlog replace:** `create-vehicle-stream.ts` calls `store.getState().applyBatch(result.reports, Date.now())` for the backlog. Add a store action next to `applyBatch` in `vehicle-store.ts` that applies to `EMPTY_STATE` and keeps the `live` snapshot shape. Note that `applyBatch` returns early on an empty batch; decide what an empty backlog does. Messages already waiting in `pending` at reconnect also need a decision.

**`state.fish`:** `cluster_topic` (line 28), `publish_test_warmup` (no coordinates) and `wait_healthy` (end offset advances). Keep the deadline loop and failure dump; add the SSE check. `up.fish:143` waits on the topic by name; `up.fish:166,188` list deployments.

**`tests/browser/event-log.ts`:** `const TOPIC = "hfp.vehicle-position.v1"` (line 6), `readEndOffset` (27), `readKeys` (37); parameterise by topic rather than copy.

## Shared Patterns

| Pattern | Source | Apply to |
|---|---|---|
| Header comment saying why, and which check holds it | manifests, Dockerfiles, check scripts | all new files |
| Closed string sets are enums | `ING/models.py` | drop reasons, log events |
| JSON one-line logs | `ING/log.py` | processor |
| Bad input is logged with a reason and skipped, never fatal | `ING/pipeline/pipeline.py`; `VehiclePositionConsumer.pollOnce` and `dispatch` | undecodable records, unknown schema id |
| Fail at start on a missing subject | `ING/adapters/event_log.py` | processor |
| A check that scanned nothing fails | `gate.fish` | `ast-grep` step |
| Digest and checksum pins | Dockerfiles | image and jars |

## No Analog Found

| File | Reason; use |
|---|---|
| `domain` DataFrame transforms, `StatefulProcessor` | no Spark code in the repo; RESEARCH Patterns 1-2 and Code Examples (not executed) |
| Spark source, sink, session, query listener | same; RESEARCH Patterns 3-4 |
| jar download with `ADD --checksum` and jar pruning | no precedent read |
| `sgconfig.yml`, `ast-grep` rules | RESEARCH "No SQL strings" |
| hexagonal layer folders (Java and Python) | the presets under `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/` |

## Metadata

**Search scope:** `services/`, `scripts/`, `deploy/`, `contracts/`, `schemas/`, `tests/browser/`.
**Not read:** test classes under `CST`, `scripts/cluster/lifecycle/up.fish` beyond matched lines, overlays, the diagrams, the presets, the ADR and spike documents.
