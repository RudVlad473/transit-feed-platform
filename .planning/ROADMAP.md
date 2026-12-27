# Roadmap: HSL transit event platform

## Overview

The platform turns Helsinki Regional Transport's public live feed of vehicle reports into a governed event stream, a live map and a history of vehicle positions that a user can query in the browser.

The scope was narrowed on 2026-11-27 by the user: the live processor, Delay computation, Trip matching, summary marts, the heatmap and the other planner screens, Drills, Replay and the health panel are left out and can return if the project grows. Their requirements stay in REQUIREMENTS.md, marked Descoped. The history store is SeaweedFS (MinIO is sunset).

The build starts with a tracer bullet, the thinnest path that runs end to end on a one-command Kubernetes cluster (feed, schema registry, event log, console server, map), and fixes the one-way doors on the way: the Vehicle key, the Avro schemas, topic and subject names and the partition count. It then hardens the live map, captures the history, lets a user query it from the console, runs a measurement and acceptance phase, and then adds daily punctuality summaries (Phase 8, user 2026-12-20).

The phase boundaries of the original roadmap came from the ingest set; phases 2 to 5 were rewritten with the user on 2026-11-27.

## Milestones

- **v1.0: Live map and history** - Phases 1-8 (in progress; the acceptance test is Phase 7, punctuality Phase 8)

Phases 2 to 7 were re-planned with the user on 2026-12-03 (`.planning/v1.0-replan-design.md`), following `docs/diagrams/system/position-flow.dfd.md`.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

### 🚧 v1.0 Live map and history (In Progress)

- [x] **Phase 1: Thin path** - A one-command cluster shows live vehicles on the map from the raw topic, and the one-way doors are fixed (completed 2026-12-03)
- [x] **Phase 01.1: Observability floor** (INSERTED) - The developer can read each stage's Staleness, the ingest pod's saturation and the browser's frame time from one place, and the readings survive a restart (completed 2026-12-01)
- [x] **Phase 2: Feed emulator and test restructure** - Chosen events and bursts can be sent into the running stack and asserted on; the thin-path tests are replaced (completed 2026-12-05)
- [x] **Phase 3: Refinement processor, live path** - `refinement-processor` cleans the live stream, and the event logic leaves the browser (completed 2026-12-07)
- [x] **Phase 4: Live map hardening** - The map says when the Feed goes quiet and drops frozen Vehicles; invalid messages go to a dead-letter topic (completed 2026-12-10)
- [x] **Phase 04.1: Remote nonprod and test loop on the VPS** (completed 2026-12-11)
- [x] **Phase 04.2: Refactoring and shared TypeScript config** (completed 2026-12-12)
- [x] **Phase 5: History capture** - Every raw position is kept in an Iceberg lake on SeaweedFS, written by `refinement-processor` (completed 2026-12-16)
- [x] **Phase 05.1: Shared Kafka and Schema Registry library** (INSERTED) - The Java and Python services share their Kafka and Schema Registry code, without pass-through methods (completed 2026-12-17)
- [x] **Phase 05.3: Prod environment** (INSERTED) - A prod server exists beside nonprod, for the prod frontend to call (completed 2026-12-21)
- [x] **Phase 6: History read path** - The server answers where the vehicles were at any moment of the history (completed 2026-12-26)
- [ ] **Phase 06.1: History cursor in the console** (INSERTED) - A user moves a time cursor back and forth, up to the current state, and sees where vehicles were on the map
- [ ] **Phase 06.2: Console on Vercel** (INSERTED) - Vercel serves the console for prod and nonprod
- [ ] **Phase 7: Measurement and acceptance** - The platform is measured against the host budget and passes its acceptance test
- [ ] **Phase 8: Punctuality layer with Airflow and dbt** - A selected vehicle's delay is compared with what is usual, from daily summaries of the history

## Phase Details

### Phase 1: Thin path
**Goal**: A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Depends on**: Nothing (first phase)
**Requirements**: PLAT-01, PLAT-02, PLAT-03, PLAT-04, PLAT-05, PLAT-06, PLAT-07, PLAT-09, EVT-01, EVT-02, EVT-03, EVT-04, EVT-05, EVT-06, ING-01, ING-03, SERVE-01, SERVE-02, SERVE-03, SERVE-10, CONTRACT-01, VER-01, VER-02, VER-04, VER-05, VER-06, SPIKE-01, SPIKE-02, ACC-01
**Success Criteria** (what must be TRUE):
  1. One command creates the k3d cluster and brings up Kafka (Strimzi 1.3.1, Kafka 4.3.2, replication factor 1), the Schema Registry, `hfp-feed-ingest`, `console-server` and `console-client` from manifests in the repository, with no manual step; every workload declares resource requests and limits and readiness and liveness probes, and no credential sits in an image or in the repository.
  2. Opening the console page shows live HSL vehicles moving on a tilted OpenFreeMap basemap (3D buildings from zoom 14, fading `TripsLayer` trails as in the deck.gl trips example, SERVE-10) with the required attribution text visible, fed from `hfp.vehicle-position.v1`, and the browser reaches only `console-server`.
  3. The Testcontainers end-to-end test for the thin path passes (ACC-01, the developer-facing success metric).
  4. The one-way doors are fixed and checkable in the repository: the `0055/01216` producer test shows the key is the topic's `operator_id` plus `vehicle_number`, not the payload's `oper`; topic and subject names (including the Drill subject) are recorded; compatibility is set per subject and its CI check passes; the Avro schemas regenerate for Java and Python with no diff; the partition count and event-log retention in days come from the recorded SPIKE-02 result; the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written; the push-stream JSON Schema exists; the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass.
  5. CI fails on an image reference without a digest, an unpinned Python dependency, a `kafka-clients` version other than 4.3.2, and a Java or Python totality violation; the suites pass alone and in randomized order with an injected clock and no live network.
**Plans:** 28/27 plans complete in 10 waves

Plans:
- [x] 01-21-PLAN.md
- [x] 01-22-PLAN.md
- [x] 01-23-PLAN.md
- [x] 01-24-PLAN.md
- [x] 01-25-PLAN.md
- [x] 01-26-PLAN.md
- [x] 01-27-PLAN.md
- [x] 01-19-PLAN.md
- [x] 01-20-PLAN.md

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
- [x] 01-17-PLAN.md — Playwright check against the cluster and the Constitution update

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 01-18-PLAN.md — tilted trips view: fading TripsLayer trails over 3D buildings (SERVE-10), dependency review, browser evidence
**UI hint**: yes

### Phase 01.1: Observability floor (INSERTED)

**Goal**: When the map is stale or stutters, the developer can read, from one place and without writing capture scripts, how old a Position report is at each stage from its Event time to the browser, whether the ingest pod is saturated, and what the browser drew; the readings survive a pod or Kafka restart. Alerting stays deferred with a trigger.
**Depends on**: Phase 1
**Requirements**: OBS-03, OBS-04, OBS-05, OBS-06, OBS-07
**Success Criteria** (what must be TRUE):
  1. For Position reports in a 60 s window, an age measured from Event time can be read at each stored stage (ingest receipt, after the Kafka produce, console-server receipt) and the arrival-to-draw delay on the browser overlay (the browser sends nothing, D-06), and the ingest path's cost per report is measured once before and once after and recorded as indicative; it does not rise beyond the run-to-run spread (D-07).
  2. Stopping the ingest pod for 20 s and starting it again shows in the saturation reading (CPU use and CFS throttling against the limit; the MQTT client's backlog is not read, the ingest-receipt age stands in for it, D-09) and in the Staleness figure, and the recovery is visible.
  3. After the Kafka pod is deleted (the local overlay stores its data in an emptyDir), the metrics and logs of the period before it are still readable; the retention window and its disk budget are named in the stack documents.
  4. The memory draw of the metrics stack (Micrometer, Prometheus and Grafana from C-032) is measured on the host and recorded; the stack runs only if the figure fits the host budget, and otherwise the file-and-`duckdb` fallback is used and the choice is recorded.
  5. The map, in the developer's own browser, reports its frame time and the delay between a Position report arriving and being drawn, so a smoothness problem on their GPU (open question PQ-3) gives numbers instead of a recording.
**Not in this phase**: alerting (C-045, deferred), the live-processor counters of OBS-01, and a tracing backend.
**Plans:** 13/13 plans complete in 9 waves

**Wave 1**
- [x] 01.1-01-PLAN.md — package legitimacy gate: one blocking human review of the Maven pair, two images and the promtool pin
- [x] 01.1-02-PLAN.md — the ingest "before" cost per report, taken before any workload of the phase exists

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01.1-03-PLAN.md — tracer: one Stage age from the consumer to a private management port, in the cluster
- [x] 01.1-04-PLAN.md — `?debug=1` readout: frame time and arrival-to-draw, a pure helper, a Playwright spec

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01.1-05-PLAN.md — the full observer: four ages, the clamp, the Staleness gauge, the history rule, the glossary term

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01.1-06-PLAN.md — `LogAppendTime` on the topic, recorded and checked against drift (D-04)
- [x] 01.1-07-PLAN.md — Prometheus on a PVC scraping console-server, the SLI rule and its promtool gate step

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01.1-08-PLAN.md — cAdvisor through the kubelet with a least-privilege token: the ingest's CPU and throttling

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01.1-09-PLAN.md — Fluent Bit to rotated JSON-line files on a PVC, with the rotation proven

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 01.1-10-PLAN.md — live acceptance: the after cost, the 20 s ingest stop, the Kafka pod deletion, the browser spec
- [x] 01.1-13-PLAN.md — scan the third-party images in the gate: remote images read from the rendered overlays, the `--remote-images` mode, findings fixed with approval or accepted with an expiry, the Constitution rule

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 01.1-11-PLAN.md — the 300 MB memory gate at one hour, the contingent fallback, the 3 h reading

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 01.1-12-PLAN.md — stack documents, Constitution, rushmore update, full gate and the two review steps

### Phase 2: Feed emulator and test restructure
**Goal**: A developer sends chosen events and bursts, duplicates included, into the running stack and asserts the result; end-result tests are driven from the browser, each service's integration tests live inside the service, and the thin-path suite is gone.
**Depends on**: Phase 1
**Requirements**: EMU-01, EMU-02, VER-11, VER-12, VER-13
**Success Criteria** (what must be TRUE):
  1. One command applies a test overlay to the k3d cluster that adds a Mosquitto broker and sets the ingest's test-environment setting; the setting is off by default, the real overlay never sets it, and the ingest logs at startup which broker it uses.
  2. A script publishes a scenario (events, repeats, order, timing) given as data; its data model is designed with the `data-modeling` skill.
  3. A Playwright test sends a burst of 10 events including duplicates and asserts that the event log keeps every copy, the map shows one vehicle per identity, and the repeats add no trail point.
  4. What concerns one service is tested inside that service (`hfp-feed-ingest`, `console-server`), and each new test has been shown failing first.
  5. `tests/e2e`, its gate mode, its CI workflow and every live document naming it are removed, after each of its cases has a new home.
  6. A `console-server` integration test sends foreign bytes and then a valid record, and the valid one arrives (VER-05 gap G1, carried from Phase 1 by the user on 2026-12-03).
**Plans:** 16/16 plans complete in 14 waves

Plans:

**Wave 1**
- [x] 02-01-PLAN.md — approval of new packages and images, then the tracer: one report through the test broker, live feed restored

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-02-PLAN.md — test mode safe to leave on: no idle restart, gate checks for the test overlay, real overlays never carry it
- [x] 02-03-PLAN.md — `console-server` integration tests against real Kafka and registry, foreign bytes (G1), jetCheck properties

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-04-PLAN.md — ingest Hypothesis properties and the narrow fix of the crash on input that parses (D-09)
- [x] 02-16-PLAN.md — the one command that applies test mode, runs and restores (D-01), split out of the tracer

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 02-05-PLAN.md — cluster tooling for test mode: health, lock, enter and leave, port-forward, restore on failure

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 02-06-PLAN.md — scenario model (data-modeling) and publisher

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 02-07-PLAN.md — browser observation spike, burst-with-duplicates and malformed Playwright specs

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 02-08-PLAN.md — fast-check properties on the full stack

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 02-09-PLAN.md — ingest integration tests against real dependencies (D-10)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 02-10-PLAN.md — schema compatibility check and image build and scan move into the main gate workflow (D-08)

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 02-11-PLAN.md — remove `tests/e2e`, its gate mode, workflow and live mentions

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 02-12-PLAN.md — ingest `pipeline/` package and import-linter contracts

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 02-13-PLAN.md — `console-server` flake baseline and tests for the untested code the move touches

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 02-14-PLAN.md — `console-server` to the pipes and filters preset (D-11), `stream/` and `web/` under `adapters/` (D-12), ArchUnit rule

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 02-15-PLAN.md — `rushmore update`, README, full gate and one stack run
**UI hint**: no

### Phase 3: Refinement processor, live path
**Goal**: `refinement-processor` removes duplicates and impossible jumps from the live stream into the Clean event log, `console-server` serves from that log, and the browser no longer holds the event logic.
**Depends on**: Phase 2 (its tests hold the behaviour while it moves)
**Requirements**: SPIKE-06, CLEAN-01, CLEAN-02, CLEAN-03
**Added scope, planned as its own wave** (user, 2026-12-05): refactor `console-server` and `hfp-feed-ingest` to hexagonal architecture with one naming standard for folders and files; ban nested classes and records in Java and refactor the existing ones.
Naming standard (user, 2026-12-05): a type is grouped by kind in a folder and carries that kind as its suffix, as `controllers/` holds `...Controller`; for example `enums/OriginEnum`, `records/PositionReportRecord`.
Also (user, 2026-12-05): delete every `package-info.java` and `NullMarkedPackagesTest`, since `NullAway:AnnotatedPackages` already covers `dev.transitfeed`; prove it by planting a null error in a package without the file and seeing the build fail.
Enforcement (user, 2026-12-05): the rules in the "Enforcement" sections of the `custom-ai-skills` presets `web-backend-java-spring-boot.md` and `web-backend-python.md` (`03a498ba`).
The ban's reach (user, 2026-12-05): every nested type in main code, enforced as in the Java preset's "No nested types" (`d383e918`); test code and anonymous classes are exempt.
Diagrams (user, 2026-12-05): the diagrams under `docs/diagrams/` also show the test stand-ins (the test broker and what publishes scenarios into it), marked as test-only in a low-key way (faded or similar); if the notation makes that awkward, mark them plainly.
Open for discuss-phase: the closed list of kinds; whether the standard applies to the Python service too; whether `refinement-processor` follows the same layout.
No SQL in strings (user, 2026-12-05): Python files never hold SQL as a string; use the DataFrame API (`orders_df.filter(F.col("status") == "paid").join(users_df, on="user_id").groupBy("city").agg(F.sum("amount"))`). Ban it at linter level if possible, so an agent cannot write it by accident; how to enforce it is decided when `refinement-processor` is planned.
**Success Criteria** (what must be TRUE):
  1. PySpark's memory and latency on the host are measured and recorded before `refinement-processor` is written.
  2. A burst with duplicates and an impossible jump gives one copy and no jump on the Clean event log, each cleaned record carrying its `rule_version`.
  3. `console-server` consumes the Clean event log, not the raw topic.
  4. The event rules moved out of the browser are listed and absent from it; view rules (silent-vehicle removal, trail length limits) stay.
**Plans:** 14/14 plans complete in 12 waves

Plans:
**Wave 1**
- [x] 03-01-PLAN.md — approval of new packages and jars, then the tracer: one report through the pruned PySpark image in the cluster

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-02-PLAN.md — accept the remaining jar findings, measure under load (SPIKE-06), record it with ADR 0018

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-03-PLAN.md — refactor: Constitution layout statements, package-info removal, `console-server` domain and application

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-14-PLAN.md — refactor: `console-server` Kafka adapter and settings records
- [x] 03-05-PLAN.md — refactor: `hfp-feed-ingest` to hexagonal, and the SQL-string ban

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 03-04-PLAN.md — refactor: `console-server` web adapter, no nested types, ArchUnit rules

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 03-06-PLAN.md — Clean event log contract: schema, topic, record, registry and check scripts
- [x] 03-07-PLAN.md — cleaning rules, test first, and the processor project

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 03-08-PLAN.md — the streaming job from the raw topic to the Clean topic

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 03-09-PLAN.md — drop counters, health and the processor's deployment

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 03-10-PLAN.md — `console-server` consumes the Clean event log and stops capping time

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 03-11-PLAN.md — event rules out of the browser; a reconnect's backlog replaces its state

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 03-12-PLAN.md — health wait on the console stream, stack specs over the Clean log

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 03-13-PLAN.md — diagrams, records, everything once and the latency reading against the spike verdict's bound

**UI hint**: no

### Phase 4: Live map hardening
**Goal**: The live map says so when the Feed goes quiet and drops Vehicles that repeat a frozen report; the ingest keeps only the wanted event types and sends invalid messages to a dead-letter topic with the reason; accessibility and boundary checks run against the nonprod cluster through `gate.fish --browser`, by hand and not in CI ("local cluster" became "nonprod cluster" 2026-12-09, ADR-tech-0012).
**Depends on**: Phase 3
**Requirements**: ING-02, ING-04, SERVE-06, SERVE-07, SERVE-08, SERVE-09, SERVE-11, SERVE-12, VER-09, VER-10
**Success Criteria** (what must be TRUE):
  1. Publishing one message of each of the Feed's 18 event types leaves only `vp` in the raw event log and `arr`, `ars` and `dep` in the stop-event log; the other 14 are not subscribed and none is in `hfp.dlq.v1`; a payload with a decode error or a missing wrapper lands in `hfp.dlq.v1` with its reason; a Delay out of bounds is recorded as unknown and the report is kept.
  2. Stopping the Feed raises the Staleness banner after the Ingest-time threshold (10 s, an assumption), and the page shows a "last data N s ago" label.
  3. A Vehicle that keeps repeating a frozen report leaves the map after the Vehicle age limit (30 s, an assumption) instead of showing as live.
  4. Every control is keyboard operable with a visible focus; axe through Playwright passes against the nonprod cluster ("local cluster" became "nonprod cluster" 2026-12-09), the manual keyboard pass is done, and a Playwright assertion finds the attribution element.
  5. Each boundary is tested against the real thing on its other side. Browser and `console-server`: a test against the real server in the cluster, which `gate.fish --browser` names and fails if it is skipped. The event schemas: the integration tests of the services that write and read the topics, against a real Kafka and Schema Registry, run by `gate.fish --full` (reworded 2026-12-10, EP-16; was both boundary tests in the cluster, named by `gate.fish --browser`).
  6. The page shows an average latency meter: when a report is displayed on the frontend minus when its event occurred, averaged. It also shows the average from when the platform received the event (`ingest_time`) to its display (SERVE-12).
  7. The console's vehicle store and stream are refactored as the user's review asks (todo `2026-12-07-refactor-the-vehicle-store-and-stream-in-phase-4.md`): selectors apart from state, the stream as a hook, no props drilling of the snapshot.
  8. `mise tasks ls` lists every script a person runs, including one for the Skaffold deploy to nonprod, and the rest of todo `2026-12-06-give-the-scripts-one-front-door-through-mise-tasks.md` is done (user, 2026-12-08).
  9. `tests/browser` follows the four layers and `services/console-client` and `tests/browser` extend one ESLint and Prettier base, as todo `2026-12-06-stratify-the-browser-tests.md` records (user, 2026-12-08).
  10. `refinement-processor`'s Kafka adapter in `adapters/inbound/` drives the use case: the use case is a pure transform, the adapter owns the query and takes the use case and the outbound port as arguments, and `__main__` only wires, as todo `2026-12-09-make-refinement-processors-kafka-adapter-drive-the-use-case.md` records (user, 2026-12-09).
**Plans:** 38/38 plans complete in 34 waves
Criteria 8, 9 and 10 were planned 2026-12-09 as plans 04-23 to 04-37, in waves 17 to 31 (ids 04-36 and 04-37 came from the plan checker's revision and run in waves 19 and 28), so they run before 04-18 and its closing reviews cover them. Plan 04-38 was rewritten 2026-12-10 on the user's decision that a service's internals are tested by that service, not from the browser tests (EP-16); it runs in wave 32, before 04-18.

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — tracer: gate mode `--browser` runs an emulator spec on the k3d cluster, with a skip check (the CI job was removed, D-15)
- [x] 04-02-PLAN.md — package legitimacy gate: one blocking review of @axe-core/playwright, axe-core, ajv and ajv-formats, then exact pins

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-03-PLAN.md — D-14 for hfp-feed-ingest: adapters and ports split into inbound and outbound, contracts proven both ways

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-04-PLAN.md — criterion 7: the vehicle store without publish or live, selectors apart, the stream as a hook, no snapshot prop

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-05-PLAN.md — ingest outcomes: Ignored for the 14 unwanted types, Rejected to hfp.dlq.v1 with its reason, the delay bound

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04-06-PLAN.md — `rejected_total` and `ignored_total` on the ingest's /metrics, scraped by Prometheus
- [x] 04-07-PLAN.md — D-14 for refinement-processor: inbound and outbound adapters, two-way modules split, PySpark in application recorded

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 04-08-PLAN.md — ADR 0005; hfp.stop-event.v1 declared, recorded and registered; the ingest producer's stop-event send

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 04-09-PLAN.md — console-server: halted state from ARS and DEP, held while the Vehicle reports, pushed as vehicle-halt
- [x] 04-20-PLAN.md — the ingest routes arr, ars and dep to hfp.stop-event.v1 and subscribes to the four types, proven with all 18 types

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 04-19-PLAN.md — console-server's consumer over the Clean and stop-event topics; vehicle-halt on the live stream
- [x] 04-10-PLAN.md — D-13 rule diagram; requirement, roadmap, glossary and conventions text; producer todo closed

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 04-11-PLAN.md — backlog frame with halts and each Vehicle's Ingest time; GET /api/v1/server-time

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 04-12-PLAN.md — the halt ring in the browser: halt rules with the 20 m end, store and stream, DataFilterExtension layer

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 04-13-PLAN.md — scenario stop reports and the feed-stop stack spec; the smoke spec allows the one marker layer

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 04-14-PLAN.md — Staleness label and banner, the 30 s Vehicle age limit, the server clock, the feed-quiet stack spec

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 04-15-PLAN.md — the latency meter: two 60 s averages including the stated 3 s delay

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 04-16-PLAN.md — accessibility: visible focus, no-WebGL2 message, axe with the banner up and down, manual keyboard pass

**Wave 15** *(blocked on Wave 14 completion)*
- [x] 04-17-PLAN.md — the two boundary tests, `gate.fish --browser` naming seven tests, the live Rejected counter

**Wave 16** *(blocked on Wave 15 completion)*
- [x] 04-22-PLAN.md — telemetry and logging in the main DFD (done, `ed99293`), with an independent visual review of all diagrams (task 2, not run: the orchestrator spawns it)

**Wave 17** *(blocked on Wave 16 completion)*
- [x] 04-23-PLAN.md — criterion 10: refinement-processor's Kafka adapter drives the use case; a gate rule seen failing on the old shape

**Wave 18** *(blocked on Wave 17 completion)*
- [x] 04-24-PLAN.md — criterion 8: `mise run nonprod:deploy` (the Skaffold deploy), the script inventory and the one-off verdicts

**Wave 19** *(blocked on Wave 18 completion)*
- [x] 04-36-PLAN.md — criterion 8: trials of the replacement candidates, new-tool facts, the user's answers Q1 to Q10

**Wave 20** *(blocked on Wave 19 completion)*
- [x] 04-25-PLAN.md — criterion 8: the check-script tests and the finished one-offs deleted

**Wave 21** *(blocked on Wave 20 completion)*
- [x] 04-26-PLAN.md — criterion 8: check scripts swapped for tools already pinned, or kept with what was tried

**Wave 22** *(blocked on Wave 21 completion)*
- [x] 04-27-PLAN.md — criterion 8: the manifest checks on a new tool, only on the user's named approval

**Wave 23** *(blocked on Wave 22 completion)*
- [x] 04-28-PLAN.md — criterion 8: the schema registry scripts on a Gradle plugin, only on the user's named approval

**Wave 24** *(blocked on Wave 23 completion)*
- [x] 04-29-PLAN.md — criterion 8: `cluster.fish status`, `metric` and `stream`, read-only

**Wave 25** *(blocked on Wave 24 completion)*
- [x] 04-30-PLAN.md — criterion 9: one Prettier base, the browser tests' type check gated, shared pins held equal

**Wave 26** *(blocked on Wave 25 completion)*
- [x] 04-31-PLAN.md — criterion 9: one ESLint base, the browser tests on the strict tiers, the test title rule

**Wave 27** *(blocked on Wave 26 completion)*
- [x] 04-32-PLAN.md — criterion 9: the browser tests moved into four-layer folders, the same 27 titles

**Wave 28** *(blocked on Wave 27 completion)*
- [x] 04-37-PLAN.md — criterion 9: strata from three timed runs as Playwright projects; docs, plan 04-18 and mise tasks name them

**Wave 29** *(blocked on Wave 28 completion)*
- [x] 04-33-PLAN.md — criterion 9: the page object as a fixture, no page call in a spec, the layer lint rules

**Wave 30** *(blocked on Wave 29 completion)*
- [x] 04-34-PLAN.md — criterion 9: the look driver and `look` command, the perf scripts as probes

**Wave 31** *(blocked on Wave 30 completion)*
- [x] 04-35-PLAN.md — criterion 8: every script a person runs is a mise task, checked against the inventory; the todo closed

**Wave 32** *(blocked on Wave 31 completion)*
- [x] 04-38-PLAN.md — the browser tests stop reading Kafka (EP-16): what only they asserted gets a test in the owning service, seen failing first; then the reads are deleted and the documents corrected

**Wave 33** *(blocked on Wave 32 completion)*
- [x] 04-18-PLAN.md — everything once, /review-tests, /rushmore review, /review-comments, rushmore update

**Wave 34** *(blocked on Wave 33 completion)*
- [x] 04-21-PLAN.md — push of the final commit; CI's gate job read on it, or the user's acceptance recorded
**UI hint**: yes

### Phase 04.1: Remote nonprod and test loop on the VPS (INSERTED)

**Goal:** The user deploys uncommitted local changes with one command to a capped nonprod cluster on the VPS and runs the test suites from this machine against it, so this machine no longer runs the cluster.
**Requirements**: TBD
**Depends on:** Phase 4 up to plan 04-16. It runs before Phase 4 closes (user, 2026-12-08): plans 04-17, 04-22, 04-18 and 04-21 are still open and can run against it.
**Plans:** 13/13 plans complete in 13 waves (sequential: every plan after 02 deploys to or tests against the one nonprod cluster; 12 and 13 close the gap of 04.1-VERIFICATION.md)

Plans:
**Wave 1**
- [x] 04.1-01-PLAN.md — approvals (Skaffold, Docker source, k3d binary, registry image, out-of-repo changes) and the user's answers on where the live feed runs and on the ADR and requirement wording; the Skaffold pin; the digest check accepting skaffold.yaml

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04.1-02-PLAN.md — server bootstrap, the capped nonprod cluster created by `cluster.fish deploy`, the tunnel, only SSH reachable from outside

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04.1-03-PLAN.md — tracer: Skaffold deploys console-server and console-client from the working tree; no restart on an unchanged tree; the local-cluster decision

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04.1-04-PLAN.md — every service in test mode on nonprod, the gate and CI checking nonprod's overlays, the local and test overlays gone

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04.1-05-PLAN.md — `cluster.fish run`, `open` and `close`; the deploy ends on a warm-up report; test-mode scripts deleted; CLAUDE.md and the Zed tasks name nonprod

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 04.1-06-PLAN.md — the remaining local-cluster scripts deleted, every comment naming nonprod, the widened search for old names

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 04.1-07-PLAN.md — saved map tiles so no spec reaches the internet; the per-case @live verdicts put to the user

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 04.1-08-PLAN.md — verdicts applied, tags and the live-feed retry gone, the suite three times on nonprod; the user settles any failure the phase did not cause

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 04.1-09-PLAN.md — the loop's numbers, a reboot of the server, the cluster todos triaged, the local cluster deleted

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 04.1-10-PLAN.md — READMEs, PERFORMANCE.md, `rushmore update`, the ADR and requirement wording and the live-environment note as the user answered, plans 04-17 and 04-18 amended

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 04.1-11-PLAN.md — everything once, /review-tests, /rushmore review, /review-comments

**Wave 12** *(gap closure)*
- [x] 04.1-12-PLAN.md — the cause of the intermittent browser time-limit failures, from seven recorded runs of the three cases and an experiment that produces it on purpose; one verdict, or the user's decision

**Wave 13** *(blocked on Wave 12's verdict `fixable here` or the user's answer)*
- [x] 04.1-13-PLAN.md — the fix, pinned by a check seen failing without it, then one clean pass of gate:browser and the four browser projects

### Phase 04.2: Refactoring and shared TypeScript config (INSERTED)

**Goal:** The refactors and cleanup actions scattered across todos, phase reviews and deferred items are done in one place, before Phase 5 builds on the processor and Phase 6 on the live page. Behaviour does not change (user, 2026-12-10). Two decided exceptions: confirmed bugs are fixed, each with a test that fails without the fix where a test can hold it (D-03, user 2026-12-11), and console-server's log lines become structured JSON (D-13, user 2026-12-11).
**Requirements**: TBD
**Depends on:** Phase 4
**Success Criteria** (what must be TRUE):
  1. Prettier, ESLint and TypeScript config are shared the way each tool documents it, and `services/console-client` and `tests/browser` both consume it that way (user, 2026-12-10: "properly implementing shared prettier eslint and tsconfig according to idiomatic approaches for these technologies"). The approach is read from each tool's current docs in research. Found 2026-12-10: neither package's `tsconfig.json` `extends` `shared/base/tsconfig.json`, both repeat its options; `shared/base/tsconfig.json` reaches into `tests/browser/node_modules` through `paths`; `shared/base/eslint.ts` takes its plugins as arguments because it has no `node_modules`; each package imports the shared files by relative path.
  2. `pages/live-vehicles` is grouped by purpose instead of one `lib` folder, as todo `2026-12-10-refactor-group-the-live-vehicles-page-by-purpose.md` records.
  3. The Spark queries are `.sql` files, as todo `2026-12-06-write-spark-queries-as-sql-files.md` records (moved from Phase 5 criterion 6; still before the archive query is written).
  4. `VehiclePositionConsumer` and `HistoryBacklogRead` are renamed for the two topics they handle, as todo `2026-12-08-rename-the-console-consumer-for-its-two-topics.md` records (moved from Phase 5 criterion 7).
  5. Every finding of todo `2026-12-09-act-on-the-whole-project-rushmore-review.md`, naming ledger included, is verified against the code and then fixed or declined with a reason.
  6. The open structural findings of Phase 1's review (`01-REVIEW.md`: WR-07, WR-15, WR-16, WR-17, IN-15, IN-16) are verified and then fixed or declined with a reason.
  7. The documents name the architecture preset files where they are now (`04-live-map-hardening/deferred-items.md`, "The documents cite preset files that have moved").
  8. `refinement-processor`'s domain imports no Spark or schema-registry type, and an import-linter contract fails when it does (user, 2026-12-10). Known from the rushmore review: `domain/registered_schema.py`, `domain/vehicle_cleaning_processor.py`, and departures from the preset that the service README does not state.
  9. `hfp-feed-ingest` and `console-server` are each audited against the hexagonal preset (`custom-ai-skills/docs/reference/architecture-presets/hexagonal/`), and each finding is fixed or declined with a reason (user, 2026-12-10: "audit both ingest and console server for hexagonal architecture idiomacy and do refactoring accordingly"). The rushmore review's findings are a starting list, not the audit: `adapter/{in,out}` against the preset's `inbound`/`outbound`, use-case steps sequenced in `VehicleStreamBroadcaster`, the `Clock` port on the inbound side, `prometheus_client` missing from the ingest's import contract.
  10. `tests/browser` has a better stratification inside its four layers: more modular `specs/`, `dsl/` and `drivers/`, and names that pass a `rushmore review` (user, 2026-12-10). The four layers themselves exist since plan 04-34 (done todo `2026-12-06-stratify-the-browser-tests.md`). Today `drivers/` is one flat folder of map, page, feed and perf code, and `specs/` is split by how long a case takes.
  11. Each script under `scripts/` and each `mise` task is kept, merged or deleted with a reason, and the redundant ones are gone (user, 2026-12-10: "we should cleanup redundant ones"). The names of both are standardized by running the `data-modeling` skill over what they act on and do, and the result is recorded and enforced through `rushmore` (Constitution naming rows, then a `rushmore review`) (user, 2026-12-10: "run data-modeling to standardize naming of the scripts + drive it home with rushmore. do the same for the mise tasks"). The script bugs of Phase 4.1's review are fixed: WR-01 (relative path in `cluster.fish`), WR-02 (a possible hang in `deploy.fish` and `check_console_assets.fish`).
  12. The other warnings of Phase 4.1's review are verified and then fixed or declined with a reason (user, 2026-12-10): WR-03 (`bootstrap.sh` may refuse a version bump of a held package), WR-04 (`PERFORMANCE.md` names a deleted test), WR-05 (`tunnel.fish` forwards without a bind address), WR-06 (`.dockerignore` does not exclude `.env*`, `.worktrees`, `.claude`, `.gsd`, `.superpowers`, `.zed`).
**Plans:** 34/34 plans complete, one per wave (sequential: the pre-commit hook checks the whole tree and worktrees are off)

Plans:
**Wave 1**
- [x] 04.2-01-PLAN.md — package legitimacy gate for sqlfluff 4.6.0 and eventsource 5.1.7 (blocking human check)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04.2-02-PLAN.md — root pnpm workspace, merged lockfile, ESLint and Prettier shared as @transit-feed/config (SC-1)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04.2-03-PLAN.md — one strict tsconfig base, catalog versions, .dockerignore WR-06 (SC-1, SC-12)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04.2-04-PLAN.md — nonprod and server script bugs WR-01, WR-02, WR-03, WR-05, firewall rollback

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04.2-05-PLAN.md — gate empty-render guards, kubeconform summary, comment claims, regen exit 2, yq, D-10 apt exception

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 04.2-06-PLAN.md — pages/live-vehicles grouped by purpose, moves only (SC-2)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 04.2-07-PLAN.md — eventsource replaces FakeEventSource (D-12), console doubles' exceptions

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 04.2-08-PLAN.md — console test X-03 sites (D-01), WR-16 at its current sites

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 04.2-09-PLAN.md — console source findings: receipt-time naming, verbs, tunables, catch fix, Phase 1 WR-15/IN-15/IN-16

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 04.2-10-PLAN.md — processor domain free of Spark with an import contract (SC-8), P1-P5

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 04.2-11-PLAN.md — processor test doubles and X-03

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 04.2-12-PLAN.md — decode query as a .sql file through one loader, spark.sql only there (SC-3)

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 04.2-13-PLAN.md — encode query as a .sql file, its field-list test, the documents (SC-3)

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 04.2-14-PLAN.md — sqlfluff trial and gate step (D-09)

**Wave 15** *(blocked on Wave 14 completion)*
- [x] 04.2-15-PLAN.md — ingest ports: domain records on ports, Clock outbound, inbound port, prometheus_client contract (SC-9)

**Wave 16** *(blocked on Wave 15 completion)*
- [x] 04.2-16-PLAN.md — ingest use case sequences rejection, WR-07, README departures, names

**Wave 17** *(blocked on Wave 16 completion)*
- [x] 04.2-17-PLAN.md — ingest wire names as aliases, closed-set enums, X-05

**Wave 18** *(blocked on Wave 17 completion)*
- [x] 04.2-18-PLAN.md — ingest test doubles replaced by a real Producer, HTTP server and broker (EP-01, D-02)

**Wave 19** *(blocked on Wave 18 completion)*
- [x] 04.2-19-PLAN.md — ingest X-03 sites and EP-04 comments

**Wave 20** *(blocked on Wave 19 completion)*
- [x] 04.2-20-PLAN.md — console-server inbound/outbound folders and two-topic class names (SC-4)

**Wave 21** *(blocked on Wave 20 completion)*
- [x] 04.2-21-PLAN.md — console-server live position path sequenced by its service through one lock (J2, D-05)

**Wave 22** *(blocked on Wave 21 completion)*
- [x] 04.2-22-PLAN.md — console-server stop-event path through the same lock, Constitution rows (J2, D-05)

**Wave 23** *(blocked on Wave 22 completion)*
- [x] 04.2-23-PLAN.md — stage-age ports and metrics adapter (J3)

**Wave 24** *(blocked on Wave 23 completion)*
- [x] 04.2-24-PLAN.md — Event-time cap in the core (J4), mapper and metrics enums

**Wave 25** *(blocked on Wave 24 completion)*
- [x] 04.2-25-PLAN.md — console-server structured logs (D-13) and main-code findings

**Wave 26** *(blocked on Wave 25 completion)*
- [x] 04.2-26-PLAN.md — console-server test doubles (EP-01, D-02)

**Wave 27** *(blocked on Wave 26 completion)*
- [x] 04.2-27-PLAN.md — console-server test X-03 sites and test names

**Wave 28** *(blocked on Wave 27 completion)*
- [x] 04.2-28-PLAN.md — tests/browser stratification and its rushmore review (SC-10)

**Wave 29** *(blocked on Wave 28 completion)*
- [x] 04.2-29-PLAN.md — browser-suite findings and all four browser projects

**Wave 30** *(blocked on Wave 29 completion)*
- [x] 04.2-30-PLAN.md — folded todos A, B, C and WR-04

**Wave 31** *(blocked on Wave 30 completion)*
- [x] 04.2-31-PLAN.md — script and task inventory, deletions, data-modeling names, D-08 approval checkpoint

**Wave 32** *(blocked on Wave 31 completion)*
- [x] 04.2-32-PLAN.md — approved renames applied, naming rows, rushmore review (SC-11)

**Wave 33** *(blocked on Wave 32 completion)*
- [x] 04.2-33-PLAN.md — script findings: check-script names, enums, shared values

**Wave 34** *(blocked on Wave 33 completion)*
- [x] 04.2-34-PLAN.md — preset references (SC-7), findings ledger with D-02 and D-04 lists, rushmore update, roadmap goal exceptions, everything once

**Cross-cutting constraints:** <!-- gsd:generated -->
- The suite passes with every expected value a literal (X-02)
- No case is deleted without a recorded reason
- Its output is byte-identical to the DataFrame code it replaces, shown by a one-off comparison in the refinement-processor image before the old code is deleted, and the integration suite passes
- No memory reading is taken after the move (D-11)
- The Gradle suite passes; no case is deleted without a recorded reason

### Phase 5: History capture
**Goal**: Every position and stop event is kept raw, with its Kafka offset, in an Iceberg lake on SeaweedFS for 7 days, restart-safe. No cleaned history is stored.
**Depends on**: Phase 3 (the archive is a second streaming query of `refinement-processor`)
**Requirements**: SPIKE-05, HIST-01, HIST-02, HIST-04, HIST-05, HIST-06
**Success Criteria** (what must be TRUE):
  1. Moved to Phase 7 (user, 2026-12-12): the one-day SPIKE-03 measurement. The watermark setting is dropped.
  2. The Iceberg-seams spike result is recorded before the archive query is written: the Spark commit through SeaweedFS's catalog and each process's memory on the host; it settles the built-in catalog versus Lakekeeper.
  3. The raw history holds every position and stop event, Duplicates and Late events included, with its Kafka offset.
  4. Stopping and restarting `refinement-processor` adds no duplicate rows, and a test fails when `pyspark` and the Iceberg runtime version strings disagree.
  5. The history upkeep job compacts and expires the kept history, and rerunning it for a past date gives the same result.
  6. Moved to Phase 4.2 criterion 3 (2026-12-10): the Spark queries as `.sql` files.
  7. Moved to Phase 4.2 criterion 4 (2026-12-10): the consumer rename.
  8. Nonprod's console is reachable at a Duck DNS URL, usable for UAT without the tunnel and by tests, as todo `2026-12-10-give-nonprod-a-duck-dns-url.md` records; who may reach it is decided before it is exposed (user, 2026-12-10).
  9. A person switches nonprod between the test broker and HSL's live feed, and back, by flipping a feature flag in the UI of a self-hosted flag service, as todo `2026-12-10-switch-nonprod-to-the-live-feed.md` records. The service is chosen in planning (Flipt suggested, not decided) and the code reads flags through OpenFeature (user, 2026-12-10). The system diagrams under `docs/diagrams/system/` are expanded to show the flag service, who flips a flag and what reads it (user, 2026-12-10: "alongside adding the feature flag hosted solution we should expand our diagrams").
  10. `console-server` loses no good record while the Schema Registry refuses connections, as todo `2026-12-10-keep-good-records-while-the-schema-registry-is-down.md` records (user, 2026-12-10).
**Plans:** 18/18 plans complete in 18 waves (sequential: worktrees are off, the pre-commit hook checks the whole tree, and most plans deploy to the one nonprod cluster). Plans 05-02 to 05-06 and 05-18 (criteria 8 to 10) come before the history plans because SeaweedFS 4.57 passes the 7-day age rule only from 2026-12-15; no archive code is written before SPIKE-05's record (05-09). The three reviews of CLAUDE.md run at the phase verification step, not in a plan.

Plans:
**Wave 1**
- [x] 05-01-PLAN.md — package legitimacy and approvals: OpenFeature packages, Iceberg jars, SeaweedFS and Flipt images, and nginx and certbot, whose approval D-15 withdrew (blocking human check)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05-02-PLAN.md — criterion 10: console-server keeps good records while the registry refuses connections, a TCP forwarder test seen failing first

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05-03-PLAN.md — the stream reopens after a non-200 answer; the HSL credit on the map (D-13)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05-04-PLAN.md — criterion 9, ingest: feed_source header per broker, OpenFeature flag reader, switch both ways against a real Flipt

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 05-05-PLAN.md — criterion 9, nonprod: Flipt seeded, stage 9 flag-aware, run refuses while live (D-06), flag page forward (D-10)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 05-06-PLAN.md — criterion 8 (D-15): Traefik's evidence and approval, then one HTTPS request from the internet through Traefik in the cluster, with the visitor's address kept and the limits attached

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 05-18-PLAN.md — criterion 8: production certificate kept across a redeploy, limits, isolation and memory measured, page-load project against the public URL

**Wave 8** *(blocked on Wave 7 completion; run 2026-12-14, the date waived by D-18)*
- [x] 05-07-PLAN.md — HIST-01: SeaweedFS on nonprod with deploy-time keys and the history bucket; the spike record started

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 05-08-PLAN.md — HIST-04: Iceberg jars pinned with the version test; the lake catalog in the session; one commit read by DuckDB; the archive claim

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 05-09-PLAN.md — criterion 2, SPIKE-05: rules first, the measured run on nonprod, the catalog and cap decisions (D-04)

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 05-10-PLAN.md — HIST-02: positions and stop events archived raw with offset and source, every record a row, the latest schema read at each query start

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 05-11-PLAN.md — the archive cannot take the live map down; checkpoint keyed by topic id, recreated topics archived and logged (D-11, D-12)

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 05-12-PLAN.md — HIST-05: restart adds no duplicate; trimmed offsets logged

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 05-13-PLAN.md — HIST-06: the upkeep (retention rule, compaction, expiry with retain_last 100), rerunnable for a past date

**Wave 15** *(blocked on Wave 14 completion)*
- [x] 05-14-PLAN.md — the archive on nonprod, the hardened upkeep CronJob, nonprod:run-upkeep

**Wave 16** *(blocked on Wave 15 completion)*
- [x] 05-15-PLAN.md — rushmore update over the Constitution and the router; NONPROD and SECURITY

**Wave 17** *(blocked on Wave 16 completion)*
- [x] 05-16-PLAN.md — the diagram (flag service, history path and public front, one pass), ADRs 0005, 0019 and 0020, the SPIKE-05 pointers, READMEs, REQUIREMENTS, stale statements swept

**Wave 18** *(blocked on Wave 17 completion)*
- [x] 05-17-PLAN.md — everything once, each check once; the user's dispositions

### Phase 05.1: Shared Kafka and Schema Registry library (INSERTED)

**Goal:** The services share one Kafka and Confluent Schema Registry library per language, Java and Python, and have moved to it, without pass-through methods.
**Requirements**: TBD
**Depends on:** Phase 5
**Success Criteria** (what must be TRUE):
  1. A shared Python and a shared Java library hold the Kafka producer and consumer code and the Schema Registry encoders and decoders (user, 2026-12-14).
  2. `hfp-feed-ingest`, `refinement-processor` and `console-server` use them, and their own copies are deleted.
  3. No method only forwards a call (`EP-17`); `EventLogProducer`'s pass-throughs are the case the user named.
  4. Other code is moved into a shared place only where it is shared in fact; each candidate is recorded as moved or left, with the reason (user: "without being too fanatical").
  5. The container test fixtures the two Python services repeat live in one shared Python test package that both use, and the copies are deleted (user, 2026-12-15). Each remaining duplicated test is moved to a shared place or kept, recorded with the reason, and a shared unit is named for the one concept it holds (no `utils`, `helpers` or `common`).
  6. Both Python services keep their tests in `tests/unit/` and `tests/integration/`, and the `integration` marker is added by a `pytest_collection_modifyitems` hook in `tests/integration/conftest.py` from the folder, so no file sets it by hand (user, 2026-12-15, "1"; the architecture presets state the layout, commit `20de65c0` in `custom-ai-skills`). The container fixtures live in `integration/`. Not yet tried: whether the hook can also add `enable_socket` under `--disable-socket` and `pytest-randomly`. The folder split lands with criterion 5, not as a separate pass.
  7. A test holds `console-server`'s registry retry wait: it doubles up to the longest backoff and starts again from the first after a successful poll, decided for an empty poll too (05-REVIEW WR-07). Carried from phase 5 by the user on 2026-12-16.
**Open for discussion** (read on 2026-12-14):
  - `console-server` has one consumer and no producer outside its tests, so a Java producer would have no user.
  - `refinement-processor` uses Spark's Kafka connector, so it can share the registry lookup and Confluent's header, not a producer or consumer.
  - First candidates for criterion 4: the two `health_server.py` files and `log_event`, which the two Python services repeat.
  - Candidates for criterion 5 (test audit of 2026-12-15; the diffs of the two Python services were read, the rest of the suites were not):
    - Byte-identical or nearly so: `register_with_ryuk`, `reaper`, `container_network` and `kafka_bootstrap` (the pinned `apache/kafka` digest is in two conftests today), `SteppedClock`, `test_package_layout.py`. `registry_url` differs by 12 diff lines and needs a look first.
    - Same shape, different domain: `test_log.py` (event names differ) and the health endpoint tests (their `HealthState` differs: delivery here, query progress there). Extract only what is the same in fact, such as `SteppedClock` and the 200/503/404 handler checks.
    - `test_package_layout.py` can be one repo check over `services/*` instead of a copy per service; compare with the checks under `scripts/` before choosing.
    - Stays in its service: `Platform`, `frames` and the Iceberg and MinIO fixtures (`refinement-processor`), `FlagServiceDriver` and the MQTT fixtures (`hfp-feed-ingest`).
    - Not assessed: the Java `testsupport/` (346 lines) and the TypeScript console client; a shared Java test module matters only once the shared Java library exists.
    - The uv workspace in the root `pyproject.toml` already lists both services, so a shared test package joins as a third member. A fixture plugin changes where `conftest.py` imports come from, and the import-linter contracts need a look.
**Plans:** 18/18 plans complete in 18 waves (sequential: worktrees are off, the pre-commit hook checks the whole tree, most plans share `gate.fish`, the root `pyproject.toml`, `uv.lock` or a Dockerfile, and plans 01, 13, 16 and 18 deploy to the one nonprod cluster). Revised 2026-12-16 after the plan check: seven plans over the 100k budget were split where each part commits green; the consumer's move and its test placement stay one plan (05.1-16) because the tests stop compiling until they move with it. The three reviews of CLAUDE.md run at the phase verification step, not in a plan.

Plans:
**Wave 1**
- [x] 05.1-01-PLAN.md — criterion 7 (D-04): the registry wait held by an IT case seen failing first, then the reset guarded in place

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05.1-02-PLAN.md — criteria 5 and 6 (D-07): the shared test package `transit_testing` and the processor's integration/ folder on it

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05.1-03-PLAN.md — criteria 5 and 6: the processor's unit/ folders, the shared stepped clock, ruff INP001 for both layout tests

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05.1-04-PLAN.md — criteria 5 and 6: the ingest's three integration/ folders on the shared fixtures, the mixed files split

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 05.1-05-PLAN.md — criteria 5 and 6: the ingest's unit/ folders, an ast-grep rule against a hand-set integration mark, the ingest's test record

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 05.1-06-PLAN.md — criteria 1 to 3: `event_log_client` with the Confluent header and the latest-schema lookup; the processor's copies deleted

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 05.1-07-PLAN.md — criteria 1 to 3 (D-01, D-03): the producer moves; EventLogProducer's pass-throughs and `to_avro` go; the partitioner check repointed

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 05.1-08-PLAN.md — the partitioner check and the ingest's core contract proven both ways; the override, README and record (D-08)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 05.1-09-PLAN.md — D-05, D-06: `service_observability` with the one log line; each service keeps its LogEvent

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 05.1-10-PLAN.md — the processor's contract on the observability package proven both ways; the log line's record

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 05.1-11-PLAN.md — D-05: the health server and health answer shared; the ingest's import contracts on root packages

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 05.1-12-PLAN.md — the root-package contracts proven both ways; the override that moved into a library; the `__main__` and `settings.py` comparison (criterion 4)

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 05.1-13-PLAN.md — criteria 1 and 7: buildSrc convention plugin, the `:event-log-client` module with `Backoff` used by all three waits, `./gradlew check` in the gate, nonprod

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 05.1-14-PLAN.md — the library's checks seen biting; ArchUnit keeps it out of console-server's core; the build's documents

**Wave 15** *(blocked on Wave 14 completion)*
- [x] 05.1-15-PLAN.md — the library's build ready for the consumer: Boot BOM, kafka-clients and Guava checked in every Java project

**Wave 16** *(blocked on Wave 15 completion)*
- [x] 05.1-16-PLAN.md — criteria 1 to 3 (D-01, D-03): the consume loop moves into the library; console-server keeps `VehicleReportHandler`; tests placed and renamed; nonprod

**Wave 17** *(blocked on Wave 16 completion)*
- [x] 05.1-17-PLAN.md — ArchUnit names both roots; the overrides, router and documents follow the rename

**Wave 18** *(blocked on Wave 17 completion)*
- [x] 05.1-18-PLAN.md — everything once; the criterion 4 and 5 record; `rushmore update`; no file names an old home
**Cross-cutting constraints:** <!-- gsd:generated -->
- Each EP-01 override whose path this plan repoints keeps its scope and states that it was repointed during Phase 05.1 and awaits the user's confirmation

### Phase 05.3: Prod environment (INSERTED)
**Goal**: A prod environment of the platform runs beside nonprod, so the prod frontend of Phase 6 has its own server (user, 2026-12-17: "let's build it as phase 5.3"; the split was first asked for in Phase 04.1, where only nonprod was built).
**Depends on**: Phase 05.1
**Requirements**: TBD
**Success Criteria** (what must be TRUE), from this phase's discussion (`05.3-CONTEXT.md`):
  1. A second k3d cluster on netcup-hsl runs prod beside nonprod, with a memory cap set from a measurement, and `https://hsl-rudvlad473.duckdns.org/` serves it while nonprod keeps its URL; each visitor's address still reaches the rate limits.
  2. Prod reads HSL's live feed, has no test broker and no feed flag, and keeps history, metrics and logs as nonprod does.
  3. A push to `main` that passes `gate` reaches prod with no manual step: GitHub builds and publishes, Flux in the prod cluster applies, and GitHub holds no key to the server. Nonprod's deploy by command is unchanged.
  4. After a real reboot of the server, prod comes back healthy with its Kafka data and history, with no command from the user.
**Plans**: 11/11 plans complete, run one after another; plans name the criteria they serve as SC-1 to SC-4

Plans:
**Wave 1**
- [x] 05.3-01-PLAN.md — tracer: a push to main publishes a release that Flux in the new cluster hsl-prod points at; nonprod's deploy on shared cluster functions; per-path gate renders; namespaces and CRDs prune-protected (SC-3, SC-1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05.3-02-PLAN.md — images join the release by digest; the user makes the five packages public (the one step with no API); Flux applies 0-flux and 1-operators (SC-3)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05.3-03-PLAN.md — prod's platform stage on a persistent Kafka claim, no Flipt, prune-protected; gate steps against ephemeral Kafka, a flag service and prunable data in prod; Prometheus keeps the node series (SC-2, SC-4)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05.3-10-PLAN.md — every release signed with cosign by the publish job, and prod's Flux applies only signed ones; added during execution, runs before 05.3-04 (D-17, SC-3)
- [x] 05.3-04-PLAN.md — the bucket and schema Jobs before the services; prod reads HSL's live feed with history, metrics and logs (SC-2, SC-3)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 05.3-05-PLAN.md — the front proxy on 80 and 443 with PROXY v2; nonprod cut over, the serverlb template deleted and the documents rewritten (SC-1, SC-3)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 05.3-06-PLAN.md — prod's front from a release on the bare host name, with its certificate and per-visitor limits; the in-cluster front shared by both environments (SC-1, SC-3)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 05.3-11-PLAN.md — the front proxy on its own network per cluster, so it cannot reach nonprod's registry; added during execution, runs before 05.3-07 (D-19)
- [x] 05.3-07-PLAN.md — Kafka pod deletion and a real reboot: prod back by itself with its data within 30 minutes; the three folded todos closed (SC-4)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 05.3-08-PLAN.md — ADR-tech-0021 and 0022, PROD.md, the deployment diagram (D-16), the Router and rushmore update (SC-1 to SC-4)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 05.3-09-PLAN.md — waits for a weekday peak and a complete live day's upkeep, then sets prod's memory cap from the readings (SC-1)

### Phase 6: History read path
**Goal**: The server side answers where the vehicles were at any moment of the history: the cleaned picture at that moment, where the history starts and where its gaps are. Split from "History in the UI" on 2026-12-21 (06-CONTEXT D-23); the labels SC-1 to SC-7 across Phases 6, 06.1 and 06.2 keep the numbers the criteria had before the split.
**Depends on**: Phase 5, Phase 05.3
**Requirements**: PLAN-01, PLAN-05
**Success Criteria** (what must be TRUE):
  1. [SC-2, server side] The history endpoints on nonprod return the vehicles' positions at a past moment from the history, with Helsinki-time input handled by the server.
  2. [SC-3] How `refinement-processor` hands a cleaned range to `console-server` (open in the system diagram) is decided from a measurement and recorded before the query code exists, along with how far back the history reaches; `console-server` never reads the lake.
  3. [SC-4] A boundary test between `console-server` and the real `refinement-processor` passes in a service's own tests; the `gate.fish --browser` list does not name it (reworded 2026-12-10, EP-16).
  4. [SC-5, server side] The answer for a moment, and the live stream, carry the halts that had already ended within the trail's length.
**Plans**: 15/15 plans complete, at most 2 run at a time; plan 06-01 leads instead of a tracer, because SC-3 forbids query code before the record, and 06-07 is the tracer. Nothing of this phase is pushed until the reader fits prod's memory (user, 2026-12-22; C-046 rule 6)

Plans:
**Wave 1**
- [x] 06-01-PLAN.md — C-046: decision rules first, then the read path measured on nonprod; the packages of D-21 and D-22 checked by the user before any install (SC-3)
- [x] 06-02-PLAN.md — processor core reshaped by the folded todo's verdicts 2 to 6 and 8, behaviour unchanged (D-23)
- [x] 06-03-PLAN.md — nested types banned in console-server's test code, rule seen red first (D-23)

**Wave 2** *(blocked on Wave 1 completion; only 06-15 deploys nonprod)*
- [x] 06-04-PLAN.md — ADR-tech-0023 records the hand-off, reach, buffer boundary, a past moment's age limit and the reworked numbers of C-046 before any query code; diagram and project.toml (SC-3)
- [x] 06-05-PLAN.md — outbound adapters grouped, health into adapters and Port names in both Python services (D-23)
- [x] 06-15-PLAN.md — the nightly compaction sorts the day by Ingest time, with smaller row groups on the existing tables too and a `/tmp` volume sized from a reading at prod's row count (added 2026-12-23, user's decision after C-046)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 06-06-PLAN.md — functions nested in functions banned in all Python, rule seen red first (D-23)

**Wave 4** *(blocked on Wave 3 completion: the tracer's Python must pass 06-06's rule)*
- [x] 06-07-PLAN.md — tracer: one past moment from the lake through the history reader (proven in the cluster first) and console-server on nonprod's public path (SC-2, SC-3)

**Wave 5** *(blocked on Wave 4 completion; from here on one plan at a time, because a nonprod deploy ships the working tree)*
- [x] 06-08-PLAN.md — console-server keeps the newest moments for the retention and applies the past moment's age limit to them, live frame unchanged (D-17)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 06-09-PLAN.md — reader's one-loop cleaning pass held to `decide`, the age limit a late report cannot move, and halts, held to the live path by an integration test (D-02, D-18, SC-5)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 06-10-PLAN.md — ended halts in the buffer and the live backlog frame, today's page unchanged (SC-5)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 06-11-PLAN.md — reader's gaps, history bounds, one moment at a time, and the time its first scan may take (D-06)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 06-12-PLAN.md — console-server's history routes: one buffer/reader boundary with no unanswerable band, Helsinki time, gaps (SC-2)

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 06-13-PLAN.md — PLAN-05 boundary test in the processor's integration suite with a console-server container (SC-4)

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 06-14-PLAN.md — everything once, the built reader's memory and times, rushmore update, refactor todos closed, the user decides how the held release goes on and the halt restart limit

### Phase 06.1: History cursor in the console (INSERTED)

**Goal**: A user moves a time cursor back and forth in the console, up to the current state, and the map shows where vehicles were at that moment, drawn from the history. It works like a position on a video: scrub backward, scrub forward, return to now.
**Depends on**: Phase 6
**Requirements**: PLAN-02
**Success Criteria** (what must be TRUE):
  1. [SC-1] The console has a time cursor the user can move backward and forward and return to the current state, keyboard operable; the exact controls (scrubber, step buttons, playback) are decided in this phase.
  2. [SC-2] Moving the cursor to a past moment shows the vehicles' positions at that moment from the history, in Helsinki time; at the current state the map is the live map.
  3. [SC-5] Past halt points show on a vehicle's trail as very small rings that do not clutter the view, drawn only on the trail and removed with it (user, 2026-12-10: "just like a small microring or whatever, in a way that doesnt clutter the view. only displayed on the trail and removed with it"). When a halt ends, its ring's fade-out ends in the past halt point rather than in nothing (user, 2026-12-10: "this gradual fade out should fade into the historical halt ring").
  4. [SC-6] A "Tactical map" button switches the map to a flat 2D view, as todo `2026-12-10-add-a-tactical-map-button.md` records (user, 2026-12-10).
**Design reference** (Claude Design export, added 2026-12-16): `docs/design/ui/history-cursor/`. `Main.dc.html` is the desktop prototype and `Phone.dc.html` the phone one, both variant B with all states; `VariantA` to `VariantC` are the alternatives. The pages use the design tool's template syntax, so the components are written fresh; the map is a still picture and the data is made up.
**Required practices** (user, 2026-12-17): this phase follows `~/dev/custom-ai-skills/docs/design/spec-driven-development/frontend-module.md`. Discussion and planning read it first and apply its stages, gates, handover rubric and the six decisions with their alternatives. Its proposals are put to the user, not assumed, and a part the phase does not take up is named with the user's decision. Seen on 2026-12-17 (only `package.json` and the `src/` folders were checked): Tailwind, its lint plugin, FSD layers and Steiger are in place; there is no `shared/ui` primitive folder, `DESIGN-SYSTEM-RULES.md` or Storybook.
**Plans**: 11/11 plans executed, one at a time on `main`. Design decisions are taken by the run and listed with their alternatives in `06.1-DECISIONS.md` for the user to change afterwards (user, 2026-12-24, "Q1 1"; it replaces "put to the user" above for this run)

Plans:
**Wave 1**
- [x] 06.1-01-PLAN.md — tracer: one colour from a DTCG token to a Base UI button tested in Chromium, then all tokens, the mode colours, the drift check and both viewports with axe (D-07, D-10, D-11, D-13)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 06.1-02-PLAN.md — visual regression of shared components, the lint gates seen to refuse, `DESIGN-SYSTEM-RULES.md`, the empty rubric and ADR-tech-0024 to 0029 (D-08, D-09, D-12)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 06.1-03-PLAN.md — a step into the past and back to live, end to end on nonprod: lookup, frozen picture, one request at a time, patience with a 503 (SC-1, SC-2, D-01, D-24)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 06.1-04-PLAN.md — past halts as very small rings on the trail, live and in the past, their size chosen on a full map (SC-5)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 06.1-05-PLAN.md — the cursor's rules as tested functions: Helsinki time, gaps and the history's start, track, keys, "Go to" (SC-1, SC-2, D-06)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 06.1-06-PLAN.md — the primitives: slider, select, time field, toggle, panel, icons, each with stories and images (D-10 to D-13)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 06.1-07-PLAN.md — variant B's full-window page with status, banner, attribution and the map's error boundary at both sizes; the latency sentence made true (D-04, D-16, two todos)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 06.1-08-PLAN.md — the time bar: 7-day track, steps, "Go to", Back to live, trail and legend, desktop and phone (SC-1, SC-2, D-04)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 06.1-09-PLAN.md — the past marked as past, loading, gap, before-history and waiting states, each reached on nonprod (SC-2, D-06, D-24)

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 06.1-10-PLAN.md — Tactical map, Hide interface and the vehicle-kind toggles (SC-6, D-05, two todos)

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 06.1-11-PLAN.md — everything once, the look with real data, frame time, the three reviews, CI on a branch, the records and the final list of choices (D-08, D-23)
**UI hint**: yes

### Phase 06.2: Console on Vercel (INSERTED)

**Goal**: The console frontend is served by Vercel for both prod and nonprod, each calling its own server, and the server no longer hosts it.
**Depends on**: Phase 06.1
**Requirements**: none
**Success Criteria** (what must be TRUE):
  1. [SC-7] The console frontend is deployed to Vercel, for both prod and nonprod, so the server no longer hosts it (user, 2026-12-12: "deploy frontend to vercel (both prod and nonprod) to not host it ourselves and free up the machine"). The browser calls the API cross-origin (06-CONTEXT D-14) and the prod deployment calls prod (D-15); how much memory the move frees is measured.
**Plans**: 3/5 plans executed, one at a time on `main`. Two pushes of `main` (06.2-03 and 06.2-05); prod's old page stays until its page on Vercel is proven. Choices made without the user are listed in `06.2-DECISIONS.md`. The plans carry SC-7 as their requirement, since the phase has none of its own.

Plans:
**Wave 1**
- [x] 06.2-01-PLAN.md — tracer: nonprod's page on Vercel, calling nonprod's server across origins, with readable refusals and the page's security policy (SC-7, D-14, D-15)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 06.2-02-PLAN.md — browser tests, probes and the health check no longer need the hosted page; `nonprod:deploy-page` (SC-7, D-14)

**Wave 3** *(blocked on Wave 2 completion; first push of `main`)*
- [x] 06.2-03-PLAN.md — prod's page on Vercel beside the hosted one, moved by CI after each release; the memory rule and the readings before (SC-7, D-14, D-15)

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 06.2-04-PLAN.md — the page leaves the server on nonprod: image, container, settings and documents; the old address leads to Vercel; ADR-tech-0030 (SC-7)

**Wave 5** *(blocked on Wave 4 completion; second push of `main`)*
- [ ] 06.2-05-PLAN.md — everything once, the three reviews, the release that takes the page off prod's server, the memory freed, the list for the user (SC-7)

### Phase 7: Measurement and acceptance
**Goal**: The platform is measured against the host's memory and disk budget, passes its acceptance test, and its architecture diagrams are a LikeC4 model that anyone can open from a public link.
**Depends on**: Phase 06.2
**Requirements**: SPIKE-03, SPIKE-04, TUNE-01, ACC-02
**Success Criteria** (what must be TRUE):
  1. From a clean host, one command starts the whole platform and the acceptance checks pass: the map shows live vehicles and a stale-data banner, and moving the time cursor back shows past positions from the history.
  2. The capacity benchmark result is recorded: sustained lag at 1x, 5x and 10x the average rate, memory of each process, and idle cluster memory on the host; for each ADR unwind trigger that reads these numbers and still applies (ADR-tech-0009, 0012), the repository states that it was not tripped or records the decision taken.
  3. Each assumed parameter still in use (Vehicle age limit, Staleness threshold, the 180 s lateness limit, the p95 and lag targets) is confirmed or changed against a measured day, with its value and provenance recorded in the repository.
  4. LikeC4 is part of the project and the diagrams under `docs/diagrams/system/` are moved onto it, the old ones removed; views beyond the moved diagrams are added only where one answers a question the others do not, with no overcrowded view (user, 2026-12-18: "introduces likec4 into project and migrates our diagrams onto it (and potentially also introduces some views if it sees fit, without overengineering and overcrowding it)"). The test stand-ins stay marked as test-only. The names in the model (element kinds, identifiers, relationship kinds, tags, views and files) follow one convention, recorded in the Router by the `rushmore` skill and reviewed like the names of any other unit (user, 2026-12-18: "naming for entities (variables/views/whatever) should be standardized and ran through rushmore akin to other entities").
  5. The diagrams are served from a live public link that a visitor opens without signing in (user, 2026-12-18). Where it is hosted and how it is kept current with `main` are decided in this phase.
  6. Grafana runs with a baseline set of dashboards over the metrics Prometheus already keeps (user, 2026-12-19: "in phase 7 we should setup grafana and some baseline of dashboards"). C-032 and OBS-02 already name Grafana; its memory is counted in criterion 2's budget. Which dashboards form the baseline, and whether Grafana also delivers the alerts (nothing does today), are decided in this phase.
  7. `refinement-processor`'s folders follow its three pods, each stratified inside, and its integration harness is split, as todo `2026-12-23-split-the-refinement-processor-by-pod.md` records (user, 2026-12-23 and 2026-12-24).
  8. Python (services and `shared/`) and `scripts/` follow the naming rules of `docs/rushmore/entity-router.md`, and the gate checks them, as todo `2026-12-24-enforce-the-naming-rules-in-python-and-scripts.md` records (user, 2026-12-24). It comes after criterion 7, which moves the same files.
  9. The console's live page is split into Feature-Sliced Design `widgets` and `entities` with no change in behaviour, and ADR-tech-0029 and the design rules say so, as todo `2026-12-26-split-the-live-page-into-widgets-and-entities.md` records (user, 2026-12-26).
  10. No story holds a `play` function and a lint rule refuses one: interactions and assertions live in test files, as todo `2026-12-26-ban-play-functions-from-stories.md` records (user, 2026-12-26).
**Plans**: 21 plans

Plans:

- [ ] 07-01-PLAN.md — upkeep and the history reader in folders of their own, shared code in `shared/`
- [ ] 07-02-PLAN.md — the streaming pod split into live and archive, contracts between pods, tried on nonprod over existing checkpoints
- [ ] 07-03-PLAN.md — the integration harness split, one look at the reader's flaky 404
- [ ] 07-04-PLAN.md — the console's time cursor and server clock as entities, shared pieces moved down
- [ ] 07-05-PLAN.md — the live page split into three widgets, ADR-tech-0029 and the design rules amended
- [ ] 07-06-PLAN.md — component checks from test files in Chromium at both sizes, `shared/ui` moved
- [ ] 07-07-PLAN.md — the other story files moved, a lint rule refuses interaction in a story
- [ ] 07-08-PLAN.md — naming rules for Python in the gate, the renames
- [ ] 07-09-PLAN.md — naming rules for scripts in the gate, Java loggers named `log`
- [ ] 07-10-PLAN.md — one test file per source file, the refactors green on branch `phase-07`
- [ ] 07-11-PLAN.md — the measured day recorded, parameters decided with their provenance
- [ ] 07-12-PLAN.md — Grafana on nonprod with three dashboards from files
- [ ] 07-13-PLAN.md — the load generator and the benchmark rules committed before the run
- [ ] 07-14-PLAN.md — capacity benchmark at 1x, 5x and 10x, verdicts for ADR-tech-0009 and 0012
- [ ] 07-15-PLAN.md — server memory check, Grafana on prod if it passes
- [ ] 07-16-PLAN.md — the system diagrams as one LikeC4 model that the gate checks
- [ ] 07-17-PLAN.md — the diagrams on a public link that follows `main`
- [ ] 07-18-PLAN.md — the whole platform started from nothing in a second cluster, the acceptance test on it, nonprod put back
- [ ] 07-19-PLAN.md — closing: every suite and scan once, and the look
- [ ] 07-20-PLAN.md — closing: reviews and fixes, Constitution updated
- [ ] 07-21-PLAN.md — closing: CI, one release to prod, the records

### Phase 8: Punctuality layer with Airflow and dbt

**Goal**: A user selects a vehicle and sees whether its delay is usual for that stop and hour, from daily summaries that outlive the 7 days of raw history.
**Depends on**: Phase 7
**Requirements**: TBD (the starting list is MART-02 to MART-04 and SCHED-01 in REQUIREMENTS.md, now Descoped)
**Success Criteria** (what must be TRUE):

  1. Airflow runs the history upkeep, then a dbt build of punctuality by route and hour and by stop and hour from the stored stop events, with duplicates removed and dbt tests; a build can be rerun for a past date whose raw data still exists.
  2. The summaries are kept in PostgreSQL and `console-server` serves them; it still never reads the lake.
  3. Clicking or tapping a vehicle opens a card that stays open and follows it: its delay now against the usual range at the last stop it passed, in words as well as colour, and "Not enough history yet" where there are too few past trips (user, 2026-12-20).
  4. The page says through which date the punctuality data runs, and warns when the daily build fails.
  5. The memory of Airflow and PostgreSQL is measured and fits the server, since Phase 7's benchmark runs before this layer exists.

**Plans**: TBD
**UI hint**: yes

## Not scheduled

Deferred items with their own triggers are tracked in REQUIREMENTS.md under "Deferred" and are not phases: alerting and the Controller persona, bunching, the Segment and Bottleneck map (terms still undefined), other event types, alert delivery outside the console, and the cloud footprint (trigger: the platform runs end to end locally). GitOps delivery left this list: Phase 05.3 built it (`docs/adr/tech/0022-gitops-flux-oci-releases.md`). The descoped work (live processor, Delay and Trip matching, summary marts, planner screens, Drills, Replay, health panel) is listed in REQUIREMENTS.md under "Descoped".

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 05.1 → 05.3 → 6 → 06.1 → 06.2 → 7 → 8. Phase 1 is closed before Phase 2 is executed.

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Thin path | v1.0 | 28/27 | Complete    | 2026-12-03 |
| 2. Feed emulator and test restructure | v1.0 | 16/16 | Complete    | 2026-12-05 |
| 3. Refinement processor, live path | v1.0 | 14/14 | Complete    | 2026-12-07 |
| 4. Live map hardening | v1.0 | 38/38 | Complete    | 2026-12-10 |
| 5. History capture | v1.0 | 18/18 | Complete    | 2026-12-16 |
| 05.1. Shared Kafka and Schema Registry library | v1.0 | 18/18 | Complete    | 2026-12-17 |
| 6. History read path | v1.0 | 15/15 | Complete    | 2026-12-26 |
| 06.1. History cursor in the console | v1.0 | 11/11 | In Progress | - |
| 06.2. Console on Vercel | v1.0 | 3/5 | In Progress | - |
| 7. Measurement and acceptance | v1.0 | 0/TBD | Not started | - |
| 8. Punctuality layer with Airflow and dbt | v1.0 | 0/TBD | Not started | - |
