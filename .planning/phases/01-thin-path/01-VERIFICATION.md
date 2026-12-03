---
phase: 01-thin-path
verified: 2026-12-02T13:50:00Z
status: human_needed
score: 24/32 must-haves verified
covered_files: [".githooks/pre-commit",".github/workflows/gate.yml",".github/workflows/supply-chain.yml",".github/workflows/thin-path-e2e.yml",".gitignore",".planning/phases/01-thin-path/01-01-PLAN.md",".planning/phases/01-thin-path/01-01-SUMMARY.md",".planning/phases/01-thin-path/01-02-PLAN.md",".planning/phases/01-thin-path/01-02-SUMMARY.md",".planning/phases/01-thin-path/01-03-PLAN.md",".planning/phases/01-thin-path/01-03-SUMMARY.md",".planning/phases/01-thin-path/01-04-PLAN.md",".planning/phases/01-thin-path/01-04-SUMMARY.md",".planning/phases/01-thin-path/01-05-PLAN.md",".planning/phases/01-thin-path/01-05-SUMMARY.md",".planning/phases/01-thin-path/01-06-PLAN.md",".planning/phases/01-thin-path/01-06-SUMMARY.md",".planning/phases/01-thin-path/01-07-PLAN.md",".planning/phases/01-thin-path/01-07-SUMMARY.md",".planning/phases/01-thin-path/01-08-PLAN.md",".planning/phases/01-thin-path/01-08-SUMMARY.md",".planning/phases/01-thin-path/01-09-PLAN.md",".planning/phases/01-thin-path/01-09-SUMMARY.md",".planning/phases/01-thin-path/01-10-PLAN.md",".planning/phases/01-thin-path/01-10-SUMMARY.md",".planning/phases/01-thin-path/01-11-PLAN.md",".planning/phases/01-thin-path/01-11-SUMMARY.md",".planning/phases/01-thin-path/01-12-PLAN.md",".planning/phases/01-thin-path/01-12-SUMMARY.md",".planning/phases/01-thin-path/01-13-PLAN.md",".planning/phases/01-thin-path/01-13-SUMMARY.md",".planning/phases/01-thin-path/01-14-PLAN.md",".planning/phases/01-thin-path/01-14-SUMMARY.md",".planning/phases/01-thin-path/01-15-PLAN.md",".planning/phases/01-thin-path/01-15-SUMMARY.md",".planning/phases/01-thin-path/01-16-PLAN.md",".planning/phases/01-thin-path/01-16-SUMMARY.md",".planning/phases/01-thin-path/01-17-PLAN.md",".planning/phases/01-thin-path/01-17-SUMMARY.md",".planning/phases/01-thin-path/01-18-PLAN.md",".planning/phases/01-thin-path/01-18-SUMMARY.md",".planning/phases/01-thin-path/01-19-PLAN.md",".planning/phases/01-thin-path/01-19-SUMMARY.md",".planning/phases/01-thin-path/01-20-PLAN.md",".planning/phases/01-thin-path/01-20-SUMMARY.md",".planning/phases/01-thin-path/01-21-PLAN.md",".planning/phases/01-thin-path/01-21-SUMMARY.md",".planning/phases/01-thin-path/01-22-PLAN.md",".planning/phases/01-thin-path/01-22-SUMMARY.md",".planning/phases/01-thin-path/01-23-PLAN.md",".planning/phases/01-thin-path/01-23-SUMMARY.md",".planning/phases/01-thin-path/01-24-PLAN.md",".planning/phases/01-thin-path/01-24-SUMMARY.md",".planning/phases/01-thin-path/01-25-PLAN.md",".planning/phases/01-thin-path/01-25-SUMMARY.md",".planning/phases/01-thin-path/01-26-PLAN.md",".planning/phases/01-thin-path/01-26-SUMMARY.md",".planning/phases/01-thin-path/01-27-PLAN.md",".planning/phases/01-thin-path/01-27-SUMMARY.md",".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md",".trivyignore.yaml",".zed/tasks.json","CONTEXT.md","README.md","contracts/event-log.json","contracts/vehicle-backlog-event.schema.json","contracts/vehicle-position-event.schema.json","deploy/base/console-server/config.json","deploy/base/console-server/deployment.yaml","deploy/base/console-server/kustomization.yaml","deploy/base/console-server/service-metrics.yaml","deploy/base/console-server/service.yaml","deploy/base/console-server/serviceaccount.yaml","deploy/base/fluent-bit/daemonset.yaml","deploy/base/fluent-bit/fluent-bit.yaml","deploy/base/fluent-bit/kustomization.yaml","deploy/base/fluent-bit/pvc.yaml","deploy/base/fluent-bit/serviceaccount.yaml","deploy/base/hfp-feed-ingest/deployment.yaml","deploy/base/hfp-feed-ingest/kustomization.yaml","deploy/base/hfp-feed-ingest/serviceaccount.yaml","deploy/base/kafka/kafka.yaml","deploy/base/kafka/kustomization.yaml","deploy/base/kafka/nodepool.yaml","deploy/base/kafka/topics.yaml","deploy/base/prometheus/clusterrole.yaml","deploy/base/prometheus/clusterrolebinding.yaml","deploy/base/prometheus/kustomization.yaml","deploy/base/prometheus/prometheus.yml","deploy/base/prometheus/rules.yml","deploy/base/prometheus/service.yaml","deploy/base/prometheus/serviceaccount.yaml","deploy/base/prometheus/statefulset.yaml","deploy/base/schema-registry/deployment.yaml","deploy/base/schema-registry/kustomization.yaml","deploy/base/schema-registry/service.yaml","deploy/base/schema-registry/serviceaccount.yaml","deploy/base/strimzi-operator/kustomization.yaml","deploy/base/strimzi-operator/namespace.yaml","deploy/components/hardened-workload/baseline/baseline.yaml","deploy/components/hardened-workload/baseline/kustomization.yaml","deploy/components/hardened-workload/kustomization.yaml","deploy/k3d/cluster.yaml","deploy/overlays/local-operators/kustomization.yaml","deploy/overlays/local-services/kustomization.yaml","deploy/overlays/local/kustomization.yaml","docs/adr/tech/0009-serving-gateway-spring-boot.md","docs/adr/tech/0010-console-frontend-and-map-stack.md","docs/adr/tech/0011-basemap-tiles-openfreemap.md","docs/diagrams/domain/position-flow.dfd.md","docs/diagrams/system/position-flow.dfd.md","docs/engineering-practices/CONSTITUTION.md","docs/engineering-practices/LESSONS_LEARNED.md","docs/engineering-practices/PERFORMANCE.md","docs/rushmore/entity-router-polyglot.md","docs/spikes/C-015-ingest-libraries.md","docs/spikes/C-019-partitions-and-retention.md","docs/stack/DEFAULTS.md","mise.toml","project.toml","pyproject.toml","schemas/StopEvent.avsc","schemas/VehiclePosition.avsc","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_python_pins.py","scripts/checks/check_schema_regen.fish","scripts/checks/check_test_map.py","scripts/checks/check_workload_spec.py","scripts/checks/gate.fish","scripts/checks/repo_tree.py","scripts/checks/tests/check_harness.py","scripts/checks/tests/conftest.py","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_check_python_pins.py","scripts/checks/tests/test_check_test_map.py","scripts/checks/tests/test_check_workload_spec.py","scripts/cluster/build_images.fish","scripts/cluster/check_console_assets.fish","scripts/cluster/down_cluster.fish","scripts/cluster/manage_schema_registry.py","scripts/cluster/up_cluster.fish","scripts/feed/analyse_report_capture.py","scripts/feed/capture_hfp_at.fish","scripts/feed/load_recorded_hfp.py","scripts/feed/measure_broker_lag.py","scripts/feed/measure_ingest_threads.py","scripts/feed/sample_hfp.py","scripts/generate/generate_python_models.py","services/console-client/.prettierignore","services/console-client/.prettierrc.json","services/console-client/Dockerfile","services/console-client/eslint.config.mjs","services/console-client/index.html","services/console-client/package.json","services/console-client/pnpm-lock.yaml","services/console-client/pnpm-workspace.yaml","services/console-client/src/app/app.tsx","services/console-client/src/app/styles.css","services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts","services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts","services/console-client/src/entities/vehicle/index.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts","services/console-client/src/entities/vehicle/model/vehicle-backlog.ts","services/console-client/src/entities/vehicle/model/vehicle-state.ts","services/console-client/src/entities/vehicle/model/vehicle-store.test.ts","services/console-client/src/entities/vehicle/model/vehicle-store.ts","services/console-client/src/pages/live-vehicles/api/fetch-basemap-style.ts","services/console-client/src/pages/live-vehicles/config/map.ts","services/console-client/src/pages/live-vehicles/index.ts","services/console-client/src/pages/live-vehicles/lib/building-feature.test.ts","services/console-client/src/pages/live-vehicles/lib/debug-flag.test.ts","services/console-client/src/pages/live-vehicles/lib/debug-flag.ts","services/console-client/src/pages/live-vehicles/lib/format-metrics.test.ts","services/console-client/src/pages/live-vehicles/lib/format-metrics.ts","services/console-client/src/pages/live-vehicles/lib/frame-stats.test.ts","services/console-client/src/pages/live-vehicles/lib/frame-stats.ts","services/console-client/src/pages/live-vehicles/lib/remove-style-layers.test.ts","services/console-client/src/pages/live-vehicles/lib/remove-style-layers.ts","services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-colour.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts","services/console-client/src/pages/live-vehicles/lib/trail-playhead.ts","services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx","services/console-client/src/pages/live-vehicles/ui/trail-control.tsx","services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx","services/console-client/src/shared/api/fetch-client-config.test.ts","services/console-client/src/shared/api/fetch-client-config.ts","services/console-client/src/shared/api/index.ts","services/console-client/src/shared/api/vehicle-backlog-event.d.ts","services/console-client/src/shared/config/index.ts","services/console-client/src/shared/config/project-settings.ts","services/console-client/src/shared/lib/equirectangular.test.ts","services/console-client/src/shared/lib/index.ts","services/console-client/steiger.config.ts","services/console-client/tsconfig.json","services/console-client/vite.config.ts","services/console-server/Dockerfile","services/console-server/build.gradle.kts","services/console-server/config/checkstyle/checkstyle.xml","services/console-server/gradle.lockfile","services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java","services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java","services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java","services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java","services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java","services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/StageAgeObserver.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleBacklogEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java","services/console-server/src/main/resources/application.yml","services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java","services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java","services/console-server/src/test/java/dev/transitfeed/console/domain/RecentPositionsTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/StageAgeObserverTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionConsumerTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBacklogTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java","services/console-server/src/test/java/dev/transitfeed/console/web/ManagementEndpointsTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/StaticAssetCachingTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java","services/console-server/src/test/resources/application.properties","services/console-server/src/test/resources/junit-platform.properties","services/console-server/src/test/resources/spring.properties","services/console-server/test-map.json","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/hfp_feed_ingest/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/hfp_feed_ingest/accept.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/hfp_feed_ingest/health.py","services/hfp-feed-ingest/hfp_feed_ingest/log.py","services/hfp-feed-ingest/hfp_feed_ingest/normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py","services/hfp-feed-ingest/hfp_feed_ingest/record.py","services/hfp-feed-ingest/hfp_feed_ingest/settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json","services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/test-map.json","settings.gradle.kts","tests/browser/cluster-smoke.spec.ts","tests/browser/debug-readout.spec.ts","tests/browser/eslint.config.mjs","tests/browser/package.json","tests/browser/perf/frame-baseline.mjs","tests/browser/perf/trace-zoom.mjs","tests/browser/playwright.config.ts","tests/browser/pnpm-lock.yaml","tests/browser/tsconfig.json","tests/e2e/build.gradle.kts","tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java","tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java","tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java","tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java","tests/e2e/src/test/resources/junit-platform.properties","tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:4e69c3b4cdf6f2b99763ca7e1ab910f3e7eaf939d3417b9ff9e88e42a13b5400"
behavior_unverified: 6
overrides_applied: 0
overrides:
  - must_have: "SPIKE-02: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average, from a recording started at 08:00 Helsinki time"
    reason: "C-019 ran 6 of 12 cells on a 14:55-15:55 Helsinki hour on a shared host; no count passed; the user chose partitions=1 as a judgment in plan 01-15 and accepted it as final on 2026-12-03."
    accepted_by: "RudVlad473"
    accepted_at: "2026-12-03"
re_verification:
  previous_status: gaps_found
  previous_score: 22/31
  gaps_closed:
    - "SC3 / ACC-01: the e2e wait path. ThinPathStack.java:97 now waits on /readyz on 8080, the path the deployment's readinessProbe uses (71734a7). The green run is recorded in that commit, not re-run or re-seen by me"
    - "SC2 / SERVE-10 text: ROADMAP SC2 and REQUIREMENTS SERVE-10 now say the 3D buildings draw from zoom 14 (7db5a5a); the code matches the text"
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "Each vehicle's trail fades from a head to a faint tail over the trail length (SERVE-10)"
    test: "Open http://127.0.0.1:18473 in a normal browser on a real GPU, hard-reload, watch a few vehicles for a minute, move the Trail slider."
    expected: "A bright head on a trail that thins toward its tail, no marker at the head, the line broken where the trail breaks, gone once older than the slider's length."
    why_human: "Nothing in the page exposes opacity or trail geometry, so no test asserts fading. TripsLayer's trailLength and currentTime are wired in vehicle-map.tsx but wiring is not rendering. UAT item 8 is still `issue`."
  - truth: "3D buildings are drawn from zoom 14 (SC2, SERVE-10, as amended)"
    test: "Open the page, zoom in past 14 over a block of buildings."
    expected: "Grey extruded buildings over the dark ground; none at the opening view (zoom 13)."
    why_human: "The code gates them with `visible: zoom >= BUILDINGS.VISIBLE_FROM_ZOOM` (14). `@live deck.gl draws the buildings from the tile origin` passed in the previous round but I did not re-run it, and no spec asserts that a building is on screen."
  - truth: "The buildings are lit as in the example, the ground layer is kept, and a building shell with hide_3d is not drawn (plan 01-25)"
    test: "Zoom in past 14 on a block with a courtyard."
    expected: "Roofs of different buildings the same shade, side faces darker, courtyards open, no flat roof over a block of parts."
    why_human: "Only getBuildingHeight and isHidden3d are unit-tested. The lights, ground layer and DataFilterExtension are wired in code only; removing them leaves every test green."
  - truth: "Each vehicle moves smoothly along its trail with its head at the trail's end, with no jumps or corrections (G-01-8)"
    test: "Watch the page in a normal browser on a real GPU for a minute, trams and metro included."
    expected: "Heads glide; no step once a second; the map runs 3 s behind the newest report."
    why_human: "Smoothness is only seen. The user reported stutter on 2026-12-01 and set it aside as rare and small; G-01-8 is still open in 01-UAT.md. No new reading of mine this round."
  - truth: "Pan and zoom are as smooth as the trips example and the page holds an acceptable frame rate with live vehicles (G-01-1 item 6, ADR-tech-0010's unwind trigger)"
    test: "On the user's own browser (PQ-3), pan and zoom out at the opening view and across zoom 14 with vehicles running; read the ?debug=1 line."
    expected: "Pan and zoom as smooth as the example; frame p95 and max acceptable to the user."
    why_human: "Last measured 2026-12-01 (opening view only, headless on the NVIDIA GPU, under load). No zoom, no building crossing, not the user's browser. I measured nothing this round."
  - truth: "ADR 0009: sends to one emitter are serialised (at most one drain runs per emitter)"
    test: "Publish to one client from two threads while its send is slow; read the order and count of frames the client receives."
    expected: "Frames arrive whole and in publish order, with no interleaving."
    why_human: "Stated in the broadcaster's own javadoc (VehicleStreamBroadcaster.java:39) and read in code. The queue test asserts that what survives a drop is in order, but no test runs two concurrent drains. A removed guard would leave the 71 passing tests green, as far as I can tell from their names; I did not flip the line."
human_verification:
  - test: "UAT items 1 and 8 (SERVE-10): the user's own look at the live page on a real GPU, covering the five items under behavior_unverified_items 1 to 5."
    expected: "Fading trails with a bright head, lit buildings once zoomed in past 14, heads that glide, pan and zoom acceptable."
    why_human: "Fading, lighting, motion and frame rate are asserted by no test. 01-UAT.md still lists items 1 and 8 as `issue`, and G-01-1 and G-01-8 as open."
  - test: "The one-command cold start (UAT item 2): from a host with no cluster, run `fish scripts/cluster/up_cluster.fish` once."
    expected: "Exit 0, the platform's pods Running, the script ends with `console: http://127.0.0.1:18473`, /readyz 200."
    why_human: "Forbidden to me this round (no cluster start). A cluster is running and serves the stream (read below), which shows the manifests work, not that the one command gets a bare host there."
  - test: "Run `git config core.hooksPath .githooks`, or record that it stays off."
    expected: "A commit touching code runs `fish scripts/checks/gate.fish --fast`; a `.planning/`-only commit skips it."
    why_human: "`git config core.hooksPath` exits 1 (unset) at HEAD bbc4f87. Plan 01-14's truth that a pre-commit hook runs the fast gate is not in effect in this checkout."
  - test: "Accept or reject the SPIKE-02 deviations (suggested override at the end of this report)."
    expected: "A recorded decision that partitions=1 and retention 2 days stand on a judgment."
    why_human: "C-019 ran 6 of 12 cells, no partition count held lag under 10 s at 1.5 times the average rate, and the hour was 14:55 to 15:55 Helsinki, not 08:00. contracts/event-log.json calls the count 'a judgment, not a measured pick'. The count is a one-way door (EVT-03)."
  - test: "Decide whether VER-05 G1 (an undecodable Kafka record is skipped and the next one still arrives) may stay untested in Phase 1."
    expected: "An accepted note, a poison-pill case in tests/e2e, or a seam in VehiclePositionConsumer."
    why_human: "VehiclePositionConsumer.java:233 catches RecordDeserializationException; `rg RecordDeserializationException` over services/console-server/src finds that one hit and no test. 01-VALIDATION.md keeps nyquist_compliant: false for this."
  - test: "Close the review obligations CLAUDE.md puts on the phase: three test files have no `/review-tests` report, the Rushmore review was partial, and its WARNINGs are not yet in plan SUMMARYs."
    expected: "Either a Full `/review-tests` over RecentPositionsTest.java, VehicleStreamBacklogTest.java and StaticAssetCachingTest.java, or the user's acceptance of the gap; the Rushmore coverage accepted or extended; each WARNING of 01-RUSHMORE-REVIEW.md written into the SUMMARY of the plan that caused it."
    why_human: "Accepting a coverage gap is the user's call. `rg` for those three names over every 01-* and 01.1-* review report finds no hit. 01-RUSHMORE-REVIEW.md says its client reviewer opened 36 of 75 files (EP-01, X-02, X-03, EP-13 unjudged for eight test files) and its server reviewer read diff hunks only. `rg Rushmore` over the SUMMARY files finds only 01-19's older closures."
  - test: "Optional: run `fish scripts/checks/gate.fish --e2e` once more at HEAD."
    expected: "5 of 5 e2e tests pass and a green result XML is on disk."
    why_human: "The recorded green run (71734a7) was followed by the red demonstration, which overwrote the result XML: tests/e2e/build/test-results/test/*.xml now holds the red run (`Timed out waiting for URL ... /actuator/health/readiness`). The green evidence is the commit message and the hand-off note, not a file I could read. The production code under services/console-server, services/hfp-feed-ingest, contracts and deploy has not changed since 71734a7, so the recorded run still describes it."
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-12-02T13:50:00Z (HEAD bbc4f87, tree clean when I started and when I finished)
**Status:** human_needed
**Re-verification:** Yes. The previous report (HEAD 090b555, 2026-12-01, gaps_found, 22/31) named one blocking gap and nine items for a person. I re-read each against today's code.

## Summary

No gap blocks the goal. The one gap of the last report, the end-to-end test that waited on a probe path the cluster no longer serves, is closed in code: `ThinPathStack.java:97` waits on `/readyz` on 8080, the path in `deploy/base/console-server/deployment.yaml:97-108`. I did not run the e2e test (it needs Docker, which the brief rules out). Its green result (5 of 5, 2m21s) rests on the message of commit 71734a7 and the hand-off note; the result XML on disk is the red demonstration that followed it, and I read it: both classes fail with `Timed out waiting for URL ... /actuator/health/readiness`. That red run shows the test can fail for the fault it was written for. It does not show the green one.

The status is `human_needed`, not `passed`, because six truths are present and wired but no test exercises their behavior (fading, building lighting, smooth motion, frame rate, the buildings on screen, serialised sends), two are uncertain (the cold start and the pre-commit hook), and four items wait for a decision by the user (SPIKE-02, VER-05 G1, the review coverage, the hook).

### What I ran myself, at HEAD bbc4f87

| Check | Result |
| --- | --- |
| `pnpm --dir services/console-client run test` | 12 files, 167 passed, random seed 1796218608238, 21.8 s. (The exit code was lost to a shell quirk in my command; the summary line is the evidence) |
| `tsc --noEmit` and `pnpm run lint` (eslint, max-warnings 0) in console-client | exit 0 each |
| `uv run pytest -q` in `services/hfp-feed-ingest` | 206 passed, exit 0 (pytest-randomly is pinned; `--disable-socket` is in `addopts`, so no live network) |
| `uv run pytest -q scripts/checks/tests` | 270 passed, exit 0 |
| `check_test_map.py`, `check_image_digests.py`, `check_python_pins.py` | exit 0; 23 modules, 47 references, 25 references |
| `fish scripts/checks/check_schema_regen.fish` | exit 0: Java, Python and both TypeScript types match |
| `./gradlew :console-server:cleanTest :console-server:test` (full module, forced, no cache) | BUILD SUCCESSFUL, 71 tests PASSED, 0 FAILED, 0 SKIPPED (JUnit class and method order are random per `junit-platform.properties`). Gradle daemon stopped afterwards |
| Same task, `VehicleStreamBroadcasterTest*` only | all passed, including `SendWatchdog > send_stuckOnAClientThatNeverReads_isGivenUpSoAnotherClientStillReceives` |
| `rg` for `TBD FIXME XXX TODO HACK PLACEHOLDER` over client src, server src, ingest package, browser specs, e2e src, scripts, deploy, docs/adr, contracts, schemas | no match: the debt-marker gate does not fire |
| `rg` for `darkBasemap deadReckoning ScatterplotLayer MapLibreOverlay @deck.gl/mapbox @deck.gl/maplibre interleaved` over client src | no match |
| `git config core.hooksPath` | exit 1, unset |
| Live, read-only: `/readyz` on 18473 | 200 |
| Live, read-only: 5 s of `/api/v1/vehicle-positions/stream` | 1 `vehicle-backlog` frame first (per-vehicle `points` arrays), then 5,864 `vehicle-position` events |
| Playwright `@live the map zooms in under the pointer`, alone, `--retries=0` | 1 passed (2.1 min) |
| Playwright `@live the trails run without a console error, page error or policy violation`, alone, `--retries=0` | 1 passed (56.8 s) |
| Read (not run): `build/gate-full-2026-12-02.log` (git-ignored, written 14:34 today) | 34 `PASS` lines, no `FAIL`, ends `gate: full passed`, `GATE_EXIT 0`. Includes `workload-*`, `event-log-registry`, `promtool`, `gradle-check` (`verifyKafkaClients` 4.3.2, `verifyClosedSetRule`), `pin-gate-rejects-4.4.0`, `gitleaks`, `osv-scanner`, `trivy-*`, `vitest` 167 |

Caveats on these runs. The live cluster serves a client image built before today's renames; the two Playwright specs therefore exercised that older build, and the renames are behavior-neutral by the diff I read (below) and by tsc and 167 passing tests. I read the gate log; I did not run `gate.fish` and cannot vouch that the log is from HEAD beyond its mtime (14:34, after the 14:21 HEAD commit). Gradle reported its `:console-server:check` verifiers as part of that log only. I ran one heavy process at a time; host load was 2.5 to 5.

Not run by me: the e2e test, `gate.fish` in any mode, `kustomize build` this round (the deploy tree is unchanged since my last run: `git diff 71734a7..HEAD --stat` shows no path under `deploy/`), the cold start, Docker builds, `trivy`, `gitleaks`, `osv-scanner`, `/review-tests`, `/rushmore review`, any mutation or flip run, the zoom and frame scenarios, the three Playwright `@live` specs not listed above.

### What changed since the last report, read from `git diff 71734a7..HEAD --stat`

Production files: console-client only (renames to verb-first names, a one-line `Object.hasOwn` guard in `trail-colour.ts`, a few tightened guards in `vehicle-backlog.ts` and `equirectangular.ts`). Nothing under `console-server/src/main`, `hfp-feed-ingest/hfp_feed_ingest` (non-test), `contracts/`, `schemas/`, `deploy/` or `tests/e2e/`. Test files: client (vehicle-backlog, vehicle-store, trail-colour, building-feature, frame-stats, equirectangular, fetch-client-config, remove-style-layers), `VehicleStreamBroadcasterTest.java`, `test_record.py`. I read the diff of `vehicle-map.tsx`, `live-vehicles-page.tsx`, `vehicle-state.ts` and `trail-colour.ts` in full: renames and the `hasOwn` fix, plus a call reformatted over several lines.

## Goal Achievement

### Observable Truths

Source: the five ROADMAP success criteria (SC2 as amended by 7db5a5a), the plan-level truths carried from the previous report, and one added row (32). The evidence column says what I used and how much of the population it covers.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1, static: manifests define Kafka (Strimzi 1.3.1, Kafka 4.3.2, RF 1), the Schema Registry, `hfp-feed-ingest`, `console-server`, `console-client`; workloads declare requests, limits and probes; no credential in an image or the repository | ✓ VERIFIED | `check_image_digests.py` 47 references (run by me); gate log `workload-local`, `workload-local-services`, `workload-local-operators`, `exposed-services`, `service-accounts`, `gitleaks` PASS (read); `deploy/` unchanged since the render I ran last round; `01-SECURITY.md` (auditor's run, carried) |
| 2 | SC1, live: one command takes a host with no cluster to the running platform with no manual step | ? UNCERTAIN | Not cold-started (barred). A cluster is up and serves the stream, which is not the same claim. Human item 2 |
| 3 | SC2, live: the page shows live HSL vehicles moving as `TripsLayer` trails on a tilted dark OpenFreeMap basemap with the attribution text, fed from `hfp.vehicle-position.v1` | ✓ VERIFIED (stream seen by me; drawing by the user's look, carried) | I read the live stream: backlog frame first, 5,864 events in 5 s. The user looked at the live map on 2026-12-01 and saw vehicles (relayed in the previous report). `@live attribution is visible in full` and `the trips layer is compiled in the page` passed last round and were not re-run. No spec asserts a vehicle is drawn, and I took no screenshot |
| 4 | SC2, 3D buildings from zoom 14 (as amended) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | The text and the code now agree: `vehicle-map.tsx:142` `visible: zoom >= BUILDINGS.VISIBLE_FROM_ZOOM`, `config/map.ts:46` is 14, ROADMAP line 42 says "from zoom 14". That the layer draws on a real GPU is a look. Human item 1 |
| 5 | SC2, wiring: the browser reaches only `console-server` and the map origin | ✓ VERIFIED (carried) | `@live the page contacts only console-server and the map origin` passed last round and I did not re-run it. Server code, headers and the CSP are unchanged since; the client diff is renames |
| 6 | SC3: the Testcontainers end-to-end test passes (ACC-01) | ✓ VERIFIED (recorded run, not re-seen) | The cause of the previous gap is closed: `ThinPathStack.java:97` waits on `/readyz`, port 8080, equal to the deployment's `readinessProbe` path. Green 5 of 5 is recorded in 71734a7 and the hand-off, not re-run by me (Docker barred). The on-disk XML is the red demonstration and shows the old path timing out. No `console-server`, ingest, contracts or deploy file changed after 71734a7. Human item 7 asks for one fresh run so a green file exists |
| 7 | SC4: the `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not the payload's `oper` | ✓ VERIFIED | Ingest suite 206 passed (run by me), unit level; its e2e carrier is truth 6 |
| 8 | SC4: topic and subject names, including the Drill subject, are recorded | ✓ VERIFIED | `contracts/event-log.json` unchanged; gate log `event-log-registry` PASS (read) |
| 9 | SC4: compatibility is set per subject and its CI check passes | ✓ VERIFIED (carried) | `BACKWARD_TRANSITIVE` per subject; `manage_schema_registry.py` and `contracts/` unchanged since the last report; the check runs in `up_cluster.fish` and in the e2e stack, neither run by me |
| 10 | SC4: the Avro schemas regenerate for Java and Python with no diff | ✓ VERIFIED | `check_schema_regen.fish` exit 0 (run by me) |
| 11 | SC4: partition count and retention come from the recorded SPIKE-02 result | ✓ VERIFIED (the value traces to the record; the record is a judgment, human item 4) | `partitions: 1`, `retention_days: 2`, and a `decision` object calling the count "a judgment, not a measured pick" |
| 12 | SC4: the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written | ✓ VERIFIED | `docs/spikes/C-015-ingest-libraries.md`; `check_python_pins.py` 25 references (run by me) |
| 13 | SC4: the push-stream JSON Schema exists and the TypeScript type regenerates with no diff | ✓ VERIFIED | `contracts/vehicle-position-event.schema.json`, `vehicle-backlog-event.schema.json`; regen exit 0 (run by me) |
| 14 | SC4: the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | ✓ VERIFIED | Ingest 206 passed (run by me) |
| 15 | SC5: CI fails on an undigested image reference, an unpinned Python dependency, a `kafka-clients` other than 4.3.2, a module with no test or `test-map.json` entry, a totality violation | ✓ VERIFIED | Three scripts exit 0 and 270 check-script tests passed (run by me); the Gradle verifiers `verifyKafkaClients` and `verifyClosedSetRule` and the step `pin-gate-rejects-4.4.0` PASS in the gate log (read, not run by me) |
| 16 | SC5: suites pass alone and in randomized order with an injected clock and no live network | ✓ VERIFIED | Vitest shuffled with a printed seed, JUnit class and method order `Random` (properties file read, 71 tests run), pytest-randomly pinned and `--disable-socket` in `addopts`; all run by me. The Python run's seed was not printed (`-q`). I did not inspect clock injection per test |
| 17 | Plan 01-14: a pre-commit hook through `core.hooksPath` runs the fast gate | ? UNCERTAIN | `.githooks/pre-commit` exists; `core.hooksPath` is unset (exit 1). Human item 3 |
| 18 | Plan 01-07: a human confirmed the one-way contract set before plans 01-09 to 01-11 built against it | ✓ VERIFIED (carried) | `contracts/` and `schemas/` have no change since the last report |
| 19 | Plan 01-10 (ADR 0009): bounded send pool, heartbeats, drop policy, 503 above the cap, a watchdog for a stuck send | ✓ VERIFIED | `:console-server:test` 71 passed (run by me). Named cases that ran: `heartbeat_idleConnection_arrivesAgainWithinTheInterval`, `heartbeat_clientThatDisconnected_isRemovedWhenTheNextSendFails`, `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest`, `slowClient_neverReading_doesNotDelayAnotherClientAndIsClosed`, `EmitterCap > subscribe_thirdConnectionBeyondCapOfTwo_gets503AndRetryAfter`, `SendWatchdog > send_stuckOnAClientThatNeverReads_...`, `VehicleStreamBacklogTest > ...backlogOfThreePointsAgainstABudgetOfTwo_gets503`. Serialised sends are split out as truth 32 |
| 20 | SERVE-10: on connect the stream sends a backlog frame of recent positions | ✓ VERIFIED | Live stream's first event is `vehicle-backlog` (seen by me); `VehicleStreamBacklogTest` cases pass; `vehicle-backlog.test.ts` (now 23 more cases) passes |
| 21 | SERVE-10: trails are built in the browser, bounded in length and age, with breaks | ✓ VERIFIED | `vehicle-store.test.ts` and `vehicle-backlog.test.ts` pass (167 in all). The 180 s case now sets its own limits; the batch case now expects literals (I read both, `vehicle-store.test.ts:363-373` and `:686-715`) |
| 22 | SERVE-10: trails are a `TripsLayer` with the example's props between ground and buildings, no layer at a trail's head | ✓ VERIFIED | `vehicle-map.tsx` diff read and the layer list unchanged apart from renames; no `ScatterplotLayer` in src (`rg`, no match). Wiring, not a rendering check |
| 23 | SERVE-10: the map runs 3 s behind the newest report and nothing is extrapolated | ✓ VERIFIED (arithmetic) | `trail-playhead.test.ts` passes, with its settings injected |
| 24 | SERVE-10: each trail is coloured by its vehicle's mode | ✓ VERIFIED | `trail-colour.test.ts` passes. The crash for a mode named `constructor` or `toString` is fixed (`Object.hasOwn`, `trail-colour.ts:11`, commit 2f0b80e) and pinned by a test; I did not run the test against the unfixed line, the commit and disposition say it was shown red against a mutant |
| 25 | SERVE-10: each trail fades from head to tail | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Wired; nothing asserts fading. Human item 1 |
| 26 | G-01-8: each vehicle moves smoothly along its trail, no jumps | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | No extrapolation in the code; a repeat rule exists; the user reported stutter on 2026-12-01 and set it aside. Nothing measured by me this round. Human item 1 |
| 27 | G-01-1 item 6: pan and zoom as smooth as the example; an acceptable frame rate with live vehicles | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Last measured 2026-12-01 at the opening view only. PQ-3 (the user's browser) is open |
| 28 | Plan 01-25: the buildings are lit, the ground layer is kept, a `hide_3d` shell is not drawn | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `building-feature.test.ts` pins height and the flag; lights, ground layer and filter are wired only |
| 29 | Plan 01-25: the map zooms in under the pointer | ✓ VERIFIED | Passed alone today, 2.1 min, `--retries=0`, against the running cluster's older client image. Failed once under host load 13 to 17 last round, error text lost; not repeated under load today |
| 30 | SERVE-10: no console error, page error or policy violation while the trails animate | ✓ VERIFIED | Passed alone today, 56.8 s, same caveats as truth 29 |
| 31 | Plan 01-26: the dots, dead reckoning, the client-side darkening and the old style loader are gone | ✓ VERIFIED | `rg` for the old names over client src: no match |
| 32 | ADR 0009: sends to one emitter are serialised (at most one drain per emitter) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | In the broadcaster's javadoc and code (`VehicleStreamBroadcaster.java:39`); no test of two concurrent drains found by name. Human item in frontmatter 6 |

**Score:** 24/32 truths verified (6 present, behavior-unverified; 2 uncertain; 0 failed).

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | A visitor without WebGL2 gets a blank page | Phase 2 | SERVE-09 |
| 2 | A vehicle that stops reporting stays on the map; no stale-feed banner | Phase 2 | SERVE-07, SERVE-08 |

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
| --- | --- | --- | --- |
| 1 | 01-SECURITY.md: `astral-sh/setup-uv` without a `version:` and unpinned `apt-get install fish` in CI (low) | other | below `block_on: high`; carried |
| 2 | The 35 findings of `01-REVIEW-DISPOSITION.md` (WR-01 to WR-05 and others, written 2026-11-28) all still read `disposition: open`; I did not re-read the code for each. The ingest producer's `enable.idempotence` (WR-03) and the refused-CONNACK case (WR-02) are the two that touch the phase's data path | other | not re-checked; no failing test or command shown; file unchanged. Commit 2024cd0 and plan 01-26 may have closed some, the file does not say |
| 3 | The Rushmore WARNINGs of `01-RUSHMORE-REVIEW.md` (loose String constants in `StageAgeObserver`, `lag` and `arrival` naming against CONTEXT.md, restated tunables, `measure_ingest_threads.py:112-114` exiting 0 with no ingest process) | other | the reviewers' readings, not re-verified by me except the five the review's author re-read |

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` | ✓ VERIFIED | Diff since the e2e run read; used by `live-vehicles-page.tsx`; tsc clean |
| `services/console-client/src/entities/vehicle/**` | ✓ VERIFIED | 167 tests pass |
| `services/console-server/**` | ✓ VERIFIED | Module suite run by me: 71 passed |
| `tests/e2e/**` | ✓ VERIFIED (recorded) | Wait path matches the probe; green run recorded, not re-seen |
| `deploy/**`, `contracts/*`, `schemas/*.avsc`, `scripts/checks/**`, `services/hfp-feed-ingest/**` | ✓ VERIFIED | Checks and suites above |
| `.githooks/pre-commit` | ⚠️ PRESENT, NOT ACTIVE | `core.hooksPath` unset |
| `.github/workflows/*` | ⚠️ PRESENT | Never run on GitHub (no remote) |
| `tests/browser/cluster-smoke.spec.ts` | ⚠️ PARTIAL | 2 of its `@live` specs run by me and passed; the other 12 specs across two files not run this round. No spec asserts a vehicle is drawn |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `live-vehicles-page.tsx` | `vehicle-map.tsx` | `styleUrl` from `/config.json`, `live` from the store | WIRED | tsc clean; page loads in the live specs I ran |
| `use-vehicle-stream.ts` | `vehicle-store.ts` | batched apply, backlog first | WIRED | `use-vehicle-stream.test.ts` passes |
| `VehiclePositionConsumer` | `VehicleStreamBroadcaster` | `publish` live, `remember` for history | WIRED | live stream carries both frames; `VehicleStreamBacklogTest` passes |
| `tests/e2e/ThinPathStack` | console-server readiness | `/readyz` on 8080 | WIRED (was NOT_WIRED) | line 97 equals `deployment.yaml` readinessProbe path |
| `deployment.yaml` | console-server probes | `/readyz`, `/livez` on `http` | WIRED | 200 on `/readyz` today |
| `.githooks/pre-commit` | `gate.fish --fast` | `core.hooksPath` | NOT_WIRED in this checkout | unset |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `vehicle-map.tsx` trails | `live.trails` | store, SSE backlog and `vehicle-position` events, the console-server consumer, the ingest, MQTT | Yes: stream read live today | ✓ FLOWING |
| `vehicle-map.tsx` buildings | `MVTLayer` tiles | `https://tiles.openfreemap.org/planet` | Requested in a live spec last round; not re-run | ✓ FLOWING (carried) / hidden below zoom 14 by design |
| `vehicle-map.tsx` basemap | `basemap` | `/config.json`, then the style fetched | Dark map in the live specs | ✓ FLOWING (carried) |

### Behavioral Spot-Checks

See "What I ran myself". Skipped, with reason: e2e (Docker barred), cold start (barred), zoom and frame scenarios (need the user's GPU session).

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh`.

### Requirements Coverage

All 30 IDs of the brief appear in at least one PLAN's `requirements:` frontmatter (read with `rg` over the 27 plans: 1 to 10 plans each) and each has its Phase 1 row in REQUIREMENTS.md. None is orphaned. PLAT-08 is Descoped; ING-02 and ING-04 are Phase 2.

| Requirement | Status | Evidence |
| --- | --- | --- |
| PLAT-01 | ? NEEDS HUMAN | Cold start not run (truth 2). REQUIREMENTS.md already marks it Complete |
| PLAT-02, PLAT-03 | ✓ SATISFIED | Manifests; the live Kafka and registry serve the stream |
| PLAT-04 | ✓ SATISFIED | `check_image_digests.py` 47 references (run) |
| PLAT-05 | ✓ SATISFIED | `check_python_pins.py` 25 references (run); `uv-lock-*` PASS in the gate log |
| PLAT-06 | ✓ SATISFIED (gate log) | `verifyKafkaClients` and `pin-gate-rejects-4.4.0` PASS in the log I read; I did not run them |
| PLAT-07 | ✓ SATISFIED | `workload-*` PASS in the gate log; deploy unchanged since my render |
| PLAT-09 | ✓ SATISFIED (carried) | `01-SECURITY.md`; `gitleaks` PASS in the gate log |
| EVT-01, EVT-03, EVT-04, EVT-05, EVT-06 | ✓ SATISFIED | Truths 8 to 11, 13; EVT-03 and EVT-06 on a judgment |
| EVT-02 | ✓ SATISFIED (unit level) | Ingest 206 passed; the e2e carrier is truth 6 |
| ING-01 | ✓ SATISFIED | The live stream carries records the ingest wrote |
| ING-03 | ✓ SATISFIED | Truth 14 |
| SERVE-01 | ✓ SATISFIED | Truth 5 (carried) and the 71 server tests |
| SERVE-02 | ✓ SATISFIED | Truth 3 |
| SERVE-03 | ✓ SATISFIED (carried) | Attribution spec passed last round; style URL in `/config.json` |
| SERVE-10 | ⚠️ PARTIAL | Truths 20 to 24 verified; 4, 25, 26, 27, 28 behavior-unverified |
| CONTRACT-01 | ✓ SATISFIED | Truth 13 |
| VER-01, VER-02, VER-03, VER-06 | ✓ SATISFIED | Truths 15 and 16; `ArchitectureTest` and `NullMarkedPackagesTest` are in the 71 server tests; `mypy` and `ruff` PASS in the gate log |
| VER-04 | ✓ SATISFIED, with a review-coverage gap | Three test files have no `/review-tests` report (human item 6) |
| VER-05 | ? NEEDS HUMAN (narrowed) | G1 untested: `VehiclePositionConsumer.java:233` has no test |
| SPIKE-01 | ✓ SATISFIED | Truth 12 |
| SPIKE-02 | ✓ SATISFIED as run and recorded; its pass observation was not obtained | Suggested override below, not applied |
| ACC-01 | ? NEEDS HUMAN (one half) | The Testcontainers half: recorded green, truth 6. The one-command-start half: truth 2 |

REQUIREMENTS.md bookkeeping: 12 of the 30 rows read `Complete` (PLAT-01, PLAT-07, PLAT-09, EVT-01, EVT-03, EVT-05, EVT-06, SERVE-01, SERVE-02, SERVE-03, SERVE-10, ACC-01) and 18 read `Pending` (PLAT-02 to PLAT-06, EVT-02, EVT-04, ING-01, ING-03, CONTRACT-01, VER-01 to VER-06, SPIKE-01, SPIKE-02), though the evidence above satisfies most of them. PLAT-01 and ACC-01 read `Complete` with a human half still open; SERVE-10 reads `Complete` with five truths unobserved.

### Test Quality Audit

| Test File | Skipped | Circular | Verdict |
| --- | --- | --- | --- |
| Client tests, 8 files with a Full review (`01-REVIEW-TESTS-GAP-CLIENT.md`) | 0 | none | rules 2 to 5 failed; fixed 2026-12-02 (23 backlog cases, a latitude-45 case, exact config reasons, the `trailColour` crash) each shown red against a mutant per the disposition; 167 pass. I did not re-run the mutants |
| Server and ingest tests, 4 files (`01-REVIEW-TESTS-GAP-SERVER.md`) | 0 | none | `test_record.py` pinned to literals, a watchdog-only test added (passes today). `cluster-smoke.spec.ts` rules 1 and 6 and the `:369` class M case accepted by the standing "best judgment" choice, with a stated reason (live-only, outside the gate); that acceptance is the user's call and stands as recorded |
| Ingest and check-script suites | 0 | none | Passing |
| `RecentPositionsTest`, `VehicleStreamBacklogTest`, `StaticAssetCachingTest` | 0 | not checked | **No `/review-tests` report found.** Pass today; unreviewed (human item 6) |
| `tests/e2e/**` | 0 | none | Recorded green; red direction seen in the on-disk XML |

The Rushmore review of the diff `0c7660b..HEAD` ran: 0 BLOCKER, 2 ERROR (both X-02, `vehicle-store.test.ts`), the rest WARNING. I read the two fixes in the test file: the batch case (`:686-715`) now expects literal snapshot, trails and newest time; the 180 s case (`:363-373`) passes its own limits. The `:509-530` cases keep reading `PROJECT_SETTINGS` and are accepted with a reason in the review file (the limits cannot be injected without a production change). The review's own coverage note says it was partial; that is human item 6.

### Anti-Patterns Found

No debt marker (`rg`, see above). No skipped test among the files I ran.

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `.planning/phases/01-thin-path/*-SUMMARY.md` | the Rushmore WARNINGs of 01-RUSHMORE-REVIEW.md are not written into the SUMMARY of the plan that caused each, as CLAUDE.md requires | ⚠️ Warning | process obligation open; not a goal truth |
| `scripts/checks/gate.fish` | `--fast` and `--full` do not run the e2e; only `--e2e` does, and only the never-run workflow calls it | ⚠️ Warning | how a phase-closing regression of ACC-01 went unseen for days; carried. A phase-1 check that the e2e's wait path equals the deployment's probe path does not exist |
| `.planning/REQUIREMENTS.md` | status column lags the evidence (see Requirements Coverage) | ℹ️ Info | bookkeeping |

### Human Verification Required

Seven items, in the frontmatter: the user's look (UAT 1 and 8), the cold start, the hook, SPIKE-02, VER-05 G1, the review obligations, and one optional fresh e2e run. The UAT file `01-UAT.md` still reads `status: testing` with items 1 and 8 as `issue`; this report does not close them.

### Gaps Summary

None. Nothing failed. The previous report's one gap (ACC-01's e2e wait) is closed in code, with its green run recorded rather than seen by me. What remains is observation that no test makes and no agent can: the look of the trails and buildings on a real GPU, the cold start of a bare host, and four decisions that belong to the user.

### Suggested Override (not applied)

For SPIKE-02, once the user has accepted it:

```yaml
overrides:
  - must_have: "SPIKE-02: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average, from a recording started at 08:00 Helsinki time"
    reason: "C-019 ran 6 of 12 cells on a 14:55-15:55 Helsinki hour on a shared host; no count passed; the user chose partitions=1 as a judgment in plan 01-15. SPIKE-03 and SPIKE-04 re-measure."
    accepted_by: "{user}"
    accepted_at: "{ISO timestamp}"
```

The earlier suggested override for the buildings is no longer needed: SC2 and SERVE-10 were amended instead.

---

_Verified: 2026-12-02T13:50:00Z_
_Verifier: Claude (gsd-verifier)_
