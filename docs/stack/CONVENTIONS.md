# Conventions

Imperative, checkable constraints derived from the confirmed stack decisions in `docs/adr/tech/` and the domain decisions in `docs/adr/domain/`. No alternatives and no rationale here: the rationale lives in the ADR each line comes from. Each constraint names what enforces it. Service names are the architecture's: `hfp-feed-ingest`, `live-processor`, `console-server`, `history-processor`, `marts-processor`.

## Versions and pins

- Kafka brokers and every Kafka client (`hfp-feed-ingest`, `live-processor`, `console-server`) use Kafka 4.3.2; `console-server` overrides the `kafka-clients` version that Spring Boot's dependency management would choose, and Kafka 4.3.0 is never used. Enforcement: a Gradle dependency constraint plus a CI task that fails when `kafka-clients` resolves to any other version, and the `version` field of the Strimzi `Kafka` resource.
- Every Python dependency is pinned exactly as `name==version`, including `pyspark==4.1.4` and `dbt-duckdb==1.11.1`. Enforcement: review-only (`uv lock --check` keeps the lock current, not the specifier form).
- Spark, PySpark and the Iceberg runtime move together: `pyspark==4.1.4` with `iceberg-spark-runtime-4.1_2.13:1.12.0`. Enforcement: `services/refinement-processor/src/refinement_processor/tests/unit/test_iceberg_pins.py`, which fails when the two version strings disagree.
- PostgreSQL runs 18.7 or later, pinned by image digest, and a fresh full backup follows its first start. Enforcement: the digest in the manifest, checked by a CI grep for any unpinned `postgres` image reference.
- Container base images are pinned by digest. Enforcement: a CI check that fails on an image reference without `@sha256:`.

## Event log and schemas

- The record key of every `hfp.*` topic is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`. Enforcement: a producer test in `hfp-feed-ingest` using the HSL documentation's example message `0055/01216` against a payload with a different `oper`.
- `hfp-feed-ingest` converts once, on the way in: Delay positive-is-late (the sign of `dl` is flipped), Direction 0 or 1 (`dir` minus 1), instants in UTC; no later stage converts again. Enforcement: unit tests on the `normalize` function with fixtures for `dl` values `-57`, `0` and `84`, and Direction values `"1"` and `"2"`.
- Only `VP`, `ARR`, `ARS` and `DEP` events enter the event log (`VP` on `hfp.vehicle-position.v1`, the other three on `hfp.stop-event.v1`); the other 14 of the Feed's 18 event types, and the modes `ubus` and `robot`, are Ignored and counted, never sent to `hfp.dlq.v1`. Enforcement: a test publishing one message of each of the 18 event types, and the topic parser's tests for the two modes.
- Every message ends in exactly one of `Rejected`, `Duplicate`, `Late`, `Flagged` or `Ignored`, and only `Rejected` goes to `hfp.dlq.v1`, with its reason. Enforcement: a counter test asserting `received == accepted + duplicates + late`.
- Schema compatibility is set explicitly per subject, and CI runs a compatibility check against the registry before a schema change merges; the Drill lane uses its own subject. Enforcement: a CI step that calls the registry's compatibility endpoint for `hfp.vehicle-position.v1-value` and `drill.hfp.vehicle-position.v1-value`.
- The Avro schemas `VehiclePosition` and `StopEvent` are generated for both Java and Python from one source file. Enforcement: a CI step that regenerates both and fails on a diff.

## Lanes and public surface

- Drills write only to `drill.*` topics and the Drill subject and run only in `drill-processor`; after every Drill the Live lane's counters and output topics are unchanged. Enforcement: an integration test per Drill that records the Live lane counters before and after and compares them.
- The public URL is limited by Traefik's `rateLimit` and `inFlightReq` middlewares, and `console-server` has no state-changing endpoint (`ADR-tech-0016`, amended 2026-12-14). (ASVS: V8 Authorization, L2) Enforcement: the gate step `exposed-services` holds that every public route leads to `console-server` and that the route without the stream caps refuses `;` and `%3A`; the limits' numbers have no automatic check.
- Secrets live in Kubernetes Secret objects, never in images or the repository. Enforcement: none — secret scanning is chosen in the engineering-hygiene step (`rushmore`) that follows this one.

## Accessibility

- Delay is never carried by colour alone, the Staleness state and the latency figures are shown as text, with no table of the vehicles, and every control is keyboard operable with a visible focus. (WCAG: 2.2, AA) Enforcement: axe through Playwright in `gate.fish --browser`, run by hand and not in CI, plus a manual keyboard pass before a release.
- The attribution text "Vehicle data © HSL 2026, CC BY 4.0 · OpenFreeMap © OpenMapTiles Data from OpenStreetMap" (HSL's CC BY 4.0 and OpenFreeMap's terms) is visible on the map. Enforcement: a Playwright assertion for the attribution element.

## Testing: traceability

- Each of the three boundary contracts is tested against the real thing on its other side, not a mock (ADR-tech-0017, amended 2026-12-10; EP-16). Browser and `console-server`: one test against the real server in the nonprod cluster. Enforcement: `gate.fish --browser`, run by hand and not in CI, names the test and fails if it is skipped. The event schemas, and the marts and `console-server`: the tests of the services on each side, against the real Kafka, Schema Registry or store. Enforcement: `gate.fish --full`, which CI runs.

## Test rigor

- Tests assert only against each layer's observable surface: records on `hfp.vehicle-position.v1` and `hfp.dlq.v1`, the counters `rejected_total`, `duplicates_total` and `late_total`, HTTP responses of `console-server`, and rendered DOM; never a private method or internal class. TEST-RIGOR: black-box behavioral verification. Enforcement: review, imagining an internals-only refactor against the suite before merge.
- Each layer carries about three negative or boundary tests for every positive one, counted against the clean stage's outcomes (accepted, Duplicate, Late) and the Trip-match outcomes. TEST-RIGOR: 3:1 negative-to-positive ratio. Enforcement: review against that outcome list at PR time.
- Boundary values are tested at the bound and one past it: `delaySeconds` at 7,200 and 7,201, an event exactly `GRACE` behind the watermark and one more behind, null `lat` and `long`, and empty and truncated payloads. TEST-RIGOR: boundary value analysis. Enforcement: review against the quality-rule table in `HIGH-LEVEL-ARCHITECTURE.md` section 6.
- The Java stream logic is mutation-tested with PIT (`pitest`) and the Python ingest logic with `mutmut`, and the dedup, grace-period and delay-bound conditions each have a test that fails when the condition is inverted or the check deleted. TEST-RIGOR: mutation testing. Enforcement: none yet; `pitest` over `live-processor` and `mutmut` over `hfp-feed-ingest` are the chosen tools, and no job runs them.
- Assertions name the specific outcome, counter value or record field the spec promises, never only that no exception was thrown. TEST-RIGOR: assertion depth. Enforcement: review, sampling assertions against the spec lines they claim to verify.
- Every test passes alone and in randomized order, with the clock injected as event time and no live network. TEST-RIGOR: test independence and determinism. Enforcement: `MethodOrderer.Random` for JUnit, `pytest-randomly` for Python, run in CI.
- Every expected value comes from the HSL documentation or the specs, never from running the code: the Delay sign examples from the HSL page, the outcome names from `CONTEXT.md`; a snapshot of an Avro record is accepted only with its fields reviewed against the schema. TEST-RIGOR: oracle provenance. Enforcement: review tracing each expected value to its source.
- An expected value is a literal in the test or comes from the spec; it is never read from the fixture that fed the input, from harness configuration, or from a value the harness produced, and no assertion checks how the harness set the system up. TEST-RIGOR: self-referential oracle (`X-02` in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`). Enforcement: `review-tests` as a phase gate, plus the mutation check in project `CLAUDE.md` ("Test tasks").

## Totality: Java (`live-processor`, `console-server`)

- Absence is a `null` reference; NullAway treats every package under `dev.transitfeed` as null-marked through `NullAway:AnnotatedPackages` in `build.gradle.kts`, so no package carries a `package-info.java`, the build runs NullAway at `ERROR` severity, and foreign data (Avro `GenericRecord` fields, JSON) is converted to non-null types in the `VehiclePositionMapper` boundary class, with `Optional` only for return types. TOTALITY: absence. Enforcement: NullAway through ErrorProne, with ErrorProne's `FutureReturnValueIgnored` on.
- Failure is handled per named outcome: a Trip lookup returns `NotFound` or `Ambiguous` and each is Flagged as "unmatched trip" or "ambiguous trip"; no `catch` clause binds `Exception` or `Throwable`, and no returned `Future` is discarded. TOTALITY: failure. Enforcement: ErrorProne `FutureReturnValueIgnored` and `ReturnValueIgnored`, and a Checkstyle `IllegalCatch` rule.
- Closed sets are sealed and matched without `default`: the message outcome (`Accepted`, `Duplicate`, `Late`) is a sealed interface and every `switch` over it is an exhaustive switch expression, so adding an outcome breaks the build. TOTALITY: closed sets. Enforcement: the Java compiler's exhaustiveness check on sealed interfaces plus ErrorProne `MissingCasesInEnumSwitch` for enums such as `Mode`.
- Data crossing a boundary is parsed over its whole shape: Avro-generated `VehiclePosition` and `StopEvent` are the only way in from the log, and every `@RequestParam` of `console-server` (`from`, `to`, `route`) carries a `jakarta.validation` constraint. TOTALITY: boundary data. Enforcement: an ArchUnit test that fails on an unvalidated `@RequestParam` and on any use of `GenericRecord` outside `VehiclePositionMapper`.

## Totality: Python (`hfp-feed-ingest`, `refinement-processor`, `history-processor`, `marts-processor`)

- Absence is `None` only; the `VehiclePosition` fields `delay_seconds`, `latitude`, `longitude` and `stop_id` are tested with `is None`, never by truthiness, because a `delay_seconds` of `0` is a valid on-time value. TOTALITY: absence. Enforcement: `mypy` with `strict_optional` (default) under `--strict` (gate steps `mypy` and `mypy-refinement-processor`), and ruff `RUF013`.
- Failure is handled per named outcome: `hfp-feed-ingest` turns a broken topic or payload into `Rejected` with its `FailureReason` (`invalid_topic`, `payload_too_large`, `json_decode_error`, `missing_wrapper`, `invalid_payload`) and records a Delay beyond the bound as unknown, and `refinement-processor` counts each report it leaves out under one `DropReasonEnum` (an unreadable frame is `undecodable`) and goes on; no bare or `Exception`-wide `except`, no `try/except/pass`, no dangling task. TOTALITY: failure. Enforcement: ruff `BLE001`, `S110` and `RUF006`.
- Closed sets are matched exhaustively: `EventType` (`POSITION_REPORT`, `ARR`, `ARRIVAL`, `DEPARTURE`), `RawDirection` and `Mode` are `StrEnum`s and every branch over them ends in `assert_never`; the processor's `DropReasonEnum` is a `StrEnum` that no branch matches yet, so the rule binds the first one that does. TOTALITY: closed sets. Enforcement: `assert_never` from `typing`, checked by `mypy`.
- Data crossing a boundary is parsed over its whole shape: each Feed payload is parsed by the `FeedPayload` or `StopPayload` model, environment variables and `project.toml` by a settings model (the processor's `refinement_processor.settings`, with `disallow_any_expr` on it and on the cleaning rules, which hold `DropReasonEnum`), and GTFS rows by a row model, in a `parsing` package where `mypy` runs with `disallow_any_expr`. TOTALITY: boundary data. Enforcement: `pydantic` models plus `mypy --disallow-any-expr` on the `parsing` package (`application/parsing/` in `hfp-feed-ingest`) and on the modules named in the processor's `pyproject.toml` overrides.

## Prerequisites

Build order, not a roadmap. Each line names what cannot be reordered and why.

- The vehicle key, the Avro schemas and the registry compatibility mode, the topic and subject names (including the Drill subject), and the partition count are fixed on the first path, before any service that reads or writes them. Kafka cannot reduce partitions, and changing any of these means rewriting data or consumers (`PROTOTYPE.md` one-way doors). The partition count is set after the capacity spike (C-019) and the key follows the HSL definition: `operator_id` plus `vehicle_number`.
- The cluster, the Kafka version and the Strimzi version are pinned together before the first topic exists, because Strimzi 1.3.1 supports Kafka only up to 4.3.2.
- By the end of step 3 of section 10.1 of `hsl-event-platform.md`, before any other service is built, a cluster started with one command shows live vehicles on the map from the raw topic and an end-to-end test of that path through containers passes (`PROTOTYPE.md` acceptance test). It was met in Phase 1, and the test was retired in Phase 2.
- Spike C-015 (the ingest libraries against the live feed) runs before `hfp-feed-ingest` is written, because it decides which client libraries the service uses.
- The contract artifacts (the OpenAPI document and the JSON Schema files) exist before the browser and `console-server` are built independently, so neither side guesses the other's shape.
- Spike C-021 (the Spark commit through SeaweedFS's catalog and DuckDB reads) ran before the archive was written, because its result decided between the built-in catalog and Lakekeeper: the built-in catalog was kept (`docs/spikes/SPIKE-05-iceberg-seams.md`). The archive is two queries of `refinement-processor`, not a `history-processor` service.
- The capacity spike (C-022) and the grace-period spike (C-020) run before the grace period and dedup window are fixed in configuration.
