# Requirements: HSL transit event platform

**Defined:** 2026-11-24
**Core Value (narrowed by the user, 2026-11-27):** A visitor opens one page and sees live HSL vehicles on a map, the page says so when the data is stale, and a user can move a time cursor back and forth, up to the current state, to see where vehicles were.

## How this file was made

No document in the ingest set is a PRD (28 documents: 21 ADR, 4 SPEC, 3 DOC), so `intel/requirements.md` is empty. These requirements were derived by the roadmapper from the acceptance tests, obligations and verification rules in `intel/constraints.md`, the architecture and prototype content in `intel/context.md`, and the consequences in `intel/decisions.md`. The IDs are new. Every requirement ends in a `Src:` line naming the intel entry it comes from. A requirement that traces to nothing in the intel was not written.

Figures are the source's own. Where the source labels a value an assumption, a single sample or unmeasured, the requirement says so and marks the item `OPEN`. Nothing marked `OPEN` is settled here.

Where the prototype text in the intel still names an earlier object store or leaves the vehicle key open, the locked decisions govern: the object store and Iceberg catalog are SeaweedFS (ADR-tech-0005) and the Vehicle key is the topic's `operator_id` plus `vehicle_number` (ADR-domain-0001).

### Source key

| Key | Intel entry |
|-----|-------------|
| `ADR-tech-NNNN`, `ADR-domain-NNNN` | decisions.md entry of that id |
| `HLA-Live` | constraints.md "HLA: Flow Spine, Live path (Release 1)" |
| `HLA-Hist` | constraints.md "HLA: Flow Spine, Historical path (Release 2), scheduled jobs and capability surfaces" |
| `HLA-Bound` | constraints.md "HLA: Boundaries, the three boundary-spanning contracts" |
| `HLA-Ident` | constraints.md "HLA: Identity rules" |
| `HLA-State` | constraints.md "HLA: State and Movement" |
| `HLA-Trust` | constraints.md "HLA: Trust and Secrets" |
| `HLA-Fail` | constraints.md "HLA: Concurrency and Failure" |
| `HLA-Correct` | constraints.md "HLA: Correctness" |
| `HLA-Obs` | constraints.md "HLA: Observability and Interaction" |
| `HLA-Budget` | constraints.md "HLA: Compliance and Budget" |
| `HLA-Dev` | constraints.md "HLA: Dev-process (Verification, Change over time, Delivery)" |
| `HLA-5C` | constraints.md "HLA: 5C catch-all (frozen Vehicle report)" |
| `PROTO-Doors` | constraints.md "Prototype: one-way doors" |
| `PROTO-Thin` | constraints.md "Prototype: thin path" |
| `PROTO-Accept` | constraints.md "Prototype: acceptance tests" |
| `CTX-1` | context.md Topic 1, domain language (CONTEXT.md) |
| `CTX-2` | context.md Topic 2, conventions: versions and pins, event log and schemas, lanes and public surface |
| `CTX-3` | context.md Topic 3, conventions: accessibility, testing traceability, test rigor |
| `CTX-4` | context.md Topic 4, conventions: totality (Java, Python) and prerequisites |
| `CTX-5` | context.md Topic 5, two-way defaults (docs/stack/DEFAULTS.md, ids C-024 to C-039) |
| `CTX-6` | context.md Topic 6, architecture scope notes: deferred, known constraints, out of scope |
| `CTX-7` | context.md Topic 7, open questions and provenance |
| `CTX-8` | context.md Topic 8, prototype recommendation, outcome, deferrals |
| `CTX-9` | context.md Topic 9, prototype open questions and known constraints |
| `CONFLICTS` | INGEST-CONFLICTS.md (entry named in the line) |
| `docs/stack/SPIKES.md` | the repository file /home/andre/dev/transit-feed-platform/SPIKES.md. It is NOT in the ingest set. It was read only to fix what each spike id means and what its pass observation is. |

### Release structure

- **One milestone (v1.0): phases 1 to 7** (re-planned 2026-12-03). Feed emulator, refinement processor, live map hardening, history capture, history in the UI, then measurement and acceptance (ACC-02). The earlier split into Release 1 and a gated Release 2 was dropped on 2026-11-27.

### Descoped (2026-11-27)

The user narrowed the project to a live map and a history of positions queryable from the console. The requirements below keep their text so they can return, but they map to no phase (Traceability: Descoped). The ADRs that name the live processor, the marts, PostgreSQL, Airflow and the Trip table (for example ADR-tech-0003, 0006, 0007, 0008, 0014) were not edited; they describe work that is not scheduled.

- **Live processor:** LIVE-01 to LIVE-06, PLAT-08, VER-07, VER-08, SERVE-04, SERVE-05
- **Trip matching and the Timetable:** REF-01 to REF-03, MART-01
- **Health and metrics:** OBS-01, OBS-02, CONTRACT-02. Reopen trigger: OBS-01's outcome counters (Rejected, Duplicates, Late) exist only with the live processor, so they return with it; OBS-02's Prometheus and Grafana stack is taken up by OBS-04 and OBS-06 in phase 01.1, and its secondary consumer-lag figure returns with the live processor.
- **Drills and Replay:** DRILL-01 to DRILL-03, REPLAY-01, REPLAY-02
- **Marts, scheduler, planner screens:** MART-02 to MART-05, SCHED-01, PLAN-03, PLAN-04

Deduplication stays, in `refinement-processor` only (CLEAN-01, re-planned 2026-12-03), for the live path and the history cursor alike.

### Feed emulator and refinement (2026-12-03)

- [x] **EMU-01**: A script stands in for HSL's MQTT producer and publishes scenarios given as data (events, repeats, order, timing) through a modular, data-standardized API designed with the `data-modeling` skill. Only the external producer is replaced; every platform service runs for real.
  *Src: user decision 2026-12-03.*
- [x] **EMU-02**: A test overlay on the k3d cluster adds a Mosquitto broker; `hfp-feed-ingest` has a boolean test-environment setting, off by default, that makes it connect to that broker and is logged at startup.
  *Src: user decision 2026-12-03.*
- [x] **VER-11**: Integration tests of the end result are driven from the frontend (Playwright) against the whole running stack; duplicate tests assert today's behaviour until Phase 3 changes it.
  *Src: user decision 2026-12-03.*
- [x] **VER-12**: Each service's integration tests live inside the service.
  *Src: user decision 2026-12-03.*
- [x] **VER-13**: The thin-path suite (`tests/e2e`), its gate mode and CI workflow are removed once its cases have new homes. This retires ACC-01's test.
  *Src: user decision 2026-12-03.*
- [x] **SPIKE-06**: PySpark's memory and latency on the host are measured before `refinement-processor` is written.
  *Src: user decision 2026-12-03 (approved re-plan).*
- [x] **CLEAN-01**: `refinement-processor` reads the event log, removes Duplicates and impossible jumps, and writes the Clean event log with `rule_version`.
  *Src: docs/diagrams/system/position-flow.dfd.md.*
- [x] **CLEAN-02**: `console-server` consumes the Clean event log.
  *Src: docs/diagrams/system/position-flow.dfd.md.*
- [x] **CLEAN-03**: The business logic for events moves from the browser into `refinement-processor`. Proposed to move: ignoring older reports, same-time replacement, stale-repeat suppression, jump breaking, the cap on future event times. View rules stay. OPEN: the final list is settled when Phase 3 is discussed.
  *Src: user decision 2026-12-03.*

## Requirements (v1.0)

### Platform and delivery (PLAT)

- [x] **PLAT-01**: One command creates the local k3d cluster (Traefik and metrics-server disabled) and deploys the platform's workloads from manifests in the repository; the browser reaches `console-server` through a mapped port (ingress is deferred). Each later phase adds its workloads to the same command. (Amended 2026-12-09, user's answer of 2026-12-08 at the plan 04.1-01 checkpoint: the one command, `fish scripts/cluster/cluster.fish deploy`, now deploys to the nonprod k3d cluster on netcup-hsl, and the browser reaches `console-server` through the SSH tunnel at `127.0.0.1:18473`; ADR-tech-0012.)
  *Src: ADR-tech-0012; HLA-Dev (Delivery); PROTO-Accept; CTX-6 Known Constraints (the whole platform runs as Kubernetes workloads, user-imposed).*
- [x] **PLAT-02**: Kafka 4.3.2 (KRaft) is deployed by the Strimzi operator 1.3.1 as one `KafkaNodePool` with the controller and broker roles and replication factor 1 everywhere, including internal topics. The cluster, Kafka version and Strimzi version are pinned together before the first topic exists (Strimzi 1.3.1 supports Kafka only up to 4.3.2; Kafka 4.3.0 is never used); the `version` field of the Strimzi `Kafka` resource is the enforcement.
  *Src: ADR-tech-0001; ADR-tech-0013; CTX-2 (Versions and pins); CTX-4 (Prerequisites).*
- [x] **PLAT-03**: The Confluent Schema Registry (community, self-managed) runs as a workload.
  *Src: ADR-tech-0002.*
- [x] **PLAT-04**: Every container base image is pinned by digest, each service has one Dockerfile, and a CI check fails on any image reference without `@sha256:`. Checks are GitHub Actions workflow files; the first gate may run locally because no remote exists yet.
  *Src: CTX-2 (Versions and pins); CTX-5 (C-035, C-039); HLA-Dev (Delivery).*
- [x] **PLAT-05**: Every Python dependency is pinned exactly as `name==version` and `uv lock --check` runs in CI; the JVM build uses Gradle, with dependencies pinned as the architecture's Delivery rule says (exact versions for the ingest code, lockfiles for the rest).
  *Src: CTX-2 (Versions and pins); CTX-5 (C-037); HLA-Dev (Delivery).*
- [x] **PLAT-06**: `kafka-clients` resolves to 4.3.2 in `console-server` and `live-processor` (a Gradle dependency constraint overrides Spring Boot's dependency management in `console-server`), enforced by a CI task that fails on any other version. OPEN: the convention also names `hfp-feed-ingest`, which is a Python service; a Gradle task cannot cover it, and its client library is decided by SPIKE-01.
  *Src: CTX-2 (Versions and pins); ADR-tech-0003; ADR-tech-0009; CONFLICTS (INFO, Kafka 4.3.2 pin lists a Python service).*
- [x] **PLAT-07**: Every workload declares resource requests and limits and readiness and liveness probes, takes its configuration from outside the image, and keeps state on a volume where the state must survive.
  *Src: HLA-Dev (Delivery).*
- [ ] **PLAT-08**: A rolling update of `live-processor` loses no processor state or progress.
  *Src: PROTO-Accept; HLA-Dev (Delivery).*
- [x] **PLAT-09**: Secrets live in Kubernetes Secret objects (mounted as files or environment variables), never in images or in the repository; the Feed and the OpenFreeMap tiles need no key. Enforcement is "none" in the source: secret scanning is chosen in a later engineering-hygiene step outside this roadmap.
  *Src: HLA-Trust (Secrets); CTX-2 (Lanes and public surface); CTX-5 (C-034).*

### Event log and schemas (EVT)

- [x] **EVT-01**: Topic names (`hfp.*`, `gtfs.*`, `drill.*`) and registry subject names, including the separate Drill subject, are fixed on the first path and recorded in the repository (one-way doors). Names given in the intel: topics `hfp.vehicle-position.v1` and `hfp.dlq.v1`; subjects `hfp.vehicle-position.v1-value` and `drill.hfp.vehicle-position.v1-value`. OPEN: the intel gives no names for the StopEvent topic, the `gtfs.*` topics or the `drill.*` topics.
  *Src: PROTO-Doors; ADR-tech-0002; CTX-2 (Event log and schemas); CTX-4 (Prerequisites).*
- [x] **EVT-02**: The record key of every `hfp.*` topic is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper` (the payload's `oper` is the Journey's Operating contractor). A producer test in `hfp-feed-ingest` uses HSL's documentation example `0055/01216` against a payload with a different `oper`.
  *Src: ADR-domain-0001; ADR-tech-0001; CTX-2 (Event log and schemas).*
- [x] **EVT-03**: The partition count of `hfp.vehicle-position.v1` is chosen from the SPIKE-02 result and fixed on the first path. Kafka cannot reduce partitions, and the source says adding them changes where a key lands (labelled general knowledge, not checked).
  *Src: PROTO-Doors; CTX-4 (Prerequisites).*
- [x] **EVT-04**: The Avro schemas `VehiclePosition` and `StopEvent` are generated for both Java and Python from one source file; a CI step regenerates both and fails on a diff.
  *Src: CTX-2 (Event log and schemas); PROTO-Doors; ADR-tech-0002.*
- [x] **EVT-05**: Schema compatibility is set explicitly per subject, and a CI step calls the registry's compatibility endpoint for `hfp.vehicle-position.v1-value` and `drill.hfp.vehicle-position.v1-value` before a schema change merges. OPEN: the compatibility mode value is not stated in the intel.
  *Src: ADR-tech-0002; CTX-2 (Event log and schemas); PROTO-Doors.*
- [x] **EVT-06**: Event-log retention is set in days from the free disk measured in SPIKE-02. The 7-day figure is an assumption (about 147 GB against an assumed 256 GB disk). When disk is exhausted the event log's retention drops first, because history and summaries are rebuildable; that order is untested.
  *Src: HLA-State; HLA-Budget; CTX-7 (Open Questions, item 2).*

### Ingest (ING)

- [x] **ING-01**: `hfp-feed-ingest` subscribes to HSL's public MQTT feed (no account), parses each Position report payload over its whole shape, and writes it as Avro through the registry to `hfp.vehicle-position.v1`. It is the only stage that talks to the open internet for the Feed.
  *Src: PROTO-Thin; HLA-Live (stages 1 and 3); HLA-Bound.*
- [x] **ING-02**: `vp`, `arr`, `ars` and `dep` events enter the event log (D-01): `vp` on `hfp.vehicle-position.v1`, `arr`, `ars` and `dep` on `hfp.stop-event.v1`. The ingest subscribes only to those four (D-02). The other 14 of the Feed's 18 event types are not subscribed and, if one arrives, are Ignored, counted, and never sent to `hfp.dlq.v1`; a message of the mode `ubus` or `robot` is Ignored the same way (user decision 2026-12-07). A test publishes one message of each of the 18 types.
  *Src: ADR-domain-0005, which supersedes ADR-domain-0002 in its event set; Phase 4 D-01, D-02; CTX-2 (Event log and schemas).*
- [x] **ING-03**: `hfp-feed-ingest` normalizes once, on the way in: Delay positive-is-late (the sign of `dl` flipped), Direction 0 or 1 (`dir` minus 1), instants in UTC, and the topic's descriptors and the payload merged into one record carrying the Vehicle identity. No later stage converts again. Unit tests on `normalize` use `dl` values `-57`, `0` and `84` and Direction values `"1"` and `"2"`.
  *Src: ADR-domain-0003; HLA-Live (stage 2); CTX-2 (Event log and schemas).*
- [x] **ING-04**: A message that was expected to work and is broken is Rejected: sent to `hfp.dlq.v1` with its reason (invalid topic, payload too large, JSON decode error, missing wrapper, invalid payload; D-03) and counted in `rejected_total`. A Delay beyond the bound is not a failure: the report is Accepted with its Delay unknown (user decision 2026-12-08, which removes the sixth reason of D-03). The Flagged half, keeping a message with missing or out-of-region coordinates and marking it with the reason, is deferred (D-04). OPEN: the delay bound of 7,200 s is an assumption to be tuned from one measured day, and the intel gives no region bounds.
  *Src: Phase 4 D-03, D-04; CTX-2 (Event log and schemas); CTX-4 (Totality: Python); CTX-1 (Rejected, Flagged); CTX-3 (Test rigor, boundary values); CTX-7 (Open Questions, item 6).*

### Reference data (REF)

- [ ] **REF-01**: The Timetable load reads the HSL GTFS zip and publishes Routes, Stops and a Trip table resolved per Operating day to compacted topics. Only the Operating days in play (today and tomorrow) are published, never the full 444,330-trip set. Only the Timetable load talks to HSL for the Timetable.
  *Src: ADR-tech-0014; HLA-Live (stage 4); HLA-Bound.*
- [ ] **REF-02**: The Timetable refresh runs daily (daily is an assumption in the source); a failed refresh leaves the previous reference data in use and says so. OPEN: Airflow is Release 2, and the intel names no scheduling mechanism for the Release 1 refresh (ADR-tech-0008 names Kubernetes CronJobs only as an alternative scheduler).
  *Src: HLA-Live (stage 4); HLA-Hist (scheduled jobs); HLA-Fail (Failure); ADR-tech-0008; CTX-8 (Deferred); CTX-7 (Provenance).*
- [ ] **REF-03**: match-trip links each Journey to one Trip, looked up from route, Direction, start time and Operating day (the Feed's Helsinki-local `oday` and `start` are converted once; a 00:30 departure belongs to the previous Operating day). A missing Trip is Flagged "unmatched trip", more than one is Flagged "ambiguous trip", and a Trip is never guessed. Flagged Journeys stay on the live map but are left out of route-level metrics and Completeness. OPEN: whether `trips2.txt` or `trips.txt` defines the canonical Timetable trips was not checked.
  *Src: ADR-tech-0014; ADR-domain-0003; HLA-Live (stage 5); HLA-Fail; CTX-1 (Flagged, Operating day); CTX-7 (Open Questions, item 9).*

### Live processor (LIVE)

- [ ] **LIVE-01**: clean: a Duplicate (same Vehicle and Event time) is dropped and counted; a Late message (older than the grace window, measured against the newest Event time of the whole Feed, not of the same Vehicle) is set aside and counted; a repeat of an event that has left the window is Late, not a Duplicate; dedup memory holds only events inside the window.
  *Src: CTX-1 (Duplicate, Late); HLA-Live (stage 6).*
- [ ] **LIVE-02**: The grace period, dedup window and watermark are configuration, set from the SPIKE-03 measurement. OPEN: the grace period is "about 60 s and unmeasured" and the 10-minute watermark is an assumption.
  *Src: CTX-4 (Prerequisites); CTX-7 (Open Questions, item 6).*
- [ ] **LIVE-03**: Every message is counted exactly once: `received == accepted + duplicates + late` holds, and `rejected_total`, `duplicates_total` and `late_total` are exposed as counters. OPEN: the convention's outcome list has no entry for an accepted, unflagged message; an `accepted` counter is used here.
  *Src: CTX-2 (Event log and schemas); CONFLICTS (INFO, wording gap in the outcome list).*
- [ ] **LIVE-04**: aggregate: Delay distribution per Route and Direction per 5-minute window by Event time (the 5-minute window is an assumption). Unknown Delay is left out and counted, never zero; metro (no Delay) is excluded from Delay views but counted in Completeness; Flagged Journeys are excluded from route metrics.
  *Src: HLA-Live (stage 7); HLA-Correct; CTX-1 (Delay, Flagged, Completeness); CTX-7 (Provenance).*
- [ ] **LIVE-05**: publish-live: aggregates and the latest Position reports are published to a live-results topic that `console-server` consumes. Live results never go processor-to-server directly.
  *Src: HLA-Live (stage 8); HLA-State (Movement).*
- [ ] **LIVE-06**: A processor crash or restart resumes from its last progress without double-counting, and a restart test per stateful processor shows that stop and restart adds no duplicate rows.
  *Src: HLA-Fail; HLA-Dev (Verification).*

### Console server and client (SERVE)

- [x] **SERVE-01**: `console-server` (Spring Boot 4.2.0, MVC with `SseEmitter` on virtual threads) is the only service browsers call and the only path to the data; no browser reaches the event log, the stores or other internals. In the first path it consumes `hfp.vehicle-position.v1` and pushes to the browser over server-sent events.
  *Src: PROTO-Thin; ADR-tech-0009; HLA-Bound; HLA-Trust.*
- [x] **SERVE-02**: `console-client` (React, `react-map-gl` 8.1.3, MapLibre, deck.gl) shows live vehicles on a map from the server-sent events.
  *Src: PROTO-Thin; PROTO-Accept; ADR-tech-0010.*
- [x] **SERVE-03**: The basemap comes from the OpenFreeMap public instance (the style URL is a build-time setting in `project.toml`, amended 2026-12-02), and the attribution text "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" is visible on the map.
  *Src: ADR-tech-0011; CTX-3 (Accessibility).*
- [ ] **SERVE-04**: `console-server` consumes live results and pipeline measurements (not the raw topic) and pushes them to browsers. Sends use a bounded pool, heartbeats and a drop policy for slow clients, and sends to one emitter are serialised. OPEN: ADR-tech-0009's unwind trigger (browser connections above a few thousand, or slow clients stalling sends in the capacity spike) would move the push path to WebFlux.
  *Src: HLA-Live (stage 9); ADR-tech-0009; HLA-State (Movement).*
- [ ] **SERVE-05**: Vehicles are coloured by Delay, colour is never the only carrier of Delay, and the same vehicles are also presented as a text table.
  *Src: HLA-Live (stage 9); ADR-tech-0010; CTX-3 (Accessibility); HLA-Obs (Interaction).*
- [x] **SERVE-06**: The page shows a "last data N s ago" label.
  *Src: HLA-Live (stage 9).*
- [x] **SERVE-07**: The Staleness banner goes up after 10 s without any accepted message, measured by Ingest time, and Staleness is shown as text. The 10 s is an assumption equal to the consumer-lag target.
  *Src: CTX-1 (Staleness); HLA-Fail (Failure); CTX-3 (Accessibility).*
- [x] **SERVE-08**: A Vehicle leaves the map 30 s after its last accepted report, measured by Ingest time, so a Vehicle repeating a frozen report ages out instead of showing as live. The 30 s is an assumption (about 3 times the longest gap in one sample) to be tuned from a measured day. The view receives only reports the cleaner accepted.
  *Src: HLA-5C; CTX-1 (Vehicle age).*
- [x] **SERVE-09**: Every control is keyboard operable with a visible focus, and where the map uses 3D it degrades when the graphics context is unavailable. The user's own keyboard pass passed on 2026-12-10. OPEN: ADR-tech-0010 records WCAG 2.2 AA conformance as "partial, not verified".
  *Src: CTX-3 (Accessibility); HLA-Obs (Interaction); ADR-tech-0010.*
- [x] **SERVE-10**: The map is tilted (pitch 45) over 3D buildings drawn by deck.gl from OpenFreeMap's own vector tiles from zoom 14 (the opening view is zoom 13, so none show there; user decision 2026-11-30, fb110cf, a performance change; keeping them at every zoom is the pending todo 2026-11-30-keep-the-3d-buildings-visible-at-every-zoom); each vehicle leaves a fading trail of its last 180 s of reported positions, drawn by deck.gl's `TripsLayer` as in https://deck.gl/examples/trips-layer, coloured by mode; no marker is drawn at the head of a trail, with one exception (Phase 4 D-06): a Vehicle halted at a passenger Stop carries a small ring in its Mode colour, shown only while it is halted; the map runs 3 s behind the newest report, so a vehicle moves between two reported positions and no position is guessed. The trails are built in the browser, from the backlog frame the stream sends first on connect (the last 180 s, so a trail is visible at load) and then from the pushed messages.
  *Src: user decisions 2026-11-28 and 2026-11-29 (the copy of the deck.gl trips example); ADR-tech-0010 as amended 2026-11-29 (DeckGL root, non-interleaved base map, deck.gl-drawn buildings); ADR-tech-0011 as amended 2026-11-29 (the dark style and the buildings drawn from OpenFreeMap's tiles).*

- [x] **SERVE-11**: The page shows an average latency meter. Latency is when an event was displayed on the frontend minus when it occurred in reality (Event time). It includes the map's 3 s playback delay, and the page states the 3 s next to the value (D-11). The average is over the last 60 s (D-12). The browser corrects its clock against the server's. OBS-07's browser readout already measures arrival-to-draw.
  *Src: user decision 2026-12-07; Phase 4 D-10 to D-12.*

- [x] **SERVE-12**: The page shows an average delay from when the platform received an event from the source (`ingest_time`, which every pushed vehicle-position event already carries) to when it was displayed, calculated in the browser. It is a second value beside SERVE-11's (D-10), includes the 3 s playback delay, which the page states (D-11), and averages the last 60 s (D-12). The browser corrects its clock against the server's, since the subtraction spans two clocks.
  *Src: user decision 2026-12-07; Phase 4 D-10 to D-12.*

### Contracts (CONTRACT)

- [x] **CONTRACT-01**: JSON Schema files for the push-stream messages exist in the repository before the browser and `console-server` are built independently of each other.
  *Src: CTX-4 (Prerequisites); ADR-tech-0017; HLA-Bound (contract 2).*
- [ ] **CONTRACT-02**: An OpenAPI document for the REST surface, including the request and response shapes of the Drill commands, exists before the health panel's REST reads and the drill controls are built. OPEN: the intel lists no Release 1 REST endpoint other than the Drill commands.
  *Src: CTX-4 (Prerequisites); ADR-tech-0017; HLA-Bound (contract 2).*

### Observability (OBS)

- [ ] **OBS-01**: The health panel shows throughput, consumer lag, Rejected count, Duplicates and the other outcome counters, Staleness, and the schema versions in use.
  *Src: HLA-Obs; PROTO-Accept.*
- [ ] **OBS-02**: Metrics are exposed with Micrometer, scraped by Prometheus and charted in Grafana, and the SLI is a ratio query over counters. Candidate SLI: Position reports reaching the browser within 5 s of Ingest time divided by Position reports ingested, at least 95% over a rolling 1-hour window; secondary: consumer lag under 10 s in steady state. All of these figures are assumptions (CTX-7 Open Questions, item 4).
  *Src: HLA-Obs; CTX-5 (C-032); PROTO-Thin; CTX-7.*
- [x] **OBS-03**: For each stage a Position report passes (ingest receipt, after the Kafka produce, console-server receipt, browser draw), the platform reports how old the report is on reaching it, measured from its Event time. The ingest path stays at its measured cost of about 0.40 to 0.47 ms a report: the figure is sampled or aggregated once a second, and the cost is measured before and after.
  Narrowed 2026-12-01 (D-06, D-07): the browser's draw stage is on the `?debug=1` overlay and in the console but not in the stored record, because the browser sends nothing to the server, so the stored record holds three stages; the ingest's cost per report is one indicative run before and one after, not a spread check.
  *Src: user decision 2026-11-30 (observability floor); HLA-Obs; PERFORMANCE.md PQ-12; debug session pq-12-report-arrival-lag.*
- [x] **OBS-04**: The SLI of OBS-02 is computed from OBS-03's readings: Position reports reaching the browser within 5 s of Ingest time divided by Position reports ingested, at least 95% over a rolling 1-hour window. The figures stay assumptions (CTX-7 Open Questions, item 4).
  Narrowed 2026-12-01 (orchestrator resolution 2): "reaching the browser" is recorded as arrival at console-server within 5 s of Ingest time, because the SSE hop and the client's batching are not in the stored record.
  *Src: HLA-Obs; CTX-5 (C-032); CTX-7.*
- [x] **OBS-05**: The ingest pod's saturation is reported: its CPU use and CFS throttling against its limit, and the backlog its MQTT client holds, so a pod falling behind the arrival rate shows before Staleness does.
  Narrowed 2026-12-01 (D-09): the MQTT socket backlog is not read; the ingest-receipt Stage age and Staleness stand in for it.
  *Src: user decision 2026-11-30; debug session pq-12-report-arrival-lag (Resolution).*
- [x] **OBS-06**: Metrics and logs are kept outside Kafka, and the readings of the period before a Kafka or pod restart are readable after it. The retention window and its disk budget are named in the stack documents. The memory draw of the stack is measured on the host; the C-032 stack (Micrometer, Prometheus, Grafana) runs only if it fits the host budget, and otherwise the file-and-`duckdb` fallback is used and the choice is recorded.
  *Src: user decision 2026-11-30; HLA-Budget; CTX-5 (C-032, C-033); SEED-261130-5em (Kafka dumps its messages on restart in the local overlay).*
- [x] **OBS-07**: The map reports, from the browser, its frame time and the delay between a Position report arriving and being drawn, so a smoothness problem on the developer's own GPU gives numbers without a screen recording.
  *Src: user decision 2026-11-30; PERFORMANCE.md PQ-3.*

### Drill lane (DRILL)

- [ ] **DRILL-01**: The console can inject each of six faults into the Drill lane: compatible schema change, breaking schema change, bad message, duplicate burst, consumer crash, replay. Each returns a visible result in the health panel; a compatible change is accepted and a breaking one is rejected by the registry. The intel's HLA entry lists the Drill surface under the Release 2 heading, but the Release 1 acceptance test requires drills 1 to 6, so it is Release 1 here.
  *Src: HLA-Hist (Drill surface); PROTO-Accept; CTX-8 (Outcome); HLA-Dev (Change over time).*
- [ ] **DRILL-02**: Drills write only to `drill.*` topics and the Drill subject and run only in `drill-processor`. After every Drill a check compares the Live lane's counters and output topics with their values before the Drill and finds them unchanged; an integration test per Drill records both sets and compares them.
  *Src: ADR-domain-0004; CTX-2 (Lanes and public surface); HLA-Trust; HLA-Fail (Failure).*
- [ ] **DRILL-03**: Every state-changing endpoint of `console-server`, including the Drill endpoints, passes through the Bucket4j 8.21.0 filter, keyed by the client address from the proxy's forwarded header, with a global ceiling on injected faults per minute. Tests: requests above the limit get HTTP 429, and the filter is registered on every `POST` route. OPEN: the limit values are not given; the ADR names the Drill endpoints while the convention says every state-changing endpoint, and no source lists a state-changing endpoint that is not a Drill.
  *Src: ADR-tech-0016; CTX-2 (Lanes and public surface); HLA-Trust; CONFLICTS (INFO, rate-limit scope).*

### Replay (REPLAY)

- [ ] **REPLAY-01**: A Replay recomputes a past period from the event log with identical results, and can be called by a Drill, by a bug-fix rerun and by CI. It is limited to the log's retention. OPEN: the intel does not say where the "fixed hour" fixture comes from.
  *Src: HLA-Hist (Replay surface); CTX-1 (Replay); HLA-State.*
- [ ] **REPLAY-02**: A Replay of a fixed hour run twice gives identical output in CI: a plain test that reruns the period and diffs the output topic.
  *Src: PROTO-Accept; CTX-5 (C-031); HLA-Correct; HLA-Dev (Verification).*

### Verification (VER)

- [x] **VER-01**: Java rules for `console-server` from its first commit and `live-processor` once it exists: NullAway treats every package under `dev.transitfeed` as null-marked through `NullAway:AnnotatedPackages` in `build.gradle.kts`, and runs at `ERROR` through ErrorProne with `FutureReturnValueIgnored` on, foreign data (Avro `GenericRecord`, JSON) is converted in `VehiclePositionMapper` (an ArchUnit test fails on `GenericRecord` elsewhere), no `catch` binds `Exception` or `Throwable` (Checkstyle `IllegalCatch`), closed sets are sealed and matched without `default`, and every `@RequestParam` carries a `jakarta.validation` constraint (ArchUnit).
  *Src: CTX-4 (Totality: Java); ADR-tech-0003 (ABSENCE).*
- [x] **VER-02**: Python rules for `hfp-feed-ingest` (and later `refinement-processor` and `marts-processor`): absence is `None` tested with `is None`, never truthiness (a `delay_seconds` of `0` is valid); `mypy --strict`, ruff `RUF013`, `BLE001`, `S110`, `RUF006`; closed sets are `StrEnum`s ending in `assert_never`; each payload is parsed by a `pydantic` model in a `parsing` package under `mypy --disallow-any-expr`.
  *Src: CTX-4 (Totality: Python); ADR-tech-0004 (ABSENCE).*
- [ ] **VER-03**: Dropped 2026-12-02 by the user's decision: no module-to-test-tier list and no check for one.
  *Src: CTX-3 (Testing: traceability).*
- [x] **VER-04**: Tests assert only against each layer's observable surface (records on `hfp.vehicle-position.v1` and `hfp.dlq.v1`, the counters `rejected_total`, `duplicates_total`, `late_total`, HTTP responses of `console-server`, rendered DOM), name the specific outcome, counter value or field the spec promises, and take every expected value from the HSL documentation or the specs, never from running the code.
  *Src: CTX-3 (Test rigor).*
- [x] **VER-05**: Each layer carries about three negative or boundary tests for every positive one, counted against the clean stage's outcomes and the Trip-match outcomes, and boundary values are tested at the bound and one past: `delaySeconds` at 7,200 and 7,201, an event exactly `GRACE` behind the watermark and one more behind, null `lat` and `long`, empty and truncated payloads.
  *Src: CTX-3 (Test rigor).*
- [x] **VER-06**: Every test passes alone and in randomized order (`MethodOrderer.Random` for JUnit, `pytest-randomly` for Python), with the clock injected as event time and no live network.
  *Src: CTX-3 (Test rigor).*
- [ ] **VER-07**: Stream logic has topology-level tests with no broker, using Kafka Streams' own test driver.
  *Src: HLA-Dev (Verification); CTX-5 (C-025).*
- [ ] **VER-08**: The Java stream logic is mutation-tested with PIT and the Python ingest logic with `mutmut`, as scheduled CI jobs; the dedup, grace-period and delay-bound conditions each have a test that fails when the condition is inverted or the check deleted.
  *Src: CTX-3 (Test rigor).*
- [x] **VER-09**: Each boundary contract that exists is tested against the real thing on its other side, not a mock. Browser and `console-server`: one test against the real server in the nonprod cluster, which `gate.fish --browser`, run by hand and not in CI (reworded 2026-12-07; "local cluster" became "nonprod cluster" 2026-12-09, ADR-tech-0012), names and fails if it is skipped. The event schemas: the services that write and read the topics test them in their own integration tests against a real Kafka and Schema Registry, run by `gate.fish --full`. Release 1 has these two boundaries. The third arrives with PLAN-05: the history read path, `console-server` against the real history reader and store, tested by `test_history_boundary_integration.py` in the processor's integration tests, run by `gate.fish --full` (reworded 2026-12-25; was "summary tables and `console-server`"). Reworded 2026-12-10 (EP-16; was one test against the cluster for each boundary, both named by `gate.fish --browser`), on the user's decision: "testing internals of a system from e2e test is a bad practice, we should remove these tests from e2e / internals should be tested by a service".
  *Src: CTX-3 (Testing: traceability); ADR-tech-0017; HLA-Bound.*
- [x] **VER-10**: Accessibility is checked by `gate.fish --browser`, run by hand and not in CI (reworded 2026-12-07), with axe through Playwright against the nonprod cluster ("local cluster" became "nonprod cluster" 2026-12-09, ADR-tech-0012), a manual keyboard pass runs before a release, and a Playwright assertion checks the attribution element.
  *Src: CTX-3 (Accessibility); CTX-5 (C-028, C-038).*

### Spikes and measurement (SPIKE, TUNE)

- [x] **SPIKE-01**: Before `hfp-feed-ingest` is written, spike C-015 runs the ingest libraries against the live feed, and its result names the client libraries the service uses (and the replacement if a candidate fails). Pass observation from docs/stack/SPIKES.md (outside the ingest set): `paho-mqtt` 2.x and `confluent-kafka` behave as recalled, with no message loss over a 10-minute run at the measured rate.
  *Src: CTX-4 (Prerequisites); docs/stack/SPIKES.md.*
- [x] **SPIKE-02**: Before the partition count is fixed, spike C-019 replays one recorded hour into candidate partition counts. Pass observation from docs/stack/SPIKES.md: the smallest count that keeps consumer lag under 10 s at 1.5 times the measured average (810 messages/s), and the retention in days that fits the free disk, after the daytime rate is re-measured at 08:00 Helsinki time. The intel's CONVENTIONS calls this "the capacity spike (C-019)"; docs/stack/SPIKES.md titles C-019 "partition count and retention of the event log" and gives the capacity benchmark the id C-022 (SPIKE-04).
  *Src: CTX-4 (Prerequisites); PROTO-Doors; CTX-7 (Open Questions, items 1 and 2); docs/stack/SPIKES.md.*
- [ ] **SPIKE-03**: Spike C-020 records one full day of Event time against Ingest time. Pass observation from docs/stack/SPIKES.md: the lateness percentiles and the grace period that leaves under 0.1% of events Late. Moved to phase 7 (user, 2026-12-12): no grace period or watermark is read by anything, and the data can be queried from the history. The same day's data re-counts Duplicates on the topic's `operator_id` plus `vehicle_number` (the earlier counts were taken on the payload's `oper`).
  *Src: CTX-4 (Prerequisites); CTX-7 (Open Questions, items 3 and 6); docs/stack/SPIKES.md.*
- [ ] **SPIKE-04**: Spike C-022 runs a replay load generator against the platform and measures sustained lag at 1x, 5x and 10x the average rate, the memory of each process and idle cluster memory on the host. Each ADR unwind trigger that reads these numbers and still applies is evaluated: ADR-tech-0009 (slow clients stall sends) and ADR-tech-0012 (idle memory above budget). Reworded 2026-11-27: the Kafka Streams heap, RocksDB memory, rebalance time and the Trip-table trigger (ADR-tech-0003, 0014) went with the live processor. The old memory sums assumed the live processor, PostgreSQL and Airflow and are stale; they are estimates, not measurements.
  *Src: ADR-tech-0003; ADR-tech-0009; ADR-tech-0012; ADR-tech-0014; CTX-4 (Prerequisites); HLA-Budget; CTX-9; docs/stack/SPIKES.md.*
- [ ] **TUNE-01**: Each assumed parameter is re-checked against one measured day and either confirmed or changed, with its value and provenance recorded in the repository: Vehicle age limit (30 s), Staleness banner threshold (10 s), the lateness limit (180 s), delay bound (7,200 s), and the service targets (end-to-end p95 under 5 s, consumer lag under 10 s) that the previous design pass set and the user has not confirmed.
  *Src: CTX-7 (Open Questions, items 4, 5 and 6; Provenance); CTX-1 (On time).*

### Acceptance (ACC)

- [x] **ACC-01**: By the end of the thin path, before any other service is built, a cluster started with one command shows live vehicles on the map from the raw topic, and the Testcontainers end-to-end test passes. (This is the developer-facing success metric.)
  *Src: PROTO-Accept; PROTO-Thin; CTX-5 (C-026); CTX-4 (Prerequisites).*
  Met in Phase 1; its test is retired in Phase 2 (VER-13, 2026-12-03).
- [ ] **ACC-02**: By the end of phase 7, from a clean host and one command: the map shows live vehicles and a stale-data banner, and moving the time cursor back shows past positions from the history. Reworded 2026-11-27: the health panel, Drills, Replay and the `live-processor` rolling update were removed; the gate on Release 2 no longer exists.
  *Src: PROTO-Accept; CTX-6 (Deferred); CTX-8 (Deferred); user decision 2026-11-27.*

## History requirements (phases 5 and 6)

SPIKE-05 ran on 2026-12-14 and its record is `docs/spikes/SPIKE-05-iceberg-seams.md`.

### Spike (SPIKE)

- [x] **SPIKE-05**: (Amended 2026-12-03: `console-server` never reads the lake, so the DuckDB seam is no longer needed for the cursor.) Before the archive query of `refinement-processor` is written, spike C-021 checks the three Iceberg seams with the pinned versions: a write from PySpark Structured Streaming to SeaweedFS and its catalog, a read of that table with DuckDB's `iceberg` extension, and, reworded 2026-11-27, nothing further (the dbt-to-PostgreSQL leg went with the marts); it also records each process's memory on the 8 GB host. Its result decides the built-in catalog versus Lakekeeper (ADR-tech-0005) and whether DuckDB reads the Parquet timetable from the object store or the dimensions load into PostgreSQL (ADR-tech-0015). The prototype marks both seams "not tried". Result (2026-12-14, `docs/spikes/SPIKE-05-iceberg-seams.md`): the built-in catalog commits and DuckDB reads what Spark wrote, so the built-in catalog stays; the memory limits of SeaweedFS and the node were raised.
  *Src: ADR-tech-0004; ADR-tech-0005; ADR-tech-0015; CTX-4 (Prerequisites); CTX-8 (Deferred); CTX-9 (Open Questions); docs/stack/SPIKES.md.*

### History capture (HIST)

- [x] **HIST-01**: SeaweedFS serves S3 on one port and its built-in Iceberg REST catalog on another from one `weed` process, with tables in a table bucket. Fallback if the Spark commit through its catalog fails in SPIKE-05 or its memory exceeds the budget: SeaweedFS storage plus Lakekeeper, changing only the catalog. SPIKE-05 did not fail the commit, so the built-in catalog was kept (its memory rule was missed and SeaweedFS's limit raised to 768 MiB, by the user).
  *Src: ADR-tech-0005.*
- [x] **HIST-02**: write-history: `refinement-processor` (PySpark Structured Streaming 4.1.3 with the Iceberg 1.12.0 runtime) writes a raw history that keeps every position and stop event with its Kafka offset for 7 days (user, 2026-12-12). No cleaned history is stored; a range is cleaned on request. Reworded 2026-12-03.
  *Src: HLA-Hist (stage 10); ADR-tech-0004; docs/diagrams/system/position-flow.dfd.md.*
- [ ] **HIST-03**: Descoped 2026-12-12 (user): the history appends every report and reads no watermark. Was: the watermark is configuration, set from the SPIKE-03 measurement.
  *Src: HLA-Fail (Concurrency); user decision 2026-11-27.*
- [x] **HIST-04**: `pyspark==4.1.3` and `iceberg-spark-runtime-4.1_2.13:1.12.0` are pinned and move together, and a test fails when the two version strings disagree; the Python rules of VER-02 bind `refinement-processor`.
  *Src: CTX-2 (Versions and pins); ADR-tech-0004; CTX-4 (Totality: Python).*
- [x] **HIST-05**: A restart test shows that stopping and restarting `refinement-processor` adds no duplicate rows.
  *Src: HLA-Dev (Verification); HLA-Fail.*
- [x] **HIST-06**: maintain-history compacts and expires the kept history (small-file upkeep) and is rerunnable for a past date. Decided (phase 5, D-03): Airflow (SCHED-01) is descoped, so the trigger is a Kubernetes CronJob (`history-upkeep`, 02:30 UTC), rerun for a past date by `mise run nonprod:run-upkeep <YYYY-MM-DD>`; the architecture doc rejected a CronJob only because Airflow existed.
  *Src: HLA-Hist (stage 13 and scheduled jobs).*

### Summaries, marts and the schedule (MART, SCHED)

- [ ] **MART-01**: The `gtfs_refresh` job writes one folder of versioned Parquet files per Timetable feed version to the object store, and dimension models are built from the versions, not from the latest file, so facts join to the version valid at event time and old numbers stay reproducible. Fallback if DuckDB cannot read the files from the object store in SPIKE-05: load the dimensions into PostgreSQL.
  *Src: ADR-tech-0015; HLA-Dev (Change over time).*
- [ ] **MART-02**: PostgreSQL 18.7 runs as a StatefulSet with a volume, pinned by image digest (a CI grep fails on any unpinned `postgres` image reference), and a fresh full backup follows its first start. OPEN: whether the Airflow metadata database shares this server is not decided.
  *Src: ADR-tech-0007; CTX-2 (Versions and pins).*
- [ ] **MART-03**: build-summaries: dbt Core 1.x with `dbt-duckdb` 1.11.1 builds the summary tables per question (punctuality by Route, hour and weekday; headway) from the cleaned history, the Timetable versions and the On time definition, rebuilt hourly over a lookback so late events are absorbed, with identical reruns.
  *Src: HLA-Hist (stage 11); ADR-tech-0006; CTX-1 (On time); HLA-Correct.*
- [ ] **MART-04**: Summary-table tests (not null, unique key, accepted range on Delay) run in CI, the summary tables carry dbt model contracts, and a rebuild over the same input gives identical rows.
  *Src: HLA-Dev (Verification); HLA-Correct; ADR-tech-0017.*
- [ ] **MART-05**: reconcile-paths records, for the same period, whether the Live-path aggregate and the Historical-path aggregate agree or differ. OPEN: the source says "within a stated tolerance" and states none.
  *Src: HLA-Hist (stage 14); HLA-Correct.*
- [ ] **SCHED-01**: Airflow 3.4.0 with LocalExecutor runs the four scheduled jobs (timetable refresh daily, summary build hourly, history upkeep daily, path reconciliation); every DAG declares its timetable explicitly and reads `logical_date` explicitly for manual runs, and each job is rerunnable for a past logical date. The prototype's trigger for Airflow is that the first batch job exists and runs by hand. "hourly" and "daily" are assumptions in the source.
  *Src: ADR-tech-0008; HLA-Hist (scheduled jobs); CTX-8 (Deferred); CTX-7 (Provenance).*

### History in the UI (PLAN)

- [x] **PLAN-01**: `console-server` answers "where were the vehicles at time T" from the history: every query takes a moment in time as its parameter and returns the latest position per Vehicle at or before it, and Helsinki-time handling happens at this stage. Reworded 2026-12-03: `refinement-processor` reads the range from the lake, cleans it and hands it over; `console-server` never reads the lake. OPEN: the hand-off, how far back the history reaches and how playback fetches many moments are decided in phase 6. Answered 2026-12-23 by `docs/adr/tech/0023-history-read-path.md`: a history reader in `refinement-processor`'s image, its own Deployment, answers `console-server` over HTTP, and `console-server`'s buffer answers the newest moments; the history starts at the later of the first recorded report and seven days before now; there is no playback (D-01), so the cursor fetches one moment per position. OPEN (2026-12-08): playback cleans with the live rules, so it would leave out a report ingested over 180 s after its Event time, a track that was sent from a buffer but is real; whether playback applies that rule is not decided. Answered 2026-12-23: a past view applies the rule (D-02, 2026-12-17; `docs/adr/tech/0023-history-read-path.md`).
  *Src: HLA-Hist (stage 12); HLA-Bound (contract 3); user decision 2026-11-27.*
- [x] **PLAN-02**: The console has a time cursor the user can move backward and forward and return to the current state, keyboard operable. Reworded 2026-11-27: the time-range control, Route picker and map-mode switch were dropped. The controls (built in phase 06.1): a time track over the kept days that is dragged or moved by keys (arrows 10 s, Shift with an arrow 1 min, Page Up and Down 1 h, Home the start of the history, End live), six step buttons (10 s, 1 min and 1 h, back and forward), "Go to" with a day and a Helsinki time, and Back to live. There is no playback; a Route filter is not required.
  *Src: HLA-Hist (Console views); HLA-Bound (contract 2); HLA-Obs (Interaction).*
- [ ] **PLAN-03**: The Planner screens named in the prototype exist: time-range picker, heatmap, route profile, headway screen and before-and-after screen, with the text and non-colour alternatives the accessibility rules require. OPEN: the intel does not specify what each screen shows beyond the summary tables of MART-03.
  *Src: CTX-8 (Deferred); CTX-3 (Accessibility); HLA-Obs (Interaction).*
- [ ] **PLAN-04**: A cell or segment with too little data is shown as "not enough data", never coloured.
  *Src: HLA-Correct; HLA-Obs (Interaction).*
- [x] **PLAN-05**: The `refinement-processor` and `console-server` boundary has a test against the real processor and history store (reworded 2026-12-03), in the tests of one of the two services, run by `gate.fish --full`. The `gate.fish --browser` list does not name it, because the boundary is inside the system (reworded 2026-12-10, EP-16). Reworded 2026-11-27 (was a JDBC test against PostgreSQL).
  *Src: ADR-tech-0017; CTX-3 (Testing: traceability).*

## Deferred (tracked, not in the roadmap)

| Item | Trigger or condition | Src |
|------|----------------------|-----|
| Alerting and the Controller persona | Reopens if Release 1 passes and time remains | CTX-6 (Deferred) |
| Bunching and headway-based alerts | Define the term when the Release 2 headway screen starts | CTX-6 (Deferred) |
| Segment and Bottleneck map (a Release 2 planner screen) | Define the terms in CONTEXT.md when the planner console starts; prototype trigger: the first summary table is populated | CTX-6 (Deferred); CTX-1 |
| Event types other than Position report, Arrival and Departure | Needs a new ADR; each type needs its own schema | ADR-domain-0002; CTX-6 |
| Alert delivery outside the console | Nice-to-have tier, no consumer exists | CTX-6 (Deferred) |
| Cloud footprint and cloud-warehouse run | Trigger: Release 2 runs end to end locally; starting a cloud account starts a 30-day credit clock, so it runs last, with a budget alert and teardown | CTX-6; CTX-8; HLA-Dev (Delivery) |
| Masking drill | The Feed carries no personal data | CTX-6 (Deferred) |

GitOps delivery and ingress left this list: Phase 05 built nonprod's public front (`docs/adr/tech/0020-public-front-traefik.md`), and Phase 05.3 built prod's delivery with Flux and the front proxy (`docs/adr/tech/0021-front-proxy-traefik-passthrough.md`, `0022-gitops-flux-oci-releases.md`).

## Out of Scope

| Feature | Reason |
|---------|--------|
| A journey planner, a prediction model, or a replacement for HSL's own systems | CTX-6 Out of Scope |
| Recommending retimings or any model output | The console is descriptive and the Planner decides (CTX-6) |
| Personal data handling, accounts and per-user state | CTX-6; the Feed and Timetable carry no personal data (HLA-Budget) |
| Connector-framework, second-stream-engine and change-data-capture variants of the ingest and processors | CTX-6. The locked ADRs use one engine per path (Kafka Streams live, PySpark historical), so this line is read as alternatives to those; the source does not say (CONFLICTS INFO, two stream engines) |
| A true isometric camera | Stays a possible spike if the tilted 3D view does not read as intended (CTX-6) |

## Traceability

Each requirement maps to exactly one phase, or is Descoped (kept in the file, mapped to no phase). Phase names are in ROADMAP.md.

| Requirement | Phase | Status |
|-------------|-------|--------|
| PLAT-01 | Phase 1 | Complete |
| PLAT-02 | Phase 1 | Complete |
| PLAT-03 | Phase 1 | Complete |
| PLAT-04 | Phase 1 | Complete |
| PLAT-05 | Phase 1 | Complete |
| PLAT-06 | Phase 1 | Complete |
| PLAT-07 | Phase 1 | Complete |
| PLAT-08 | Descoped | Descoped |
| PLAT-09 | Phase 1 | Complete |
| EVT-01 | Phase 1 | Complete |
| EVT-02 | Phase 1 | Complete |
| EVT-03 | Phase 1 | Complete |
| EVT-04 | Phase 1 | Complete |
| EVT-05 | Phase 1 | Complete |
| EVT-06 | Phase 1 | Complete |
| ING-01 | Phase 1 | Complete |
| ING-02 | Phase 4 | Complete |
| ING-03 | Phase 1 | Complete |
| ING-04 | Phase 4 | Complete |
| EMU-01 | Phase 2 | Complete |
| EMU-02 | Phase 2 | Complete |
| CLEAN-01 | Phase 3 | Complete |
| CLEAN-02 | Phase 3 | Complete |
| CLEAN-03 | Phase 3 | Complete |
| REF-01 | Descoped | Descoped |
| REF-02 | Descoped | Descoped |
| REF-03 | Descoped | Descoped |
| LIVE-01 | Descoped | Descoped |
| LIVE-02 | Descoped | Descoped |
| LIVE-03 | Descoped | Descoped |
| LIVE-04 | Descoped | Descoped |
| LIVE-05 | Descoped | Descoped |
| LIVE-06 | Descoped | Descoped |
| SERVE-01 | Phase 1 | Complete |
| SERVE-02 | Phase 1 | Complete |
| SERVE-03 | Phase 1 | Complete |
| SERVE-04 | Descoped | Descoped |
| SERVE-05 | Descoped | Descoped |
| SERVE-06 | Phase 4 | Complete |
| SERVE-07 | Phase 4 | Complete |
| SERVE-08 | Phase 4 | Complete |
| SERVE-09 | Phase 4 | Complete |
| SERVE-10 | Phase 1 | Complete |
| SERVE-11 | Phase 4 | Complete |
| SERVE-12 | Phase 4 | Complete |
| CONTRACT-01 | Phase 1 | Complete |
| CONTRACT-02 | Descoped | Descoped |
| OBS-01 | Descoped | Descoped |
| OBS-02 | Descoped | Descoped |
| OBS-03 | Phase 01.1 | Complete |
| OBS-04 | Phase 01.1 | Complete |
| OBS-05 | Phase 01.1 | Complete |
| OBS-06 | Phase 01.1 | Complete |
| OBS-07 | Phase 01.1 | Complete |
| DRILL-01 | Descoped | Descoped |
| DRILL-02 | Descoped | Descoped |
| DRILL-03 | Descoped | Descoped |
| REPLAY-01 | Descoped | Descoped |
| REPLAY-02 | Descoped | Descoped |
| VER-01 | Phase 1 | Complete |
| VER-02 | Phase 1 | Complete |
| VER-03 | Descoped | Descoped |
| VER-04 | Phase 1 | Complete |
| VER-05 | Phase 1 | Complete |
| VER-06 | Phase 1 | Complete |
| VER-07 | Descoped | Descoped |
| VER-08 | Descoped | Descoped |
| VER-09 | Phase 4 | Complete |
| VER-10 | Phase 4 | Complete |
| VER-11 | Phase 2 | Complete |
| VER-12 | Phase 2 | Complete |
| VER-13 | Phase 2 | Complete |
| SPIKE-01 | Phase 1 | Complete |
| SPIKE-02 | Phase 1 | Complete |
| SPIKE-03 | Phase 7 | Pending |
| SPIKE-04 | Phase 7 | Pending |
| SPIKE-06 | Phase 3 | Complete |
| TUNE-01 | Phase 7 | Pending |
| ACC-01 | Phase 1 | Complete |
| ACC-02 | Phase 7 | Pending |
| SPIKE-05 | Phase 5 | Complete |
| HIST-01 | Phase 5 | Complete |
| HIST-02 | Phase 5 | Complete |
| HIST-03 | Descoped | Descoped |
| HIST-04 | Phase 5 | Complete |
| HIST-05 | Phase 5 | Complete |
| HIST-06 | Phase 5 | Complete |
| MART-01 | Descoped | Descoped |
| MART-02 | Descoped | Descoped |
| MART-03 | Descoped | Descoped |
| MART-04 | Descoped | Descoped |
| MART-05 | Descoped | Descoped |
| SCHED-01 | Descoped | Descoped |
| PLAN-01 | Phase 6 | Complete |
| PLAN-02 | Phase 06.1 | Complete |
| PLAN-03 | Descoped | Descoped |
| PLAN-04 | Descoped | Descoped |
| PLAN-05 | Phase 6 | Complete |

**Coverage:**
- Requirements: 96 total (65 mapped to phases 1 to 7 and 01.1, 31 Descoped)
- Unmapped other than Descoped: 0

---
*Requirements defined: 2026-11-24*
*Last updated: 2026-11-28 after adding SERVE-10, the tilted trips view, to phase 1 (user decision); descoped to a live map plus history on 2026-11-27; first written 2026-11-24 from the ingest set*
