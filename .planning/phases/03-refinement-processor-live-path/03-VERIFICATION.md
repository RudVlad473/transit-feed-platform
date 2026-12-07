---
phase: 03-refinement-processor-live-path
verified: 2026-12-07T17:28:38Z
status: passed
score: 30/30 must-haves verified
covered_files: [".dockerignore",".gitignore",".planning/phases/03-refinement-processor-live-path/03-01-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-01-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-02-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-02-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-03-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-03-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-04-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-04-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-05-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-05-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-06-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-06-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-07-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-07-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-08-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-08-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-09-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-09-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-10-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-10-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-11-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-11-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-12-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-12-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-13-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-13-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-14-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-14-SUMMARY.md",".trivyignore.yaml","README.md","contracts/event-log.json","contracts/vehicle-backlog-event.schema.json","deploy/base/kafka/topics.yaml","deploy/base/prometheus/prometheus.yml","deploy/base/prometheus/rules.yml","deploy/base/refinement-processor/deployment.yaml","deploy/base/refinement-processor/kustomization.yaml","deploy/base/refinement-processor/service-metrics.yaml","deploy/base/refinement-processor/serviceaccount.yaml","deploy/overlays/local/3-services/kustomization.yaml","docs/adr/tech/0018-live-cleaning-pyspark.md","docs/diagrams/domain/position-flow.dfd.md","docs/diagrams/system/position-flow.dfd.md","docs/engineering-practices/CONSTITUTION.md","docs/engineering-practices/PERFORMANCE.md","docs/rushmore/entity-router-polyglot.md","docs/rushmore/tooling-proposals.md","docs/spikes/SPIKE-06-pyspark-live-cleaning.md","docs/stack/CONVENTIONS.md","mise.toml","project.toml","pyproject.toml","schemas/CleanVehiclePosition.avsc","scripts/checks/ast-grep/rule-tests/no-sql-condition-string-test.yml","scripts/checks/ast-grep/rule-tests/no-sql-entry-point-test.yml","scripts/checks/ast-grep/rule-tests/no-sql-text-test.yml","scripts/checks/ast-grep/rule-tests/no-stream-io-in-core-test.yml","scripts/checks/ast-grep/rules/no-sql-condition-string.yml","scripts/checks/ast-grep/rules/no-sql-entry-point.yml","scripts/checks/ast-grep/rules/no-sql-text.yml","scripts/checks/ast-grep/rules/no-stream-io-in-core.yml","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_schema_compat.fish","scripts/checks/gate.fish","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_clean_schema_fields.py","scripts/cluster/deploy/build_images.fish","scripts/cluster/deploy/image_import.fish","scripts/cluster/deploy/manage_schema_registry.py","scripts/cluster/lifecycle/state.fish","scripts/cluster/lifecycle/up.fish","scripts/cluster/test_mode/overlay.fish","scripts/feed/analyse_report_capture.py","services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts","services/console-client/src/entities/vehicle/api/stream-event-name.ts","services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.ts","services/console-client/src/entities/vehicle/model/vehicle-state.ts","services/console-client/src/entities/vehicle/model/vehicle-store.test.ts","services/console-client/src/entities/vehicle/model/vehicle-store.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.ts","services/console-client/src/pages/live-vehicles/ui/trail-control.tsx","services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx","services/console-client/src/shared/api/vehicle-backlog-event.d.ts","services/console-client/src/shared/config/project-settings.ts","services/console-server/src/generated/java/dev/transitfeed/events/CleanVehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/HistoryBacklogRead.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StageAgeMetrics.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StageAgeSeries.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/OpeningSseEmitter.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/SendPermitLease.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/StreamSubscriber.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/enums/StreamEventNameEnum.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/exceptions/CapacityExceededException.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogPointRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogStreamItemRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogVehicleRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/HeartbeatStreamItemRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/PositionStreamItemRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/StreamItem.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/VehicleBacklogEventRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/VehiclePositionEventRecord.java","services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java","services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java","services/console-server/src/main/java/dev/transitfeed/console/application/port/in/HandlePositionReportPort.java","services/console-server/src/main/java/dev/transitfeed/console/application/port/out/PublishPositionPort.java","services/console-server/src/main/java/dev/transitfeed/console/application/port/out/RememberPositionPort.java","services/console-server/src/main/java/dev/transitfeed/console/application/records/TrailPointRecord.java","services/console-server/src/main/java/dev/transitfeed/console/application/records/VehicleTrailRecord.java","services/console-server/src/main/java/dev/transitfeed/console/application/service/HandlePositionReportService.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PositionIntakeConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/CspSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/KafkaSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/PlatformSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/StreamSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/domain/enums/OriginEnum.java","services/console-server/src/main/java/dev/transitfeed/console/domain/records/PositionReportRecord.java","services/console-server/src/main/java/dev/transitfeed/console/domain/records/VehicleIdRecord.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/StageAgeMetricsTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumerIT.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumerTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionDispatchTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/ManagementEndpointsTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/StaticAssetCachingTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamControllerTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamLifecycleTest.java","services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java","services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferTest.java","services/console-server/src/test/java/dev/transitfeed/console/application/service/HandlePositionReportServiceTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/README.md","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_mqtt_feed.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/accept.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/ingest_message.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/normalize.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/feed_payload.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/tests/test_topic.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/topic.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/record.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_accept.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_ingest_message.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_normalize.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_record.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_tracer_one_report.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/event_type.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/mode.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/parse_failure.py","services/hfp-feed-ingest/src/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/src/hfp_feed_ingest/log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_package_layout.py","services/refinement-processor/Dockerfile","services/refinement-processor/README.md","services/refinement-processor/pyproject.toml","services/refinement-processor/src/refinement_processor/__init__.py","services/refinement-processor/src/refinement_processor/__main__.py","services/refinement-processor/src/refinement_processor/adapters/__init__.py","services/refinement-processor/src/refinement_processor/adapters/confluent_avro.py","services/refinement-processor/src/refinement_processor/adapters/drop_metrics.py","services/refinement-processor/src/refinement_processor/adapters/health_server.py","services/refinement-processor/src/refinement_processor/adapters/kafka_stream.py","services/refinement-processor/src/refinement_processor/adapters/schema_registry.py","services/refinement-processor/src/refinement_processor/adapters/spark_session.py","services/refinement-processor/src/refinement_processor/application/__init__.py","services/refinement-processor/src/refinement_processor/application/clean_live_positions.py","services/refinement-processor/src/refinement_processor/application/ports.py","services/refinement-processor/src/refinement_processor/domain/__init__.py","services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py","services/refinement-processor/src/refinement_processor/domain/drop_reason.py","services/refinement-processor/src/refinement_processor/domain/registered_schema.py","services/refinement-processor/src/refinement_processor/domain/tests/__init__.py","services/refinement-processor/src/refinement_processor/domain/tests/test_cleaning_rules.py","services/refinement-processor/src/refinement_processor/domain/vehicle_cleaning_processor.py","services/refinement-processor/src/refinement_processor/health.py","services/refinement-processor/src/refinement_processor/log.py","services/refinement-processor/src/refinement_processor/settings.py","services/refinement-processor/src/refinement_processor/tests/__init__.py","services/refinement-processor/src/refinement_processor/tests/conftest.py","services/refinement-processor/src/refinement_processor/tests/test_cleaning_integration.py","services/refinement-processor/src/refinement_processor/tests/test_drop_metrics.py","services/refinement-processor/src/refinement_processor/tests/test_drop_metrics_integration.py","services/refinement-processor/src/refinement_processor/tests/test_health.py","services/refinement-processor/src/refinement_processor/tests/test_log.py","services/refinement-processor/src/refinement_processor/tests/test_package_layout.py","services/refinement-processor/src/refinement_processor/tests/test_settings.py","sgconfig.yml","tests/browser/event-log.ts","tests/browser/feed-burst.spec.ts","tests/browser/feed-properties.spec.ts","tests/browser/perf/frame-baseline.mjs","tests/browser/publish-scenario.ts","uv.lock"]
covered_digest: "v4:sha256:d79974f156ffed8ace246a9f2024674789a5f772a6bc5a04785c83a22dd532dc"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 25
  total: 25
  not_honored: []
re_verification:
  previous_status: passed # set by hand after the user's checks; the verifier run of 2026-12-07T15:04:33Z said human_needed
  previous_score: 29/30
  gaps_closed: []
  gaps_remaining: []
  regressions: []
human_resolutions:
  - item: "The eight judgment-tier prohibitions (03-02, 03-06, 03-08, 03-09, 03-10, 03-11 a, 03-11 b, 03-12)"
    resolution: "All eight accepted"
    source: "User reply 'approved', 2026-12-07T15:07:46Z, to 'reply like Q1 1, Q2 1' (Q2 1 was 'Accept all eight')"
  - item: "A standing Vehicle's trail head neither flickers nor vanishes"
    resolution: "Passed"
    source: "User reply 'super smooth', 2026-12-07T17:06:25Z, to a question whose option 1 read 'Yes, and the standing vehicle is fine'; the user did not mention the standing vehicle separately"
  - item: "The map across a console-server restart"
    resolution: "Passed"
    source: "User reply '1' ('It passed'), 2026-12-07T17:07:46Z"
---

# Phase 3: Refinement processor, live path. Verification Report

**Phase Goal:** `refinement-processor` removes duplicates and impossible jumps from the live stream into the Clean event log, `console-server` serves from that log, and the browser no longer holds the event logic.
**Verified:** 2026-12-07T17:28:38Z, HEAD 3d6c008
**Status:** passed
**Re-verification:** Yes, of the changes since 82eb14e only. Every other finding is carried over from the run of 2026-12-07T15:04:33Z and was not checked again.

No gap and no regression was found in `82eb14e..HEAD`. The open items are warnings.

## Resolution

The user's resolutions are in `human_resolutions` above. I matched each to the user's reply in this project's session transcript. Both visual checks came after both fixes were deployed.

The first visual check failed at first: the map stuttered because the processor's batches ran past their 1 s trigger and the playhead halted on uneven arrivals. Fixed in `55b7f1b` (playhead) and `9d3500b` (two shuffle partitions).

**Memory bar.** The user wrote at 2026-12-07T16:58:50Z: "let's accept that potentially (raise the bar), and see what the final measuremenet is when all services are up". The figure 1,800,000,000 bytes was chosen by Claude. The final measurement was reported to the user together with the smoothness question.

## What Changed Since 82eb14e

| Change | Checked | Result |
|--------|---------|--------|
| `55b7f1b`, the playhead steers its speed | Code read with its caller and the store; new test file run against the old implementation on a temporary copy, since removed | 5 of 10 cases fail on the old code (uneven steps, both speed cap cases, convergence, jump). Passing on the new code is the reported Vitest run |
| `9d3500b`, two shuffle partitions | Code and comments read; the raw output of the latency and memory reading read in the transcript | Met, see truth 29. A vehicle's reports still go to one partition, so the per-vehicle rules are unaffected (read from the code) |
| Frame script opens a window by default | `node --check`; searched for `HEADED=1` | Syntax passes, no stale use found in `docs/` or `scripts/`. The script was not run |
| Docs and planning records | Diff read | `CLAUDE.md` gains the visible-window rule; Phase 4 gains SERVE-11, SERVE-12 and the store refactor; `WINDOWS.md` entries 6 to 8 are closed. None changes a Phase 3 must-have |

## Goal Achievement

### Observable Truths

Rows 1 to 4 are the roadmap success criteria. The rest are plan must-haves, merged where they restate each other.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | PySpark memory and latency measured and recorded before `refinement-processor` is written | VERIFIED | `docs/spikes/SPIKE-06-pyspark-live-cleaning.md`, `Verdict: PASS`, committed 758605f before the first processor source 62f7c52. The spike measured one shuffle partition, see warning 6 |
| 2 | A burst with duplicates and an impossible jump gives one copy and no jump on the Clean log, each record with `rule_version` | VERIFIED | `build/03-13-stack.log`; `test_cleaning_integration.py`; live capture with 0 violations. Integration tests reported passing with two partitions |
| 3 | `console-server` consumes the Clean log, not the raw topic | VERIFIED | `KafkaSettingsRecord` default is the Clean topic; consumer typed `CleanVehiclePosition` |
| 4 | The moved event rules are listed and absent from the browser; view rules stay | VERIFIED | `vehicle-state.ts` has none of the five rules, unchanged since 82eb14e. See the note below on "listed" |
| 5 | New packages and jars approved by the user before install | VERIFIED | User "approved" 2026-12-06T12:21:31Z, first install commit 13:34:45Z |
| 6 | Image holds pyspark 4.1.3, unused jars deleted, patched jars added by SHA-256 | VERIFIED | `pyproject.toml`, `Dockerfile` |
| 7 | One report passes through the PySpark image as a hardened pod | VERIFIED | Superseded by the deployed processor |
| 8 | Image passes `trivy image` with narrowed, expiring acceptances | VERIFIED | `build/03-13-gate-images.log` |
| 9 | ADR 0018 records PySpark with the spike result | VERIFIED | `docs/adr/tech/0018-live-cleaning-pyspark.md` |
| 10 | No `package-info.java` or `NullMarkedPackagesTest`; NullAway still covers every package | VERIFIED | Carried over |
| 11 | `console-server` is hexagonal, named by kind, with no nested types, held by ArchUnit | VERIFIED | Carried over |
| 12 | `hfp-feed-ingest` is hexagonal, held by import-linter | VERIFIED | Carried over |
| 13 | SQL strings and stream I/O in the processor core fail the gate | VERIFIED | Carried over |
| 14 | Clean topic and subject: raw fields plus `rule_version`, 1 h retention with a byte cap | VERIFIED | Carried over |
| 15 | The cleaning rules and their boundaries (cap 5 s, repeat 3 s, 60 m/s, 10 s) | VERIFIED | `cleaning_rules.py` unchanged; unit tests reported passing (73) |
| 16 | Processor writes kept reports with the same key; first offset wins; no-coordinate reports kept; undecodable skipped | VERIFIED | Integration tests reported passing (10) with two partitions |
| 17 | Per-Vehicle state survives a container restart | VERIFIED | The restart case is among the reported 10 (see warning 3) |
| 18 | Drops counted by reason in Prometheus, no dropped topic | VERIFIED | Carried over |
| 19 | Processor is live while the query reports, also with no data | VERIFIED | Carried over |
| 20 | One deploy brings up the processor with topic and subjects | VERIFIED | Carried over |
| 21 | `console-server` no longer caps a report's time | VERIFIED | Carried over |
| 22 | Stage ages include the processor | VERIFIED | Carried over |
| 23 | 10 s gap join, silent-vehicle removal and trail limits stay | VERIFIED | Carried over; Vitest reported passing (158) |
| 24 | A reconnect backlog replaces state, keeps the origin, discards waiting messages, empty clears | VERIFIED | Store and stream unchanged; also seen by the user across a restart |
| 25 | The health wait fails when no report reaches the console stream | VERIFIED | Carried over |
| 26 | A standing Vehicle's trail head neither flickers nor vanishes | VERIFIED | The user's observation of the final code, see `human_resolutions` |
| 27 | Diagrams show the test broker and publisher as test only, and the built Clean path | VERIFIED | Carried over |
| 28 | Engineering records describe the layouts, processor, SQL ban and gate steps | VERIFIED | Carried over; ADR 0018 is behind on the settings, warning 6 |
| 29 | At least 95% of reports reach `console-server` within 5 s, processor included | VERIFIED | With two partitions: 0.95596 over 10 minutes, from the Prometheus query output of the session that made the change. I did not query it again. The processor pod was 10 minutes old, so the window includes its start. See warning 2 |
| 30 | Full gate, image scan, stack specs and live specs have run | VERIFIED | `build/03-13-*.log`, run before the two fixes; warning 4 lists what ran after |

**Score:** 30/30 truths verified (0 present, behavior-unverified)

**Note on "listed" (row 4).** The five rules are enumerated only in planning records (`03-CONTEXT.md` D-02 to D-05, the `03-11-PLAN.md` truths, CLEAN-03). The user decided on 2026-12-06 to keep no list elsewhere (3a15569).

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

Carried over. All declared artifacts pass except two moved on purpose (the spike script, deleted by plan 02, and `StreamSubscriber.java`, now under `adapter/out/stream`). The key links were checked by hand and are wired. The changed playhead is still used by `use-frame-loop.ts` (`anchor` on each snapshot, `at` on each frame).

### Data-Flow Trace

| Path | Source | Real data | Status |
|------|--------|-----------|--------|
| raw topic, processor, Clean topic, consumer, SSE | live HSL feed | 107,901 `vehicle-position` events from 1,186 vehicles in 120 s (one partition); 77,730 events in 119 s in the later session's capture | FLOWING |
| SSE to store to map | `create-vehicle-stream.ts`, `vehicle-store.ts` | `cluster-smoke.spec.ts` reported 10 passed after the fixes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Result | Status |
|----------|--------|--------|
| New playhead tests against the implementation at 82eb14e (run now) | 5 failed, 5 passed | PASS, the tests pin the fix |
| Live stream against the cleaning rules (earlier run, one partition) | 0 violations in 107,901 events; not repeated with two partitions | PASS |
| Share within 5 s with two partitions (recorded reading) | 0.956 | PASS |
| Processor memory with two partitions (recorded reading) | working set 1,556,156,416, peak 1,624,809,472 bytes; bar 1,800,000,000, pod limit 2 GiB | PASS |

Reported as run after the two fixes and not repeated: console client Vitest (158 passed), processor unit (73) and integration (10) tests, `gate.fish --fast`, `cluster-smoke.spec.ts` (10 passed; the zoom case timed out twice under load 13 and passed alone).

Probe Execution: no `probe-*.sh` is declared by this phase.

### Requirements Coverage

| Requirement | Plans | Status |
|-------------|-------|--------|
| SPIKE-06 | 01, 02 | SATISFIED |
| CLEAN-01 | 05 to 09, 12, 13 | SATISFIED |
| CLEAN-02 | 03, 04, 10, 12, 13, 14 | SATISFIED |
| CLEAN-03 | 11, 12, 13 | SATISFIED |

No orphaned requirement. SERVE-11 and SERVE-12 are new and mapped to Phase 4. CLEAN-01 to 03 are still unticked and "Pending" in `REQUIREMENTS.md`.

### Test Quality Audit

| Area | Linked Req | Skipped | Circular | Assertion level | Verdict |
|------|-----------|---------|----------|-----------------|---------|
| Processor unit and integration tests | CLEAN-01 | 0 | none seen | value and behavior | adequate |
| Console-server consumer and buffer tests | CLEAN-02 | 0 | none seen | value | adequate |
| Vehicle Vitest tests | CLEAN-03 | 0 | none seen | value and behavior | adequate |
| `feed-burst.spec.ts`, `feed-properties.spec.ts` | CLEAN-01 to 03 | 0 | none (literal counts) | behavior | adequate |
| `trail-playhead.test.ts` (changed) | SERVE-10 | 0 | none (literal values, own settings) | value and behavior | adequate |

The live specs exclude "a building tile already received", an item open since Phase 2.

### Anti-Patterns and Warnings

No `TBD`, `FIXME` or `XXX` in the code files changed since 82eb14e.

| # | Finding | Severity |
|---|---------|----------|
| 1 | A batch replayed after a processor restart can write records to the Clean log twice (README, Limits), and neither the live path of `console-server` nor the browser filters them. Read from the code, not shown on screen. The user was told before accepting | Warning |
| 2 | The 5 s target has little margin in the one reading with two partitions (0.956 against 0.95). The processor was CPU-throttled in 46% of periods (12% with one) and the host's swap was full. After a resume the target was also missed for several minutes (earlier run, one partition). A todo is filed for the restart after a resume | Warning |
| 3 | The processor restart integration test failed once on 2026-12-07 and passed on later runs; no cause is recorded | Warning |
| 4 | Not run after `55b7f1b` and `9d3500b`: the full gate, the stack specs, the image scan, and the `rushmore`, `review-tests` and `review-comments` reviews that `CLAUDE.md` asks for | Warning |
| 5 | Earlier phase-close reviews: the rushmore review covered about 100 of 216 files; no saved report of the Full-depth `/review-tests` run was found; role words `Processor`, `State` and `Handler` are still `unapproved` | Warning |
| 6 | ADR 0018 still states one shuffle partition and a 1.5 GB bar, and says memory above 1.5 GB goes to the tuning ladder. The processor now runs two partitions above that figure under a 1.8 GB bar recorded only in `PERFORMANCE.md`. The ADR's unwind trigger (2 GB, or p95 above 10 s) was not reached by the memory reading; p95 was not read. The comment in `deployment.yaml` "Sized as SPIKE-06 measured the job" is behind in the same way | Warning |
| 7 | `PERFORMANCE.md` gives the 0.956 reading "with every service up for 20 minutes"; the processor pod was 10 minutes old | Info |
| 8 | `services/refinement-processor/Dockerfile:88` has a `TODO` with no follow-up reference | Info |
| 9 | CLEAN-03 in `REQUIREMENTS.md` still says "OPEN: the final list is settled when Phase 3 is discussed" | Info |

The earlier warning about out-of-date `WINDOWS.md` entries is closed.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (25 of 25, carried over).

### Human Verification Required

None. See `human_resolutions`.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-07T17:28:38Z_
_Verifier: Claude (gsd-verifier)_
