---
phase: 01-thin-path
verified: 2026-12-01T21:55:00Z
status: gaps_found
score: 22/31 must-haves verified
covered_files: [".githooks/pre-commit",".github/workflows/gate.yml",".github/workflows/supply-chain.yml",".github/workflows/thin-path-e2e.yml",".gitignore",".planning/phases/01-thin-path/01-01-PLAN.md",".planning/phases/01-thin-path/01-01-SUMMARY.md",".planning/phases/01-thin-path/01-02-PLAN.md",".planning/phases/01-thin-path/01-02-SUMMARY.md",".planning/phases/01-thin-path/01-03-PLAN.md",".planning/phases/01-thin-path/01-03-SUMMARY.md",".planning/phases/01-thin-path/01-04-PLAN.md",".planning/phases/01-thin-path/01-04-SUMMARY.md",".planning/phases/01-thin-path/01-05-PLAN.md",".planning/phases/01-thin-path/01-05-SUMMARY.md",".planning/phases/01-thin-path/01-06-PLAN.md",".planning/phases/01-thin-path/01-06-SUMMARY.md",".planning/phases/01-thin-path/01-07-PLAN.md",".planning/phases/01-thin-path/01-07-SUMMARY.md",".planning/phases/01-thin-path/01-08-PLAN.md",".planning/phases/01-thin-path/01-08-SUMMARY.md",".planning/phases/01-thin-path/01-09-PLAN.md",".planning/phases/01-thin-path/01-09-SUMMARY.md",".planning/phases/01-thin-path/01-10-PLAN.md",".planning/phases/01-thin-path/01-10-SUMMARY.md",".planning/phases/01-thin-path/01-11-PLAN.md",".planning/phases/01-thin-path/01-11-SUMMARY.md",".planning/phases/01-thin-path/01-12-PLAN.md",".planning/phases/01-thin-path/01-12-SUMMARY.md",".planning/phases/01-thin-path/01-13-PLAN.md",".planning/phases/01-thin-path/01-13-SUMMARY.md",".planning/phases/01-thin-path/01-14-PLAN.md",".planning/phases/01-thin-path/01-14-SUMMARY.md",".planning/phases/01-thin-path/01-15-PLAN.md",".planning/phases/01-thin-path/01-15-SUMMARY.md",".planning/phases/01-thin-path/01-16-PLAN.md",".planning/phases/01-thin-path/01-16-SUMMARY.md",".planning/phases/01-thin-path/01-17-PLAN.md",".planning/phases/01-thin-path/01-17-SUMMARY.md",".planning/phases/01-thin-path/01-18-PLAN.md",".planning/phases/01-thin-path/01-18-SUMMARY.md",".planning/phases/01-thin-path/01-19-PLAN.md",".planning/phases/01-thin-path/01-19-SUMMARY.md",".planning/phases/01-thin-path/01-20-PLAN.md",".planning/phases/01-thin-path/01-20-SUMMARY.md",".planning/phases/01-thin-path/01-21-PLAN.md",".planning/phases/01-thin-path/01-21-SUMMARY.md",".planning/phases/01-thin-path/01-22-PLAN.md",".planning/phases/01-thin-path/01-22-SUMMARY.md",".planning/phases/01-thin-path/01-23-PLAN.md",".planning/phases/01-thin-path/01-23-SUMMARY.md",".planning/phases/01-thin-path/01-24-PLAN.md",".planning/phases/01-thin-path/01-24-SUMMARY.md",".planning/phases/01-thin-path/01-25-PLAN.md",".planning/phases/01-thin-path/01-25-SUMMARY.md",".planning/phases/01-thin-path/01-26-PLAN.md",".planning/phases/01-thin-path/01-26-SUMMARY.md",".planning/phases/01-thin-path/01-27-PLAN.md",".planning/phases/01-thin-path/01-27-SUMMARY.md",".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md",".trivyignore.yaml",".zed/tasks.json","CONTEXT.md","README.md","contracts/event-log.json","contracts/vehicle-backlog-event.schema.json","contracts/vehicle-position-event.schema.json","deploy/base/console-server/config.json","deploy/base/console-server/deployment.yaml","deploy/base/console-server/kustomization.yaml","deploy/base/console-server/service-metrics.yaml","deploy/base/console-server/service.yaml","deploy/base/console-server/serviceaccount.yaml","deploy/base/fluent-bit/daemonset.yaml","deploy/base/fluent-bit/fluent-bit.yaml","deploy/base/fluent-bit/kustomization.yaml","deploy/base/fluent-bit/pvc.yaml","deploy/base/fluent-bit/serviceaccount.yaml","deploy/base/hfp-feed-ingest/deployment.yaml","deploy/base/hfp-feed-ingest/kustomization.yaml","deploy/base/hfp-feed-ingest/serviceaccount.yaml","deploy/base/kafka/kafka.yaml","deploy/base/kafka/kustomization.yaml","deploy/base/kafka/nodepool.yaml","deploy/base/kafka/topics.yaml","deploy/base/prometheus/clusterrole.yaml","deploy/base/prometheus/clusterrolebinding.yaml","deploy/base/prometheus/kustomization.yaml","deploy/base/prometheus/prometheus.yml","deploy/base/prometheus/rules.yml","deploy/base/prometheus/service.yaml","deploy/base/prometheus/serviceaccount.yaml","deploy/base/prometheus/statefulset.yaml","deploy/base/schema-registry/deployment.yaml","deploy/base/schema-registry/kustomization.yaml","deploy/base/schema-registry/service.yaml","deploy/base/schema-registry/serviceaccount.yaml","deploy/base/strimzi-operator/kustomization.yaml","deploy/base/strimzi-operator/namespace.yaml","deploy/components/hardened-workload/baseline/baseline.yaml","deploy/components/hardened-workload/baseline/kustomization.yaml","deploy/components/hardened-workload/kustomization.yaml","deploy/k3d/cluster.yaml","deploy/overlays/local-operators/kustomization.yaml","deploy/overlays/local-services/kustomization.yaml","deploy/overlays/local/kustomization.yaml","docs/adr/tech/0009-serving-gateway-spring-boot.md","docs/adr/tech/0010-console-frontend-and-map-stack.md","docs/adr/tech/0011-basemap-tiles-openfreemap.md","docs/diagrams/domain/position-flow.dfd.md","docs/diagrams/system/position-flow.dfd.md","docs/engineering-practices/CONSTITUTION.md","docs/engineering-practices/LESSONS_LEARNED.md","docs/engineering-practices/PERFORMANCE.md","docs/rushmore/entity-router-polyglot.md","docs/spikes/C-015-ingest-libraries.md","docs/spikes/C-019-partitions-and-retention.md","docs/stack/DEFAULTS.md","mise.toml","project.toml","pyproject.toml","schemas/StopEvent.avsc","schemas/VehiclePosition.avsc","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_python_pins.py","scripts/checks/check_schema_regen.fish","scripts/checks/check_test_map.py","scripts/checks/check_workload_spec.py","scripts/checks/gate.fish","scripts/checks/repo_tree.py","scripts/checks/tests/check_harness.py","scripts/checks/tests/conftest.py","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_check_python_pins.py","scripts/checks/tests/test_check_test_map.py","scripts/checks/tests/test_check_workload_spec.py","scripts/cluster/build_images.fish","scripts/cluster/check_console_assets.fish","scripts/cluster/down_cluster.fish","scripts/cluster/manage_schema_registry.py","scripts/cluster/up_cluster.fish","scripts/feed/analyse_report_capture.py","scripts/feed/capture_hfp_at.fish","scripts/feed/load_recorded_hfp.py","scripts/feed/measure_broker_lag.py","scripts/feed/measure_ingest_threads.py","scripts/feed/sample_hfp.py","scripts/generate/generate_python_models.py","services/console-client/.prettierignore","services/console-client/.prettierrc.json","services/console-client/Dockerfile","services/console-client/eslint.config.mjs","services/console-client/index.html","services/console-client/package.json","services/console-client/pnpm-lock.yaml","services/console-client/pnpm-workspace.yaml","services/console-client/src/app/app.tsx","services/console-client/src/app/styles.css","services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts","services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts","services/console-client/src/entities/vehicle/index.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.ts","services/console-client/src/entities/vehicle/model/vehicle-state.ts","services/console-client/src/entities/vehicle/model/vehicle-store.test.ts","services/console-client/src/entities/vehicle/model/vehicle-store.ts","services/console-client/src/pages/live-vehicles/api/load-basemap-style.ts","services/console-client/src/pages/live-vehicles/config/map.ts","services/console-client/src/pages/live-vehicles/index.ts","services/console-client/src/pages/live-vehicles/lib/building-feature.test.ts","services/console-client/src/pages/live-vehicles/lib/debug-flag.test.ts","services/console-client/src/pages/live-vehicles/lib/debug-flag.ts","services/console-client/src/pages/live-vehicles/lib/format-metrics.test.ts","services/console-client/src/pages/live-vehicles/lib/format-metrics.ts","services/console-client/src/pages/live-vehicles/lib/frame-stats.test.ts","services/console-client/src/pages/live-vehicles/lib/frame-stats.ts","services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-colour.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.ts","services/console-client/src/pages/live-vehicles/lib/trim-style.test.ts","services/console-client/src/pages/live-vehicles/lib/trim-style.ts","services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx","services/console-client/src/pages/live-vehicles/ui/trail-control.tsx","services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx","services/console-client/src/shared/api/index.ts","services/console-client/src/shared/api/load-client-config.test.ts","services/console-client/src/shared/api/load-client-config.ts","services/console-client/src/shared/api/vehicle-backlog-event.d.ts","services/console-client/src/shared/config/index.ts","services/console-client/src/shared/config/project-settings.ts","services/console-client/src/shared/lib/equirectangular.test.ts","services/console-client/src/shared/lib/index.ts","services/console-client/steiger.config.ts","services/console-client/tsconfig.json","services/console-client/vite.config.ts","services/console-server/Dockerfile","services/console-server/build.gradle.kts","services/console-server/config/checkstyle/checkstyle.xml","services/console-server/gradle.lockfile","services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java","services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java","services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java","services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java","services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java","services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/StageAgeObserver.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleBacklogEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java","services/console-server/src/main/resources/application.yml","services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java","services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java","services/console-server/src/test/java/dev/transitfeed/console/domain/RecentPositionsTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/StageAgeObserverTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionConsumerTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBacklogTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java","services/console-server/src/test/java/dev/transitfeed/console/web/ManagementEndpointsTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/StaticAssetCachingTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java","services/console-server/src/test/resources/application.properties","services/console-server/src/test/resources/junit-platform.properties","services/console-server/src/test/resources/spring.properties","services/console-server/test-map.json","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/hfp_feed_ingest/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/hfp_feed_ingest/accept.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/hfp_feed_ingest/health.py","services/hfp-feed-ingest/hfp_feed_ingest/log.py","services/hfp-feed-ingest/hfp_feed_ingest/normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py","services/hfp-feed-ingest/hfp_feed_ingest/record.py","services/hfp-feed-ingest/hfp_feed_ingest/settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json","services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/test-map.json","settings.gradle.kts","tests/browser/cluster-smoke.spec.ts","tests/browser/debug-readout.spec.ts","tests/browser/eslint.config.mjs","tests/browser/package.json","tests/browser/perf/frame-baseline.mjs","tests/browser/perf/trace-zoom.mjs","tests/browser/playwright.config.ts","tests/browser/pnpm-lock.yaml","tests/browser/tsconfig.json","tests/e2e/build.gradle.kts","tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java","tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java","tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java","tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java","tests/e2e/src/test/resources/junit-platform.properties","tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:d120d06fd208a4e02a5a3d75f2810a20e5606246adcc6a5873589640b28b6a5a"
behavior_unverified: 5
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 32/39
  gaps_closed: []
  gaps_remaining: []
  regressions:
    - "SC3 / ACC-01: the Testcontainers end-to-end test (verified 5 of 5 at 266c57d, 2026-11-27) cannot start its stack at HEAD. Plan 01.1-03 (commit 6fe0274, 2026-12-01) moved the actuator to port 8081 and left liveness and readiness at /readyz and /livez on 8080; tests/e2e/.../ThinPathStack.java:97 still waits for /actuator/health/readiness on 8080, which answers 404"
gaps:
  - truth: "SC3 / ACC-01: the Testcontainers end-to-end test for the thin path passes"
    status: failed
    reason: "ThinPathStack waits for HTTP 200 from /actuator/health/readiness on the console-server container's port 8080. Since commit 6fe0274 that path is not served on 8080: application.yml sets management.server.port 8081 with add-additional-paths, so readiness is /readyz on 8080. The running cluster, built from the same code, answers 404 for /actuator/health/readiness, /actuator/health, /actuator/health/liveness and /actuator/prometheus on 8080 and 200 for /readyz and /livez. The 60 s startup wait therefore times out and every test class of tests/e2e (they share ThinPathStack) fails before a test method runs. I did not run the test (see Probe and spot-check notes); this is read from the code and from the live 404. Nothing since 2026-11-27 ran the test: the gate runs it only under --e2e, the thin-path-e2e workflow has never run (no remote), and the quick task 261129-tin and plan 01.1-03 both record it as not run."
    artifacts:
      - path: "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java"
        issue: "line 97 waits on /actuator/health/readiness, port 8080; the probe is /readyz on 8080 since 6fe0274"
    missing:
      - "Change the wait to /readyz on port 8080 (the path the deployment's own readinessProbe uses)"
      - "Run ./gradlew :tests:e2e:test (or gate.fish --e2e) once and read it pass; the console-server image now also sends a vehicle-backlog frame first and has a new consumer path, none of which the e2e has run against"
      - "Pin the regression: a check that the e2e's wait path equals the deployment's readiness path, or run the e2e in a gate step that people actually run"
behavior_unverified_items:
  - truth: "Each vehicle's trail fades from a head to a faint tail over the trail length (SERVE-10)"
    test: "Open http://127.0.0.1:18473 in a normal browser on a real GPU, hard-reload, watch a few vehicles for a minute, and move the Trail slider."
    expected: "Each vehicle is a bright head on a trail that thins toward its tail (teal for bus, orange for tram, violet train, pink metro, green-yellow ferry), no marker at the head, the line broken where the trail breaks, gone once older than the slider's length."
    why_human: "Nothing in the page exposes opacity or trail geometry, so no test asserts fading. TripsLayer's trailLength and currentTime are wired (vehicle-map.tsx:135-136)."
  - truth: "3D buildings are visible at the opening view (SC2: 'a tilted OpenFreeMap basemap (3D buildings, ...)')"
    test: "Open the page, look at the opening view (zoom 13, pitch 45), then zoom in past zoom 14."
    expected: "Per ROADMAP SC2 and SERVE-10, grey extruded buildings over the dark ground. Per the code, none at the opening view."
    why_human: "Since commit fb110cf (2026-11-30, a performance change the user asked for) the MVTLayer has visible: zoom >= 14 (config/map.ts VISIBLE_FROM_ZOOM 14, vehicle-map.tsx:142) and the opening zoom is 13, so buildings are hidden at the opening view by design. PERFORMANCE.md says they are drawn at about zoom 14.7. SERVE-10 and SC2 still read as if they were drawn over the opening view; the pending todo 2026-11-30-keep-the-3d-buildings-visible-at-every-zoom records the wish to undo it. Whether this meets the criterion is the user's decision, and whether they draw at all on a real GPU is a look."
  - truth: "The buildings are lit as in the example, the ground layer is kept, and a building shell with hide_3d is not drawn (plan 01-25)"
    test: "Zoom in past 14 on a block with a courtyard."
    expected: "Roofs of different buildings the same shade, side faces darker, courtyards open, no flat roof over a block of parts."
    why_human: "Only buildingHeight and isHidden3d are unit-tested. The lights, ground layer and DataFilterExtension are wired in code only (vehicle-map.tsx:82-98, :100-110, :155-157); removing them leaves every test green."
  - truth: "Each vehicle moves smoothly along its trail with its head at the trail's end, with no jumps or corrections (G-01-8)"
    test: "Watch the page in a normal browser on a real GPU for a minute, trams and metro included."
    expected: "Heads glide; no step once a second; the map runs 3 s behind the newest report."
    why_human: "Smoothness is only seen. The user looked today and reported vehicles stutter, which is the same open question, not a pass and not a fail by itself. Data read by me (below): tram 81% and metro 84% of reports repeat the previous position, bus 14%, train 38%; a 60 fps head simulation puts 31% of a metro's frames in a pause when repeats are kept and 1% when dropped (the repeat rule, commit 5dc266d, drops repeats within 3 s). That is a simulation of the data, not the browser."
  - truth: "Pan and zoom are as smooth as the trips example, and the page holds an acceptable frame rate with live vehicles (ADR-tech-0010's unwind trigger, G-01-1 item 6)"
    test: "On the user's own browser (PQ-3), pan and zoom out at the opening view and across zoom 14 with vehicles running; read the ?debug=1 line."
    expected: "Pan and zoom as smooth as the example; frame p95 and max the user finds acceptable."
    why_human: "I ran the repo's real-GPU harness (below): the opening view reaches 16.7 ms p50 and 16.8 ms p95 headless on the NVIDIA GPU, with 4 and 10 frames over 33 ms in 6 s, under a host load of 13 to 23. That says the opening view can hold 60 fps on this host when it is not starved. It measures no zoom, no building crossing, no head motion, and not the user's Windows browser."
coincidental_reliance_items:
  - truth: "Every record on hfp.vehicle-position.v1 in the end-to-end run is framed with the registry's schema id 1"
    reason: incidental-ordering
    harden: "The literal 1 holds only because the harness registers the VehiclePosition schema first and the registry hands out ids from 1 in registration order. Declare the precondition in ThinPathStack (assert the id by a registry lookup of the subject). Carried; the e2e inputs are unchanged. Moot until the e2e starts again."
human_verification:
  - test: "SERVE-10 and UAT items 1 and 8: the user's second look at the trips-example copy on a real GPU, including the points under behavior_unverified_items 1 to 4, and today's report that vehicles stutter."
    expected: "Fading trails with a bright head, buildings once zoomed in (and a decision on the opening view), heads that glide, pan and zoom acceptable."
    why_human: "Fading, geometry, look, motion and frame rate are asserted by no test. UAT items 1 and 8 are still `issue` in 01-UAT.md (status testing) and G-01-1 and G-01-8 stay open as UAT results until the user's look. The stutter the user reported today means G-01-8 is not closed by the code changes; whether the repeat rule (commit 5dc266d, nobody has watched it on screen, PERFORMANCE.md PQ-13) addresses it is not known."
  - test: "Decide what SC2 and SERVE-10 say about 3D buildings at the opening view: amend the text to 'drawn from zoom 14', record an override, or reverse fb110cf."
    expected: "A recorded decision. Suggested override below."
    why_human: "The code does what the user asked on 2026-11-30; the roadmap criterion and the requirement were not amended."
  - test: "The one-command cold start (UAT item 2): from a host with no cluster run `fish scripts/cluster/up_cluster.fish` once."
    expected: "Exit 0, the platform's pods Running, the script ends with `console: http://127.0.0.1:18473`, /readyz 200."
    why_human: "I did not start or stop the cluster (the brief forbids it). The running one has hsl-entity-operator at 5 restarts and strimzi-cluster-operator at 18 (the last 9 minutes before my read); the host's load average was 13 to 24 on 4 cores with about 2 GB available. The ingest does not recover after a broker restart (deferred-items.md, the pending todo 2026-11-29-make-the-ingest-producer-recover...); commit 2024cd0 (a liveness check that fails when deliveries stop) addresses it in code, which I did not exercise."
  - test: "Run `git config core.hooksPath .githooks`, or record that it stays off."
    expected: "A commit touching code runs `fish scripts/checks/gate.fish --fast`; a `.planning/`-only commit skips it."
    why_human: "`git config core.hooksPath` exits 1 (unset) at HEAD 090b555. Plan 01-14's truth that a pre-commit hook runs the fast gate is not in effect."
  - test: "Accept or reject the SPIKE-02 deviations (suggested override below)."
    expected: "A recorded decision that partitions=1 and retention 2 days stand on a judgment."
    why_human: "C-019 ran 6 of 12 cells, no partition count held lag under 10 s at 1.5 times the average rate, the hour was 14:55 to 15:55 Helsinki and not 08:00. The partition count is a one-way door (EVT-03)."
  - test: "Decide whether VER-05 G1 (an undecodable Kafka record is skipped and the next one still arrives) may stay untested in Phase 1."
    expected: "An accepted note, a poison-pill case in tests/e2e, or a seam in VehiclePositionConsumer."
    why_human: "VehiclePositionConsumerTest (new in 01.1) has four cases on `dispatch` and none on the `RecordDeserializationException` branch at VehiclePositionConsumer.java:233-236. 01-VALIDATION.md keeps nyquist_compliant: false for this."
  - test: "Triage the open review findings: 01-REVIEW.md (WR-01 to WR-06), 01-REVIEW-DISPOSITION.md (35 findings, all open when last read), the Rushmore warnings of 01-18 and 01-20."
    expected: "Each fixed or accepted by the user."
    why_human: "Accepting a finding is the user's decision. I did not re-read these this round; the files are unchanged since the last report."
  - test: "Owed by CLAUDE.md and not covered: `/review-tests --depth full` and `/rushmore review` over the test files and diff of the 86 commits between 0c7660b and 87b636e."
    expected: "A report each, FAIL and BLOCKER/ERROR findings fixed or accepted, WARNINGs listed in the SUMMARY of the plan that caused them."
    why_human: "I did not run them (the brief). What exists: 01-18 and 01-20 (Light and Full, console files since deleted or reshaped); plan 01.1-12's Full run and `rushmore review 87b636e..HEAD` (in 01.1-12-SUMMARY.md, over 11 test files: use-vehicle-stream.test.ts, vehicle-store.test.ts, debug-flag.test.ts, frame-stats.test.ts, ConsoleServerApplicationTest, StageAgeObserverTest, VehiclePositionConsumerTest, ManagementEndpointsTest, SecurityHeadersFilterTest, test_check_event_log_registry.py, debug-readout.spec.ts). Test files changed in 0c7660b..87b636e that no report covers: vehicle-backlog.test.ts, building-feature.test.ts, format-metrics.test.ts, trail-colour.test.ts, trail-playhead.test.ts, trim-style.test.ts, load-client-config.test.ts, equirectangular.test.ts, RecentPositionsTest, VehicleStreamBacklogTest, VehicleStreamBroadcasterTest, StaticAssetCachingTest, test_health.py, test_record.py, cluster-smoke.spec.ts. No Rushmore review covers the diff 0c7660b..87b636e."
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-12-01T21:55:00Z (HEAD 090b555, tree clean)
**Status:** gaps_found
**Re-verification:** Yes. The previous report (HEAD 0c7660b, 2026-11-29, human_needed, 32/39) is stale: 159 commits followed, 86 of them before phase 01.1 (a client rewrite into Feature-Sliced layers on a zustand store, a backlog frame on connect, a Trail slider, a repeat rule, hidden buildings below zoom 14, the vehicle table removed) and the rest in phase 01.1 (observability: a management port, Prometheus, Fluent Bit, stage ages).

## Summary

One gap blocks the phase goal: **the Testcontainers end-to-end test, the second clause of the goal, cannot start its stack at HEAD.** A change in phase 01.1 moved console-server's probes and nobody ran the test afterwards. Everything else I could run passes. The map, the stream and the one-way doors are in place; the open items are the ones only a person looking at a real-GPU browser can close, plus the cold start, which I did not run.

I did not run the e2e test. The host had a load average of 13 to 24 on 4 cores and about 2 GB available while the k3d cluster, which I was told not to disturb, was running; the test starts Kafka, the registry, Mosquitto and two first-party containers beside it. The finding rests on two readings that agree: the wait in `ThinPathStack.java:97` and the live 404. It is a FAILED truth by observable absence, not an UNCERTAIN one, but a run would turn "read from the code" into "seen".

### What I ran myself, at HEAD 090b555

| Check | Result |
| --- | --- |
| `pnpm --dir services/console-client run test` | 12 files, 143 passed, random seed 1796160369531, exit 0 |
| `tsc --noEmit` (console-client) | exit 0 |
| `pnpm --dir services/console-client run lint` (eslint, max-warnings 0) | exit 0 |
| `check_test_map.py`, `check_image_digests.py`, `check_python_pins.py` | each exit 0; 23 modules, 47 references, 25 references |
| `fish scripts/checks/check_schema_regen.fish` | exit 0, Java, Python and both TypeScript types match |
| `uv run pytest` in `services/hfp-feed-ingest` | 206 passed |
| `uv run pytest scripts/checks/tests` | 270 passed |
| `mise exec -- kustomize build deploy/overlays/local` into `check_workload_spec.py` and `check_event_log_registry.py` | build exit 0; "checked 5 workloads" exit 0; "checked 1 topics" exit 0. The render has 649 lines; the gate renders more overlays, which I did not |
| rg for `TBD FIXME XXX TODO HACK PLACEHOLDER` over client, server, ingest, browser specs, scripts, deploy, docs/adr | no match; the debt-marker gate does not fire |
| rg for `darkBasemap deadReckoning ScatterplotLayer MapLibreOverlay @deck.gl/mapbox @deck.gl/maplibre interleaved` | no match (the old home stays gone) |
| `git config core.hooksPath` | exit 1, unset |
| Live, read-only: pods | console-server, fluent-bit, hfp-feed-ingest, hsl-dual-0, prometheus, schema-registry, 1/1 Running, 0 restarts; entity-operator 5, strimzi-cluster-operator 18 |
| Live: `/readyz`, `/livez` on 18473 | 200, 200 |
| Live: `/actuator/health/readiness`, `/actuator/health`, `/actuator/health/liveness`, `/actuator/prometheus` on 18473 | 404 each (this is the gap) |
| Live: `/config.json` | `{"map_style_url": "https://tiles.openfreemap.org/styles/dark"}` |
| Live: `/` response headers | 200, Content-Security-Policy with `frame-ancestors 'none'`, `Cache-Control: no-cache` |
| Live: stream, first event | `event: vehicle-backlog` with per-vehicle `points` arrays, then live events |
| Live: 50 s capture, `scripts/feed/analyse_report_capture.py` | 18,759 reports, 290 vehicles; gaps and repeats in the table under truth 26 |
| Playwright (`tests/browser`, `--retries=0`), 14 tests, first run | killed by my 560 s limit after 11 had reported: 9 passed, 2 failed (`the map zooms in under the pointer`, `the trails run without a console error, page error or policy violation`). The error text was lost with the kill. Run alone, both passed (1.3 min, 53.5 s). The load was 13 to 17. I treat them as load flakes, not as passes of the first run |
| Playwright, the other three (`a building tile already received is not requested again`, the two `debug-readout` specs) | not completed: the run was killed at 500 s with no test reported (host load 14 to 24). Not run to a result |
| `OPENING_ONLY=1 node tests/browser/perf/frame-baseline.mjs`, twice | renderer `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce GTX 1660 Ti), OpenGL ES 3.1)`, headless. Run 1: 282 frames, p50 16.7, p95 16.8, p99 133.3, max 750 ms, 4 over 33 ms, 3 over 100 ms, one long task 465 ms, `fps 60.1 cpu 2.95 ms gpu 2.47 ms`. Run 2: 321 frames, p50 16.7, p95 16.8, p99 100, max 150 ms, 10 over 33 ms, 2 over 100 ms, `fps 60.0 cpu 2.98 ms gpu 2.36 ms`. Both under load 13 to 23, which PERFORMANCE.md says to discard; read as "the opening view reaches 60 fps on the GPU", not as a baseline |

Not run by me: `./gradlew :tests:e2e:test`, `./gradlew :console-server:check` (no Gradle: the host), `gate.fish` in any mode, the cold start, the Docker builds, `trivy`, `gitleaks`, `osv-scanner`, `/review-tests`, `/rushmore review`, any flip run, the zoom and deep-zoom frame scenarios, the headed run (WSLg caps its cadence at 30 fps).

## Goal Achievement

### Observable Truths

Source: the five ROADMAP success criteria (as reworded by the user for phase 01.1 and the trips example), the plan-level truths carried from the previous report, and what changed since. Previous truths about the vehicle table are dropped: the user removed the table (commit 703425e), REQUIREMENTS.md SERVE-02 never required it.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1, static: manifests define Kafka (Strimzi 1.3.1, Kafka 4.3.2, RF 1), the Schema Registry, `hfp-feed-ingest`, `console-server`, `console-client`; workloads declare requests, limits and probes; no credential in an image or the repository | ✓ VERIFIED | `kustomize build` of the local overlay passes `check_workload_spec.py`; `check_image_digests.py` 47 references; no `Secret` kind was looked for beyond the checks; `01-SECURITY.md` (auditor's run) |
| 2 | SC1, live: one command takes a host with no cluster to the running platform with no manual step | ? UNCERTAIN | I did not cold-start. A cluster is running and serves the page and a live stream. `up_cluster.fish` now also waits for Prometheus and Fluent Bit. See human_verification 3 |
| 3 | SC2, live: the page shows live HSL vehicles moving as `TripsLayer` trails on a tilted dark OpenFreeMap basemap with the attribution text, fed from `hfp.vehicle-position.v1` | ✓ VERIFIED (by the user's look today, relayed to me, plus the stream) | The stream carries vehicles (18,759 reports, 290 vehicles in 50 s, backlog frame first); `@live attribution is visible in full`, `the map canvas appears`, `the trips layer is compiled in the page` passed; the user looked at the live map today and saw vehicles that stutter. No spec asserts a vehicle is drawn (`vehicles move` was removed with the table, 703425e) and I did not view a screenshot of my own |
| 4 | SC2, 3D buildings: the basemap shows 3D buildings | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Wired (`vehicle-map.tsx:139-158`); `@live deck.gl draws the buildings from the tile origin` passed; but the layer is `visible: false` below zoom 14 and the opening zoom is 13, so none are drawn at the opening view by design (fb110cf). SC2 and SERVE-10 were not amended. human_verification 1 and 2 |
| 5 | SC2, wiring: the browser reaches only `console-server` and the map origin | ✓ VERIFIED | `@live the page contacts only console-server and the map origin` passed in the first run |
| 6 | SC3: the Testcontainers end-to-end test passes (ACC-01) | ✗ FAILED | `ThinPathStack.java:97` waits on `/actuator/health/readiness`, port 8080; HEAD serves it on 8081 and answers 404 on 8080 (live reading, same code); `/readyz` is the public probe. The stack cannot reach "started"; every e2e class shares it. Not run by me. See gaps |
| 7 | SC4: the `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not the payload's `oper` | ✓ VERIFIED | Ingest suite: 206 passed (unit level; its e2e carrier is truth 6) |
| 8 | SC4: topic and subject names, including the Drill subject, are recorded | ✓ VERIFIED | `contracts/event-log.json`; `check_event_log_registry.py` exit 0 on the rendered overlay ("checked 1 topics"); `timestamp_type: LogAppendTime` was added by 01.1-06 and the check holds it |
| 9 | SC4: compatibility is set per subject and its CI check passes | ✓ VERIFIED (carried) | `BACKWARD_TRANSITIVE` per subject (previous report); `manage_schema_registry.py` unchanged; the check runs in `up_cluster.fish` and in the e2e stack, neither run by me |
| 10 | SC4: the Avro schemas regenerate for Java and Python with no diff | ✓ VERIFIED | `check_schema_regen.fish` exit 0 |
| 11 | SC4: partition count and retention come from the recorded SPIKE-02 result | ✓ VERIFIED (caveats in human_verification 5) | `partitions: 1`, `retention_days: 2`, a `decision` object calling the count a judgment |
| 12 | SC4: the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written | ✓ VERIFIED | `docs/spikes/C-015-ingest-libraries.md`; `check_python_pins.py` 25 references |
| 13 | SC4: the push-stream JSON Schema exists and the TypeScript type regenerates with no diff | ✓ VERIFIED | `contracts/vehicle-position-event.schema.json` and the new `vehicle-backlog-event.schema.json`; regen exit 0 |
| 14 | SC4: the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | ✓ VERIFIED | Ingest 206 passed |
| 15 | SC5: CI fails on an undigested image reference, an unpinned Python dependency, a `kafka-clients` other than 4.3.2, a module with no test or `test-map.json` entry, a totality violation | ✓ VERIFIED (scripts and their tests) | Three scripts exit 0; 270 check-script tests passed; the Gradle verifiers and `gate.fish` as a whole not run by me |
| 16 | SC5: suites pass alone and in randomized order with an injected clock and no live network | ✓ VERIFIED (client) | Vitest printed its random seed; the Python and Java suites' order was not inspected this round |
| 17 | Plan 01-14: a pre-commit hook through `core.hooksPath` runs the fast gate | ? UNCERTAIN | `.githooks/pre-commit` exists; `core.hooksPath` unset |
| 18 | Plan 01-07: a human confirmed the one-way contract set before plans 01-09 to 01-11 built against it | ✓ VERIFIED | `contracts/` and `schemas/` changed only by additions (backlog schema, `timestamp_type`, a `$comment`); no key, name or partition change |
| 19 | Plan 01-10 (ADR 0009): bounded send pool, heartbeats, drop policy, serialised sends, 503 above the cap | ? UNCERTAIN | The broadcaster changed (backlog snapshot, a held-points budget, one lock over history and subscribers). I read the diff and the pool, queue and heartbeat code stand, but `:console-server:check` was not run, so no test of it was seen this round |
| 20 | SERVE-10: on connect the stream sends a backlog frame of recent positions so trails are visible at load | ✓ VERIFIED | Live stream's first event is `vehicle-backlog` with per-vehicle point arrays; the schema exists and regenerates; `vehicle-backlog.test.ts` is in the 143 passing |
| 21 | SERVE-10: trails are built in the browser, bounded in length and age, with breaks | ✓ VERIFIED | `vehicle-store.test.ts` and `vehicle-backlog.test.ts` pass; the store reads its limits from `project.toml` |
| 22 | SERVE-10: trails are a `TripsLayer` with the example's props between ground and buildings, no layer at a trail's head | ✓ VERIFIED | `vehicle-map.tsx:117-158` read; no `ScatterplotLayer` in `src`; `@live the trips layer is compiled in the page` passed |
| 23 | SERVE-10: the map runs 3 s behind the newest report and nothing is extrapolated | ✓ VERIFIED (arithmetic) | `trail-playhead.ts` read; `trail-playhead.test.ts` passes; `rg extrapolat` finds only a comment |
| 24 | SERVE-10: each trail is coloured by its vehicle's mode | ✓ VERIFIED | `config/map.ts:116-124` five modes plus an unknown colour; `trail-colour.test.ts` passes |
| 25 | SERVE-10: each trail fades from head to tail | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Wired; nothing asserts fading. human_verification 1 |
| 26 | G-01-8: each vehicle moves smoothly along its trail with its head at the trail's end, no jumps | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Cause of the 2026-11-29 report removed (no extrapolation); a repeat rule was added for the data below. The user's report today is that vehicles stutter. Data (50 s live, this run): median gap between a vehicle's reports bus 1.00 s, train 1.00 s, metro 1.00 s, tram 0.00 s; share of reports that repeat the previous position: bus 14%, tram 81%, train 38%, metro 84%; a vehicle's newest report is a median 0.50 s behind the newest of any vehicle (p99 20.6 s); 3% of vehicles have no report ahead of a 3 s playhead. The head simulation puts metro frames in a short pause at 31% with every point and 1% with repeats dropped; bus, tram 0%. Simulation, not a browser |
| 27 | G-01-1 item 6: pan and zoom are as smooth as the example, with no lag when zooming out; the frame rate with live vehicles | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | The structural cause is removed; my two opening-view GPU runs read 16.7 ms p50 and 16.8 ms p95 under load; no zoom was measured. PQ-3 (the user's browser) is open in PERFORMANCE.md |
| 28 | Plan 01-25: the buildings are lit, the ground layer is kept, a `hide_3d` shell is not drawn | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `building-feature.test.ts` pins height and the flag; the lights, ground layer and filter are wired only (`vehicle-map.tsx:82-110, 155-157`) |
| 29 | Plan 01-25: the map zooms in under the pointer | ✓ VERIFIED (flaky under load) | Failed in the first run at 30.6 s, passed alone in 1.3 min; error text not captured |
| 30 | SERVE-10: no console error, page error or policy violation while the trails animate | ✓ VERIFIED (flaky under load) | Failed in the first run at 34.1 s, passed alone in 53.5 s; error text not captured. The CSP is unchanged in the served headers |
| 31 | Plan 01-26: the dots, dead reckoning, the client-side darkening and the old style loader are gone | ✓ VERIFIED | rg for the old names: no match |

**Score:** 22/31 truths verified (5 present, behavior-unverified; 3 uncertain; 1 failed).

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | A visitor without WebGL2 gets a blank page | Phase 2 | SERVE-09 |
| 2 | A vehicle that stops reporting stays on the map; no stale-feed banner | Phase 2 | SERVE-07 and SERVE-08, `Phase 2 / Pending` |

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
| --- | --- | --- | --- |
| 1 | 01-SECURITY.md: `astral-sh/setup-uv` without a `version:` and unpinned `apt-get install fish` in CI (low) | other | below `block_on: high`; carried |
| 2 | `gate --scan` was not green when last run: osv.dev and `mirror.gcr.io` answered 403 from this network (deferred-items.md, `.continue-here.md`); the ingest image scanned 0 Debian findings after the `libzstd1` pin | security | not re-run by me |
| 3 | The vehicle table and its skip link were removed (703425e); the README and the 01-UI-SPEC may still describe a table | other | not checked |

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` | ✓ VERIFIED | Read in full: DeckGL root, ground, `TripsLayer`, `MVTLayer`, lights, attribution; used by `live-vehicles-page.tsx` |
| `services/console-client/src/entities/vehicle/**` | ✓ VERIFIED | Store, backlog, stream hook; 143 tests pass |
| `services/console-server/**` (consumer, broadcaster, `RecentPositions`, `StageAgeObserver`) | ⚠️ PRESENT, suite not run by me | Read the broadcaster diff; Gradle not run |
| `tests/e2e/**` | ✗ STALE | Wait path for readiness no longer exists on its port |
| `deploy/**`, `contracts/*`, `schemas/*.avsc`, `scripts/checks/**`, `services/hfp-feed-ingest/**` | ✓ VERIFIED | Checks and suites above |
| `.githooks/pre-commit` | ⚠️ PRESENT, NOT ACTIVE | `core.hooksPath` unset |
| `.github/workflows/*` | ⚠️ PRESENT | Never run on GitHub (no remote) |
| `tests/browser/cluster-smoke.spec.ts` | ⚠️ PARTIAL | 14 `@live` specs across two files; 9 passed first time, 2 passed on rerun, 3 not completed. No spec asserts a vehicle is drawn |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `live-vehicles-page.tsx` | `vehicle-map.tsx` | `styleUrl` from `/config.json`, `live` from the store | WIRED | page loads in the live specs |
| `use-vehicle-stream.ts` | `vehicle-store.ts` | batched apply of each second's reports, backlog applied first | WIRED | `use-vehicle-stream.test.ts` passes |
| `VehiclePositionConsumer` | `VehicleStreamBroadcaster` | `publish` live, `remember` for replayed history | WIRED | diff read; live stream carries both frames |
| **`tests/e2e/ThinPathStack`** | **console-server readiness** | **`/actuator/health/readiness` on 8080** | **NOT_WIRED** | the path is not served on 8080 (404 live) |
| `deployment.yaml` | console-server probes | `/readyz`, `/livez` on `http` | WIRED | 200 live |
| `.githooks/pre-commit` | `gate.fish --fast` | `core.hooksPath` | NOT_WIRED in this checkout | unset |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `vehicle-map.tsx` trails | `live.trails` | store, SSE backlog and `vehicle-position` events, console-server's Kafka consumer, the ingest, MQTT | Yes: stream read live | ✓ FLOWING |
| `vehicle-map.tsx` buildings | `MVTLayer` tiles | `https://tiles.openfreemap.org/planet` | Requests answer 200 (live spec); hidden below zoom 14 | ✓ FLOWING (requests) / ⚠️ not drawn at the opening view |
| `vehicle-map.tsx` basemap | `basemap` | `/config.json`, then the style fetched and its `symbol` layers dropped | Dark map in the live specs | ✓ FLOWING |

### Behavioral Spot-Checks

See "What I ran myself". Not run, with reason: e2e (host load, cluster in place), Gradle (same), cold start (brief).

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh`.

### Requirements Coverage

All 30 IDs in the phase brief are in at least one plan's `requirements:` frontmatter (read from the 27 PLAN files) and are the Phase 1 rows of REQUIREMENTS.md. Nothing is orphaned. PLAT-08 is Descoped; ING-02, ING-04 are Phase 2.

| Requirement | Status | Evidence |
| --- | --- | --- |
| PLAT-01 | ? NEEDS HUMAN | Cold start not run by me (truth 2) |
| PLAT-02, PLAT-03 | ✓ SATISFIED | Manifests; live Kafka and registry serve the stream |
| PLAT-04 | ✓ SATISFIED | `check_image_digests.py`, 47 references |
| PLAT-05 | ✓ SATISFIED | `check_python_pins.py`, 25 references |
| PLAT-06 | ✓ SATISFIED (carried) | Gradle verifier from the previous report; Gradle not run |
| PLAT-07 | ✓ SATISFIED | `check_workload_spec.py` on the render |
| PLAT-09 | ✓ SATISFIED (carried) | per 01-SECURITY.md; gitleaks not run by me |
| EVT-01, EVT-03, EVT-04, EVT-05, EVT-06 | ✓ SATISFIED | Truths 8-11, 13; EVT-03 and EVT-06 on a judgment |
| EVT-02 | ✓ SATISFIED at unit level | Ingest 206 passed; the end-to-end carrier is truth 6 |
| ING-01 | ✓ SATISFIED | The live stream carries records the ingest wrote |
| ING-03 | ✓ SATISFIED | Truth 14 |
| SERVE-01 | ✓ SATISFIED | Truth 5 |
| SERVE-02 | ✓ SATISFIED | Truth 3 |
| SERVE-03 | ✓ SATISFIED | Attribution spec passed; style URL in `/config.json` |
| SERVE-10 | ⚠️ PARTIAL | Truths 20-24 verified; 4, 25, 26, 27, 28 behavior-unverified; REQUIREMENTS.md marks it `Complete` and its text still says the map is "over 3D buildings" |
| CONTRACT-01 | ✓ SATISFIED | Truth 13 |
| VER-01, VER-02, VER-03, VER-06 | ✓ SATISFIED (scripts and client suites run; Java totality rules not re-run) | `check_test_map.py` 23 modules; eslint clean |
| VER-04 | ✓ SATISFIED (open reviews) | Test files listed under human_verification 8 have no Full review |
| VER-05 | ? NEEDS HUMAN (narrowed) | G1 untested |
| SPIKE-01 | ✓ SATISFIED | Truth 12 |
| SPIKE-02 | ✓ SATISFIED as run and recorded; its pass observation was not obtained | Suggested override |
| ACC-01 | ✗ BLOCKED | The Testcontainers half cannot start (truth 6); the cluster half is UNCERTAIN (truth 2). REQUIREMENTS.md marks ACC-01 `Complete` |

REQUIREMENTS.md bookkeeping: 12 of the 30 read `Complete`; ACC-01 should not until truth 6 is fixed and seen.

### Test Quality Audit

| Test File | Skipped | Circular | Verdict |
| --- | --- | --- | --- |
| Ingest and check-script suites | 0 | none | Passing; unchanged apart from `test_health.py`, `test_record.py` |
| Client tests under `entities/` and `pages/live-vehicles/lib/` | 0 | none seen | 143 pass; Full review covers `vehicle-store`, `use-vehicle-stream`, `debug-flag`, `frame-stats` only (01.1-12) |
| `cluster-smoke.spec.ts`, `debug-readout.spec.ts` | 0 | none | Live-only, outside the gate. No assertion that a vehicle is drawn, a trail fades or a building shows. Load makes two of them flake |
| `tests/e2e/**` | 0 | none | Cannot start (truth 6) |

CLAUDE.md requires `/review-tests --depth full` over every test file the phase added and `/rushmore review` over its diff. The artifacts that exist and the files with no report are under human_verification 8. I did not run either.

### Anti-Patterns Found

No debt marker. The warnings of 01-REVIEW.md (WR-01 to WR-06, IN-01 to IN-03) and the earlier dispositions were not re-read this round; none of those files changed. Items worth knowing about:

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `tests/e2e/.../ThinPathStack.java:97` | readiness path that no longer exists | 🛑 Blocker | Gap above |
| `config/map.ts`, `vehicle-map.tsx:142` | `visible: zoom >= 14` against SC2's "3D buildings" at the opening view (zoom 13) | ⚠️ Warning | Requirement text and behavior disagree; user decision pending |
| `scripts/checks/gate.fish` | `--fast` and `--full` do not run the e2e; only `--e2e` does, and only the never-run workflow calls it | ⚠️ Warning | How a phase-closing regression of ACC-01 went unseen for three days |

### Human Verification Required

Eight items, in the frontmatter: the user's second look (stutter reported today, G-01-1 and G-01-8 still `issue`), the opening-view buildings decision, the cold start, the hook, SPIKE-02, VER-05 G1, the review triage and the review runs CLAUDE.md owes.

### Suggested Override (not applied)

For SPIKE-02, as in the previous report, once the user has accepted it:

```yaml
overrides:
  - must_have: "SPIKE-02: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average, from a recording started at 08:00 Helsinki time"
    reason: "C-019 ran 6 of 12 cells on a 14:55-15:55 Helsinki hour on a shared host; no count passed; the user chose partitions=1 as a judgment in plan 01-15. SPIKE-03 and SPIKE-04 re-measure."
    accepted_by: "{user}"
    accepted_at: "{ISO timestamp}"
```

For the buildings, only if the user decides the hidden-below-14 behavior stands (the better fix is to amend SC2 and SERVE-10 to say "from zoom 14"):

```yaml
  - must_have: "SC2, 3D buildings: the basemap shows 3D buildings"
    reason: "The user asked on 2026-11-30 (fb110cf) for the buildings to be hidden below zoom 14 to stop the zoom stalls; they draw from zoom 14."
    accepted_by: "{user}"
    accepted_at: "{ISO timestamp}"
```

### Gaps Summary

One gap: the end-to-end test of the thin path (ACC-01, ROADMAP SC3) waits on a console-server readiness path that phase 01.1 moved. The fix is one line in `ThinPathStack.java`, then a real run of `./gradlew :tests:e2e:test`, which has not happened since 2026-11-27 and must now also run against the backlog frame and the new consumer path. Without that run the goal's second clause is unproven, and REQUIREMENTS.md already marks ACC-01 `Complete`.

Everything else stands as in the previous report with these changes: the vehicle table is gone, the client is laid out in layers, the stream opens with a backlog frame, 3D buildings are hidden below zoom 14, and G-01-8 (smooth motion) is still open: the user saw stutter today, the data shows 81% to 84% repeated positions for tram and metro, and a repeat rule that nobody has watched on screen is the code's answer to it.

---

_Verified: 2026-12-01T21:55:00Z_
_Verifier: Claude (gsd-verifier)_
