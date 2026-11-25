# Context

MODE: new. Running notes keyed by topic, with source attribution. Nine topics.

How to read this file:
- Every line between a pair of DATA markers is an exact, unedited line of the source file named in the `source:` line above it. Source lines not listed are omitted, not condensed. Blank lines are not reproduced.
- Text outside the markers (this introduction, topic headings, `source:` and `note:` lines) is the synthesizer's.
- The three DOCs (CONTEXT.md, CONVENTIONS.md, DEFAULTS.md) are lower in manifest precedence than every ADR and SPEC. CONVENTIONS.md describes itself as derived from the ADRs; where a line here restates an ADR, the ADR governs (see INGEST-CONFLICTS.md for the three places where a convention is wider or looser than its ADR).

## Topic 1: Domain language
- source: /home/andre/dev/transit-feed-platform/CONTEXT.md
- note: the whole file. This is the contract for names; HIGH-LEVEL-ARCHITECTURE.md and both Quint models use these terms.
DATA_Wqwt7hz5_START
# HSL transit event platform
A platform that turns Helsinki Regional Transport's public live feed of vehicle reports into a governed event stream, a live map and, later, a queryable history for network planners.
## Language
### The feed and the timetable
**Feed**:
HSL's live public stream of reports from vehicles.
_Avoid_: stream, firehose
**Timetable**:
HSL's published schedule of Routes, Trips and Stops. Read-only reference data.
_Avoid_: GTFS (that is its file format, not the concept), schedule data
**Operator**:
A transit company that owns vehicles or runs Journeys for HSL.
_Avoid_: company, carrier
**Operating contractor**:
The Operator running a particular Journey, which may differ from the Operator that owns the Vehicle.
_Avoid_: trip operator
**Vehicle**:
One physical bus, tram, train, metro train or ferry, identified by its owning Operator plus its vehicle number.
_Avoid_: bus (unless the mode is bus), unit
**Mode**:
The kind of Vehicle: bus, tram, train, metro, ferry.
_Avoid_: type, vehicle type
**Stop**:
A place where Vehicles pick up or set down passengers, as listed in the Timetable.
_Avoid_: station, platform
### Routes and runs
**Route**:
A named service in the Timetable that Vehicles run along, identified by its route id.
_Avoid_: line
**Designation**:
The public label of a Route that passengers and Planners recognise (for example "7").
_Avoid_: route number, route name
**Direction**:
Which of a Route's two ways of travel a Trip runs, 0 or 1.
_Avoid_: dir
**Trip**:
One scheduled run of a Route in one Direction at a set time, as listed in the Timetable. It exists before any Vehicle moves.
_Avoid_: run, service, schedule entry
**Journey**:
What actually happened when one Vehicle ran one Trip on one Operating day. The platform does not infer when one starts or ends: a report names its Journey, and that is taken as true.
_Avoid_: ride, run
**Operating day**:
The Helsinki calendar date a Journey belongs to, which can differ from the date of its events (a 00:30 departure still belongs to the previous day).
_Avoid_: service day, date
### Reports and measures
**Position report**:
A Vehicle's report of where it is and how Delayed it is, sent about once a second.
_Avoid_: ping, vp, location update
**Arrival**:
A report that a Vehicle reached a Stop on a Journey.
_Avoid_: arr, stop event (that covers both Arrival and Departure)
**Departure**:
A report that a Vehicle left a Stop on a Journey.
_Avoid_: dep
**Delay**:
Seconds a Vehicle is behind its scheduled time. Positive is late, negative is early. Sometimes unknown (always for metro); unknown is never zero and is left out of every Delay aggregate.
_Avoid_: lateness, offset, dl
**Event time**:
When a message says it happened, by the Vehicle's own clock.
_Avoid_: timestamp, tst
**Ingest time**:
When the platform received a message, by the platform's own clock.
_Avoid_: arrival time (that is the Arrival report), receive time
**On time**:
A Delay within a set window around zero. The default window is 60 seconds early to 180 seconds late, an assumption and a parameter, not an HSL standard.
_Avoid_: punctual, within tolerance
**Staleness**:
Seconds since the newest accepted message in the Feed was received, by Ingest time, so a Vehicle with a wrong clock cannot make a dead Feed look fresh.
_Avoid_: lag (that means consumer lag), age
**Vehicle age**:
Seconds since a Vehicle's newest accepted Position report was received, by Ingest time. A Vehicle that is too old leaves the live map instead of showing as live.
_Avoid_: staleness (that is the whole Feed)
**Completeness**:
The share of Trips scheduled to be in progress that have a Journey reporting recently.
_Avoid_: coverage, availability
### What happens to a message
**Rejected**:
A message that failed validation and was set aside, with its reason, for inspection.
_Avoid_: dead letter (the mechanism), poison message (the drill's name), quarantined
**Duplicate**:
A message with the same Vehicle and Event time as one already seen, whatever the cause (re-delivery, or a Vehicle repeating a report with an unchanged Event time; the cause is not established). Dropped and counted.
_Avoid_: repeat, replay
**Late**:
A message older than the grace window, measured against the newest Event time in the whole Feed. Set aside and counted. A repeat of an event that has left the window is Late, not a Duplicate.
_Avoid_: out of order, stale
**Flagged**:
A message that is kept but marked with a reason, such as missing or out-of-region coordinates, or a Journey whose Trip cannot be matched ("unmatched trip") or matches more than one ("ambiguous trip"). A Trip is never guessed. Flagged Journeys stay on the live map but are left out of route-level metrics and Completeness.
_Avoid_: dirty, suspect
**Ignored**:
A valid message of an event type outside the platform's scope. Dropped and counted.
_Avoid_: filtered
### How the platform is organised
**Lane**:
A separation of data. The **Live lane** holds real Feed data. The **Drill lane** holds deliberately injected faults and never reaches the Live lane.
_Avoid_: sandbox, environment
**Path**:
A way of processing the Live lane. The **Live path** answers within seconds. The **Historical path** keeps data and answers questions later.
_Avoid_: pipeline (too general), stream (a Path may be batch)
**Drill**:
A deliberate fault injected into the Drill lane to show the platform absorbing it.
_Avoid_: chaos test, fault test
**Replay**:
Recomputing a past period from the recorded Feed messages so that the result is identical to the original.
_Avoid_: reprocess, rerun
**Planner**:
The person who retimes schedules and uses the console, to find where and when a Route runs late.
_Avoid_: user, analyst
## Not yet in the language
Segment, Bottleneck, Bunching, Alert and Controller are deliberately absent: nothing in the first release uses them. Define each when the work that needs it starts.
DATA_Wqwt7hz5_END

## Topic 2: Engineering conventions (CONVENTIONS.md), versions, event log, lanes
- source: /home/andre/dev/transit-feed-platform/CONVENTIONS.md
- note: DOC, derived from the ADRs. Intro paragraph and the sections Versions and pins, Event log and schemas, Lanes and public surface, in three blocks.
DATA_Bp0ZqMEl_START
# Conventions
Imperative, checkable constraints derived from the confirmed stack decisions in `docs/adr/tech/` and the domain decisions in `docs/adr/domain/`. No alternatives and no rationale here: the rationale lives in the ADR each line comes from. Each constraint names what enforces it. Service names are the architecture's: `hfp-feed-ingest`, `live-processor`, `console-server`, `history-processor`, `marts-processor`.
## Versions and pins
- Kafka brokers and every Kafka client (`hfp-feed-ingest`, `live-processor`, `console-server`) use Kafka 4.3.2; `console-server` overrides the `kafka-clients` version that Spring Boot's dependency management would choose, and Kafka 4.3.0 is never used. Enforcement: a Gradle dependency constraint plus a CI task that fails when `kafka-clients` resolves to any other version, and the `version` field of the Strimzi `Kafka` resource.
- Every Python dependency is pinned exactly as `name==version`, including `pyspark==4.1.3` and `dbt-duckdb==1.11.1`. Enforcement: `uv lock --check` in CI.
- Spark, PySpark and the Iceberg runtime move together: `pyspark==4.1.3` with `iceberg-spark-runtime-4.1_2.13:1.12.0`. Enforcement: a test that fails when the two version strings disagree.
- PostgreSQL runs 18.7 or later, pinned by image digest, and a fresh full backup follows its first start. Enforcement: the digest in the manifest, checked by a CI grep for any unpinned `postgres` image reference.
- Container base images are pinned by digest. Enforcement: a CI check that fails on an image reference without `@sha256:`.
DATA_Bp0ZqMEl_END
DATA_WjAQdnZK_START
## Event log and schemas
- The record key of every `hfp.*` topic is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`. Enforcement: a producer test in `hfp-feed-ingest` using the HSL documentation's example message `0055/01216` against a payload with a different `oper`.
- `hfp-feed-ingest` converts once, on the way in: Delay positive-is-late (the sign of `dl` is flipped), Direction 0 or 1 (`dir` minus 1), instants in UTC; no later stage converts again. Enforcement: unit tests on the `normalize` function with fixtures for `dl` values `-57`, `0` and `84`, and Direction values `"1"` and `"2"`.
- Only `VP`, `ARR` and `DEP` events enter the event log; every other event type is Ignored and counted, never sent to `hfp.dlq.v1`. Enforcement: a test publishing one message of each of the 14 event types.
- Every message ends in exactly one of `Rejected`, `Duplicate`, `Late`, `Flagged` or `Ignored`, and only `Rejected` goes to `hfp.dlq.v1`, with its reason. Enforcement: the `stream-cleaner` spec's conservation invariant `received == accepted + duplicates + late`, replayed once an adapter exists, and a counter test until then.
- Schema compatibility is set explicitly per subject, and CI runs a compatibility check against the registry before a schema change merges; the Drill lane uses its own subject. Enforcement: a CI step that calls the registry's compatibility endpoint for `hfp.vehicle-position.v1-value` and `drill.hfp.vehicle-position.v1-value`.
- The Avro schemas `VehiclePosition` and `StopEvent` are generated for both Java and Python from one source file. Enforcement: a CI step that regenerates both and fails on a diff.
DATA_WjAQdnZK_END
DATA_Ndz7FCSS_START
## Lanes and public surface
- Drills write only to `drill.*` topics and the Drill subject and run only in `drill-processor`; after every Drill the Live lane's counters and output topics are unchanged. Enforcement: an integration test per Drill that records the Live lane counters before and after and compares them.
- Every state-changing endpoint of `console-server` passes through the Bucket4j filter, keyed by the client address from the proxy's forwarded header, with a global ceiling on injected faults per minute. (ASVS: V8 Authorization, L2) Enforcement: an integration test that sends requests above the limit and asserts HTTP 429, and a test that the filter is registered on every `POST` route.
- Secrets live in Kubernetes Secret objects, never in images or the repository. Enforcement: none — secret scanning is chosen in the engineering-hygiene step (`rushmore`) that follows this one.
DATA_Ndz7FCSS_END

## Topic 3: Engineering conventions (CONVENTIONS.md), accessibility, testing and test rigor
- source: /home/andre/dev/transit-feed-platform/CONVENTIONS.md
- note: the sections Accessibility, Testing: traceability and Test rigor. The `TEST-RIGOR:` labels are the source's.
DATA_zypNNzuh_START
## Accessibility
- The live map's vehicles are also presented as a text table, Delay is never carried by colour alone, the Staleness state is shown as text, and every control is keyboard operable with a visible focus. (WCAG: 2.2, AA) Enforcement: axe through Playwright in CI plus a manual keyboard pass before a release.
- The OpenFreeMap attribution text "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" is visible on the map. Enforcement: a Playwright assertion for the attribution element.
## Testing: traceability
- Every module under `live-processor/src/main`, `hfp-feed-ingest/`, and `console-server/src/main` has a co-located test file or an entry in `test-map.json` naming the tier that tests it (unit, topology, integration, boundary or end-to-end). Enforcement: a CI script that fails on a module with neither.
- Each of the three boundary contracts has one test against the real other side running in the local cluster, not a mock: browser and `console-server`, the event schemas, and the marts and `console-server`. Enforcement: the CI job names the three tests and fails if one is skipped.
DATA_zypNNzuh_END
DATA_hpzaYv2e_START
## Test rigor
- Tests assert only against each layer's observable surface: records on `hfp.vehicle-position.v1` and `hfp.dlq.v1`, the counters `rejected_total`, `duplicates_total` and `late_total`, HTTP responses of `console-server`, and rendered DOM; never a private method or internal class. TEST-RIGOR: black-box behavioral verification. Enforcement: review, imagining an internals-only refactor against the suite before merge.
- Each layer carries about three negative or boundary tests for every positive one, counted against the state machine of the `stream-cleaner` spec (`receive_accept`, `receive_duplicate`, `receive_late`) and the Trip-match outcomes. TEST-RIGOR: 3:1 negative-to-positive ratio. Enforcement: review against the spec's action list at PR time.
- Boundary values are tested at the bound and one past it: `delaySeconds` at 7,200 and 7,201, an event exactly `GRACE` behind the watermark and one more behind, null `lat` and `long`, and empty and truncated payloads. TEST-RIGOR: boundary value analysis. Enforcement: review against the quality-rule table in `HIGH-LEVEL-ARCHITECTURE.md` section 6.
- The Java stream logic is mutation-tested with PIT (`pitest`) and the Python ingest logic with `mutmut`, and the dedup, grace-period and delay-bound conditions each have a test that fails when the condition is inverted or the check deleted. TEST-RIGOR: mutation testing. Enforcement: `pitest` over `live-processor` and `mutmut` over `hfp-feed-ingest` as scheduled CI jobs.
- Assertions name the specific outcome, counter value or record field the spec promises, never only that no exception was thrown. TEST-RIGOR: assertion depth. Enforcement: review, sampling assertions against the spec lines they claim to verify.
- Every test passes alone and in randomized order, with the clock injected as event time and no live network. TEST-RIGOR: test independence and determinism. Enforcement: `MethodOrderer.Random` for JUnit, `pytest-randomly` for Python, run in CI.
- Every expected value comes from the HSL documentation or the specs, never from running the code: the Delay sign examples from the HSL page, the outcome names from `CONTEXT.md`; a snapshot of an Avro record is accepted only with its fields reviewed against the schema. TEST-RIGOR: oracle provenance. Enforcement: review tracing each expected value to its source.
DATA_hpzaYv2e_END

## Topic 4: Engineering conventions (CONVENTIONS.md), totality and prerequisites
- source: /home/andre/dev/transit-feed-platform/CONVENTIONS.md
- note: the sections Totality: Java, Totality: Python and Prerequisites. The `TOTALITY:` labels are the source's. The Prerequisites section references `hsl-event-platform.md` (not in the ingest set), `PROTOTYPE.md` (no file of that name exists in the repository) and spikes C-015, C-019 to C-022 (defined in SPIKES.md, not in the ingest set).
DATA_LRVi6M3W_START
## Totality: Java (`live-processor`, `console-server`)
- Absence is a `null` reference; every Java package carries `@NullMarked`, the build runs NullAway at `ERROR` severity, and foreign data (Avro `GenericRecord` fields, JSON) is converted to non-null types in the `VehiclePositionMapper` boundary class, with `Optional` only for return types. TOTALITY: absence. Enforcement: NullAway through ErrorProne, with ErrorProne's `FutureReturnValueIgnored` on.
- Failure is handled per named outcome: a Trip lookup returns `NotFound` or `Ambiguous` and each is Flagged as "unmatched trip" or "ambiguous trip"; no `catch` clause binds `Exception` or `Throwable`, and no returned `Future` is discarded. TOTALITY: failure. Enforcement: ErrorProne `FutureReturnValueIgnored` and `ReturnValueIgnored`, and a Checkstyle `IllegalCatch` rule.
- Closed sets are sealed and matched without `default`: the message outcome (`Accepted`, `Duplicate`, `Late`) is a sealed interface and every `switch` over it is an exhaustive switch expression, so adding an outcome breaks the build. TOTALITY: closed sets. Enforcement: the Java compiler's exhaustiveness check on sealed interfaces plus ErrorProne `MissingCasesInEnumSwitch` for enums such as `Mode`.
- Data crossing a boundary is parsed over its whole shape: Avro-generated `VehiclePosition` and `StopEvent` are the only way in from the log, and every `@RequestParam` of `console-server` (`from`, `to`, `route`) carries a `jakarta.validation` constraint. TOTALITY: boundary data. Enforcement: an ArchUnit test that fails on an unvalidated `@RequestParam` and on any use of `GenericRecord` outside `VehiclePositionMapper`.
## Totality: Python (`hfp-feed-ingest`, `history-processor`, `marts-processor`)
- Absence is `None` only; the `VehiclePosition` fields `delay_seconds`, `latitude`, `longitude` and `stop_id` are tested with `is None`, never by truthiness, because a `delay_seconds` of `0` is a valid on-time value. TOTALITY: absence. Enforcement: `mypy` with `strict_optional` (default) under `--strict`, and ruff `RUF013`.
- Failure is handled per named outcome: `hfp-feed-ingest` turns a JSON decode error, a missing `VP` wrapper and `delay_out_of_bounds` into `Rejected` with those reasons; no bare or `Exception`-wide `except`, no `try/except/pass`, no dangling task. TOTALITY: failure. Enforcement: ruff `BLE001`, `S110` and `RUF006`.
- Closed sets are matched exhaustively: `EventType` (`VP`, `ARR`, `DEP`) and `Mode` are `StrEnum`s and every branch over them ends in `assert_never`. TOTALITY: closed sets. Enforcement: `assert_never` from `typing`, checked by `mypy`.
- Data crossing a boundary is parsed over its whole shape: each Feed payload is parsed by the `FeedPayload` model, environment variables by a settings model, and GTFS rows by a row model, in a `parsing` package where `mypy` runs with `disallow_any_expr`. TOTALITY: boundary data. Enforcement: `pydantic` models plus `mypy --disallow-any-expr` on `parsing/`.
## Prerequisites
Build order, not a roadmap. Each line names what cannot be reordered and why.
- The vehicle key, the Avro schemas and the registry compatibility mode, the topic and subject names (including the Drill subject), and the partition count are fixed on the first path, before any service that reads or writes them. Kafka cannot reduce partitions, and changing any of these means rewriting data or consumers (`PROTOTYPE.md` one-way doors). The partition count is set after the capacity spike (C-019) and the key follows the HSL definition: `operator_id` plus `vehicle_number`.
- The cluster, the Kafka version and the Strimzi version are pinned together before the first topic exists, because Strimzi 1.3.1 supports Kafka only up to 4.3.2.
- By the end of step 3 of section 10.1 of `hsl-event-platform.md`, before any other service is built, a cluster started with one command shows live vehicles on the map from the raw topic and the Testcontainers end-to-end test passes (`PROTOTYPE.md` acceptance test).
- Spike C-015 (the ingest libraries against the live feed) runs before `hfp-feed-ingest` is written, because it decides which client libraries the service uses.
- The contract artifacts (the OpenAPI document and the JSON Schema files) exist before the browser and `console-server` are built independently, so neither side guesses the other's shape.
- Spike C-021 (the Spark commit through SeaweedFS's catalog, DuckDB reads, and the write to PostgreSQL) runs before the first line of `history-processor` is written, because its result decides between the built-in catalog and Lakekeeper.
- The capacity spike (C-022) and the grace-period spike (C-020) run before the grace period and dedup window are fixed in configuration.
DATA_LRVi6M3W_END

## Topic 5: Two-way defaults (DEFAULTS.md)
- source: /home/andre/dev/transit-feed-platform/DEFAULTS.md
- note: the whole file. Each line is keyed by a TRIAGE.md id; TRIAGE.md is not in the ingest set and was not read.
DATA_JbHwB4UL_START
# Defaults
Two-way decisions with a nameable default. No research, no ADR. Each line opens with its `TRIAGE.md` id.
- C-024 Test layer: unit and logic — the language's standard runner (JUnit for the JVM code, pytest for the Python code); switch freely, tests do not import the runner's internals beyond assertions.
- C-025 Test layer: topology tests of stream logic with no broker — Kafka Streams' own test driver, as the architecture's Verification section already names.
- C-026 Test layer: integration through real containers — Testcontainers for JVM and Python, one end-to-end path through the thin Live path.
- C-027 Test layer: shallow component tests for the console — the frontend's standard component test runner with Testing Library.
- C-028 Test layer: end-to-end in a real browser — Playwright against the local cluster.
- C-030 Coverage verification tool and threshold — JaCoCo for the JVM, coverage.py for Python, the frontend runner's built-in coverage; no enforced threshold until real code exists.
- C-031 Replay determinism check in CI — a rerun of a fixed period twice and a diff of the output topic; written as a plain test, no extra tool.
- C-032 Metrics, dashboards and the SLI computation — Micrometer, Prometheus and Grafana; the SLI is a ratio query over counters.
- C-033 Logging format and where logs go — structured lines to standard output; the cluster collects them.
- C-034 Secrets handling in the cluster — Kubernetes Secret objects mounted as files or environment variables, never baked into images; the Feed and the OpenFreeMap tiles need no key.
- C-035 Container image build and base-image pinning — one Dockerfile per service, base images pinned by digest.
- C-036 Manifest tooling — plain YAML with Kustomize overlays; revisit when GitOps is adopted.
- C-037 JVM build tool and Python dependency tooling — Gradle for the JVM code, uv with exact `name==version` pins for Python.
- C-038 Accessibility checks in CI — axe through Playwright plus a manual keyboard pass.
- C-039 CI system for the repository — GitHub Actions workflow files; the first gate may run locally because no remote exists yet.
DATA_JbHwB4UL_END

## Topic 6: Architecture scope notes (HIGH-LEVEL-ARCHITECTURE.md): Deferred, Known Constraints, Out of Scope
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- note: the three sections, in three blocks. The Known Constraints bullet on the technology skeleton says the stack is "not derived here, and step 8 owns it"; the stack is decided in the tech ADRs.
DATA_VH9l2TKi_START
# Deferred
- Alerting and the Controller persona: alerts appear only in the "good to have" tier and no Release 1 acceptance test uses them; reopens if Release 1 passes and time remains.
- Bunching and headway-based alerts: needs the scheduled headway per Stop and only the Release 2 headway screen would use it; define the term when that screen starts.
- Segment and Bottleneck map: a Release 2 planner screen; no Release 1 stage needs it; define the terms when the planner console starts (prototype trigger: the first summary table is populated).
- The whole Historical path and the Planner console: deferred by the prototype to Release 2, trigger "Release 1 passes its acceptance test".
- Event types other than Position report, Arrival and Departure: each needs its own schema; reopens only with a new ADR (ADR 0002).
- Alert delivery outside the console: nice-to-have tier, no consumer exists.
- Cloud footprint and cloud-warehouse run: starting the cloud account starts a 30-day credit clock, so it runs last; trigger "Release 2 runs end to end locally".
- GitOps delivery: good-to-have tier; trigger "Release 1 passes its acceptance test".
- Masking drill: the Feed carries no personal data.
DATA_VH9l2TKi_END
DATA_vYVSTovj_START
# Known Constraints
- "i want k8s become it's going to help us manage all the services" (user-imposed; the whole platform runs as Kubernetes workloads).
- "first focusing on 1 path (let's say live path), and later bolting over historical path" (user-imposed; Release 1 = Live path).
- The technology skeleton is the author's choice, recorded in `hsl-event-platform.md`: Kafka with a schema registry, Avro, Kafka Streams (Java), Spark Structured Streaming (PySpark), Iceberg, dbt, Airflow and Spring Boot. It is not derived here, and step 8 owns it.
- The author chose the map technology (MapLibre GL JS with deck.gl in React) and a Python ingest with exact `name==version` pins (repository rule).
- One person, one host of about 8 GB, 4 vCPU, 256 GB disk (per the spec; untested for this project).
- Upstream: HSL's public high-frequency feed over MQTT (no account, ports 1883 and 8883) and the HSL GTFS timetable zip. Delay sign (`dl`, negative when late), the 1-or-2 direction numbering and the Helsinki-local `oday` and `start` fields are HSL's conventions, not choices.
DATA_vYVSTovj_END
DATA_ua2d8yOk_START
# Out of Scope
- A journey planner, a prediction model, or a replacement for HSL's own systems.
- Recommending retimings or any model output: the console is descriptive and the Planner decides.
- Personal data handling, accounts and per-user state.
- Connector-framework, second-stream-engine and change-data-capture variants of the ingest and the processors.
- A true isometric camera: stays a possible spike if the tilted 3D view does not read as intended.
- Replaying vehicle positions on the map (range mode shows summaries, not positions).
DATA_ua2d8yOk_END

## Topic 7: Open questions and unverified assumptions (HIGH-LEVEL-ARCHITECTURE.md)
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- note: the Open Questions and Provenance sections. Provenance is where the source labels each figure as measured, assumed or user-stated. The Provenance block refers to `botec.py` and `scripts/sample_hfp.py`; those were not run here.
DATA_JqSYxJNX_START
# Open Questions
- Is the Position report rate of ~810/s at 21:40 Helsinki representative, and what is the daytime peak? (The earlier spec measured 410 to 542/s late at night and 10 to 14 GB/day; this session measured ~810/s on a Monday evening, which gives ~21 GB/day. The peak factor of 1.5 is assumed.)
- Is 7 days the right raw retention given ~147 GB against an assumed 256 GB disk, and what is the actual free disk? (assumed)
- The Vehicle key is settled (ADR 0001, verified against HSL's documentation 2026-11-23): the topic's `operator_id` plus `vehicle_number`. The Duplicate counts below were taken on the payload's `oper` instead and must be re-counted on the topic's `operator_id`.
- What is the end-to-end target really: p95 under 5 s and lag under 10 s were set by the previous design pass, not by you. Are they right for the live map?
- Per-Vehicle age is now **Vehicle age** in `CONTEXT.md`, with a 30 s limit before a Vehicle leaves the map and a 10 s silence before the Staleness banner (both assumptions, from the live-view spec; tune from one measured day).
- Is the grace period (about 60 s), the delay bound (7,200 s), the 10-minute watermark and the On time window (60 s early to 180 s late) acceptable defaults, or should any be set differently? (All assumptions; tune from one measured day.)
- Do the Historical path and the Planner console stay in scope as Release 2, or has the live map replaced them? (The prototype defers them; the stories say the Planner is the end user.)
- What are HSL's terms for redistributing the feed and for using their tiles, and is attribution required?
- Does `trips2.txt` or `trips.txt` define the canonical Timetable trips, and does any HSL feed version differ beyond the block id? (Not checked.)
- Does the Delay sign hold for every mode? (Matched on buses and trains only.)
- Is the memory estimate (about 7.2 GB of 8 GB, with the batch jobs' peak outside it) workable, or should the Historical path run on a second host? (Unmeasured.)
DATA_JqSYxJNX_END
DATA_PUEbjB4f_START
# Provenance
- `budget_notes` "~810 Position reports/s average" — `assumption`: counted from this session's live samples (Position reports per second over 12 s and 20 s, `scripts/sample_hfp.py`, 2026-11-23 evening); not a daytime figure; see Open Questions item 1.
- `budget_notes` "~1.2K/s peak" — `botec.py --dau 70e6 --actions 1 --peak 1.5 --obj-bytes 300 --media-frac 1.0 --retention-days 7 --server-qps 10000 --json` → `qps_peak: 1215`; the 1.5 peak factor is `assumption`.
- `budget_notes` "about 21GB/day raw" and "147GB over 7 days" — same `botec.py` run → `storage_per_day_bytes: 21000000000`, `storage_total_bytes: 147000000000`; the 7-day retention is `assumption`.
- Cross-cutting → Budget "~300 B each" — `assumption`, taken from the earlier spec's one measurement (163,486 B/s at 542 msg/s), not re-measured.
- Cross-cutting → Budget "peak bandwidth ~365 KB/s" — same `botec.py` run → `bandwidth_peak_bytes_per_sec: 364583`.
- Cross-cutting → Budget "about 7.2 GB against 8 GB" and "256 GB disk" — `assumption`, from the earlier spec's own estimate; not measured.
- Cross-cutting → Concurrency "33% extra copies", "up to 4 copies of one report" — measured by counting repeated Vehicle and Event time pairs in a 20 s sample of 16,236 Position reports on 2026-11-23 (5,313 extra copies out of 16,236, maximum 4 copies of one key, none repeated across different topics); one sample, one evening. An earlier version of this line said "about 80 times in 20 s", which misread a row count from the query, and was corrected on 2026-11-23 after an audit.
- Cross-cutting → Concurrency "0.5% out of order, up to 41 s late" — `assumption`, from the earlier spec's one sample.
- Cross-cutting → Observability "5 s", "95%", "1-hour window", "lag under 10 s" — `assumption` (Open Questions item 4).
- Flow Spine "5-minute window", "hourly", "daily" — `assumption`, from the earlier spec.
- Known Constraints — the two quoted lines are `user-stated` verbatim from `hsl-event-platform-prototype.md`; the others are the existing spec's decisions.
DATA_PUEbjB4f_END

## Topic 8: Prototype recommendation, outcome and deferrals
- source: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md
- note: the sections Recommendation, Outcome, Kept And Discarded and Deferred, in two blocks. Every "section N" reference points into docs/architecture/hsl-event-platform.md, which is not in the ingest set and was not read. The Deferred list names MinIO and leaves the Iceberg catalog product to a spike; tech ADR 0005 has since chosen SeaweedFS (see INGEST-CONFLICTS.md).
DATA_E6X3kfYb_START
## Recommendation
**Pick:** `tracer-bullet`
Runner-up: `steel-thread` (84 against 86); `walking-skeleton` also scores 84. A tracer bullet fits because the spec wants
every phase kept and presentable, and the risk to retire is whether the pieces fit together end to end: two untested
integrations, a memory budget with no measured margin, and a one-person scope. The live path (feed to Kafka to processor
to console server to map, on a local Kubernetes cluster) is the thin path. The historical path is bolted on afterwards,
as a second release. This follows the author's stated order: build the live path first, then bolt the historical path over it.
## Outcome
A visitor opens one page and sees live vehicles on a map beside a pipeline-health panel, with a banner when the data is
stale. They trigger drill 3 (a poison message) and watch the drill-lane dead-letter count rise while the live map is
unaffected. The whole platform of this release runs on a local Kubernetes cluster from manifests in the repository, started
with one command. This is Release 1. It has no planner console, because the console's screens read the marts of the
historical path (section 2.1), which come in Release 2.
DATA_E6X3kfYb_END
DATA_Vs40LqsC_START
## Kept And Discarded
Kept: all of it. The spec's phases each "leave the repository presentable" (section 10). Discarded: nothing in the product. The spikes named under Deferred are throwaway by
design and are not part of the product.
## Deferred
- The historical path: `history-processor`, MinIO, the Iceberg catalog, `marts-processor` (dbt), the marts PostgreSQL, `history-maintainer` and the `path_reconciliation` check. trigger: Release 1 passes its acceptance test below.
- Airflow and its four DAGs. trigger: the first batch job (`gtfs_refresh` or `dbt_build`) exists and runs by hand.
- The planner console: time-range picker, heatmap, route profile, headway and before-and-after screens, and the console server's JDBC read of the marts. trigger: the first mart table is populated.
- Spike: can DuckDB read the Iceberg tables Spark writes, through a REST catalog, and can `dbt-duckdb` write to PostgreSQL (section 9, open question 7); also the choice of Iceberg catalog product (section 11.3). trigger: before the first line of `history-processor` is written.
- Azure, Terraform, keyless CI and the cloud-warehouse run (sections 13.1 to 13.3). trigger: Release 2 runs end to end
  locally, because signing up starts a 30-day credit clock (section 13.2).
- GitOps delivery with Flux (section 12.2). trigger: Release 1 passes its acceptance test.
DATA_Vs40LqsC_END

## Topic 9: Prototype open questions and known constraints
- source: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md
- note: the sections Open Questions and Known Constraints, in two blocks. The first Open Questions bullet is the source's own record that the user chose `tracer-bullet` over a higher-ranked option and that one score was changed afterwards to match; the source calls that "a judgment made to fit the choice, not a new finding". The vehicle-key bullet has since been answered by domain ADR 0001 and tech ADR 0001.
DATA_Mh2NbSXM_START
## Open Questions
- **The close race was asked and the user chose.** The first ranking put `steel-thread` at 88, `tracer-bullet` at 86 and
  `walking-skeleton` at 84, a margin of 2.0. The user was asked and chose `tracer-bullet`, which overrules that ranking.
  To keep the Pick equal to the matrix, one score was changed after the ranking: `steel-thread` `first_output_real`, 4 to 3,
  on the disagreement among its sources about how finished it must be. That is a judgment made to fit the choice, not a new
  finding, and the margin is still 2.0 (86 against 84), so the race stays close. Reverse it by restoring the 4.
- Whether the two seams in the spike (DuckDB over Spark-written Iceberg; `dbt-duckdb` to PostgreSQL) work. The spec marks both "not tried".
- The vehicle key: which of `operator_id` and `oper` is the key. The spec says to read HSL's definitions first.
- The spec had no sequencing line grouping the phases into a live release and a historical release. After the user confirmed this document, section 10 of the spec was edited to add them (Phase 4 split into 4a and 4b, 10.1 reordered). The planner console screens of section 2.1 were in no phase before that edit; they are now Phase 4b.
- Release 1 leaves out Spark (2 GB), MinIO, the catalog, Airflow and the marts database. Arithmetic from section 5's
  estimates, not a measurement, and it ignores the Kubernetes control plane: Kafka 1 GB, registry 0.4, `live-processor` 1,
  three small services 0.8, Prometheus and Grafana 0.5, about 3.7 GB of 8.
DATA_Mh2NbSXM_END
DATA_kQUEKV4D_START
## Known Constraints
- "i want k8s become it's going to help us manage all the services"
- "first focusing on 1 path (let's say live path), and later bolting over historical path"
- The spec's own scope: one person, one host of about 8 GB (section 9), and exact `name==version` pins for Python dependencies (repository rule).
DATA_kQUEKV4D_END
