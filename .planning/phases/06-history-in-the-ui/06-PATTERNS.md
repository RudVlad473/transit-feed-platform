# Phase 6: History in the UI - Pattern Map

**Mapped:** 2026-12-21
**Precedence:** CONTEXT.md D-16 to D-21 override RESEARCH.md. New file names below are proposals; the planner places them (and checks `router.md` for `scripts/`, `deploy/`, `shared/`, `docs/`).

Path prefixes used below:

- `RP` = `services/refinement-processor/src/refinement_processor`
- `CS` = `services/console-server/src/main/java/dev/transitfeed/console`
- `CC` = `services/console-client/src`
- `LV` = `CC/pages/live-vehicles`

All analogs named are git-tracked. Line numbers come from the files as read on 2026-12-21.

## Findings that change the plan (read first)

1. **There is no HTTP API in any Python service.** No FastAPI, uvicorn or duckdb is in `uv.lock`. The only Python HTTP server is the stdlib probe and metrics server (`shared/libs/observability/python/src/service_observability/health_server.py`). The FastAPI endpoint (D-19) has no analog for routing, request validation, error answers or route tests.
2. **`console-server` makes no outbound HTTP call.** No `RestClient`, `HttpClient` or `WebMvcConfigurer` exists in its main code. The history-reader client and the CORS configuration have no analog.
3. **One setting drives four things.** `platform.backlog.window` (`BacklogSettingsRecord.java`, default `3m`) is the position buffer's retention (`BroadcastConfig.java:24`), the halt sweep (`:25`), the Kafka replay start (`ReportIntakeConfig.java:55`) and therefore what the live backlog frame holds. Raising it to 270 s (D-17) also widens every live backlog frame unless the snapshot is filtered or retention gets its own setting.
4. **The buffer cannot yet answer a past moment as it stands.** `VehicleTrailBuffer` keeps one newest Ingest time per Vehicle, not one per point, so "newest ingest at T" (the 30 s age-out) cannot be computed for T in the past. `HaltedVehiclesBuffer` keeps only the newest stop event per Vehicle, so halts at T are lost once a later event arrives. Both need more state.
5. **Restart refill already exists.** `ReplayingConsumer.seekToBacklogStart` (`shared/libs/event-log/java/.../ReplayingConsumer.java:183-216`) seeks to now minus the window, and the Clean topic keeps 1 h (`deploy/base/kafka/kafkatopic.yaml:42`). So a restarted server refills from the Clean topic. What remains for the plan: the time the replay takes, and the `HistoryRead.none()` path (Kafka did not answer), where the buffer really is empty.
6. **The live path's skip rule** (D-18) is `decodable = key IS NOT NULL AND framed AND record.event_time IS NOT NULL` (`RP/adapters/inbound/decode_positions.sql:25-27`), filtered at `RP/application/clean_live_positions.py:51`. The history tables have no `key` column; unreadable rows there have `event_time` null (`decode_history.sql`). Live also groups by Kafka key and orders by `(partition, offset)` (`vehicle_cleaning_processor.py:93`); history must group by `(operator_id, vehicle_number)` and order by `appended_time, kafka_offset`. The D-18 test has to hold this equivalence.
7. **`run_sql_file` is Spark-only** (`RP/adapters/sql_query.py:9`). The DuckDB reader still has to keep SQL in a `.sql` file (ast-grep `no-sql-text`), and needs its own loader. Do not call a method named `sql` on the DuckDB connection: ast-grep `no-sql-entry-point` rejects `.sql(...)` outside `sql_query.py`. Use `execute`.

## File Classification

### History reader (`refinement-processor`, D-18, D-19)

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `RP/history_reader.py` (second entry point) | config / wiring | request-response | `RP/upkeep.py`, `RP/__main__.py` | role |
| `RP/adapters/inbound/history_api.py` | route | request-response | none (`health_server.py` for probe answers only) | none |
| `RP/adapters/outbound/history_lake.py` + `.sql` | store adapter | batch read | `RP/adapters/outbound/history_upkeep.py`, `iceberg_table.py` | partial (Spark, not DuckDB) |
| `RP/application/read_past_moment.py` | service | transform | `RP/application/vehicle_cleaning_processor.py` (the loop over `decide`) | role |
| `RP/domain/<moment, gaps>.py` | model | transform | `RP/domain/cleaning_rules.py` | exact |
| `RP/settings.py` (modify) | config | - | itself | exact |
| `services/refinement-processor/pyproject.toml`, root `uv.lock` | config | - | itself | exact |
| `services/refinement-processor/Dockerfile` (DuckDB extensions) | config | file I/O | its `ADD --checksum` jars stage | exact |
| `deploy/base/refinement-processor/` reader Deployment, Service, ServiceAccount, kustomization | config | - | `deployment.yaml`, `service-metrics.yaml`, `serviceaccount.yaml` there | exact |
| unit and integration tests | test | - | `RP/domain/tests/unit/test_cleaning_rules.py`, `RP/tests/integration/test_history_integration.py` | exact |

### `console-server`

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `CS/adapter/inbound/web/HistoryController.java` + `records/` | controller | request-response | `ServerTimeController.java`, `VehicleStreamController.java` | role |
| `CS/application/service/<PastMoment>Service.java`, inbound and outbound ports | service | request-response | `HandleStopEventService.java`, `port/outbound/PublishHaltPort.java` | role |
| `CS/adapter/outbound/history/` HTTP client | service adapter | request-response | none | none |
| CORS configuration in `CS/config` | config | request-response | `SecurityHeadersFilter.java` (settings-driven header), `BroadcastConfig.java` | partial |
| `CS/application/{RecentPositionsBuffer,VehicleTrailBuffer,HaltedVehiclesBuffer,StreamBacklogBuffer}.java` (modify, D-17 and halts) | store | event-driven | themselves | exact |
| `CS/config/{BroadcastConfig,ReportIntakeConfig}.java`, `config/records/` | config | - | `BacklogSettingsRecord.java`, `PlatformSettingsRecord.java` | exact |
| `CS/adapter/outbound/stream/records/BacklogHaltRecord.java` (end time) | model | streaming | itself | exact |
| `ArchitectureTest.java` (adapter layer, "no lake library", nested types) | test | - | itself | exact |
| controller and buffer tests | test | - | `ServerTimeControllerTest.java`, `RecentPositionsBufferTest.java`, `HaltedVehiclesBufferTest.java` | exact |

### Contracts, client, hosting

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `contracts/<history-moment>.schema.json`, `<history-summary>.schema.json`; `vehicle-backlog-event.schema.json` | model | - | `vehicle-backlog-event.schema.json` | exact |
| `generate:contracts` in `package.json`, `scripts/checks/check_schema_regen.fish`, `CC/shared/api/*.d.ts` | config | - | themselves | exact |
| `CC/entities/vehicle/api/fetch-past-moment.ts` | service | request-response | `LV/latency/fetch-server-time.ts` | exact |
| `CC/entities/vehicle/model/{vehicle-store,vehicle-backlog,halt-state}.ts` | store | transform | themselves | exact |
| `LV` time cursor, view-mode state, gap and before-history screens, hide-interface, 2D toggle | component / store | event-driven | `LV/ui/trail-control.tsx`, `LV/latency/server-clock-store.ts`, `LV/ui/map-unavailable.tsx` | role |
| `LV/map/{use-frame-loop.ts,vehicle-map.tsx,create-frame-layers.ts,create-halts-layer.ts}` | component | streaming | themselves | exact |
| `LV/ui/{vehicle-legend,legend-entry}.tsx` (kind toggles), `attribution.tsx`, latency text | component | event-driven | themselves | exact |
| Error boundary around the map | component | - | `LV/ui/map-unavailable.tsx` (the panel only) | partial |
| `CC/shared/ui/*` Base UI wrappers, `cva` variants | component | - | none | none |
| Token JSON, Style Dictionary build, `CC/app/styles.css` | config | transform | `styles.css` `@theme` (values only) | none for the build |
| Storybook config, stories, visual-regression project | test | - | none (`vite.config.ts`, `tests/browser/playwright.config.ts` as hosts) | none |
| `vercel.ts`, deploy job in `.github/workflows/gate.yml` | config | - | `gate.yml` `publish` job; CSP from `SecurityHeadersFilter.java` | partial / none |
| Removal: `deploy/base/console-server/deployment.yaml`, `skaffold.yaml`, client `Dockerfile`, `scripts/cluster/lifecycle/health.fish:45-75`, `tests/browser/drivers/map/map-origin.ts`, `playwright.config.ts` | config | - | RESEARCH "Removal inventory" | - |
| PLAN-05 boundary test (processor suite plus a `console-server` container) | test | event-driven | `RP/tests/integration/conftest.py` fixtures | partial |
| `docs/adr/tech/0023-*.md`, `docs/diagrams/system/position-flow.dfd.md`, `DESIGN-SYSTEM-RULES.md`, decision records | docs | - | existing ADRs | - |

## Pattern Assignments: history reader

### `RP/domain/*` (moment, gaps)

**Analog:** `RP/domain/cleaning_rules.py`. Pure, frozen dataclasses, integer milliseconds, thresholds passed in, no clock.

Signature to call, unchanged (`cleaning_rules.py:20-61, 114-116`):

```python
@dataclass(frozen=True)
class ReportedPosition:
    event_ms: int
    ingest_ms: int
    latitude: float | None
    longitude: float | None

def decide(
    last: LastKeptReport | None, report: ReportedPosition, thresholds: CleaningThresholds
) -> Decision:   # Decision(drop_reason: DropReason | None, time_ms: int, state: LastKeptReport | None)
```

A new domain module must be added to the `disallow_any_expr` list in `pyproject.toml` (`[[tool.mypy.overrides]]`). The import-linter contract "the domain imports no Spark and no schema registry" covers it; consider adding `duckdb` and `fastapi` to the forbidden lists of both core contracts.

### `RP/application/read_past_moment.py`

**Analog:** the per-Vehicle loop in `RP/application/vehicle_cleaning_processor.py:89-110`.

```python
for row in sorted(rows, key=lambda row: (row["partition"], row["offset"])):
    decision = decide(
        last,
        ReportedPosition(row["event_ms"], row["ingest_ms"], row["latitude"], row["longitude"]),
        self._thresholds,
    )
    last = decision.state
```

Ports go in `RP/application/ports/{inbound,outbound}.py` as `Callable` aliases with a comment (same style as `CleanPositions`, `WritePositions`), not classes. Those two files currently import Spark types; keep the new signatures on plain domain types. ast-grep `no-stream-io-in-core` rejects any attribute named `read` or `write` in `application/` and `domain/`.

### `RP/adapters/outbound/history_lake.py` + `.sql`

**Analog:** `RP/adapters/outbound/history_upkeep.py:17-37` (named parameters only, one `.sql` file per statement beside the module, `log_event` with seconds):

```python
started = monotonic()
run_sql_file(spark, __file__, f"{step}.sql", args)
log_event(LogEvent.UPKEEP_STEP, table=str(table), step=step, seconds=f"{monotonic() - started:.1f}")
```

File-loading idiom from `adapters/sql_query.py:25`:

```python
query = Path(caller_file).with_name(name).read_text(encoding="utf-8")
```

Table names come from `HistoryTableEnum` (`adapters/outbound/iceberg_table.py:11-20`). Importing `iceberg_table` pulls in pyspark, and the "adapters are independent" contract forbids importing another listed adapter; the reader without Spark cannot reuse that enum from there unless it moves. Columns are defined in `adapters/outbound/create_history_tables.sql`.

The DuckDB attach statements are in RESEARCH "Code Examples". No analog for a DuckDB connection.

### `RP/history_reader.py` (entry point) and `adapters/inbound/history_api.py`

**Analog for wiring:** `RP/upkeep.py:30-45` (settings read once, fail fast, build, run, clean up):

```python
def main() -> None:
    settings = Settings()
    if settings.catalog_uri is None:
        raise ValueError("CATALOG_URI is not set: there is no history to keep")
```

`RP/__main__.py:163-229` shows health state, `serve_health(partial(health_response, health), registry, settings.health_port)` before the slow start, SIGTERM handling and shutdown. Add the module to the import-linter layer `"__main__ | upkeep"` (`exhaustive = true` fails otherwise).

**Probe contract to keep** (`health_server.py:25-34`), whether served by FastAPI or by the existing thread: `/healthz/live`, `/healthz/ready`, `/metrics`, one-word bodies, "no detail leaves the process". `HealthState` (`health.py`) is tied to query progress; the reader needs its own `ProbeState`.

**FastAPI routes, pydantic responses, 503 with `Retry-After`, concurrency bound, route tests: no analog.** Use current FastAPI docs. For the capacity answer, mirror the Java shape below (`VehicleStreamController.java:24-33`). Tests run under `--disable-socket`; check that the chosen test client works with it.

### Settings

**Analog:** `RP/settings.py:83-160`. `Settings(BaseSettings)` with `frozen=True`, env names are upper-cased field names; `project.toml` tables are read through strict frozen pydantic models (`load_cleaning_thresholds`, `:151-162`). `Settings` requires `kafka_bootstrap_servers` and `schema_registry_url`; the reader uses neither, and the upkeep CronJob simply sets them anyway.

### Deployment

**Analog:** `deploy/base/refinement-processor/deployment.yaml`. Copy `serviceAccountName`, `enableServiceLinks: false`, `envFrom` the config map, the two `secretKeyRef` entries from `seaweedfs-credentials`, `MALLOC_ARENA_MAX`, requests and limits, the three probes, the `/tmp` `emptyDir`. Set `command: ["python", "-m", "refinement_processor.<entry>"]` as `cronjob.yaml` does. ClusterIP Service as `service-metrics.yaml` (the gate's `check_exposed_services` holds it). Register in `kustomization.yaml`; check the image patches in `deploy/overlays/nonprod/3-services/kustomization.yaml` and the hardened-workload component. `deploy/base/seaweedfs/networkpolicy.yaml` may need the reader admitted (not read).

### Dockerfile

**Analog:** the `jars` stage, `services/refinement-processor/Dockerfile`: every download is `ADD --checksum=sha256:... --chmod=644 <url> /jars/`, with a comment recording the user's approval and date. Do the same for the DuckDB `iceberg`, `httpfs` and `avro` extensions. The runtime user is 10001 and the root filesystem is read-only in the pod, so the extension directory must be baked in.

### Tests

- Unit: `RP/domain/tests/unit/test_cleaning_rules.py:14-50`: module-level `THRESHOLDS` literal and small builder functions with defaults (`report(...)`, `last_kept(...)`). Every test folder needs `__init__.py`.
- Integration: `RP/tests/integration/conftest.py`: `history_store` fixture (SeaweedFS with table bucket, about `:190-215`), `HISTORY_ENVIRONMENT`, `history_processor(...)`; `HistoryReader` in `tests/integration/history_reader.py` reads tables back (it is a test helper, not a production reader; the name collides). Kafka and registry fixtures are in `shared/libs/container-fixtures/python/src/transit_testing/containers.py`.
- Raised time limits follow `test_history_integration.py:40-42` (comment with measured time, `# ast-grep-ignore: raised-test-limit`).
- A new integration file lands in CI shard 3 automatically (`.github/workflows/gate.yml:36-55`).

## Pattern Assignments: `console-server`

### `HistoryController`

**Analog:** `CS/adapter/inbound/web/ServerTimeController.java:12-29`:

```java
@RestController
public class ServerTimeController {

    private final Clock clock;

    public ServerTimeController(Clock clock) {
        this.clock = clock;
    }

    @GetMapping(path = "/api/v1/server-time", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ServerTimeResponseRecord> serverTime() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new ServerTimeResponseRecord(clock.millis()));
    }
}
```

**Busy or unavailable answer** (`VehicleStreamController.java:24-33`):

```java
try {
    return ResponseEntity.ok(broadcaster.subscribe());
} catch (CapacityExceededException full) {
    return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
            .header(HttpHeaders.RETRY_AFTER, retryAfterSeconds)
            .build();
}
```

**Validation:** no `@RequestParam` exists yet, so there is no example. `ArchitectureTest.requestParam_withoutValidationConstraint_failsTheBuild` requires a `jakarta.validation.constraints` annotation on each one. `server.error.include-message: never` is set in `application.yml`.

**Response records** (`adapter/.../records/`, `Record` suffix, `@JsonProperty` snake_case): `ServerTimeResponseRecord`, `VehicleBacklogEventRecord.from(trails, halts)`. The backlog records live in `adapter.outbound.stream`; the web adapter cannot import them (onion adapter independence). Move the shared mapping or define web records.

### Service and ports

**Analog:** `HandleStopEventService.java:11-31`: plain `final class`, constructor injection, no Spring annotation, built in a `*Config` `@Bean` (`ReportIntakeConfig.java`). Ports are interfaces ending `Port` (`PublishHaltPort`). The time boundary between buffer and lake (D-17) belongs here. `application/` may not import Spring or Jackson.

Add the new outbound package as an `.adapter(...)` in `ArchitectureTest.layerDirectionOrAdapterIndependence` (`ensureAllClassesAreContainedInArchitectureIgnoring`).

### Buffer changes (D-17, halts)

**Analog:** the classes themselves. Keep their contracts: not thread-safe, one lock in `StreamBacklogBuffer`, snapshots are copies, eviction through `SweepWindow`.

```java
// StreamBacklogBuffer.attach: the shape a "moment at T" read should follow
synchronized (lock) {
    return register.apply(history.snapshot(), halts.snapshot());
}
```

Retention rule (`VehicleTrailBuffer.add`): a point is kept only if at least `minSpacing` after the newest; older than `time - window` or over `maxPoints` is dropped. A past moment from the buffer is therefore thinned to 3 s; the reader must thin the same way.

New settings go in a `config/records/` record with `@DefaultValue` and validation, as `BacklogSettingsRecord`, documented with their measurement.

### Outbound HTTP adapter and CORS

No analog. Constraints from existing code: boundary data parsed whole into own types; origins and reader URL are `platform.*` settings in `PlatformSettingsRecord` with an empty origin default. `SecurityHeadersFilter` shows the settings-driven header pattern (`:26-44`), and its class comment ("No CORS header is sent") becomes false and must be edited. RESEARCH recommends `WebMvcConfigurer`.

### Tests

`ServerTimeControllerTest.java`: `@SpringBootTest(RANDOM_PORT)`, `@LocalServerPort`, a fixed `Clock` bean, real `HttpClient`, literal expected JSON, a contract check through `testsupport/PushContractValidator` and a negative contract case. Add a validator method there for each new schema. `EP-01` bans mocking: a fake reader is a real local HTTP server (`testsupport/TcpForwarder.java` is the only network helper).

## Pattern Assignments: contracts

**Analog:** `contracts/vehicle-backlog-event.schema.json`: draft 2020-12, `$id` `urn:transitfeed:contracts:<name>`, `additionalProperties: false` everywhere, full `required`, a `description` per property, transport in `$comment`, points as `[time_ms, latitude, longitude]`. Add each schema to `generate:contracts` (`services/console-client/package.json:8`) and to `generated_paths` (`check_schema_regen.fish:12-18`).

A halt end time is a change to an `additionalProperties: false` object; update `BacklogHaltRecord`, `vehicle-backlog.ts` `extractHalt` (`:85-103`) together.

## Pattern Assignments: client

### `fetch-past-moment.ts`

**Analog:** `LV/latency/fetch-server-time.ts:14-31`, with the path constant in its own file (`server-time-request.ts`):

```ts
try {
    const response = await fetch(SERVER_TIME_REQUEST.PATH, { cache: "no-store" });
    if (!response.ok) {
        return null;
    }
    ...
} catch (error) {
    // A TypeError is a request that did not reach the server, a SyntaxError a body that is not JSON.
    if (error instanceof TypeError || error instanceof SyntaxError) {
        return null;
    }
    throw error;
}
```

Add `AbortController` (no analog). Paths are relative today (`VEHICLE_STREAM_SETTINGS.PATH`, `SERVER_TIME_REQUEST.PATH`); both need the build-time API origin. `shared/config` and `vite.config.ts`'s `define: { __PROJECT_SETTINGS__ }` show how a build-time value reaches the code.

### Past-view store

**Analog:** `CC/entities/vehicle/model/vehicle-store.ts:104-154`. Create a second instance with `createVehicleStore()` and feed it `parseBacklog` output:

```ts
const result = parseBacklog(data);           // { kind, reports, halts } | { kind: "rejected", reason }
store.getState().receiveBacklog(result.reports, Date.now(), result.halts);
```

Export through `entities/vehicle/index.ts` only (Steiger). `receiveBacklog` keeps `firstEventMs` from the store's previous state and the playhead never runs backwards; a second store used for scrubbing back gets a `firstEventMs` later than the data, giving negative seconds. Check this, or create a fresh store per moment.

`parseBacklog` warns and skips bad entries: copy that style for the history summary.

### Halts per Vehicle

`halt-state.ts:46-135` holds one `Halt` per key in a `Map`; `applyHaltEvents` and `applyPositionsToHalts` assume it. The change to a list touches `createHaltRings`, `vehicle-store.ts` `createRings` and eviction. Tests: `halt-state.test.ts`.

### Map and frame loop

`use-frame-loop.ts:28-32` keeps module-level `playhead`, `frameWindow`, `latencyWindow`, and reads `useVehicleStore.getState()` inside `tick`. The view mode must select source and time there. Layers go straight to deck.gl:

```ts
deckRef.current?.deck?.setProps({
    layers: createFrameLayers(selectTrails(state), selectHaltRings(state), playheadSeconds,
        trailSecondsRef.current, zoomRef.current),
});
```

Refs, not state, carry controls into the loop (`trailSecondsRef`, `:47-52`); use the same for view mode, hidden kinds and 2D. `vehicle-map.tsx:54-80` memoizes `<DeckGL>` on `[basemap]` only; keep it.

Ended-halt layer: copy `create-halts-layer.ts` (module-level accessors and `DataFilterExtension`, new layer `id`). Kind filtering: memoize so `data` keeps identity.

### Controls

**Analog:** `LV/ui/trail-control.tsx` (controlled props, `useId`, `<label>`/`<output>`, panel classes `rounded bg-panel/80 px-3 py-2 text-sm text-panel-ink ring-1 ring-panel-ink/15 backdrop-blur-sm`). That class string repeats in `vehicle-legend.tsx`; it is the first `cva` candidate. Both are rewritten on Base UI under D-07 and D-10.

`legend-entry.tsx` sets colour through `style={{ backgroundColor }}` from TypeScript RGB arrays (`map/trail-style.ts:15-23`, `halt-style.ts`, `buildings.ts`); the token build has to emit these.

Full-screen states: `map-unavailable.tsx` (message plus `<Attribution />` kept). The page composition is `ui/live-vehicles-page.tsx`.

Design contract (D-16): `docs/design/ui/history-cursor/Main.dc.html` and `Phone.dc.html` (not read by this mapping).

### Client tests

`CC/entities/vehicle/model/vehicle-store.test.ts:1-40`: Vitest, `position(overrides)` builder, literal timestamps, tests beside the source. `use-vehicle-stream.test.ts` is the hook test to read for fetch and EventSource handling (not read).

## Shared Patterns

| Concern | Source | Apply to |
|---|---|---|
| Config read once, typed, frozen, fail on bad value | `RP/settings.py`; `CS/config/records/PlatformSettingsRecord.java` | every new setting |
| Project-wide values from `project.toml` | `settings.py:151-162`; `vite.config.ts` `define` | gap threshold, look-ahead, trail numbers |
| Structured log events | `service_observability.log_line.log_event` with a `LogEvent` member (`RP/log.py`) | reader |
| Narrow `except` / `catch`, comment on why | `__main__.py:116-145`, `fetch-server-time.ts` | all |
| Security headers on every response | `SecurityHeadersFilter.java:26-72` | server; copy the CSP into `vercel.ts` and add the API origin to `connect-src` and tile origin |
| Rate limiting only in Traefik | `deploy/overlays/nonprod/4-front/ingressroute.yaml` (`visitor-rate` rule already covers new `/api` paths); `deploy/overlays/prod/5-front/ingressroute.yaml` | no code |
| Comments | explain why, with dated measurements | all |

## No Analog Found

| File / concern | Role | Data Flow | Note |
|---|---|---|---|
| FastAPI app and its tests | route | request-response | no Python HTTP API exists |
| DuckDB Iceberg connection | store | batch | only Spark reads the lake today |
| Java HTTP client to the reader | service adapter | request-response | no outbound HTTP exists |
| CORS | config | request-response | none today |
| `shared/ui`, `cva`, tokens, Style Dictionary | component / config | - | no folder or library |
| Storybook, story tests, screenshot comparison | test | - | Vitest runs in jsdom only |
| Vercel config and deploy step | config | - | `gate.yml` publishes images only |
| `console-server` container fixture for PLAN-05 | test | - | none in any Python suite or `transit_testing` |

## Gate registrations a new file must not miss

- `pyproject.toml`: import-linter `independence` module list (explicit; a new adapter is uncovered until added), layer list for the new entry point, `mypy` `disallow_any_expr` list.
- `ArchitectureTest.java`: new adapter layer.
- `scripts/checks/gate.fish`: `check_overlay` covers the manifests; PLAN-05 needs a `console-server` image build beside `build-processor-image` (`:723`).
- `check_schema_regen.fish`: new `.d.ts` paths.

## Metadata

**Search scope:** `services/{refinement-processor,console-server,console-client}`, `shared/libs`, `contracts`, `deploy`, `scripts/checks`, `tests/browser`, `.github/workflows`.
**Not read:** the design mocks, `tests/browser` drivers and specs, `map-origin.ts`, `seaweedfs/networkpolicy.yaml`, `use-vehicle-stream.test.ts`, the Constitution and ENGINEERING_PREFERENCES.
**Date:** 2026-12-21
