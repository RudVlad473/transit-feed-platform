---
phase: 01-thin-path
verified: 2026-12-03T14:15:00Z
status: passed
score: 32/32 must-haves verified
covered_files: [".dockerignore",".githooks/pre-commit",".github/workflows/gate.yml",".github/workflows/supply-chain.yml",".github/workflows/thin-path-e2e.yml",".gitignore",".planning/phases/01-thin-path/01-01-PLAN.md",".planning/phases/01-thin-path/01-01-SUMMARY.md",".planning/phases/01-thin-path/01-02-PLAN.md",".planning/phases/01-thin-path/01-02-SUMMARY.md",".planning/phases/01-thin-path/01-03-PLAN.md",".planning/phases/01-thin-path/01-03-SUMMARY.md",".planning/phases/01-thin-path/01-04-PLAN.md",".planning/phases/01-thin-path/01-04-SUMMARY.md",".planning/phases/01-thin-path/01-05-PLAN.md",".planning/phases/01-thin-path/01-05-SUMMARY.md",".planning/phases/01-thin-path/01-06-PLAN.md",".planning/phases/01-thin-path/01-06-SUMMARY.md",".planning/phases/01-thin-path/01-07-PLAN.md",".planning/phases/01-thin-path/01-07-SUMMARY.md",".planning/phases/01-thin-path/01-08-PLAN.md",".planning/phases/01-thin-path/01-08-SUMMARY.md",".planning/phases/01-thin-path/01-09-PLAN.md",".planning/phases/01-thin-path/01-09-SUMMARY.md",".planning/phases/01-thin-path/01-10-PLAN.md",".planning/phases/01-thin-path/01-10-SUMMARY.md",".planning/phases/01-thin-path/01-11-PLAN.md",".planning/phases/01-thin-path/01-11-SUMMARY.md",".planning/phases/01-thin-path/01-12-PLAN.md",".planning/phases/01-thin-path/01-12-SUMMARY.md",".planning/phases/01-thin-path/01-13-PLAN.md",".planning/phases/01-thin-path/01-13-SUMMARY.md",".planning/phases/01-thin-path/01-14-PLAN.md",".planning/phases/01-thin-path/01-14-SUMMARY.md",".planning/phases/01-thin-path/01-15-PLAN.md",".planning/phases/01-thin-path/01-15-SUMMARY.md",".planning/phases/01-thin-path/01-16-PLAN.md",".planning/phases/01-thin-path/01-16-SUMMARY.md",".planning/phases/01-thin-path/01-17-PLAN.md",".planning/phases/01-thin-path/01-17-SUMMARY.md",".planning/phases/01-thin-path/01-18-PLAN.md",".planning/phases/01-thin-path/01-18-SUMMARY.md",".planning/phases/01-thin-path/01-19-PLAN.md",".planning/phases/01-thin-path/01-19-SUMMARY.md",".planning/phases/01-thin-path/01-20-PLAN.md",".planning/phases/01-thin-path/01-20-SUMMARY.md",".planning/phases/01-thin-path/01-21-PLAN.md",".planning/phases/01-thin-path/01-21-SUMMARY.md",".planning/phases/01-thin-path/01-22-PLAN.md",".planning/phases/01-thin-path/01-22-SUMMARY.md",".planning/phases/01-thin-path/01-23-PLAN.md",".planning/phases/01-thin-path/01-23-SUMMARY.md",".planning/phases/01-thin-path/01-24-PLAN.md",".planning/phases/01-thin-path/01-24-SUMMARY.md",".planning/phases/01-thin-path/01-25-PLAN.md",".planning/phases/01-thin-path/01-25-SUMMARY.md",".planning/phases/01-thin-path/01-26-PLAN.md",".planning/phases/01-thin-path/01-26-SUMMARY.md",".planning/phases/01-thin-path/01-27-PLAN.md",".planning/phases/01-thin-path/01-27-SUMMARY.md",".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md",".trivyignore.yaml",".zed/tasks.json","CLAUDE.md","CONTEXT.md","README.md","contracts/event-log.json","contracts/vehicle-backlog-event.schema.json","contracts/vehicle-position-event.schema.json","deploy/base/console-server/deployment.yaml","deploy/base/console-server/kustomization.yaml","deploy/base/console-server/service-metrics.yaml","deploy/base/console-server/service.yaml","deploy/base/console-server/serviceaccount.yaml","deploy/base/fluent-bit/daemonset.yaml","deploy/base/fluent-bit/fluent-bit.yaml","deploy/base/fluent-bit/kustomization.yaml","deploy/base/fluent-bit/pvc.yaml","deploy/base/fluent-bit/serviceaccount.yaml","deploy/base/hfp-feed-ingest/deployment.yaml","deploy/base/hfp-feed-ingest/kustomization.yaml","deploy/base/hfp-feed-ingest/serviceaccount.yaml","deploy/base/kafka/kafka.yaml","deploy/base/kafka/kustomization.yaml","deploy/base/kafka/nodepool.yaml","deploy/base/kafka/topics.yaml","deploy/base/prometheus/clusterrole.yaml","deploy/base/prometheus/clusterrolebinding.yaml","deploy/base/prometheus/kustomization.yaml","deploy/base/prometheus/prometheus.yml","deploy/base/prometheus/rules.yml","deploy/base/prometheus/service.yaml","deploy/base/prometheus/serviceaccount.yaml","deploy/base/prometheus/statefulset.yaml","deploy/base/schema-registry/deployment.yaml","deploy/base/schema-registry/kustomization.yaml","deploy/base/schema-registry/service.yaml","deploy/base/schema-registry/serviceaccount.yaml","deploy/base/strimzi-operator/kustomization.yaml","deploy/base/strimzi-operator/namespace.yaml","deploy/components/hardened-workload/baseline/baseline.yaml","deploy/components/hardened-workload/baseline/kustomization.yaml","deploy/components/hardened-workload/kustomization.yaml","deploy/k3d/cluster.yaml","deploy/overlays/local-operators/kustomization.yaml","deploy/overlays/local-services/kustomization.yaml","deploy/overlays/local/kustomization.yaml","docs/adr/tech/0009-serving-gateway-spring-boot.md","docs/adr/tech/0010-console-frontend-and-map-stack.md","docs/adr/tech/0011-basemap-tiles-openfreemap.md","docs/diagrams/domain/position-flow.dfd.md","docs/diagrams/system/position-flow.dfd.md","docs/engineering-practices/CONSTITUTION.md","docs/engineering-practices/ENGINEERING_PREFERENCES.md","docs/engineering-practices/LESSONS_LEARNED.md","docs/engineering-practices/PERFORMANCE.md","docs/rushmore/entity-router-polyglot.md","docs/spikes/C-015-ingest-libraries.md","docs/spikes/C-019-partitions-and-retention.md","docs/stack/CONVENTIONS.md","docs/stack/DEFAULTS.md","mise.toml","project.toml","pyproject.toml","schemas/StopEvent.avsc","schemas/VehiclePosition.avsc","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_python_pins.py","scripts/checks/check_schema_regen.fish","scripts/checks/check_workload_spec.py","scripts/checks/gate.fish","scripts/checks/repo_tree.py","scripts/checks/tests/check_harness.py","scripts/checks/tests/conftest.py","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_check_python_pins.py","scripts/checks/tests/test_check_workload_spec.py","scripts/cluster/build_images.fish","scripts/cluster/check_console_assets.fish","scripts/cluster/close_cluster.fish","scripts/cluster/cluster_state.fish","scripts/cluster/down_cluster.fish","scripts/cluster/manage_schema_registry.py","scripts/cluster/open_cluster.fish","scripts/cluster/up_cluster.fish","scripts/cluster/with_cluster.fish","scripts/feed/analyse_report_capture.py","scripts/feed/capture_hfp_at.fish","scripts/feed/load_recorded_hfp.py","scripts/feed/measure_broker_lag.py","scripts/feed/measure_ingest_threads.py","scripts/feed/sample_hfp.py","scripts/generate/generate_python_models.py","services/console-client/.prettierignore","services/console-client/.prettierrc.json","services/console-client/Dockerfile","services/console-client/eslint.config.mjs","services/console-client/index.html","services/console-client/package.json","services/console-client/pnpm-lock.yaml","services/console-client/pnpm-workspace.yaml","services/console-client/src/app/app.tsx","services/console-client/src/app/styles.css","services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts","services/console-client/src/entities/vehicle/api/stream-event-name.ts","services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts","services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts","services/console-client/src/entities/vehicle/index.ts","services/console-client/src/entities/vehicle/model/backlog-kind.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.ts","services/console-client/src/entities/vehicle/model/vehicle-state.ts","services/console-client/src/entities/vehicle/model/vehicle-store.test.ts","services/console-client/src/entities/vehicle/model/vehicle-store.ts","services/console-client/src/pages/live-vehicles/api/fetch-basemap-style.ts","services/console-client/src/pages/live-vehicles/api/use-basemap-style.test.ts","services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts","services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts","services/console-client/src/pages/live-vehicles/config/basemap.ts","services/console-client/src/pages/live-vehicles/config/buildings.ts","services/console-client/src/pages/live-vehicles/config/ground.ts","services/console-client/src/pages/live-vehicles/config/lighting.ts","services/console-client/src/pages/live-vehicles/config/trail-style.ts","services/console-client/src/pages/live-vehicles/config/view.ts","services/console-client/src/pages/live-vehicles/index.ts","services/console-client/src/pages/live-vehicles/lib/building-feature.test.ts","services/console-client/src/pages/live-vehicles/lib/create-buildings-layer.ts","services/console-client/src/pages/live-vehicles/lib/create-deck-metrics-props.ts","services/console-client/src/pages/live-vehicles/lib/create-frame-layers.test.ts","services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts","services/console-client/src/pages/live-vehicles/lib/create-ground-layer.ts","services/console-client/src/pages/live-vehicles/lib/create-trails-layer.ts","services/console-client/src/pages/live-vehicles/lib/debug-flag.test.ts","services/console-client/src/pages/live-vehicles/lib/debug-flag.ts","services/console-client/src/pages/live-vehicles/lib/format-metrics.test.ts","services/console-client/src/pages/live-vehicles/lib/format-metrics.ts","services/console-client/src/pages/live-vehicles/lib/frame-stats.test.ts","services/console-client/src/pages/live-vehicles/lib/frame-stats.ts","services/console-client/src/pages/live-vehicles/lib/lighting-effects.ts","services/console-client/src/pages/live-vehicles/lib/remove-style-layers.test.ts","services/console-client/src/pages/live-vehicles/lib/remove-style-layers.ts","services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-colour.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.ts","services/console-client/src/pages/live-vehicles/ui/attribution.tsx","services/console-client/src/pages/live-vehicles/ui/debug-readout.tsx","services/console-client/src/pages/live-vehicles/ui/legend-entry.tsx","services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx","services/console-client/src/pages/live-vehicles/ui/panel-style.ts","services/console-client/src/pages/live-vehicles/ui/trail-control.tsx","services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx","services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx","services/console-client/src/shared/api/index.ts","services/console-client/src/shared/api/vehicle-backlog-event.d.ts","services/console-client/src/shared/config/index.ts","services/console-client/src/shared/config/project-settings.ts","services/console-client/src/shared/lib/equirectangular.test.ts","services/console-client/src/shared/lib/index.ts","services/console-client/steiger.config.ts","services/console-client/tsconfig.json","services/console-client/vite.config.ts","services/console-server/Dockerfile","services/console-server/build.gradle.kts","services/console-server/config/checkstyle/checkstyle.xml","services/console-server/gradle.lockfile","services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java","services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java","services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java","services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java","services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java","services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/StageAgeObserver.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/stream/StreamEventName.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleBacklogEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java","services/console-server/src/main/resources/application.yml","services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java","services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java","services/console-server/src/test/java/dev/transitfeed/console/domain/RecentPositionsTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/StageAgeObserverTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionConsumerTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBacklogTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java","services/console-server/src/test/java/dev/transitfeed/console/web/ManagementEndpointsTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/StaticAssetCachingTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java","services/console-server/src/test/resources/application.properties","services/console-server/src/test/resources/junit-platform.properties","services/console-server/src/test/resources/spring.properties","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/README.md","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/src/hfp_feed_ingest/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/accept.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/event_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/health_server.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_event_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/generated/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/src/hfp_feed_ingest/health.py","services/hfp-feed-ingest/src/hfp_feed_ingest/ingest.py","services/hfp-feed-ingest/src/hfp_feed_ingest/log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/models.py","services/hfp-feed-ingest/src/hfp_feed_ingest/normalize.py","services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/feed_payload.py","services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/tests/test_topic.py","services/hfp-feed-ingest/src/hfp_feed_ingest/parsing/topic.py","services/hfp-feed-ingest/src/hfp_feed_ingest/record.py","services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/__init__.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/hsl_example.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_accept.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_normalize.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_record.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_settings.py","services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_tracer_one_report.py","settings.gradle.kts","tests/browser/cluster-smoke.spec.ts","tests/browser/debug-readout.spec.ts","tests/browser/eslint.config.mjs","tests/browser/package.json","tests/browser/perf/frame-baseline.mjs","tests/browser/perf/trace-zoom.mjs","tests/browser/playwright.config.ts","tests/browser/pnpm-lock.yaml","tests/browser/tsconfig.json","tests/e2e/build.gradle.kts","tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java","tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java","tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java","tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java","tests/e2e/src/test/resources/junit-platform.properties","tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:04fc02924b1eee756e37b820d21d0bdb0c59f50b0027c4773b2cd74acd863539"
behavior_unverified: 0
overrides_applied: 2
overrides:
  - must_have: "SPIKE-02: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average, from a recording started at 08:00 Helsinki time"
    reason: "C-019 ran 6 of 12 cells on a 14:55-15:55 Helsinki hour on a shared host; no count passed; the user chose partitions=1 as a judgment in plan 01-15 and accepted it as final on 2026-12-03."
    accepted_by: "RudVlad473"
    accepted_at: "2026-12-03"
  - must_have: "Plan 01-14: a pre-commit hook through core.hooksPath runs the fast gate"
    reason: "Carried from 01-UAT.md test 3: the hook is deliberately left off (core.hooksPath stays unset) because the fast gate took 311 s on every code commit; checks run by hand and in CI."
    accepted_by: "RudVlad473"
    accepted_at: "2026-12-03"
re_verification:
  previous_status: human_needed
  previous_score: 24/32
  gaps_closed:
    - "Cold start by one command (UAT test 2)"
    - "Pre-commit hook: left off by decision (UAT test 3, override)"
    - "Trails fade, buildings from zoom 14, building lighting, smooth motion, pan and zoom (UAT tests 1 and 8)"
    - "Serialised sends per emitter: existing tests go red when the guard is removed (3 of 3 runs)"
    - "SPIKE-02 deviations accepted (UAT test 5)"
    - "VER-05 G1 accepted for Phase 1 and carried to Phase 2 (UAT test 7)"
    - "Review obligations: 01-REVIEW-TESTS-LAST-THREE.md, and the Rushmore warnings copied into plan summaries (b0a3d80)"
    - "Fresh end-to-end run at HEAD: 5 of 5 passed"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "Plan 01-10: the consumer skips an undecodable record and the next one still arrives (the code is there, no test holds it; VER-05 G1)"
    addressed_in: "Phase 2"
    evidence: "ROADMAP Phase 2 success criterion 6: a console-server integration test sends foreign bytes and then a valid record (VER-12); accepted by the user, 01-UAT.md test 7"
  - truth: "A visitor without WebGL2 gets a blank page"
    addressed_in: "Phase 4"
    evidence: "SERVE-09"
  - truth: "A vehicle that stops reporting stays on the map; no stale-feed banner"
    addressed_in: "Phase 4"
    evidence: "SERVE-07, SERVE-08"
advisory:
  - finding: "hfp-feed-ingest:dev has one HIGH with a fix available (zlib1g CVE-2026-85091, fixed in 1:1.2.13.dfsg-1+deb12u1), so the trivy-images step of gate.fish --e2e and --scan fails at HEAD"
    category: security
    reason: "Not a phase must-have. Add zlib1g to the Dockerfile's --only-upgrade list, or accept it with an expiry in .trivyignore.yaml"
    evidence_status: "trivy image hfp-feed-ingest:dev exited 1 on 2026-12-03"
  - finding: "The last GitHub Actions runs (2026-11-30, origin/main 9007a84) are red: gate on hadolint, thin-path-e2e on trivy-images. HEAD is 162 commits ahead and has never run there"
    category: other
    reason: "hadolint passes locally at HEAD; the image scan does not (above). A push is needed to know what CI says"
    evidence_status: "gh run view --log-failed, runs 46504300506 and 46504300575"
  - finding: "Two live browser specs failed in the full run and passed when rerun alone: the zoom spec hit its 120 s limit during the closing screenshot, and the ?debug=1 spec failed creating its browser context"
    category: other
    reason: "Test-harness fragility under software WebGL; the zoom assertion had already passed. The configured retries: 1 was switched off for this run"
    evidence_status: "playwright --retries=0: 12 of 14, then 2 of 2"
  - finding: "WR-02 and WR-03 of 01-REVIEW-DISPOSITION.md still hold after the ingest refactor: mqtt_feed.py subscribes on any CONNACK reason code, and the producer sets acks=all without enable.idempotence"
    category: other
    reason: "Review warnings, no failing test; 33 of 35 dispositions in that file still read open"
    evidence_status: "code read; no behavior test run"
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-12-03 (HEAD 9ee4e45; one untracked todo file in the tree, untouched)
**Status:** passed
**Re-verification:** Yes. The previous report (HEAD bbc4f87, human_needed, 24/32) left 6 behavior-unverified truths, 2 uncertain ones and several decisions. 01-UAT.md (8 of 8) answers the items put to the user.

## Summary

The goal is achieved at HEAD. I ran the end-to-end test (5 of 5), the running cluster serves the live stream, and the one-way door checks pass. No gap, no new human item. Four warnings are listed under Advisory. The one most likely to bite next is that the ingest image now fails its vulnerability scan.

Production code under `services`, `contracts`, `schemas`, `deploy` and `project.toml` has not changed since 15ad7e3, the build the user looked at: `git diff 15ad7e3..HEAD` over those paths and `tests` shows two console-server test files only. The visual answers of UAT 1 and 8 therefore describe HEAD's code.

### What I ran myself

| Check | Result |
| --- | --- |
| `gate.fish --fast` | exit 0, 22 steps PASS, 172 s |
| `./gradlew :tests:e2e:test --rerun` | 5 of 5 passed, order seed 90503741779590014. Today's image build logs end in the IDs of the images tested |
| `./gradlew :console-server:cleanTest :console-server:check` | exit 0, 78 passed, 0 failed, 0 skipped; `verifyClosedSetRule`, `verifyKafkaClients` ran |
| `verifyKafkaClients -PkafkaClientsVersion=4.4.0` | exit 1 with the pin's own message |
| ingest `pytest -q` | 211 passed |
| `pytest scripts/checks/tests` | 226 passed |
| client vitest | 13 files, 158 passed (shuffled, seed 1796304792142) |
| `check_schema_regen.fish` | exit 0 |
| `osv-scanner` (lockfiles), `trivy fs` | exit 0 |
| `trivy image` on the three `:dev` images | console-server, console-client clean; hfp-feed-ingest exit 1 (1 HIGH) |
| Cluster, through `with_cluster.fish` | 10 pods 1/1 Running; `/readyz` 200; 5 s of the stream: one `vehicle-backlog` frame first, 7,409 `vehicle-position` events; 0 `ERROR` lines in the last 2,000 ingest log lines |
| Playwright, all 14 `@live` specs, `--retries=0` | 12 passed, 2 failed (23.9 min); both passed rerun alone |
| Flip in a disposable copy: one-drain-per-subscriber guard removed | `VehicleStreamBroadcasterTest` green before, red 3 of 3 after |
| Debt markers and TODO/HACK/PLACEHOLDER `rg` over source, deploy, scripts | no match |

The cluster was paused again after each use. The copy and the browser artifacts I made were trashed.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 static: manifests define Kafka (Strimzi 1.3.1, Kafka 4.3.2, RF 1), registry and services; requests, limits, probes; no credential in image or repository | VERIFIED | `workload-*`, `image-digests`, `exposed-services`, `service-accounts`, `gitleaks` PASS; `kafka.yaml` 4.3.2, factor 1 |
| 2 | SC1 live: one command takes a host with no cluster to the running platform | VERIFIED (recorded run) | UAT 2: exit 0, 725 s, /readyz 200, Docker cache kept so not a bare host. The current cluster's creation time (11:02:48Z) is consistent with that start. `up_cluster.fish` changed afterwards (a lock re-exec and paused-state handling; the create path is untouched in the diff), and I have seen no cold start of the changed script |
| 3 | SC2: live HSL vehicles as `TripsLayer` trails on a tilted dark OpenFreeMap basemap with attribution | VERIFIED | Live specs (attribution, canvas, opening view pitch 45 zoom 13, trips layer) passed; stream read; UAT 1 |
| 4 | SC2: 3D buildings from zoom 14 | VERIFIED (human) | `visible: zoom >= BUILDINGS.VISIBLE_FROM_ZOOM`; tile and worker specs passed; UAT 1 and 8 |
| 5 | SC2: the browser reaches only console-server and the map origin | VERIFIED | `@live the page contacts only console-server and the map origin` and the response-header spec passed |
| 6 | SC3: the Testcontainers end-to-end test passes (ACC-01) | VERIFIED | Run by me, 5 of 5 |
| 7 | SC4: the `0055/01216` test shows the key comes from the topic, not the payload's `oper` | VERIFIED | `test_ingest.py`, `test_record.py`; e2e `divergentOper_stillKeysByTopicOperator` passed |
| 8 | SC4: topic and subject names, Drill subject included, recorded | VERIFIED | `contracts/event-log.json`; `event-log-registry` PASS |
| 9 | SC4: compatibility set per subject and its check passes | VERIFIED | `BACKWARD_TRANSITIVE` per subject; the e2e stack runs `check-compat` and the run passed |
| 10 | SC4: Avro regenerates for Java and Python with no diff | VERIFIED | `check_schema_regen.fish` exit 0 |
| 11 | SC4: partitions and retention come from the recorded SPIKE-02 result | PASSED (override) | `partitions: 1`, `retention_days: 2`, with the record cited; a user judgment, not a measured pass |
| 12 | SC4: SPIKE-01 result recorded before the ingest was written | VERIFIED | `docs/spikes/C-015-ingest-libraries.md` |
| 13 | SC4: push-stream JSON Schema exists, TypeScript types regenerate with no diff | VERIFIED | Two schemas; regen exit 0 |
| 14 | SC4: `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | VERIFIED | ingest suite passed |
| 15 | SC5: CI fails on an undigested image, unpinned Python dependency, other `kafka-clients`, totality violation | VERIFIED | Check scripts and their failure tests passed; pin gate seen red; `gate.yml` runs `gate.fish --full`. The mechanism, not a current CI run (see Advisory) |
| 16 | SC5: suites pass alone, randomized, injected clock, no live network | VERIFIED | Vitest, JUnit, pytest and e2e runs above. Clock injection not inspected per test |
| 17 | Plan 01-14: pre-commit hook runs the fast gate | PASSED (override) | `core.hooksPath` unset by decision (UAT 3) |
| 18 | Plan 01-07: a human confirmed the one-way contract set | VERIFIED (carried) | `contracts/`, `schemas/` unchanged since |
| 19 | ADR 0009: bounded pool, heartbeats, drop policy, 503 above cap, stuck-send watchdog | VERIFIED | `VehicleStreamBroadcasterTest` cases among the 78 |
| 20 | SERVE-10: a backlog frame first on connect | VERIFIED | Seen on the live stream; `VehicleStreamBacklogTest` |
| 21 | SERVE-10: trails built in the browser, bounded in length and age, with breaks | VERIFIED | `vehicle-store.test.ts`, `vehicle-backlog.test.ts` passed |
| 22 | SERVE-10: `TripsLayer` with the example's props between ground and buildings, no head marker | VERIFIED | Read `create-frame-layers.ts`, `create-trails-layer.ts` |
| 23 | SERVE-10: the map runs 3 s behind, nothing extrapolated | VERIFIED | `trail-playhead.test.ts` |
| 24 | SERVE-10: trails coloured by mode | VERIFIED | `trail-colour.test.ts` |
| 25 | SERVE-10: trails fade head to tail | VERIFIED (human) | UAT 1 and 8, "approved, no stutter": one general approval, not a reading per property. Same for rows 26 to 28 |
| 26 | G-01-8: smooth motion, no jumps | VERIFIED (human) | UAT 8; gap marked resolved |
| 27 | G-01-1: pan and zoom smooth, acceptable frame rate | VERIFIED (human) | UAT 1; gap marked resolved. No frame figure recorded with it |
| 28 | Plan 01-25: buildings lit, ground layer kept, `hide_3d` shell not drawn | VERIFIED (human) | UAT 1 and 8; `building-feature.test.ts` |
| 29 | Plan 01-25: the map zooms in under the pointer | VERIFIED | Assertion passed in both runs; the full run's test then timed out in the screenshot |
| 30 | SERVE-10: no console error, page error or policy violation while trails animate | VERIFIED | Live spec passed |
| 31 | Plan 01-26: dots, dead reckoning, darkening and old style loader gone | VERIFIED | `rg` for the old names: no match |
| 32 | ADR 0009: sends to one emitter are serialised | VERIFIED | With the guard removed, `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest` failed 3 of 3 (the order assertion once, the drop count twice). No test asserts non-overlap directly |

**Score:** 32/32 (2 by override, 0 behavior-unverified).

### Required Artifacts

`gsd-tools verify.artifacts` and `verify.key-links` over the 27 plans report many misses. They come from later moves (client feature folders, `scripts/` subfolders, ingest `src/`, `services/` prefix) and from removals (`darkBasemap`, dead reckoning, `config.json`, `check_test_map.py`). I checked the current successors for the areas below, not each of the reported paths one by one.

| Artifact | Status | Details |
| --- | --- | --- |
| `services/hfp-feed-ingest/src/hfp_feed_ingest/**` | VERIFIED | suite, e2e, live data |
| `services/console-server/**` | VERIFIED | module check, e2e |
| `services/console-client/src/**` | VERIFIED | tsc, lint, vitest, live specs |
| `tests/e2e/**` | VERIFIED | run |
| `deploy/**`, `contracts/**`, `schemas/**`, `scripts/checks/**` | VERIFIED | gate and check tests |
| `scripts/cluster/**` | VERIFIED (partly) | open, health wait and close exercised; the create path not re-run |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `VehiclePositionConsumer` | `VehicleStreamBroadcaster` | `broadcaster::publish`, `broadcaster::remember` (the plan pattern `broadcaster.publish` misses a method reference) | WIRED |
| controller and e2e tests | `contracts/*.schema.json` | `PushContract` | WIRED |
| `live-vehicles-page.tsx` | `vehicle-map.tsx` | `styleUrl` from `project.toml`, a build-time setting since 2026-12-02 | WIRED |
| `ThinPathStack` | readiness | `/readyz` on 8080 | WIRED |
| `.githooks/pre-commit` | `gate.fish --fast` | `core.hooksPath` | off by decision |

### Data-Flow Trace (Level 4)

| Artifact | Source | Status |
| --- | --- | --- |
| trails | HSL MQTT, ingest, Kafka, console-server SSE, browser store | FLOWING (stream read today) |
| buildings, basemap | OpenFreeMap tiles and style | FLOWING (live specs) |

### Probe Execution

Skipped: the phase declares no `probe-*.sh`.

### Requirements Coverage

All 29 IDs appear in plan `requirements:` frontmatter and map to Phase 1 in REQUIREMENTS.md. Plans also name VER-03, which the user dropped on 2026-12-02 (Descoped). No orphaned ID.

| Requirement | Status | Evidence |
| --- | --- | --- |
| PLAT-01 | SATISFIED (recorded) | row 2 |
| PLAT-02, PLAT-03 | SATISFIED | manifests; Kafka and registry running |
| PLAT-04, PLAT-05, PLAT-06, PLAT-07, PLAT-09 | SATISFIED | rows 1 and 15; `python-pins`, `uv-lock-*` PASS |
| EVT-01, EVT-02, EVT-04, EVT-05 | SATISFIED | rows 7 to 10 |
| EVT-03, EVT-06 | SATISFIED on a user judgment | row 11 |
| ING-01, ING-03 | SATISFIED | e2e, live stream, row 14 |
| SERVE-01, SERVE-02, SERVE-03, SERVE-10 | SATISFIED | rows 3 to 5, 19 to 32 |
| CONTRACT-01 | SATISFIED | row 13 |
| VER-01, VER-02, VER-06 | SATISFIED | rows 15 and 16; `mypy`, `ruff` PASS |
| VER-04 | SATISFIED, with accepted deviations | review rules 1 and 2 of the last three files accepted as they stand |
| VER-05 | ACCEPTED, not fully met | the console-layer ratio accepted (UAT 6); G1 deferred to Phase 2 (UAT 7) |
| SPIKE-01 | SATISFIED | row 12 |
| SPIKE-02 | PASSED (override) | row 11 |
| ACC-01 | SATISFIED | rows 2 and 6 |

Bookkeeping: 12 of the 29 rows read `Complete` in REQUIREMENTS.md and 17 still read `Pending`.

### Anti-Patterns Found

| Where | Pattern | Severity |
| --- | --- | --- |
| `services/hfp-feed-ingest/Dockerfile` | image fails the vulnerability scan | Warning |
| `tests/browser/*.spec.ts` | two specs failed once under software WebGL; one spec took 14.5 min | Warning |
| `adapters/tests/test_event_log.py`, `tests/test_ingest.py`, `tests/test_record.py`, `use-basemap-style.test.ts`, `create-frame-layers.test.ts` | added or moved by the quick tasks after the phase's reviews; their summaries say `/review-tests` and `/rushmore review` were not run | Info |
| `vehicle-map.tsx` | the comment on the memoized `DeckGL` element says no test holds that invariant | Info |
| `01-VALIDATION.md` | predates the refactors and the VER-03 removal | Info |
| Phase 2, VER-13 | removing `tests/e2e` also removes the one workflow-run home of the compatibility check (EVT-05) | Info |

Test quality: no skipped or disabled test found by `rg`. No mutation run beyond the single flip above.

### Human Verification Required

None. The earlier items are answered in 01-UAT.md.

### Not checked

- No cold start; the cluster was not deleted or rebuilt.
- No look at the map by me, no frame-rate or zoom measurement.
- `gate.fish --full`, `--e2e` and `--scan` were not run as such. I ran their parts listed above, except the frozen `pnpm install` steps, a separate `vite build` and the third-party image scan.
- `/review-tests` and `/rushmore review` were not run in this verification.
- 01-SECURITY.md was not re-audited against code changed after 2026-11-28.

### Gaps Summary

None.

---

_Verified: 2026-12-03_
_Verifier: Claude (gsd-verifier)_
