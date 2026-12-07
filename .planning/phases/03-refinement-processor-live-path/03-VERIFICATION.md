---
phase: 03-refinement-processor-live-path
verified: 2026-12-07T15:04:33Z
status: passed
score: 29/30 must-haves verified
covered_files: [".dockerignore",".gitignore",".planning/phases/03-refinement-processor-live-path/03-01-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-01-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-02-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-02-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-03-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-03-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-04-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-04-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-05-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-05-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-06-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-06-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-07-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-07-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-08-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-08-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-09-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-09-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-10-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-10-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-11-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-11-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-12-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-12-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-13-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-13-SUMMARY.md",".planning/phases/03-refinement-processor-live-path/03-14-PLAN.md",".planning/phases/03-refinement-processor-live-path/03-14-SUMMARY.md",".trivyignore.yaml","README.md","contracts/event-log.json","contracts/vehicle-backlog-event.schema.json","deploy/base/kafka/topics.yaml","deploy/base/prometheus/prometheus.yml","deploy/base/prometheus/rules.yml","deploy/base/refinement-processor/deployment.yaml","deploy/base/refinement-processor/kustomization.yaml","deploy/base/refinement-processor/service-metrics.yaml","deploy/base/refinement-processor/serviceaccount.yaml","deploy/overlays/local/3-services/kustomization.yaml","docs/adr/tech/0018-live-cleaning-pyspark.md","docs/diagrams/domain/position-flow.dfd.md","docs/diagrams/system/position-flow.dfd.md","docs/engineering-practices/CONSTITUTION.md","docs/engineering-practices/PERFORMANCE.md","docs/rushmore/entity-router-polyglot.md","docs/rushmore/tooling-proposals.md","docs/spikes/SPIKE-06-pyspark-live-cleaning.md","docs/stack/CONVENTIONS.md","mise.toml","project.toml","pyproject.toml","schemas/CleanVehiclePosition.avsc","scripts/checks/ast-grep/rule-tests/no-sql-condition-string-test.yml","scripts/checks/ast-grep/rule-tests/no-sql-entry-point-test.yml","scripts/checks/ast-grep/rule-tests/no-sql-text-test.yml","scripts/checks/ast-grep/rule-tests/no-stream-io-in-core-test.yml","scripts/checks/ast-grep/rules/no-sql-condition-string.yml","scripts/checks/ast-grep/rules/no-sql-entry-point.yml","scripts/checks/ast-grep/rules/no-sql-text.yml","scripts/checks/ast-grep/rules/no-stream-io-in-core.yml","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_schema_compat.fish","scripts/checks/gate.fish","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_clean_schema_fields.py","scripts/cluster/deploy/build_images.fish","scripts/cluster/deploy/image_import.fish","scripts/cluster/deploy/manage_schema_registry.py","scripts/cluster/lifecycle/state.fish","scripts/cluster/lifecycle/up.fish","scripts/cluster/test_mode/overlay.fish","scripts/feed/analyse_report_capture.py","services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts","services/console-client/src/entities/vehicle/api/stream-event-name.ts","services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.ts","services/console-client/src/entities/vehicle/model/vehicle-state.ts","services/console-client/src/entities/vehicle/model/vehicle-store.test.ts","services/console-client/src/entities/vehicle/model/vehicle-store.ts","services/console-client/src/pages/live-vehicles/ui/trail-control.tsx","services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx","services/console-client/src/shared/api/vehicle-backlog-event.d.ts","services/console-client/src/shared/config/project-settings.ts","services/console-server/src/generated/java/dev/transitfeed/events/CleanVehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/HistoryBacklogRead.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StageAgeMetrics.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StageAgeSeries.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/OpeningSseEmitter.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/SendPermitLease.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/StreamSubscriber.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/enums/StreamEventNameEnum.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/exceptions/CapacityExceededException.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogPointRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogStreamItemRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/BacklogVehicleRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/HeartbeatStreamItemRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/PositionStreamItemRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/StreamItem.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/VehicleBacklogEventRecord.java","services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/VehiclePositionEventRecord.java","services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java","services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java","services/console-server/src/main/java/dev/transitfeed/console/application/port/in/HandlePositionReportPort.java","services/console-server/src/main/java/dev/transitfeed/console/application/port/out/PublishPositionPort.java","services/console-server/src/main/java/dev/transitfeed/console/application/port/out/RememberPositionPort.java","services/console-server/src/main/java/dev/transitfeed/console/application/records/TrailPointRecord.java","services/console-server/src/main/java/dev/transitfeed/console/application/records/VehicleTrailRecord.java","services/console-server/src/main/java/dev/transitfeed/console/application/service/HandlePositionReportService.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PositionIntakeConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/CspSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/KafkaSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/PlatformSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/config/records/StreamSettingsRecord.java","services/console-server/src/main/java/dev/transitfeed/console/domain/enums/OriginEnum.java","services/console-server/src/main/java/dev/transitfeed/console/domain/records/PositionReportRecord.java","services/console-server/src/main/java/dev/transitfeed/console/domain/records/VehicleIdRecord.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/StageAgeMetricsTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumerIT.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumerTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionDispatchTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/ManagementEndpointsTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/StaticAssetCachingTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamControllerTest.java","services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamLifecycleTest.java","services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java","services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferTest.java","services/console-server/src/test/java/dev/transitfeed/console/application/service/HandlePositionReportServiceTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/README.md","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_mqtt_feed.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/accept.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/ingest_message.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/normalize.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/feed_payload.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/tests/test_topic.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/topic.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/record.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_accept.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_ingest_message.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_normalize.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_record.py","services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_tracer_one_report.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/event_type.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/mode.py","services/hfp-feed-ingest/src/hfp_feed_ingest/domain/parse_failure.py","services/hfp-feed-ingest/src/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/src/hfp_feed_ingest/log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_package_layout.py","services/refinement-processor/Dockerfile","services/refinement-processor/README.md","services/refinement-processor/pyproject.toml","services/refinement-processor/src/refinement_processor/__init__.py","services/refinement-processor/src/refinement_processor/__main__.py","services/refinement-processor/src/refinement_processor/adapters/__init__.py","services/refinement-processor/src/refinement_processor/adapters/confluent_avro.py","services/refinement-processor/src/refinement_processor/adapters/drop_metrics.py","services/refinement-processor/src/refinement_processor/adapters/health_server.py","services/refinement-processor/src/refinement_processor/adapters/kafka_stream.py","services/refinement-processor/src/refinement_processor/adapters/schema_registry.py","services/refinement-processor/src/refinement_processor/adapters/spark_session.py","services/refinement-processor/src/refinement_processor/application/__init__.py","services/refinement-processor/src/refinement_processor/application/clean_live_positions.py","services/refinement-processor/src/refinement_processor/application/ports.py","services/refinement-processor/src/refinement_processor/domain/__init__.py","services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py","services/refinement-processor/src/refinement_processor/domain/drop_reason.py","services/refinement-processor/src/refinement_processor/domain/registered_schema.py","services/refinement-processor/src/refinement_processor/domain/tests/__init__.py","services/refinement-processor/src/refinement_processor/domain/tests/test_cleaning_rules.py","services/refinement-processor/src/refinement_processor/domain/vehicle_cleaning_processor.py","services/refinement-processor/src/refinement_processor/health.py","services/refinement-processor/src/refinement_processor/log.py","services/refinement-processor/src/refinement_processor/settings.py","services/refinement-processor/src/refinement_processor/tests/__init__.py","services/refinement-processor/src/refinement_processor/tests/conftest.py","services/refinement-processor/src/refinement_processor/tests/test_cleaning_integration.py","services/refinement-processor/src/refinement_processor/tests/test_drop_metrics.py","services/refinement-processor/src/refinement_processor/tests/test_drop_metrics_integration.py","services/refinement-processor/src/refinement_processor/tests/test_health.py","services/refinement-processor/src/refinement_processor/tests/test_log.py","services/refinement-processor/src/refinement_processor/tests/test_package_layout.py","services/refinement-processor/src/refinement_processor/tests/test_settings.py","sgconfig.yml","tests/browser/event-log.ts","tests/browser/feed-burst.spec.ts","tests/browser/feed-properties.spec.ts","tests/browser/publish-scenario.ts","uv.lock"]
covered_digest: "v4:sha256:e6ad47cc0778ef2bf2e8e698344eda7f27c8ba6fa601b985f647e1fa927a8c3a"
behavior_unverified: 1
overrides_applied: 0
decision_coverage:
  honored: 25
  total: 25
  not_honored: []
behavior_unverified_items:
  - truth: "A standing Vehicle's trail head neither flickers nor vanishes against the 3 s playhead delay"
    test: "With the cluster held open on the live feed, watch a tram or metro standing at a stop for a minute."
    expected: "Its dot and trail head stay in place without flickering or disappearing."
    why_human: "A standing Vehicle now adds a point about every 4 s and the playhead trails by 3 s; whether that shows is visual."
human_verification:
  - test: "03-12: With the cluster held open on the live feed, watch a tram or metro standing at a stop for a minute."
    expected: "Its dot and trail head stay in place without flickering or disappearing."
    why_human: "A standing Vehicle now adds a point about every 4 s and the playhead trails by 3 s; whether that shows is visual."
  - test: "03-11: With the console open at http://127.0.0.1:18473 (cluster held open with `fish scripts/cluster/cluster.fish open`), run `mise exec -- kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server`, watch the page reconnect, then run `fish scripts/cluster/cluster.fish close`."
    expected: "Vehicles and trails reappear without lines jumping back along old points, and trails keep moving; nothing stays invisible."
    why_human: "What the map looks like across a reconnect is visual."
  - test: "Prohibition 03-02: MUST NOT record a PASS or FALLBACK verdict for a figure not measured on the shipped jar set with the whole stack running, nor leave a run that missed out of the record. Confirm it held."
    expected: "Verifier's non-authoritative reading: held. The record names the image digest and the running pods, and discloses that run 1's lag figure was recomputed. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition; interactive mode needs the user's resolution."
  - test: "Prohibition 03-06: MUST NOT write to, trim or reshape the raw event log, its topic settings or its subject. Confirm it held."
    expected: "Verifier's non-authoritative reading: held. VehiclePosition.avsc is unchanged over the phase, and the raw KafkaTopic and raw record entry have no removed lines. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition."
  - test: "Prohibition 03-08: MUST NOT change, smooth or invent any field of a kept report other than capping event_time and adding rule_version. Confirm it held."
    expected: "Verifier's non-authoritative reading: held. encode_clean_records copies every raw field, and an integration test compares the whole record. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition."
  - test: "Prohibition 03-09: MUST NOT drop a report without counting it under exactly one reason. Confirm it held."
    expected: "Verifier's non-authoritative reading: held for dropped reports. A replayed batch is counted again (README, Limits). unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition."
  - test: "Prohibition 03-10: MUST NOT serve raw, uncleaned reports when the Clean event log is empty or unavailable. Confirm it held."
    expected: "Verifier's non-authoritative reading: held. The consumer reads one configured topic, defaulting to the Clean topic, with no fallback. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition."
  - test: "Prohibition 03-11 (a): MUST NOT keep a second copy of a moved event rule in the browser or console-server as a safety net. Confirm it held, given that RecentPositionsBuffer still skips a point that is not newer."
    expected: "Verifier's non-authoritative reading: held. That condition is the backlog's point spacing and existed before the phase; only the time cap was removed from it. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition with one borderline case."
  - test: "Prohibition 03-11 (b): MUST NOT remove a view rule (gap break, silent-vehicle removal, trail window and point limits) along with the event rules. Confirm it held."
    expected: "Verifier's non-authoritative reading: held. All are in vehicle-state.ts and covered by Vitest. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition."
  - test: "Prohibition 03-12: MUST NOT report the cluster healthy while no report reaches the console stream. Confirm it held."
    expected: "Verifier's non-authoritative reading: held. The probe returned 1 on a backlog-only stream and 0 on a stream with a vehicle-position event. unverified-prohibition, human review recommended."
    why_human: "Judgment-tier prohibition."
---

# Phase 3: Refinement processor, live path. Verification Report

## Resolution (2026-12-07, after this report)

The user accepted the eight judgment-tier prohibitions and did both visual checks: the map "super smooth", and the
reconnect across a `console-server` restart passed. The status above is theirs, not a new verifier run.

The first visual check failed at first: the map stuttered because the processor's batches ran past their 1 s trigger and
the playhead halted on uneven arrivals. Fixed in `55b7f1b` (playhead) and `9d3500b` (two shuffle partitions, memory bar
raised). Run after those: console client tests, processor unit and integration tests, the fast gate, and
`cluster-smoke.spec.ts` (10 passed; the zoom case timed out twice in that run and passed alone). Not run after them:
the full gate, and the `rushmore`, `review-tests` and `review-comments` reviews of the two commits.

**Phase Goal:** `refinement-processor` removes duplicates and impossible jumps from the live stream into the Clean event log, `console-server` serves from that log, and the browser no longer holds the event logic.
**Verified:** 2026-12-07T15:04:33Z, HEAD 82eb14e
**Status:** human_needed
**Re-verification:** No, initial verification

No gap was found. The goal holds in the code and on the live feed. What is left is two visual checks and the user's resolution of eight judgment-tier prohibitions.

## Goal Achievement

### Observable Truths

Rows 1 to 4 are the roadmap success criteria. The rest are plan must-haves, merged where they restate each other.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | PySpark memory and latency measured and recorded before `refinement-processor` is written | VERIFIED | `docs/spikes/SPIKE-06-pyspark-live-cleaning.md`, `Verdict: PASS`, committed 758605f (16:19) before the first processor source 62f7c52 (18:23) |
| 2 | A burst with duplicates and an impossible jump gives one copy and no jump on the Clean log, each record with `rule_version` | VERIFIED | `build/03-13-stack.log` 5 passed incl. the burst spec; `test_cleaning_integration.py` asserts `rule_version`; live capture below with 0 violations |
| 3 | `console-server` consumes the Clean log, not the raw topic | VERIFIED | `KafkaSettingsRecord` default is the Clean topic, no override in `deploy/`; consumer typed `CleanVehiclePosition`, rejects other types |
| 4 | The moved event rules are listed and absent from the browser; view rules stay | VERIFIED | `vehicle-state.ts` has none of the five rules; gap break, silent removal and limits stay. See the note below on "listed" |
| 5 | New packages and jars approved by the user before install | VERIFIED | User message "approved" at 2026-12-06T12:21:31Z in the session transcript; first install commit 0f73e13 at 13:34:45Z |
| 6 | Image holds pyspark 4.1.3, unused jars deleted, patched jars added by SHA-256 | VERIFIED | `pyproject.toml` pin; `Dockerfile` `ADD --checksum` and `rm` steps |
| 7 | One report passes through the PySpark image as a hardened pod | VERIFIED | Superseded by the deployed processor, observed running |
| 8 | Image passes `trivy image` with narrowed, expiring acceptances | VERIFIED | `build/03-13-gate-images.log` "gate: images passed"; only comments changed since |
| 9 | ADR 0018 records PySpark with the spike result | VERIFIED | `docs/adr/tech/0018-live-cleaning-pyspark.md` |
| 10 | No `package-info.java` or `NullMarkedPackagesTest`; NullAway still covers every package | VERIFIED | `rg --files` finds none; `NullAway:AnnotatedPackages` in `build.gradle.kts`. The planted-null proof is the executor's record, not repeated |
| 11 | `console-server` is hexagonal, named by kind, with no nested types, held by ArchUnit | VERIFIED | `ArchitectureTest.java` read; gate run today. The planted violations are the executor's record |
| 12 | `hfp-feed-ingest` is hexagonal, held by import-linter | VERIFIED | `lint-imports` run now: all contracts kept (both Python services) |
| 13 | SQL strings and stream I/O in the processor core fail the gate | VERIFIED | `ast-grep test` 4 passed, `ast-grep scan` exit 0, run now; `gate.fish` step `sql-strings` |
| 14 | Clean topic and subject: raw fields plus `rule_version`, 1 h retention with a byte cap | VERIFIED | `CleanVehiclePosition.avsc`, `topics.yaml`, `event-log.json`; 56 check tests passed now |
| 15 | The cleaning rules and their boundaries (cap 5 s, repeat 3 s, 60 m/s, 10 s) | VERIFIED | `cleaning_rules.py` read; processor unit tests passed today |
| 16 | Processor writes kept reports with the same key; first offset wins; no-coordinate reports kept; undecodable skipped | VERIFIED | `vehicle_cleaning_processor.py`, `confluent_avro.py`, integration cases |
| 17 | Per-Vehicle state survives a container restart | VERIFIED | `test_after_a_restart_of_the_processor_...` passed alone and in the full gate today (see warning 3) |
| 18 | Drops counted by reason in Prometheus, no dropped topic | VERIFIED | Read live today: duplicate, not_newer, same_position, impossible_jump, undecodable |
| 19 | Processor is live while the query reports, also with no data | VERIFIED | `test_health.py`, `test_drop_metrics_integration.py` |
| 20 | One deploy brings up the processor with topic and subjects | VERIFIED | `build/03-13-cluster-up.log`; pods Running today |
| 21 | `console-server` no longer caps a report's time | VERIFIED | `RecentPositionsBuffer.add` uses Event time; `add_eventTimeAfterIngestTime_keepsTheEventTime` |
| 22 | Stage ages include the processor | VERIFIED | `StageAgeMetrics` observes Clean records, which carry the raw Ingest time |
| 23 | 10 s gap join, silent-vehicle removal and trail limits stay | VERIFIED | `vehicle-store.test.ts`; Vitest passed today |
| 24 | A reconnect backlog replaces state, keeps the origin, discards waiting messages, empty clears | VERIFIED | Named cases in `vehicle-store.test.ts` and `use-vehicle-stream.test.ts` |
| 25 | The health wait fails when no report reaches the console stream | VERIFIED | `state.fish` read; probe run now against two stream files: backlog only gives 1, with a position gives 0 |
| 26 | A standing Vehicle's trail head neither flickers nor vanishes | PRESENT_BEHAVIOR_UNVERIFIED | No test; visual |
| 27 | Diagrams show the test broker and publisher as test only, and the built Clean path | VERIFIED | Both `.dfd.md` files; PNGs not re-rendered |
| 28 | Engineering records describe the layouts, processor, SQL ban and gate steps | VERIFIED | Artifact checks pass; Constitution and Router in the phase diff |
| 29 | At least 95% of reports reach `console-server` within 5 s, processor included | VERIFIED | Night reading re-queried from Prometheus, same figures; new daytime reading 99.95% once settled. See warning 2 |
| 30 | Full gate, image scan, stack specs and live specs have run | VERIFIED | `build/03-13-*.log`: "gate: full passed", "gate: images passed", 5 passed, 13 passed |

**Score:** 29/30 truths verified (1 present, behavior-unverified)

**Note on "listed" (row 4).** The five rules are enumerated only in planning records (`03-CONTEXT.md` D-02 to D-05, the `03-11-PLAN.md` truths, CLEAN-03). The user decided on 2026-12-06 to keep no list elsewhere (3a15569), and ROADMAP criterion 4 was not reworded.

### Required Artifacts and Key Links

All declared artifacts pass except two that were moved on purpose: the spike script (deleted by plan 02) and `StreamSubscriber.java` (now under `adapter/out/stream`, 0ef9346, which also supersedes the 03-04 wording "the web side is one adapter"). `verify.key-links` reports many links as unverified because it searches for the literal target path. The links were checked by hand through imports and references and are wired.

### Data-Flow Trace

| Path | Source | Real data | Status |
|------|--------|-----------|--------|
| raw topic, processor, Clean topic, consumer, SSE | live HSL feed | 107,901 `vehicle-position` events from 1,186 vehicles in 120 s | FLOWING |
| SSE to store to map | `create-vehicle-stream.ts`, `vehicle-store.ts` | `build/03-13-live.log` 13 passed | FLOWING |

### Behavioral Spot-Checks

Run on 2026-12-07, about 17:00 Helsinki time. Log: `build/03-verify-reading.log` (the per-minute and settled figures were read in follow-up queries).

| Behavior | Result | Status |
|----------|--------|--------|
| Live stream against the rules: duplicate, not newer, same position within 3 s, over 60 m/s within 10 s, over 5 s ahead of ingest | 0 of each in 107,901 events. The checker does report violations when the capture is doubled | PASS |
| Night reading of 2026-12-06 re-queried | share 1 at 5 s and 10 s, 65,281 reports, 1,437,065,216 bytes | PASS, matches PERFORMANCE.md |
| Daytime share within 5 s, 14:55 to 15:02 UTC | 0.9995, about 1,500 raw reports/s (388,489 delivered, 249,537 dropped in 7 min) | PASS |
| Daytime share, 10 min window starting at the resume | 0.831 at 5 s, 0.871 at 10 s | below 0.95, see warning 2 |
| Processor working set, daytime | 1,330,876,416 bytes max after the restart, bar 1,500,000,000 | PASS |
| Processor and console logs, last 20 min | no ERROR or skipped record | PASS |

Probe Execution: no `probe-*.sh` is declared by this phase.

### Requirements Coverage

A requirement counts as satisfied only when every plan declaring it is verified.

| Requirement | Plans | Status | What is open |
|-------------|-------|--------|--------------|
| SPIKE-06 | 01, 02 | NEEDS HUMAN | Evidence complete; the 02 prohibition awaits resolution. Already ticked in REQUIREMENTS.md |
| CLEAN-01 | 05 to 09, 12, 13 | NEEDS HUMAN | 06, 08, 09 prohibitions; 12 standing-vehicle check |
| CLEAN-02 | 03, 04, 10, 12, 13, 14 | NEEDS HUMAN | 10 prohibition; 12 standing-vehicle check |
| CLEAN-03 | 11, 12, 13 | NEEDS HUMAN | 11 reconnect check and prohibitions; 12 standing-vehicle check |

No orphaned requirement.

### Test Quality Audit

| Area | Linked Req | Skipped | Circular | Assertion level | Verdict |
|------|-----------|---------|----------|-----------------|---------|
| Processor unit and integration tests | CLEAN-01 | 0 | none seen | value and behavior | adequate |
| Console-server consumer and buffer tests | CLEAN-02 | 0 | none seen | value | adequate |
| Vehicle Vitest tests | CLEAN-03 | 0 | none seen | value and behavior | adequate |
| `feed-burst.spec.ts`, `feed-properties.spec.ts` | CLEAN-01 to 03 | 0 | none (literal counts) | behavior | adequate |

The live specs exclude "a building tile already received", an item open since phase 2.

### Anti-Patterns and Warnings

No `TBD`, `FIXME` or `XXX` in the files the phase changed.

| # | Finding | Severity |
|---|---------|----------|
| 1 | A batch replayed after a processor restart can write records to the Clean log twice (README, Limits). Neither the live path of `console-server` nor the browser filters them now: `applyPoint` appends an older point and `latest` takes the older message. Read from the code, not shown on screen. The processor did restart at today's cluster resume (exit 1 after probe timeouts, 5 restarts since the deploy) | Warning |
| 2 | After a resume the target is missed for several minutes: the 5 s share per minute was 0 to 0.77 from 14:50 to 14:54, then 0.95 or higher | Warning |
| 3 | The processor restart integration test failed once earlier today and passed on later runs; no cause is recorded | Warning |
| 4 | Phase-close reviews: the rushmore review covered about 100 of 216 files; no saved report of the Full-depth `/review-tests` run was found (commit 3360152 says its findings were closed); role words `Processor`, `State` and `Handler` are still `unapproved` | Warning |
| 5 | `.planning/WINDOWS.md` entries 7 and 8 are out of date, see below | Warning |
| 6 | `services/refinement-processor/Dockerfile:88` has a `TODO` with no follow-up reference | Info |
| 7 | CLEAN-03 in REQUIREMENTS.md still says "OPEN: the final list is settled when Phase 3 is discussed" | Info |

### WINDOWS.md against STATE.md

STATE.md is right. Entries 7 and 8 say the stack specs never ran; they were true when written during plan 12. The specs later passed 5 of 5 (`deferred-items.md`, "Closed 2026-12-06", 6.9 min) and again in plan 13 (`build/03-13-stack.log`, 7.1 min, including `feed-burst` and both `feed-properties` cases named by the entries). Both entries can be marked fixed. Entry 6 stays open for the reconnect check; its other half, "the map zooms in under the pointer", passed in `build/03-13-live.log`. WINDOWS.md was not edited.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (25 of 25).

### Human Verification Required

The ten items in the frontmatter: the standing-vehicle check, the reconnect check, and eight prohibition confirmations, each with the verifier's reading.

---

_Verified: 2026-12-07T15:04:33Z_
_Verifier: Claude (gsd-verifier)_
