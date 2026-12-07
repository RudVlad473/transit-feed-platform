# Phase 4: Live map hardening - Pattern Map

**Mapped:** 2026-12-07
**Sources:** 04-CONTEXT.md, 04-RESEARCH.md. All analogs are tracked source (from `git ls-files`).
New file names that neither source gives are proposals; the planner may rename them.

Path prefixes used below:

- `ING` = `services/hfp-feed-ingest/src/hfp_feed_ingest`
- `PROC` = `services/refinement-processor/src/refinement_processor`
- `SRV` = `services/console-server/src/main/java/dev/transitfeed/console`
- `SRVT` = `services/console-server/src/test/java/dev/transitfeed/console`
- `CLI` = `services/console-client/src`

## File Classification

### Ingest and contracts

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `ING/domain/event_type.py`, `domain/parse_failure.py` | model | transform | itself | in place |
| `ING/application/accept.py`, `parsing/feed_payload.py` | service | transform | itself | in place |
| `ING/application/ingest_message.py`, `ports.py`, `record.py`, `normalize.py` | service | event-driven | itself | in place |
| `ING/adapters/event_log.py` (stop-event and DLQ sends) | adapter | pub-sub | itself | in place |
| `ING/adapters/mqtt_feed.py`, `settings.py`, `__main__.py` | adapter/config | event-driven | itself | in place |
| `ING/adapters/health_server.py` (`/metrics`) | adapter | request-response | `PROC/adapters/health_server.py` | exact |
| ingest counters (e.g. `ING/adapters/ingest_metrics.py`) | adapter | event-driven | `PROC/adapters/drop_metrics.py` | role-match |
| `deploy/base/hfp-feed-ingest/service-metrics.yaml` (new) | config | request-response | `deploy/base/refinement-processor/service-metrics.yaml` | exact |
| `deploy/base/hfp-feed-ingest/kustomization.yaml`, `deploy/base/prometheus/prometheus.yml` | config | batch | `refinement-processor` scrape job | exact |
| `deploy/base/kafka/topics.yaml` | config | pub-sub | Clean topic entry in the same file | exact |
| `contracts/event-log.json`, `schemas/StopEvent.avsc`, `scripts/checks/check_event_log_registry.py`, `scripts/cluster/deploy/manage_schema_registry.py` | config | transform | Clean topic record | exact |
| `contracts/vehicle-halt-event.schema.json` (new) | model | streaming | `contracts/vehicle-backlog-event.schema.json` | exact |
| `contracts/vehicle-backlog-event.schema.json` (ingest time, halt) | model | streaming | itself | in place |
| `scripts/checks/check_schema_regen.fish` (add the new `.d.ts`) | config | batch | itself | in place |
| `scripts/feed/feed_scenario.py`, `contracts/scenario.schema.json` | utility | transform | `PositionReport` in the same file | exact |

### console-server

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `SRV/adapter/in/kafka/VehiclePositionConsumer.java`, `HistoryBacklogRead.java` | adapter | pub-sub | itself (generalise) | in place |
| `SRV/adapter/in/kafka/StopEventMapper.java` | utility | transform | `VehiclePositionMapper.java` | exact |
| `SRV/application/port/in/Handle...StopEvent...Port.java`, `port/out/...` | port | event-driven | `HandlePositionReportPort`, `PublishPositionPort`, `RememberPositionPort` | exact |
| `SRV/application/service/Handle...StopEvent...Service.java` | service | event-driven | `HandlePositionReportService.java` | exact |
| halted-state class in `SRV/application/` | store | CRUD | `RecentPositionsBuffer.java` | role-match |
| `SRV/domain/records/` stop event record | model | transform | `PositionReportRecord.java` | exact |
| `SRV/adapter/out/stream/records/` halt event and stream item | model | streaming | `VehiclePositionEventRecord`, `PositionStreamItemRecord` | exact |
| `VehicleStreamBroadcaster`, `StreamSubscriber`, `StreamEventNameEnum`, `StreamItem`, backlog records | adapter | streaming | itself | in place |
| `SRV/adapter/in/web/ServerTimeController.java` | controller | request-response | `SRV/adapter/out/stream/VehicleStreamController.java` | role-match |
| `SRV/config/PositionIntakeConfig.java`, `config/records/KafkaSettingsRecord.java` | config | - | itself | in place |
| `SRVT/testsupport/PushContract.java` | test | transform | its backlog case | exact |

### console-client

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `CLI/entities/vehicle/model/vehicle-store.ts`, `api/use-vehicle-stream.ts`, `api/create-vehicle-stream.ts` | store/hook | streaming | itself | in place |
| `CLI/entities/vehicle/model/vehicle-selectors.ts` | utility | transform | selectors at the end of `vehicle-state.ts` | exact |
| halt state in `CLI/entities/vehicle/model/` | model | event-driven | `vehicle-state.ts` | role-match |
| `vehicle-state.ts`, `vehicle-backlog.ts`, `stream-event-name.ts` | model | transform | itself | in place |
| `CLI/pages/live-vehicles/lib/create-halts-layer.ts` | utility | transform | `lib/create-trails-layer.ts` | exact |
| `CLI/pages/live-vehicles/lib/latency-window.ts` | utility | streaming | `lib/frame-stats.ts` | exact |
| staleness rule in `lib/` | utility | transform | `lib/trail-playhead.ts` (pure, time passed in) | role-match |
| clock-offset fetch in `api/` | utility | request-response | `api/fetch-basemap-style.ts` | role-match |
| status line and staleness banner in `ui/` | component | event-driven | `ui/debug-readout.tsx`, `ui/vehicle-legend.tsx` | role-match |
| no-WebGL2 message in `ui/` | component | request-response | `ui/debug-readout.tsx` | partial |
| `ui/vehicle-map.tsx`, `ui/live-vehicles-page.tsx`, `api/use-frame-loop.ts`, `lib/create-frame-layers.ts`, `app/styles.css`, `shared/config/project-settings.ts`, `shared/api/index.ts`, `project.toml` | mixed | - | itself | in place |

### Browser tests, CI, docs

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `tests/browser/boundary.spec.ts` | test | streaming | `tests/browser/feed-malformed.spec.ts` | exact |
| `tests/browser/accessibility.spec.ts` | test | request-response | `tests/browser/cluster-smoke.spec.ts` | role-match |
| `tests/browser/event-log.ts` (read values), `map-trails.ts` (halt layer), `publish-scenario.ts`, `cluster-smoke.spec.ts` | test | file-I/O | itself | in place |
| `.github/workflows/gate.yml` (new job) | config | batch | its `gate` job | role-match |
| `docs/diagrams/system/ingest-and-cleaning-rules.md` | doc | - | `docs/diagrams/system/position-flow.dfd.md` (not read) | role-match |
| new ADR in `docs/adr/domain/` (next number 0005) | doc | - | `0002-only-position-arrival-departure-are-in-scope.md` (not read) | exact |

## Pattern Assignments

### Ingest outcomes (`accept.py`, `parse_failure.py`, `ingest_message.py`)

Failures are values, and enum matches are exhaustive (`accept.py`, from line 18):

```python
    match descriptors.event_type:
        case EventType.VP:
            pass
        case EventType.ARR | EventType.DEP:
            # Arrival and departure reports are not supported.
            return ParseFailure(FailureReason.UNSUPPORTED_EVENT_TYPE)
        case unreachable:
            assert_never(unreachable)
```

`ingest_message(topic, payload, *, clock, send)` (line 11) is where the outcome branches. Collaborators are function types in `ports.py`:

```python
Clock = Callable[[], datetime]
Send = Callable[[str, dict[str, object]], None]
```

A DLQ send and a counter should be further function ports of this kind, wired in `__main__.py`.

`parsing/feed_payload.py:71` `parse_feed_payload` checks size, JSON, wrapper, then fields, one named reason each. `application/parsing` forbids `Any` expressions, so pydantic error details cannot be inspected.

### `ING/adapters/event_log.py`

**Gap the research does not spell out:** `EventLogProducer` holds one topic, one Avro serializer and one registry lookup (`from_settings`, line 68; `send`, line 100). Stop events need a second subject and serializer, and the DLQ needs raw bytes plus headers. `_produce` (line 118) and the `Producing` protocol have no `headers` argument. Keep one `Producer` and reuse the queue-full retry and delivery callbacks:

```python
        try:
            produce_once()
        except BufferError:
            self._producer.poll(POLL_ON_FULL_QUEUE_SECONDS)
            try:
                produce_once()
            except BufferError:
                log_event(LogEvent.RECORD_DROPPED, reason=DropReason.QUEUE_FULL, key=key)
                return
        self._on_produced()
        self._producer.poll(0)
```

### `ING/adapters/mqtt_feed.py`

`handle_connect` (line 34) calls `client.subscribe(settings.mqtt_topic_filter)` there so a reconnect subscribes again; keep that. `handle_message` (line 54) logs an invalid UTF-8 topic and returns without calling `on_message`; that branch must reach the DLQ.

### Metrics server and counters

Copy `PROC/adapters/health_server.py` (from line 17):

```python
            if urlsplit(self.path).path == METRICS_PATH:
                status, body, content_type = (HTTPStatus.OK, generate_latest(registry), CONTENT_TYPE_LATEST)
            else:
                status, body = respond_health(self.path)
                content_type = PLAIN_TEXT
            self.send_response(status)
            self.send_header("Content-Type", content_type)
```

The ingest's current server sends no `Content-Type`. Counter shape from `PROC/adapters/drop_metrics.py`, including pre-creating every label so it exports 0:

```python
        self._drops = Counter("position_reports_dropped", "...", ["reason"], registry=registry)
        for reason in DropReason:
            self._drops.labels(reason.value)
```

Service (`deploy/base/refinement-processor/service-metrics.yaml`): `ClusterIP`, selector `app.kubernetes.io/name`, port `health` 8080. Scrape job (`prometheus.yml`):

```yaml
  - job_name: refinement-processor
    static_configs:
      - targets: ["refinement-processor-metrics:8080"]
    metric_relabel_configs:
      - source_labels: [__name__]
        regex: position_reports_dropped_total
        action: keep
```

### Topics

`deploy/base/kafka/topics.yaml` (Clean entry) is the shape, with a comment giving the reason for each number:

```yaml
kind: KafkaTopic
metadata:
  name: hfp.vehicle-position.clean.v1
  labels:
    strimzi.io/cluster: hsl
spec:
  partitions: 1
  replicas: 1
  config:
    cleanup.policy: delete
    min.insync.replicas: 1
    retention.ms: 3600000
    retention.bytes: 2000000000
    segment.bytes: 268435456
    message.timestamp.type: LogAppendTime
```

The matching `contracts/event-log.json` record adds `retention_ms`, `retention_bytes`, `timestamp_type`, `created_in_phase`, `source` and a `decision` object (`option`, `date`, `source`, `*_basis`).

### Scenario model

New stop-report kind in `scripts/feed/feed_scenario.py`: a `_Strict` model with `kind: Literal[MessageKind.X]`, added to the `Message` union and to both `match` statements (each ends in `assert_never`). `_topic()` hardcodes `/vp/` and `_payload()` hardcodes `{"VP": ...}`; both need the event type, as does `RawMessage`. Mirror the type in `tests/browser/publish-scenario.ts`.

### Kafka consumer and mapper

`VehiclePositionConsumer` is typed to `CleanVehiclePosition` throughout, and so is `HistoryBacklogRead.begin`/`isHistory`. Keep the lifecycle, backoff and seek code; change the value type and dispatch by instance. `dispatch` (line 273) already reads as `Object`:

```java
Object read = ((ConsumerRecord<?, ?>) record).value();
if (read == null) { continue; }
if (!(read instanceof CleanVehiclePosition value)) {
    LOG.warn("skipping a record of another type: ...");
    continue;
}
if (replay.isHistory(record)) {
    replay.counted();
    mapper.toDomain(value).ifPresent(report -> handlePositionReport.handle(report, OriginEnum.HISTORY));
} else {
    observe(record);
    mapper.toDomain(value).ifPresent(report -> handlePositionReport.handle(report, OriginEnum.LIVE));
}
```

`observe(record)` feeds stage-age metrics for positions; check that stop events should not enter it. Mapper: return `Optional.empty()` when the record cannot be drawn (`VehiclePositionMapper.toDomain`, line 15).

### Use case, ports, wiring

```java
public void handle(PositionReportRecord report, OriginEnum origin) {
    switch (origin) {
        case HISTORY -> remember.remember(report);
        case LIVE -> publish.publish(report);
    }
}
```

Wired in `config/PositionIntakeConfig`, where the broadcaster is passed as both out ports.

### Halted state and broadcaster

`VehicleStreamBroadcaster.publish` (line 105): build the item outside the lock, mutate state and enqueue inside it.

```java
StreamItem item = new PositionStreamItemRecord(VehiclePositionEventRecord.from(report));
synchronized (lock) {
    history.add(report);
    for (StreamSubscriber subscriber : subscribers) {
        subscriber.enqueue(item);
    }
}
```

`subscribe` (line 69) takes `history.snapshot()` under the same lock; the halt snapshot belongs there too. `RecentPositionsBuffer` is documented "not thread-safe: the caller serialises", and sweeps by event time:

```java
private void sweep() {
    long oldestKept = newestSeenMillis - windowMillis;
    trails.values().removeIf(trail -> trail.points.getLast().timeMillis() < oldestKept);
    nextSweepMillis = newestSeenMillis + windowMillis;
}
```

The newest accepted Ingest time goes on `VehicleTrailBuffer` and is set in `add` (line 42) before the spacing test.

### Stream item, frame and contract

`StreamItem` is `sealed ... permits`; `StreamSubscriber.toFrame` (line 241) switches with no `default`:

```java
case PositionStreamItemRecord position ->
        SseEmitter.event()
                .name(StreamEventNameEnum.VEHICLE_POSITION.wireName())
                .data(position.event(), MediaType.APPLICATION_JSON);
```

Event records use `@JsonInclude(JsonInclude.Include.ALWAYS)`, snake-case `@JsonProperty`, `@Nullable` and a static `from(...)`. Both schema files use draft 2020-12, `$id` `urn:transitfeed:contracts:<name>`, a `$comment` naming the transport and `additionalProperties: false`, so new backlog fields require the schema change. `PushContract` adds one `load("vehicle-halt-event")` constant and one `...Violations` method. Add the new `.d.ts` to `generated_paths` in `check_schema_regen.fish` and to `generate:contracts`.

### `ServerTimeController`

Shape from `VehicleStreamController`: `@RestController`, constructor injection, `ResponseEntity`.

```java
@GetMapping(path = "/api/v1/vehicle-positions/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public ResponseEntity<SseEmitter> stream() {
```

It needs a `java.time.Clock` bean; none was seen in `BroadcastConfig` or `PositionIntakeConfig`. Security headers apply globally through `SecurityHeadersFilter`; nothing to add per controller.

### Client store and stream

`createVehicleStore` (`vehicle-store.ts:82`) stays as the factory; computed values are stored at write time by `publish` (line 62):

```typescript
const kept = removeSilentVehicles(state, trailSeconds);
return {
    ...kept,
    live: { vehicles: selectSnapshot(kept), trails: selectTrails(kept), newestEventSeconds: ..., takenAtMs: nowMs, arrivalsMs },
};
```

`trailSeconds` is passed both to trim points and to evict; split it for the 30 s age limit.

A new SSE listener follows `create-vehicle-stream.ts:48`: check `typeof data === "string"`, `JSON.parse` inside `try`, `console.warn` and return on `SyntaxError`, rethrow the rest, push to a pending buffer that the 1 s tick drains. The backlog listener clears the pending buffers; clear pending halts there too. `applyBatch` returns early on an empty report batch, so a tick holding only halts must still publish.

Event names:

```typescript
export const STREAM_EVENT_NAME = {
    VEHICLE_POSITION: "vehicle-position",
    VEHICLE_BACKLOG: "vehicle-backlog",
} as const;
```

`vehicle-backlog.ts` `createReport` (line 24) sets `ingest_time: time`; this is the line the new frame field replaces. Keep its field-by-field type guards in `extractTimedPoints`.

### Halts layer

From `create-trails-layer.ts` (line 15): one factory per layer, stable module-level accessor, colour from `getTrailColour`, style constants in `config/`.

```typescript
const getColourOfTrail = (trail: VehicleTrail): Color => getTrailColour(trail.mode);
export const createTrailsLayer = (trails, time, trailSeconds) =>
    new TripsLayer<VehicleTrail>({ id: "trails", data: trails, getColor: getColourOfTrail, currentTime: time, ... });
```

Add it in `create-frame-layers.ts`, before the buildings layer or after it as the look check decides. The ring layer is in RESEARCH "Code Examples".

### Latency window

Copy `createFrameWindow` (`frame-stats.ts:46`): a factory returning `record*` and `reset`, timestamps passed in, a `format*` function beside it that prints `n/a` for a missing figure. Frame-loop hookup (`use-frame-loop.ts`): detect a new snapshot with `drawnRef`, publish React state only when a window closes, discard on `visibilitychange` (line 74). The meter must run without `DEBUG_REQUESTED`, so it cannot sit inside that `if`.

### Clock offset fetch

`fetch-basemap-style.ts`: `try`, `if (!response.ok) return null`, `catch { return null }`. Same-origin relative path, as `STREAM_PATH`. The sample arithmetic is in RESEARCH "Code Examples".

### UI components

One arrow component per file with `readonly` props. Overlay classes in use:

```tsx
// debug-readout.tsx (light)
<p className="absolute top-0 left-0 z-1 m-0 bg-surface/50 px-1.25 font-mono text-xs/5 text-ink">
// vehicle-legend.tsx (dark panel)
className="absolute bottom-6 left-2 z-1 m-0 list-none rounded bg-panel/80 px-3 py-2 text-sm text-panel-ink ring-1 ring-panel-ink/15 backdrop-blur-sm"
```

`vehicle-map.tsx` memoises the `DeckGL` element on `[basemap]` only; no new state may enter that memo.

Focus ring: extend the existing `@layer base` selector list in `app/styles.css` with `.deck-events-root:focus-visible` (`outline: 3px solid var(--color-link); outline-offset: 2px;`).

### Browser tests

From `feed-malformed.spec.ts`: `test.describe.configure({ retries: 0 })`, title tagged `@emulator`, `createFreshVehicles`, `openConsole`, `publishScenario`, then `waitForTrail` on a sentinel before asserting (never sleep).

`event-log.ts` `readKeys` runs Kafka's console consumer in the pod; reading Avro values decoded by the registry needs a different tool or formatter, and no analog exists. `readEndOffset` assumes one partition.

`map-trails.ts` reaches deck through the React fiber and finds `candidate?.id === "trails"`; parametrise the id for the halt layer. `cluster-smoke.spec.ts` near line 386 asserts no `scatterplot.` shader; replace it.

### Tests per layer

| Layer | Analog | Shape |
|---|---|---|
| Ingest use case | `ING/application/tests/test_ingest_message.py` | list-appending lambda for `send`, `fixed_clock`, `capsys` JSON line, literal expectations |
| Server service | `SRVT/application/service/HandlePositionReportServiceTest.java` | `method_case_result` names, `list::add` as ports, jetCheck seeded from `property.seed` |
| Client store | `CLI/entities/vehicle/model/vehicle-store.test.ts` | `position(overrides)` builder, `createVehicleStore()` per case, literal times |

## Shared Patterns

- **Closed sets break the build:** `assert_never` (Python), `sealed` with no `default` (Java). Apply to new event types, failure reasons, scenario kinds and stream items.
- **Time is injected:** `Clock` port (ingest), `nowMs` arguments (client), `java.time.Clock` (new controller). Apply to staleness, latency, age and server time.
- **Bad input is logged and skipped, never fatal:** `log_event(LogEvent.X, reason=...)` (ingest), `LOG.warn` with topic, partition, offset (server), `console.warn("<event> rejected: <reason>")` (client).
- **Contract files are the oracle:** schema first, then generated types, `PushContract`, `check_schema_regen.fish`.
- **Tunables:** `settings.py` (ingest), `project.toml` through `PROJECT_SETTINGS` (client; add `vehicle.age_limit_seconds` and `staleness.threshold_seconds` to the type), `config/records/` with `@DefaultValue` (server).

## No Analog Found

| File / concern | Role | Data Flow | Reason |
|---|---|---|---|
| DLQ record with raw bytes and headers | adapter | pub-sub | every current produce is keyed Avro without headers |
| axe scan | test | request-response | no accessibility check exists |
| ajv validation of captured SSE frames | test | streaming | no browser-side schema validation exists; server-side `PushContract` is the nearest idea |
| Avro value reads from the cluster in tests | test | file-I/O | `event-log.ts` reads keys only |
| CI cluster job and skip check (JSON reporter plus `jq`) | config | batch | no workflow runs a cluster |
| WebGL2 feature detection | component | - | none exists |

## Metadata

**Scope searched:** `services/` (ingest, processor, server, client), `contracts/`, `deploy/`, `scripts/checks`, `scripts/feed`, `tests/browser`, `.github/workflows`.
**Not read:** ADR and diagram docs, `manage_schema_registry.py`, `check_event_log_registry.py`, most existing test files, `build.gradle.kts`, ingest `kustomization.yaml`.
**Line numbers:** taken from `rg -n` where given; excerpts are abridged (`...`), so copy from the source file.
