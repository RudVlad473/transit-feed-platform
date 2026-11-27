# Roadmap: HSL transit event platform

## Overview

The platform turns Helsinki Regional Transport's public live feed of vehicle reports into a governed event stream, a live map and, later, a queryable history for network planners. The build order is the prototype's: the Live path first as Release 1, then the Historical path and the Planner console as Release 2, behind the trigger "Release 1 passes its acceptance test".

Release 1 starts with a tracer bullet, the thinnest path that runs end to end on a one-command Kubernetes cluster (feed, schema registry, event log, console server, map), and fixes the one-way doors on the way: the Vehicle key, the Avro schemas, topic and subject names and the partition count. It then thickens the path in the prototype's order: message outcomes and the live processor, the live console with its health panel, the Drill lane and Replay, and finally a measurement and acceptance phase whose passing is the Release 2 trigger. Release 2 adds history capture, summaries and the schedule, and the Planner console. Its three phases are planned here only as gated outlines; several of them wait on spike results that do not exist yet.

This roadmap was derived from the ingest set. The user was not asked about phase boundaries. Granularity was not configured (no `.planning/config.json` existed); eight phases come from the natural delivery boundaries, not from a preset band.

## Milestones

- **v1.0 Release 1: Live path** - Phases 1-5 (in progress; ends with the Release 1 acceptance test)
- **v2.0 Release 2: Historical path and Planner console** - Phases 6-8 (planned, gated: nothing here starts until Release 1 passes its acceptance test)

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

Release 1 (v1.0):

- [ ] **Phase 1: Thin path** - A one-command cluster shows live vehicles on the map from the raw topic, and the one-way doors are fixed
- [ ] **Phase 2: Message outcomes and the live processor** - Every Feed message ends in a named outcome and the live processor produces cleaned, Trip-matched, windowed Delay results
- [ ] **Phase 3: Live console and pipeline health** - The page shows Delay-coloured vehicles, Staleness and Vehicle age, and a health panel with metrics
- [ ] **Phase 4: Drills and Replay** - Six faults can be injected into an isolated Drill lane, and a past period replays with identical output
- [ ] **Phase 5: Release 1 measurement and acceptance** - Release 1 is measured against the host budget and passes its acceptance test, which triggers Release 2

Release 2 (v2.0, gated by the Phase 5 acceptance test):

- [ ] **Phase 6: History capture** - Every accepted event is kept in a raw and a cleaned Iceberg history on SeaweedFS
- [ ] **Phase 7: Summaries, marts and the schedule** - Summary tables in PostgreSQL are rebuilt on a schedule, with identical reruns and a path reconciliation
- [ ] **Phase 8: Planner console** - A Planner picks a time range and a Route and sees where and when it runs late

## Phase Details

### Phase 1: Thin path
**Goal**: A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Depends on**: Nothing (first phase)
**Requirements**: PLAT-01, PLAT-02, PLAT-03, PLAT-04, PLAT-05, PLAT-06, PLAT-07, PLAT-09, EVT-01, EVT-02, EVT-03, EVT-04, EVT-05, EVT-06, ING-01, ING-03, SERVE-01, SERVE-02, SERVE-03, CONTRACT-01, VER-01, VER-02, VER-03, VER-04, VER-05, VER-06, SPIKE-01, SPIKE-02, ACC-01
**Success Criteria** (what must be TRUE):
  1. One command creates the k3d cluster and brings up Kafka (Strimzi 1.3.1, Kafka 4.3.2, replication factor 1), the Schema Registry, `hfp-feed-ingest`, `console-server` and `console-client` from manifests in the repository, with no manual step; every workload declares resource requests and limits and readiness and liveness probes, and no credential sits in an image or in the repository.
  2. Opening the console page shows live HSL vehicles moving on an OpenFreeMap basemap with the required attribution text visible, fed from `hfp.vehicle-position.v1`, and the browser reaches only `console-server`.
  3. The Testcontainers end-to-end test for the thin path passes (ACC-01, the developer-facing success metric).
  4. The one-way doors are fixed and checkable in the repository: the `0055/01216` producer test shows the key is the topic's `operator_id` plus `vehicle_number`, not the payload's `oper`; topic and subject names (including the Drill subject) are recorded; compatibility is set per subject and its CI check passes; the Avro schemas regenerate for Java and Python with no diff; the partition count and event-log retention in days come from the recorded SPIKE-02 result; the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written; the push-stream JSON Schema exists; the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass.
  5. CI fails on an image reference without a digest, an unpinned Python dependency, a `kafka-clients` version other than 4.3.2, a module with no test or `test-map.json` entry, and a Java or Python totality violation; the suites pass alone and in randomized order with an injected clock and no live network.
**Plans:** 16/17 plans executed in 9 waves

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — package legitimacy gate: one blocking human review of every pip and npm package the phase installs
- [x] 01-02-PLAN.md — pin k3d, kubectl, kustomize, gradle, kubeconform, hadolint, actionlint; ruff config; Section 3 Command green

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-03-PLAN.md — SPIKE-01 (C-015): ingest libraries against the live feed, result recorded before hfp-feed-ingest exists
- [x] 01-04-PLAN.md — console-server Gradle build with Java totality rules, kafka-clients 4.3.2 gate, random test order
- [x] 01-05-PLAN.md — four repository checks (image digests, Python pins, test map, workload spec) each tested to fail
- [x] 01-06-PLAN.md — start the 08:00 Helsinki recording and build the SPIKE-02 load harness

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-07-PLAN.md — Avro schemas, push-stream JSON Schema, names and key record, generation in Java and Python, contract checkpoint
- [x] 01-08-PLAN.md — k3d, Strimzi 1.3.1, Kafka 4.3.2 single node and Schema Registry from one command

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-09-PLAN.md — hfp-feed-ingest: parse, normalize, key, Avro producer, health, Dockerfile
- [x] 01-10-PLAN.md — console-server: consumer, mapper, bounded SSE broadcaster, security headers, Dockerfile
- [x] 01-11-PLAN.md — console-client: schema-validated stream, OpenFreeMap map with attribution, text table, assets image

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01-12-PLAN.md — Testcontainers end-to-end test of the thin path (ACC-01)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01-13-PLAN.md — SPIKE-02 (C-019) measurement: partition count, lag matrix, retention
- [x] 01-14-PLAN.md — gate script, pre-commit hook and two GitHub Actions workflow files

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 01-15-PLAN.md — partition count and retention decision, topic manifest, subjects with explicit compatibility and its check

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 01-16-PLAN.md — service manifests, services overlay, full one-command start with a live report reaching the host

**Wave 9** *(blocked on Wave 8 completion)*
- [ ] 01-17-PLAN.md — Playwright check against the cluster and the Constitution update
**UI hint**: yes

### Phase 2: Message outcomes and the live processor
**Goal**: Every Feed message ends in a named outcome, and the live processor turns accepted events into deduplicated, ordered, Trip-matched, windowed Delay results published for the console.
**Depends on**: Phase 1
**Requirements**: ING-02, ING-04, REF-01, REF-02, REF-03, LIVE-01, LIVE-02, LIVE-03, LIVE-04, LIVE-05, LIVE-06, PLAT-08, VER-07, VER-08, SPIKE-03
**Success Criteria** (what must be TRUE):
  1. Publishing one message of each of the Feed's 14 event types leaves only `VP`, `ARR` and `DEP` in the event log, with the other eleven counted as Ignored and none in `hfp.dlq.v1`; a payload with a decode error, a missing `VP` wrapper or a delay out of bounds lands in `hfp.dlq.v1` with its reason and raises `rejected_total`; and `received == accepted + duplicates + late` holds on test data.
  2. The Timetable load publishes Routes, Stops and a Trip table resolved for today and tomorrow only to compacted topics, and a failed refresh leaves the previous reference data in use and reports that it did.
  3. A Journey whose Trip is missing or ambiguous is Flagged "unmatched trip" or "ambiguous trip" and stays out of route metrics; matched Journeys appear in per-Route, per-Direction 5-minute Delay aggregates on the live-results topic, with unknown Delay left out and counted and metro excluded from Delay views.
  4. A repeated report raises `duplicates_total` and a report older than the grace window raises `late_total`; the grace period in configuration comes from the recorded one-day SPIKE-03 measurement and is marked provisional until the Phase 5 benchmark; topology tests run with no broker, and the PIT and `mutmut` jobs each have a test that fails when the dedup, grace-period or delay-bound condition is inverted.
  5. Stopping and restarting `live-processor`, and a rolling update of it, adds no duplicate rows and loses no state or progress.
**Plans**: TBD

### Phase 3: Live console and pipeline health
**Goal**: A visitor opens one page and sees live vehicles coloured by Delay beside a pipeline-health panel, with a banner when the Feed goes quiet and frozen Vehicles aging off the map.
**Depends on**: Phase 2
**Requirements**: SERVE-04, SERVE-05, SERVE-06, SERVE-07, SERVE-08, SERVE-09, CONTRACT-02, OBS-01, OBS-02, VER-09, VER-10
**Success Criteria** (what must be TRUE):
  1. The map is fed from live results and shows vehicles coloured by Delay with Delay also carried by text, a "last data N s ago" label, and the same vehicles in a text table; every control is keyboard operable with a visible focus.
  2. Stopping the Feed raises the Staleness banner after the Ingest-time threshold (10 s, an assumption), and a Vehicle that keeps repeating a frozen report leaves the map after the Vehicle age limit (30 s, an assumption) instead of showing as live.
  3. The health panel shows throughput, consumer lag, Rejected count, Duplicates and the other outcome counters, Staleness, and the schema versions in use; Prometheus scrapes the metrics and Grafana charts them, and the SLI is a ratio query over counters.
  4. A slow or stalled browser connection does not delay pushes to other browsers (bounded pool, heartbeats, drop policy), and the OpenAPI document for the REST surface exists.
  5. axe through Playwright passes against the local cluster, the manual keyboard pass is done, a Playwright assertion finds the attribution element, and the two Release 1 boundary tests (browser and `console-server`, event schemas) run against the real other side in the cluster, with the CI job naming them and failing if one is skipped.
**Plans**: TBD
**UI hint**: yes

### Phase 4: Drills and Replay
**Goal**: A visitor or the developer can inject each of six faults into the Drill lane from the console and see the result in the health panel, the Live lane is shown unchanged after every Drill, and a past period replays with identical output.
**Depends on**: Phase 3
**Requirements**: DRILL-01, DRILL-02, DRILL-03, REPLAY-01, REPLAY-02
**Success Criteria** (what must be TRUE):
  1. Each of the six Drills (compatible schema change, breaking schema change, bad message, duplicate burst, consumer crash, replay) can be started from the console and shows a visible result in the health panel; a compatible schema change is accepted and a breaking one is rejected; the bad-message Drill raises the Drill lane's dead-letter count.
  2. After every Drill the check shows the Live lane's counters and output topics unchanged, an integration test per Drill passes, and Drills touch only `drill.*` topics, the Drill subject and `drill-processor`.
  3. Requests to state-changing endpoints above the limit get HTTP 429, the global ceiling on injected faults per minute holds, and a test confirms the Bucket4j filter is registered on every `POST` route.
  4. A Replay of a fixed hour run twice gives identical output, and the CI test that reruns the period and diffs the output topic passes.
**Plans**: TBD
**UI hint**: yes

### Phase 5: Release 1 measurement and acceptance
**Goal**: Release 1 is measured against the host's memory and disk budget and passes its acceptance test; passing it is the trigger for Release 2.
**Depends on**: Phase 4
**Requirements**: SPIKE-04, TUNE-01, ACC-02
**Success Criteria** (what must be TRUE):
  1. From a clean host, one command starts the whole Release 1 platform and the Release 1 acceptance checks pass: the map shows live vehicles and a stale-data banner; the health panel shows lag, dead-letter count and duplicates; Drills 1 to 6 pass in the Drill lane with nothing injected into the Live lane; a replay of a fixed hour twice gives identical output in CI; a rolling update of `live-processor` loses no state.
  2. The capacity benchmark result is recorded: sustained lag, Kafka Streams heap and RocksDB memory, consumer-group rebalance time at 1x, 5x and 10x the average rate, and idle cluster memory on the host; for each ADR unwind trigger that reads these numbers (ADR-tech-0003, 0009, 0012, 0014), the repository states that it was not tripped or records the decision taken.
  3. Each assumed parameter (Vehicle age limit, Staleness threshold, grace period, delay bound, 5-minute window, On time window, the p95 and lag targets) is confirmed or changed against a measured day, with its value and provenance recorded in the repository.
**Plans**: TBD

### Phase 6: History capture
**Goal**: Every accepted event is kept in a raw history and a cleaned history in Iceberg tables on SeaweedFS, restart-safe and recoverable. Gated: starts only after the Phase 5 acceptance test passes.
**Depends on**: Phase 5 (trigger: Release 1 passes its acceptance test)
**Requirements**: SPIKE-05, HIST-01, HIST-02, HIST-03, HIST-04, HIST-05, HIST-06
**Success Criteria** (what must be TRUE):
  1. The Iceberg-seams spike result is recorded before any `history-processor` code exists: the Spark commit through SeaweedFS's catalog, the DuckDB read, the `dbt-duckdb` write to PostgreSQL, and each process's memory on the 8 GB host; it settles the built-in catalog versus Lakekeeper.
  2. The raw history holds every event, the cleaned history holds no Duplicate inside the watermark, and a Late event is present in raw and absent from cleaned.
  3. The Live path and the Historical path read the same grace period and watermark values, so their aggregates do not differ by configuration.
  4. Stopping and restarting `history-processor` adds no duplicate rows, and a test fails when `pyspark` and the Iceberg runtime version strings disagree.
  5. The history upkeep job compacts and expires the kept history, and rerunning it for a past logical date gives the same result.
**Plans**: TBD

### Phase 7: Summaries, marts and the schedule
**Goal**: Summary tables in PostgreSQL are rebuilt on a schedule from the history and the versioned Timetable, with identical reruns, and the two paths are reconciled. Gated behind Phase 6.
**Depends on**: Phase 6
**Requirements**: MART-01, MART-02, MART-03, MART-04, MART-05, SCHED-01
**Success Criteria** (what must be TRUE):
  1. Airflow runs the four scheduled jobs (timetable refresh, summary build, history upkeep, path reconciliation) with explicit timetables, and each reruns for a past logical date.
  2. Each Timetable feed version lands as its own folder of Parquet files, and a fact joins to the Timetable version valid at its event time, so numbers built before a new version stay reproducible after it.
  3. The summary tables for punctuality by Route, hour and weekday and for headway are populated in PostgreSQL 18.7, a rebuild over the same input gives identical rows, and the not-null, unique-key and accepted-range-on-Delay tests pass in CI.
  4. A late event that arrives after its hour was summarized is absorbed by the next hourly rebuild over the lookback.
  5. Path reconciliation records, for the same period, whether the Live-path and Historical-path aggregates agree or differ; the tolerance is stated in the repository before the check is trusted.
**Plans**: TBD

### Phase 8: Planner console
**Goal**: A Planner picks a time range and a Route and sees where and when it runs late. Gated behind Phase 7.
**Depends on**: Phase 7
**Requirements**: PLAN-01, PLAN-02, PLAN-03, PLAN-04, PLAN-05
**Success Criteria** (what must be TRUE):
  1. A Planner picks a time range (the control enforces its minimum range) and a Route, and the console shows that range's punctuality by hour and weekday bucketed in Helsinki time, answered from the summary tables.
  2. The heatmap, route profile, headway and before-and-after screens exist, each usable without relying on colour alone, and the map-mode switch works.
  3. A cell or segment with too little data reads "not enough data" and is never coloured.
  4. The marts-to-`console-server` boundary test against a real PostgreSQL passes, and the CI job now names three boundary tests and fails if one is skipped.
**Plans**: TBD
**UI hint**: yes

## Not scheduled

Deferred items with their own triggers are tracked in REQUIREMENTS.md under "Deferred" and are not phases: alerting and the Controller persona, bunching, the Segment and Bottleneck map (terms still undefined), other event types, alert delivery outside the console, GitOps delivery (trigger: Release 1 passes its acceptance test), and the cloud footprint (trigger: Release 2 runs end to end locally). Release 2 has no acceptance test of its own in the intel; defining one is an open question for the user.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5, then (gated) 6 → 7 → 8

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Thin path | v1.0 | 16/17 | In Progress | - |
| 2. Message outcomes and the live processor | v1.0 | 0/TBD | Not started | - |
| 3. Live console and pipeline health | v1.0 | 0/TBD | Not started | - |
| 4. Drills and Replay | v1.0 | 0/TBD | Not started | - |
| 5. Release 1 measurement and acceptance | v1.0 | 0/TBD | Not started | - |
| 6. History capture | v2.0 | 0/TBD | Deferred (gated by Phase 5) | - |
| 7. Summaries, marts and the schedule | v2.0 | 0/TBD | Deferred (gated by Phase 5) | - |
| 8. Planner console | v2.0 | 0/TBD | Deferred (gated by Phase 5) | - |
