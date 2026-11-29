---
phase: 01-thin-path
verified: 2026-11-29T12:46:00Z
status: human_needed
score: 33/38 must-haves verified
covered_files: [".githooks/pre-commit",".github/workflows/gate.yml",".github/workflows/supply-chain.yml",".github/workflows/thin-path-e2e.yml",".planning/phases/01-thin-path/01-01-PLAN.md",".planning/phases/01-thin-path/01-01-SUMMARY.md",".planning/phases/01-thin-path/01-02-PLAN.md",".planning/phases/01-thin-path/01-02-SUMMARY.md",".planning/phases/01-thin-path/01-03-PLAN.md",".planning/phases/01-thin-path/01-03-SUMMARY.md",".planning/phases/01-thin-path/01-04-PLAN.md",".planning/phases/01-thin-path/01-04-SUMMARY.md",".planning/phases/01-thin-path/01-05-PLAN.md",".planning/phases/01-thin-path/01-05-SUMMARY.md",".planning/phases/01-thin-path/01-06-PLAN.md",".planning/phases/01-thin-path/01-06-SUMMARY.md",".planning/phases/01-thin-path/01-07-PLAN.md",".planning/phases/01-thin-path/01-07-SUMMARY.md",".planning/phases/01-thin-path/01-08-PLAN.md",".planning/phases/01-thin-path/01-08-SUMMARY.md",".planning/phases/01-thin-path/01-09-PLAN.md",".planning/phases/01-thin-path/01-09-SUMMARY.md",".planning/phases/01-thin-path/01-10-PLAN.md",".planning/phases/01-thin-path/01-10-SUMMARY.md",".planning/phases/01-thin-path/01-11-PLAN.md",".planning/phases/01-thin-path/01-11-SUMMARY.md",".planning/phases/01-thin-path/01-12-PLAN.md",".planning/phases/01-thin-path/01-12-SUMMARY.md",".planning/phases/01-thin-path/01-13-PLAN.md",".planning/phases/01-thin-path/01-13-SUMMARY.md",".planning/phases/01-thin-path/01-14-PLAN.md",".planning/phases/01-thin-path/01-14-SUMMARY.md",".planning/phases/01-thin-path/01-15-PLAN.md",".planning/phases/01-thin-path/01-15-SUMMARY.md",".planning/phases/01-thin-path/01-16-PLAN.md",".planning/phases/01-thin-path/01-16-SUMMARY.md",".planning/phases/01-thin-path/01-17-PLAN.md",".planning/phases/01-thin-path/01-17-SUMMARY.md",".planning/phases/01-thin-path/01-18-PLAN.md",".planning/phases/01-thin-path/01-18-SUMMARY.md",".planning/phases/01-thin-path/01-19-PLAN.md",".planning/phases/01-thin-path/01-19-SUMMARY.md",".planning/phases/01-thin-path/01-20-PLAN.md",".planning/phases/01-thin-path/01-20-SUMMARY.md",".planning/phases/01-thin-path/01-21-PLAN.md",".planning/phases/01-thin-path/01-21-SUMMARY.md",".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md",".zed/tasks.json","contracts/event-log.json","contracts/vehicle-position-event.schema.json","deploy/base/console-server/config.json","deploy/base/console-server/deployment.yaml","deploy/base/console-server/kustomization.yaml","deploy/base/console-server/service.yaml","deploy/base/console-server/serviceaccount.yaml","deploy/base/hfp-feed-ingest/deployment.yaml","deploy/base/hfp-feed-ingest/kustomization.yaml","deploy/base/hfp-feed-ingest/serviceaccount.yaml","deploy/base/kafka/kafka.yaml","deploy/base/kafka/kustomization.yaml","deploy/base/kafka/nodepool.yaml","deploy/base/kafka/topics.yaml","deploy/base/schema-registry/deployment.yaml","deploy/base/schema-registry/kustomization.yaml","deploy/base/schema-registry/service.yaml","deploy/base/schema-registry/serviceaccount.yaml","deploy/base/strimzi-operator/kustomization.yaml","deploy/base/strimzi-operator/namespace.yaml","deploy/components/hardened-workload/baseline/baseline.yaml","deploy/components/hardened-workload/baseline/kustomization.yaml","deploy/components/hardened-workload/kustomization.yaml","deploy/k3d/cluster.yaml","deploy/overlays/local-operators/kustomization.yaml","deploy/overlays/local-services/kustomization.yaml","deploy/overlays/local/kustomization.yaml","docs/spikes/C-015-ingest-libraries.md","docs/spikes/C-019-partitions-and-retention.md","mise.toml","pyproject.toml","schemas/StopEvent.avsc","schemas/VehiclePosition.avsc","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_python_pins.py","scripts/checks/check_schema_regen.fish","scripts/checks/check_test_map.py","scripts/checks/check_workload_spec.py","scripts/checks/gate.fish","scripts/checks/repo_tree.py","scripts/checks/tests/check_harness.py","scripts/checks/tests/conftest.py","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_check_python_pins.py","scripts/checks/tests/test_check_test_map.py","scripts/checks/tests/test_check_workload_spec.py","scripts/cluster/build_images.fish","scripts/cluster/down_cluster.fish","scripts/cluster/manage_schema_registry.py","scripts/cluster/up_cluster.fish","scripts/feed/capture_hfp_at.fish","scripts/feed/load_recorded_hfp.py","scripts/feed/sample_hfp.py","scripts/generate/generate_python_models.py","services/console-client/Dockerfile","services/console-client/index.html","services/console-client/package.json","services/console-client/pnpm-lock.yaml","services/console-client/pnpm-workspace.yaml","services/console-client/src/App.tsx","services/console-client/src/config/loadClientConfig.test.ts","services/console-client/src/config/loadClientConfig.ts","services/console-client/src/constants.ts","services/console-client/src/contracts/vehicle-position-event.d.ts","services/console-client/src/equirectangular.test.ts","services/console-client/src/equirectangular.ts","services/console-client/src/main.tsx","services/console-client/src/map/VehicleMap.tsx","services/console-client/src/map/darkBasemap.test.ts","services/console-client/src/map/darkBasemap.ts","services/console-client/src/map/deadReckoning.test.ts","services/console-client/src/map/deadReckoning.ts","services/console-client/src/map/drawnVehicles.test.ts","services/console-client/src/map/drawnVehicles.ts","services/console-client/src/map/libertyStyle.fixture.json","services/console-client/src/map/trailPlayhead.test.ts","services/console-client/src/map/trailPlayhead.ts","services/console-client/src/map/useBasemapStyle.test.ts","services/console-client/src/map/useBasemapStyle.ts","services/console-client/src/stream/useVehicleStream.test.ts","services/console-client/src/stream/useVehicleStream.ts","services/console-client/src/stream/vehicleStore.test.ts","services/console-client/src/stream/vehicleStore.ts","services/console-client/src/styles.css","services/console-client/src/table/VehicleTable.test.tsx","services/console-client/src/table/VehicleTable.tsx","services/console-client/tsconfig.json","services/console-client/vite.config.ts","services/console-server/Dockerfile","services/console-server/build.gradle.kts","services/console-server/config/checkstyle/checkstyle.xml","services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java","services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java","services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java","services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java","services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java","services/console-server/src/main/resources/application.yml","services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java","services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java","services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java","services/console-server/src/test/resources/application.properties","services/console-server/src/test/resources/junit-platform.properties","services/console-server/test-map.json","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/hfp_feed_ingest/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/hfp_feed_ingest/accept.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/hfp_feed_ingest/health.py","services/hfp-feed-ingest/hfp_feed_ingest/log.py","services/hfp-feed-ingest/hfp_feed_ingest/normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py","services/hfp-feed-ingest/hfp_feed_ingest/record.py","services/hfp-feed-ingest/hfp_feed_ingest/settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json","services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/test-map.json","settings.gradle.kts","tests/browser/cluster-smoke.spec.ts","tests/browser/package.json","tests/browser/playwright.config.ts","tests/browser/tsconfig.json","tests/e2e/build.gradle.kts","tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java","tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java","tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java","tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java","tests/e2e/src/test/resources/junit-platform.properties","tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:20bba93d24417cc943baa7117310383fb5506bed32c299afe20c39d9cc036648"
behavior_unverified: 3
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 23/26
  gaps_closed: []
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "Each vehicle's trail fades from a dark head to a faint tail over about 120 s (SERVE-10)"
    test: "Open http://127.0.0.1:18473 in a normal browser on a machine with a real GPU, against a console-client image built from HEAD, wait a minute at the opening view (pitch 45, zoom 14) and watch a few vehicles move."
    expected: "Behind each dot an orange line that follows the street and thins out toward its tail over about two minutes, the dot at the head, a tail that has vanished once older than the window, and the line stopped or restarted (not drawn straight across buildings) at a gap or a jump."
    why_human: "Nothing in the page exposes opacity or trail geometry, so no test asserts fading. The layer is wired and compiled, the window and the breaks are enforced in the store (unit tests), but the visual result depends on TripsLayer's trailLength and currentTime meeting the playhead, which is only seen. I saw orange trails behind dots in one headless screenshot taken 30 s after load; a still image does not show fading over time."
  - truth: "A style that cannot be fetched or has no layers replaces the map with a role=alert message and the table keeps listing the vehicles (plan 01-20, 01-21; D-05, D-06)"
    test: "Serve the page with map_style_url pointing at a URL that answers 404, or at JSON with an empty layers array, and open it."
    expected: "The map area shows 'The map is unavailable: <reason>. The table below still lists the vehicles.' with role=alert, and the table lists vehicles."
    why_human: "The loader and the hook states are unit tested on the real fetch over data: URLs (useBasemapStyle.test.ts), but no test renders VehicleMap.tsx (jsdom does not load MapLibre), so the step from the failed state to the alert paragraph (VehicleMap.tsx:96-101) is read in code only. The hook's own .catch has no test at all (01-21-SUMMARY says so); no real input reaches it."
  - truth: "The dots are recomputed every frame from the live motion map by a loop that calls the overlay's setProps, so a dot flows along its heading and eases onto the next report (plan 01-20)"
    test: "Watch the dots in a normal browser for a minute with 300 to 650 vehicles on the map."
    expected: "Dots flow without jumping once a second, ease onto the next report rather than snap, a dot that has stopped turns grey with a ring after about 10 s and light again when it moves, and the page stays smooth."
    why_human: "The arithmetic (dead reckoning, ease, bound at 1.5 s) is unit tested; the frame loop in VehicleMap.tsx:64-83 is wired and was run in headless Chromium by the Playwright tests, but no test renders it and smoothness cannot be read from a screenshot. This is the user's second look at UAT items 1 and 8, which plan 01-20 left open."
coincidental_reliance_items:
  - truth: "Every record on hfp.vehicle-position.v1 in the end-to-end run is framed with the registry's schema id 1"
    reason: incidental-ordering
    harden: "The literal 1 holds only because the harness registers the VehiclePosition schema first and the registry hands out ids from 1 in registration order. Nothing in the code enforces that order. Declare the precondition in ThinPathStack (assert the id by a registry lookup of the subject). Carried from the previous report; the e2e inputs are unchanged."
human_verification:
  - test: "SERVE-10 and UAT items 1 and 8, the user's second look: build the console-client image from HEAD (docker build -f services/console-client/Dockerfile -t console-client:dev ., k3d image import console-client:dev -c hsl, restart console-server as plan 01-20 task 11 did, or a fresh `fish scripts/cluster/up_cluster.fish`), hard-reload http://127.0.0.1:18473 in a normal (non-headless) browser on a machine with a real GPU, watch for a minute."
    expected: "A dark basemap with grey 3D buildings, orange fading trails, light dots that flow and ease, grey dots with a ring when stopped, the attribution OpenFreeMap © OpenMapTiles Data from OpenStreetMap readable on the dark map, the table below listing the same vehicles, the page smooth with about 30 frames a second redrawn (ADR 0010's frame-rate trigger is unmeasured on a real GPU). Judge the plan's choices: zoom 14 (about an eighth of the area of zoom 12.5), trails 3 px at opacity 0.6, and the tunables listed at the end of 01-20-SUMMARY."
    why_human: "Fading, trail geometry, the look and the motion are not asserted by any test (behavior_unverified_items). The running cluster serves the plan-01-20 build of the page, not HEAD (see truth 38 and Gaps Summary). Headless SwiftShader is not a frame-rate measurement. In the one screenshot I viewed, the two sprite-pattern layers (landcover_wetland, road_area_pattern) draw as bright white hatching on the dark ground, in the lower right and along the water; whether that is acceptable is a judgment (code-review WR-01)."
  - test: "The one-command cold start (UAT item 2): from a host with no cluster run `fish scripts/cluster/up_cluster.fish` once, then read `kubectl --context k3d-hsl -n hsl-platform get pods` and `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:18473/actuator/health/readiness`."
    expected: "Exit 0, six pods 1/1 Running, the script ends with `console: http://127.0.0.1:18473`, readiness 200, and the page shows vehicles with no step in between."
    why_human: "I did not start or stop a cluster (the brief forbids it). What I saw on the running one, started at 12:25:25Z by a start I did not witness (k3d-hsl-server-0 StartedAt), read at 12:44Z: readiness 200, six pods 1/1 Running, strimzi-cluster-operator 0 restarts (it had 22 and was in CrashLoopBackOff at the last report), hfp-feed-ingest 6 restarts and hsl-entity-operator 5 (topic-operator, exit 1), the last ingest exit at 12:29:47Z, during start-up, then stable for 15 minutes; the live stream carried 9,202 data lines in 10 s. Whether this was a cold start from nothing or a stop-then-start I cannot tell from the cluster. Cold-start timings (673 s from nothing, 232 s stop then start, a 921 s no-op start with no cause found) are carried from the previous report, which took them from the orchestrator's brief, not from my measurement."
  - test: "Run `git config core.hooksPath .githooks` (the hook file exists and is correct) or record that it is deliberately left off."
    expected: "A commit touching code runs `fish scripts/checks/gate.fish --fast` before it lands; a commit touching only `.planning/` skips it."
    why_human: "`git config core.hooksPath` still exits 1 (unset), read by me at 12:4xZ today, so plan 01-14's truth that a pre-commit hook runs the fast gate is not in effect, and every commit since, including plans 01-19 to 01-21 (their SUMMARYs say so), went in without it. 01-SECURITY.md accepts the threat as AR-09 but does not make the truth true. Setting git config is the user's call. A fast gate takes 875 to 983 s while `data/` holds the recordings."
  - test: "Accept or reject the SPIKE-02 deviations (suggested override below), and decide whether the afternoon-hour measurement stands until SPIKE-03 / SPIKE-04 re-measure."
    expected: "A recorded decision that partitions=1 and retention 2 days stand on a judgment, not on a measured pick."
    why_human: "docs/spikes/C-019-partitions-and-retention.md states that no partition count (1, 2, 4, 8) kept maximum lag under 10 s at 1.5 times the average rate, that the recording is 14:55 to 15:55 Helsinki and not 08:00, that 6 of the plan's 12 cells ran, and that retention was sized from a stated 256 GB VPS budget, not from the free disk of the host. The partition count is a one-way door (EVT-03). Neither C-019 nor contracts/ changed since the last report."
  - test: "Decide whether the remaining VER-05 gap is acceptable for Phase 1: an undeserializable Kafka record is skipped and the next record still arrives (VALIDATION G1)."
    expected: "Either an accepted note that this stays untested in Phase 1, or a poison-pill case added to tests/e2e, or a seam in VehiclePositionConsumer."
    why_human: "`VehiclePositionConsumer.pollOnce` is private and builds its own KafkaConsumer, so no test can reach it without a broker. 01-VALIDATION.md keeps `nyquist_compliant: false` for this; the file and the consumer did not change."
  - test: "Triage the open review findings: 01-REVIEW.md (3 warnings WR-01 to WR-03, 4 info; WR-02, WR-03 and IN-01 to IN-03 carried, undecided in 01-21), the 35 findings of the earlier review recorded in 01-REVIEW-DISPOSITION.md (all `open`), the Rushmore WARNINGs of 01-20-RUSHMORE-REVIEW.md, and the review-tests warnings."
    expected: "Each finding fixed, or accepted by the user in the disposition file, before the phase closes (CLAUDE.md: BLOCKER and ERROR findings fixed or accepted; WARNINGs listed in the SUMMARY of the plan that caused them)."
    why_human: "Accepting a finding is the user's decision. None is a blocker against the roadmap goal as I read it; the ones nearest the goal are under Anti-Patterns."
  - test: "Owed by CLAUDE.md: run `/review-tests --depth full` over the test files plans 01-19 to 01-21 added or changed that have no Full report, and `/rushmore review` over the diffs of plans 01-19 and 01-21."
    expected: "A report each, FAIL and BLOCKER or ERROR findings fixed or accepted by the user."
    why_human: "I ran neither (Full runs a mutation tool on a disposable copy and loads a loaded host). Existing: 01-20-REVIEW-TESTS-FULL.md covers vehicleStore.test.ts, deadReckoning.test.ts and darkBasemap.test.ts at plan 01-20's HEAD; 01-20-RUSHMORE-REVIEW.md and 01-18-RUSHMORE-REVIEW.md cover those diffs; 01-18 and 01-20 Light reports exist. Not covered: useBasemapStyle.test.ts (new in 01-21), the 16 cases plan 01-21 added, equirectangular, drawnVehicles and useVehicleStream tests at Full, and any Rushmore run over plans 01-19 and 01-21."
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-11-29T12:46:00Z (HEAD 42bd053)
**Status:** human_needed
**Re-verification:** Yes. The previous report (2026-11-28T19:18:00Z, HEAD 6dce36c) was written before plans 01-19, 01-20 and 01-21, which changed covered files.

## Summary

No truth failed and no gap reopened. Since 6dce36c, three plans changed only `services/console-client` (plus docs, the Constitution and a comment in `down_cluster.fish`): 01-19 capped a report's Event time and regrouped the trail constants, 01-20 restyled the basemap to dark, added dead-reckoned dot motion, trail breaks, a stopped state and a 120 s storage bound, and 01-21 fixed the same-time replacement and the error paths of the style load and pinned survivors of a mutation run. Everything outside `services/console-client`, `docs/`, `CLAUDE.md` and that fish comment is byte-for-byte unchanged since the last report (empty `git diff 6dce36c HEAD` over `services/console-server`, `services/hfp-feed-ingest`, `tests/`, `contracts`, `schemas`, `deploy`, `scripts/checks`, `.github`, `settings.gradle.kts` and the client's `package.json`, lockfile, `pnpm-workspace.yaml` and `Dockerfile`), so the Java and e2e results of the earlier report carry.

Seven items need a person: the user's second look at the page (look, trail fading, motion, the pattern-layer hatching), the one-command cold start, the pre-commit hook, the SPIKE-02 decision, the poison-pill gap, triage of open review findings, and the review runs CLAUDE.md still owes. Two facts the reader should have before the rest:

- The page served by the running cluster is the plan-01-20 build, not HEAD. Its bundle contains the plan-20 reason `map style has no layers array` and does not contain `empty layers` or `could not be darkened`, which plan 01-21 added. The live Playwright tests I ran therefore exercised plan 01-20's client; plan 01-21's changes are proven by the unit tests only.
- The cluster I read had been started 19 minutes before my read (k3d-hsl-server-0 `StartedAt` 12:25:25Z).

### What I ran myself, at HEAD 42bd053

| Check | Result |
| --- | --- |
| `pnpm --dir services/console-client run test` | 10 files, 137 passed, random seed printed (was 53 at the last report) |
| `pnpm --dir services/console-client exec tsc --noEmit` | exit 0 |
| `uv --directory services/hfp-feed-ingest run pytest -q` | 199 passed |
| `uv run pytest scripts/checks/tests -q` | 266 passed |
| `check_image_digests.py` / `check_test_map.py` / `check_python_pins.py` | printed `checked 45 references` / `checked 20 modules` / `checked 24 references` (I read the success line; I piped through `tail`, so I did not read the scripts' own exit codes) |
| `fish scripts/checks/check_schema_regen.fish` | exit 0: Java and Python match `schemas/*.avsc`, the TypeScript type matches `contracts/`; `git status` unchanged afterwards |
| `osv-scanner scan source --config osv-scanner.toml -L services/console-client/pnpm-lock.yaml` | 321 packages, "No issues found" (the exit code was lost in a pipe; the output is the clean one) |
| `fish -n scripts/cluster/down_cluster.fish` | exit 0 |
| `git diff --stat 6dce36c HEAD -- services/console-server services/hfp-feed-ingest tests contracts schemas deploy scripts/checks .github settings.gradle.kts` plus the client's package.json, lockfile, pnpm-workspace.yaml, Dockerfile | empty |
| `git diff --stat 3d07726 HEAD -- services/console-server contracts deploy` | empty (D-04, D-09: the stream contract and the Content-Security-Policy are unchanged) |
| `rg "@deck.gl/mapbox"` under `services/console-client/src` | 0 files |
| Debt markers (`rg -w` TBD, FIXME, XXX, TODO, HACK, PLACEHOLDER over client src, ingest, console-server src, scripts, deploy, contracts, schemas, e2e, the browser spec, .github; fixtures, lockfiles and JSON excluded) | none; the debt-marker gate does not fire |
| `git config core.hooksPath` | exit 1, unset |
| Live, read-only: readiness, pods, `/config.json`, the served bundle | readiness 200; six pods 1/1 Running; `map_style_url` is `https://tiles.openfreemap.org/styles/liberty`; bundle `assets/index-BkL65X8h.js` holds the plan-20 string and not the plan-21 strings (above) |
| Live, read-only: 10 s of `GET /api/v1/vehicle-positions/stream` | 9,202 `data:` lines, `:heartbeat` and `event:vehicle-position` frames; one record read: operator 0050, vehicle 00161, `event_time` 12:39:45Z, `ingest_time` 12:39:44.285Z. One sample, not a population |
| Playwright, six named `@live` tests, `--retries=0`, against the running cluster | all passed: attribution visible in full (13.7 s), map canvas and table appear (27.3 s), opens tilted at a zoom that draws 3D buildings (27.7 s), vehicles move (50.6 s), page contacts only console-server and the map origin (44.9 s), trails run without a console error, page error or policy violation (36.4 s). Not run: the other three (response headers, first Tab, trips layer compiled) |
| One screenshot viewed with the Read tool (`map-after-30s.png`, 30 s after load) | Dark basemap, grey extruded buildings, light dots, orange trails behind some dots, blue POI icons from the style, the attribution `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` readable bottom right, the table below with event times 12:42:21Z to 12:42:22Z (the wall clock). White hatching is drawn along the water and in the lower right (the pattern layers) |

Not re-run by me: `./gradlew :console-server:check`, `:console-server:test` and `:tests:e2e:test` (host: 142 to 438 MB free and about 2.4 GB available beside a cluster; the e2e starts Kafka, the registry, Mosquitto and two images in Testcontainers). Their results (29 and 5 of 5 passed) are from the previous report, whose inputs are unchanged. Also not run: the full `gate.fish`, the Docker image build, `trivy`, `gitleaks`, `hadolint`, any flip (the flips in the plan 01-19 to 01-21 SUMMARYs are theirs; I did not edit source), `/review-tests` and `/rushmore review`, and the `up_cluster.fish` cold start.

## Goal Achievement

### Observable Truths

Source: the five ROADMAP success criteria (split where one mixes a static and a live claim), plan-level truths of plans 01-07, 01-10, 01-14, 01-18, and the must_haves truths of plans 01-19, 01-20 and 01-21 (selected and grouped; each plan's full list is in its PLAN). Rows 1 to 26 are the previous report's, re-checked as noted; rows 27 to 38 are new.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1, static: manifests define Kafka (Strimzi 1.3.1, Kafka 4.3.2, RF 1), the Schema Registry, `hfp-feed-ingest`, `console-server`, `console-client`; every workload has requests, limits, probes; no credential in an image or the repository | ✓ VERIFIED | No diff under `deploy/` since the last report. `check_image_digests.py` 45 references (re-run). `01-SECURITY.md` T-01-08 and T-01-41 (auditor's run, not mine) |
| 2 | SC1, live: one command takes a host with no cluster to the running platform with no manual step | ? UNCERTAIN | Not verified: I did not cold-start. A cluster started by the script is running and serves the page. See human_verification; the operator that was crash-looping last time ran with 0 restarts this time, but I did not witness how this cluster was started |
| 3 | SC2, live: the console page shows live HSL vehicles moving on a tilted OpenFreeMap basemap with the required attribution text | ✓ VERIFIED (headless; a normal-browser look stays human) | Live stream sampled (event times equal the wall clock); `@live vehicles move` and `@live attribution is visible in full` passed; the screenshot shows vehicles on a tilted dark 3D basemap with the attribution line and the table. Software WebGL in headless Chromium only; plan-20 build, not HEAD |
| 4 | SC2, wiring: the stream is fed from `hfp.vehicle-position.v1` and the browser reaches only `console-server` | ✓ VERIFIED | e2e from the previous report (inputs unchanged); the live stream carries `ingest_time` stamps from the ingest; `@live the page contacts only console-server and the map origin` passed (re-run) with the style fetch now made by the page |
| 5 | SC3: the Testcontainers end-to-end test passes (ACC-01) | ✓ VERIFIED (previous report) | 5 of 5 at 266c57d; inputs unchanged through HEAD (empty diffs above). Not re-run |
| 6 | SC4: the `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not the payload's `oper` | ✓ VERIFIED | 199 ingest tests pass (re-run); `divergentOper_stillKeysByTopicOperator` from the previous e2e run |
| 7 | SC4: topic and subject names, including the Drill subject, are recorded | ✓ VERIFIED | `contracts/event-log.json`, held by `check_event_log_registry.py`; 266 check tests pass (re-run) |
| 8 | SC4: compatibility is set per subject and its CI check passes | ✓ VERIFIED | `BACKWARD_TRANSITIVE` per subject; `ThinPathStack.start()` runs `register-all` and `check-compat` (previous e2e). Limit IN-09 (on a plain push the baseline is HEAD) is unchanged |
| 9 | SC4: the Avro schemas regenerate for Java and Python with no diff | ✓ VERIFIED | `check_schema_regen.fish` re-run, exit 0 |
| 10 | SC4: partition count and retention in days come from the recorded SPIKE-02 result | ✓ VERIFIED (caveats in human_verification) | `contracts/event-log.json`: `partitions: 1`, `retention_days: 2`, a `decision` object calling the count "a judgment, not a measured pick". No count passed the 10 s test at 1.5 times. File unchanged |
| 11 | SC4: the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written | ✓ VERIFIED | `docs/spikes/C-015-ingest-libraries.md` precedes `record.py` in git time; `check_python_pins.py` 24 references (re-run) |
| 12 | SC4: the push-stream JSON Schema exists | ✓ VERIFIED | `contracts/vehicle-position-event.schema.json`; the TypeScript type regenerates from it with no diff (re-run) |
| 13 | SC4: the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | ✓ VERIFIED | 199 ingest tests pass (re-run); expected values are literals |
| 14 | SC5: CI fails on an image reference without a digest, an unpinned Python dependency, a `kafka-clients` other than 4.3.2, a module with no test or `test-map.json` entry, and a Java or Python totality violation | ✓ VERIFIED | Check scripts and their 266 tests pass (re-run). `verifyKafkaClients` and `verifyClosedSetRule` ran in the previous Gradle build, inputs unchanged. `gate.fish` as a whole not re-run by me; plans 01-19 to 01-21 each record a fast-gate run, 17 PASS, exit 0 (SUMMARY claims). The workflows have never run on GitHub (no remote) |
| 15 | SC5: the suites pass alone and in randomized order, with an injected clock and no live network | ✓ VERIFIED | Vitest printed a random seed this run (re-run, 137 passed); the store takes an injectable clock (`now` option, `vehicleStore.ts:95`); pytest-randomly in both Python projects; JUnit random-order config as in the previous report. Java suites not re-run |
| 16 | Plan 01-14: a pre-commit hook through `core.hooksPath` runs the fast gate and skips `.planning/`-only commits | ? UNCERTAIN | `.githooks/pre-commit` exists; `core.hooksPath` unset (exit 1): not in effect. 01-SECURITY.md accepts it as AR-09 |
| 17 | Plan 01-07: a human confirmed the one-way contract set before plans 01-09, 01-10 and 01-11 built against it | ✓ VERIFIED | Unchanged; no diff under `contracts/` or `schemas/` |
| 18 | Plan 01-10 (ADR 0009): bounded send pool, heartbeats, drop policy, serialised sends, a slow client does not delay another, connections above the cap get 503 | ✓ VERIFIED (previous report) | Named tests passed in the previous report's Gradle run; no diff under `services/console-server` |
| 19 | SERVE-10: opens tilted at pitch 45 at a zoom at or above the style's `building-3d` `minzoom` | ✓ VERIFIED | `@live ... opens tilted ...` re-run, passed; `HELSINKI = {zoom: 14, pitch: 45}` at `VehicleMap.tsx:27`; extruded buildings in the screenshot |
| 20 | SERVE-10: a vehicle with two or more reports in its last 120 s has a trail of at most 120 points, none more than 120 s behind its newest report, built in the browser | ✓ VERIFIED | `vehicleStore.test.ts` (137-case suite re-run); I read `vehicleStore.ts:199-206` (cutoff and cap). Plan 01-19 pinned the bound at 120 s and one past |
| 21 | SERVE-10: the trail is drawn by `TripsLayer` (id `trails`) beneath the dot (id `vehicles`) | ✓ VERIFIED (seen, geometry not asserted) | `VehicleMap.tsx:29-58`: `TripsLayer` first, `ScatterplotLayer` second, interleaved `MapLibreOverlay` from `@deck.gl/maplibre`. Orange trails behind dots in the screenshot. No test asserts a trail is visible or where its head is |
| 22 | SERVE-10 / D-04 / D-09: the stream contract is unchanged | ✓ VERIFIED | Empty `git diff 3d07726 HEAD` over `services/console-server contracts deploy` (re-run) |
| 23 | SERVE-10: a report whose event time does not parse neither starts a trail nor fixes the timeline origin | ✓ VERIFIED | Guard at `vehicleStore.ts:172-174` read; cases in the suite that passed |
| 24 | SERVE-10: the lockfile holds no package with an open advisory that has a fix, and every added package has a recorded review | ✓ VERIFIED (scan re-run; review from SUMMARY) | `osv-scanner` clean on 321 packages; `package.json`, lockfile and `pnpm-workspace.yaml` have no diff since the last report. The 94-row registry review is in the 01-18 SUMMARY; I did not re-query the registry |
| 25 | SERVE-10: in a real browser the attribution is visible, the page contacts only console-server and map origins, the table lists the same vehicles, and no console error, page error or policy violation appears while the trails animate | ✓ VERIFIED (headless; plan-20 build) | Both `@live` tests re-run and passed; attribution and table seen in the screenshot; `App.tsx` passes `live.vehicles` to the table |
| 26 | SERVE-10: each trail fades from head to tail over about 120 s | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Wired (`trailLength: TRAIL.SECONDS`, `currentTime: trailPlayhead(live, nowMs)`, `VehicleMap.tsx:42-43`; `trailPlayhead.test.ts` pins the arithmetic). Fading is asserted by nothing. Routed to human_verification |
| 27 | Plan 01-19 (WR-14): a report's Event time is capped at its Ingest time plus 5 s before it enters a trail, the origin or the newest time | ✓ VERIFIED | `vehicleStore.ts:168` (`Math.min(eventMs, ingestMs + TRAIL.MAX_EVENT_AHEAD_SECONDS * 1000)`) read; the two cases (`newestEventSeconds()` 12 not 600; a later vehicle's trail `[-4, 1]` not `[-598, -593]`) are in the suite that passed. The red and flip evidence is the 01-19 SUMMARY's (flip C), not re-run by me |
| 28 | Plan 01-20: the basemap MapLibre receives is the liberty style with every background, fill, line and extrusion colour dark, labels light with a dark halo, 3D buildings grey and lighter than the ground; sources, glyphs, sprite and every layer's id, type and zoom limits unchanged; the two sprite-pattern layers excluded and left as they are | ✓ VERIFIED (the plan's own carve-out stands; look is human) | `darkBasemap.test.ts` runs on a recording of the real style and expects a literal list of the recording's 111 id/type pairs (01-21); suite passed. Screenshot: dark ground, grey buildings, light labels. The carve-out is visible: white hatching in the screenshot. See WR-01 under Anti-Patterns: the code comment claims a later layer "does not stay light" and no code handles `fill-pattern` (`rg "fill-pattern\|line-pattern"` over `src` outside the fixture finds nothing) |
| 29 | Plan 01-20 (D-04, D-06): the page fetches `map_style_url` itself, so no origin is added and the Content-Security-Policy is unchanged | ✓ VERIFIED | `useBasemapStyle.ts:16` `fetch(styleUrl)` with default options; empty diff under `services/console-server` and `deploy/`; `@live the page contacts only ...` and the policy-violation test passed against the served build |
| 30 | Plan 01-20/01-21: a style with an empty `layers` array, or a null layer, ends in a reason (its own wording) and the hook's failed state, not a rejection | ✓ VERIFIED (unit) | `darkBasemap.ts:24` ("map style has an empty layers array") and `useBasemapStyle.ts:33-40` ("could not be darkened") read; `useBasemapStyle.test.ts` (real fetch over `data:` URLs) is in the passing suite. The 01-21 flips C1 to C3 are the SUMMARY's. Not in the running cluster's page (bundle predates it) |
| 31 | Plan 01-20/01-21: a failed or empty style replaces the map with a `role=alert` message and the table keeps listing the vehicles | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | The mapping is `VehicleMap.tsx:96-101` (read); the table does not depend on the map (`App.tsx` renders both from `live`). No test renders `VehicleMap`; the hook's `.catch` has no test. Routed to human_verification |
| 32 | Plan 01-20: a report with heading and speed moves its dot forward by dead reckoning, bounded at 1.5 s, held still for a missing or implausible speed (0, negative, above 60 m/s), and eased onto the next report over 400 ms | ✓ VERIFIED (arithmetic) | `deadReckoning.test.ts`, `equirectangular.test.ts`, `drawnVehicles.test.ts` in the 137 that passed; expected values are literals. Smoothness is in truth 33 |
| 33 | Plan 01-20: the dots are recomputed every frame from the live motion map by a loop calling `setProps`, with no React state | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `VehicleMap.tsx:64-83` read: `requestAnimationFrame` loop capped by `FRAME_MS` calling `overlay.setProps`, cleaned up on unmount. `@live vehicles move` passed in headless Chromium; no test renders the loop or reads a frame. Routed to human_verification |
| 34 | Plan 01-20: a vehicle whose newest Ingest time is more than 120 s behind the newest of any vehicle leaves the store, table, trails and motion map; exactly 120 s stays; a dead stream evicts nothing | ✓ VERIFIED | `evictSilent`/`forget` read (`vehicleStore.ts:253-277`: `latest`, `points`, `motions` and `slowSinceMs` all cleared); hook calls `store.evictSilent()` (hook test in the suite). Residual WR-02 below |
| 35 | Plan 01-20/01-21: a trail does not connect two points more than 10 s apart or a move implying more than 60 m/s (10 s and 58.9 m/s and exactly 60 m/s join; 11 s and 60.05 m/s break); a same-time replacement goes through the same join test; a report that broke a trail is held where reported | ✓ VERIFIED | `joinsPrevious` (`vehicleStore.ts:140-156`) is the one test, called at `:188` (replacement) and `:194` (push); cases for each bound are in the suite that passed. The flips are the SUMMARYs' |
| 36 | Plan 01-20: a vehicle is stopped after its speed stays under 0.5 m/s for 10 s of Event time; a missing or null speed ends the spell; a stopped dot is grey with a ring | ✓ VERIFIED (logic; look is human) | `updateStopped` (`vehicleStore.ts:110-126`) read; `STOPPED` colours drawn at `VehicleMap.tsx:49-52`; cases in the suite. Open: negative speed (IN-01) and a silence do not end the spell (IN-02), both in 01-REVIEW.md |
| 37 | Plans 01-19 to 01-21: no change under `services/console-server`, `contracts/`, `deploy/`, `tests/browser`, and no package added, removed or re-pinned; `@deck.gl/mapbox` not imported | ✓ VERIFIED | Empty diffs and a zero count (above) |
| 38 | Plans 01-19 to 01-21: the console Vitest suite passes (137 cases) and the build is green | ✓ VERIFIED (suite, tsc; build not run by me) | 137 passed (re-run), `tsc --noEmit` exit 0 (re-run). `vite build` exit 0 is the 01-21 SUMMARY's claim; I did not run it. The image the cluster serves predates 01-21 (see Summary) |

**Score:** 33/38 truths verified (3 present, behavior-unverified; 2 uncertain). Truths 2 and 16 are the uncertain ones; 26, 31 and 33 are the behavior-unverified ones.

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | A visitor without WebGL2 gets a blank page; the table does not render (01-UI-REVIEW.md, 01-SECURITY.md AR-14) | Phase 2 | REQUIREMENTS.md SERVE-09: "where the map uses 3D it degrades when the graphics context is unavailable" |
| 2 | The 30 s display rule for a vehicle that stops reporting, and saying the feed is dead (plan 01-20 bounds storage at 120 s of Ingest time; a dead stream still shows its last picture) | Phase 2 | SERVE-08 (a Vehicle leaves the map 30 s after its last accepted report); SERVE-07 named in 01-20-SUMMARY |

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
| --- | --- | --- | --- |
| 1 | 01-SECURITY.md notes `astral-sh/setup-uv` without a `version:` and unpinned `apt-get install fish` in CI, and flags W1 and W2 at low severity | other | below the configured `block_on: high`; carried |
| 2 | Plan 01-20's `MOTION` and `MAX_GAP_SECONDS` comments quote figures that contradict their own counts (Rushmore EP-03); the 400 ms ease and the 1.5 s bound rest on one sample each | other | a comment-and-evidence finding; no deterministic evidence that the design fails; the user's second look is the closing criterion per 01-20-SUMMARY |

### Required Artifacts

Plan 01-19 to 01-21 `files_modified` paths are correct; I checked the files at those paths (all present, none a stub: each is imported and used, see key links). Earlier plans' frontmatter paths drifted after planning (see the earlier reports); I checked files at their real paths.

| Artifact | Status | Details |
| --- | --- | --- |
| `deploy/**`, `schemas/*.avsc`, `contracts/*`, `services/hfp-feed-ingest/**`, `services/console-server/**`, `tests/e2e/**`, `scripts/checks/**` | ✓ VERIFIED | Present; no diff since the last report; suites re-run where cheap |
| `scripts/cluster/up_cluster.fish` | ✓ VERIFIED (code) / ? live | 900 s registry-rollout timeout present; a live cold start not run by me |
| `scripts/cluster/down_cluster.fish` | ✓ VERIFIED (syntax) | `fish -n` exit 0; diff since the last report is comment text. Not run (it would stop the cluster). WR-03 below |
| `services/console-client/src/constants.ts` | ✓ VERIFIED | `TRAIL`, `BASEMAP`, `VEHICLE`, `STOPPED`, `MOTION`, `FRAME_MS`; imported by the store, the map and the dead-reckoning code |
| `services/console-client/src/stream/vehicleStore.ts` | ✓ VERIFIED | `joinsPrevious`, `extendTrail`, `evictSilent`, `updateStopped`, `motion()`, injectable clock; read at `:90-279` |
| `services/console-client/src/map/darkBasemap.ts`, `useBasemapStyle.ts` | ✓ VERIFIED | `parseBasemapStyle` (two reasons), `darkenBasemapStyle`, `loadBasemapStyle`, `STYLE_STATUS`, `useBasemapStyle` |
| `services/console-client/src/map/deadReckoning.ts`, `drawnVehicles.ts`, `equirectangular.ts` | ✓ VERIFIED | Pure functions with tests; wired through `drawnVehicles` into `VehicleMap.tsx:47` |
| `services/console-client/src/map/libertyStyle.fixture.json` | ✓ present | A recording (43,318 bytes, 111 layers, 2026-11-28); the licence of the style file was not read (01-20-SUMMARY) |
| `services/console-client/src/map/VehicleMap.tsx` | ✓ VERIFIED | Pitch 45, zoom 14, `TripsLayer` under the dots, frame loop, alert branch |
| `.githooks/pre-commit`, `.github/workflows/*` | ⚠️ PRESENT, NOT ACTIVE | Hook not enabled; workflows never run on GitHub |
| `tests/browser/cluster-smoke.spec.ts` | ✓ VERIFIED | 9 `@live` tests; six re-run |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `VehicleMap.tsx` | `useBasemapStyle.ts` | `useBasemapStyle(styleUrl)` hands the map the dark style object | WIRED | `:92`, `:103` |
| `useBasemapStyle.ts` | `darkBasemap.ts` | `parseBasemapStyle`, then `darkenBasemapStyle` inside its own guard | WIRED | `:27`, `:34` |
| `VehicleMap.tsx` | `drawnVehicles.ts` -> `deadReckoning.ts` -> `equirectangular.ts` | `drawnVehicles(live.vehicles, live.motion, nowMs)` | WIRED | `:47`; chain asserted by the unit tests |
| `vehicleStore.ts` | `equirectangular.ts`, `constants.ts` | `metresBetween` in `joinsPrevious`; `TRAIL.*`, `STOPPED.*` | WIRED | `:154`, `:117` |
| `useVehicleStream.ts` | `vehicleStore.ts` | `store.evictSilent()` before each snapshot; `store.motion()` in the returned stream | WIRED | hook tests pin both |
| `VehicleMap.tsx` | `trailPlayhead.ts` | `trailPlayhead(live, nowMs)` supplies `currentTime` | WIRED | `:43` |
| `record.py` to registry; `VehiclePositionConsumer` to broadcaster; controller tests to JSON Schema; `up_cluster.fish` to `manage_schema_registry.py`; `topics.yaml` to `event-log.json` | | | WIRED | As in the previous report; inputs unchanged |
| `.githooks/pre-commit` | `scripts/checks/gate.fish` | `fish scripts/checks/gate.fish --fast` | NOT_WIRED in this checkout | `core.hooksPath` unset (truth 16) |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `VehicleMap.tsx` trails and dots | `live.trails`, `live.vehicles`, `live.motion` | `useVehicleStream` store, SSE `vehicle-position` events, console-server's Kafka consumer, the ingest, MQTT | Yes: 9,202 data lines in a 10 s sample; trails and dots in the screenshot | ✓ FLOWING |
| `VehicleMap.tsx` basemap | `style` | `useBasemapStyle`: `fetch(map_style_url)` of the live OpenFreeMap liberty style, darkened | Yes: dark map drawn in the screenshot | ✓ FLOWING |
| `VehicleTable.tsx` | `live.vehicles` | same stream | Yes: rows with current event times | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Client logic | `pnpm --dir services/console-client run test` | 137 passed | ✓ PASS |
| Client types | `tsc --noEmit` | exit 0 | ✓ PASS |
| Ingest / check scripts | `pytest` in both | 199 / 266 passed | ✓ PASS |
| Schema regeneration | `check_schema_regen.fish` | exit 0 | ✓ PASS |
| Lockfile advisories | `osv-scanner ... pnpm-lock.yaml` | No issues found | ✓ PASS |
| Live page, six named tests | `playwright test --retries=0 -g ...` | 6 of 6 passed | ✓ PASS (plan-20 build) |
| Thin path end to end | `./gradlew :tests:e2e:test` | not re-run (inputs unchanged; previous 5 of 5) | ? SKIP (host memory) |
| console-server build and tests | `./gradlew :console-server:check` | not re-run (previous 29 passed) | ? SKIP (host memory) |
| Client production build | `pnpm ... run build` | not run by me (01-21 SUMMARY: exit 0) | ? SKIP |
| One-command start from nothing | `fish scripts/cluster/up_cluster.fish` | not run (brief) | ? SKIP (human) |

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh`, and none exists under `scripts/*/tests/`.

### Requirements Coverage

All 30 IDs in the phase brief appear in at least one plan's `requirements:` frontmatter (counted over the 21 PLAN files: every ID has one to six plans), and the Phase 1 rows of REQUIREMENTS.md traceability are exactly those 30. PLAT-08 (Descoped) and ING-02, ING-04 (Phase 2) are claimed by no plan. Nothing is orphaned.

| Requirement | Status | Evidence |
| --- | --- | --- |
| PLAT-01 | ✓ SATISFIED in code; cold start not repeated by me | Truths 1 to 3 |
| PLAT-02, PLAT-03 | ✓ SATISFIED | Kafka and registry manifests; the running cluster serves records from Kafka through the registry |
| PLAT-04 | ✓ SATISFIED | `check_image_digests.py`, 45 references (re-run) |
| PLAT-05 | ✓ SATISFIED | `check_python_pins.py` (re-run); lockfile unchanged and scanned clean |
| PLAT-06 | ✓ SATISFIED | `verifyKafkaClients` 4.3.2 in the previous Gradle run; inputs unchanged |
| PLAT-07 | ✓ SATISFIED | `check_workload_spec.py` per 01-SECURITY.md |
| PLAT-09 | ✓ SATISFIED | No `Secret`; gitleaks clean per 01-SECURITY.md and the three fast-gate runs in the SUMMARYs |
| EVT-01 | ✓ SATISFIED | `contracts/event-log.json` |
| EVT-02 | ✓ SATISFIED | Truth 6 |
| EVT-03 | ✓ SATISFIED (judgment) | Truth 10 |
| EVT-04 | ✓ SATISFIED | Truth 9 |
| EVT-05 | ✓ SATISFIED (IN-09 limit) | Truth 8 |
| EVT-06 | ✓ SATISFIED (sized from a stated 256 GB VPS budget) | `retention_days: 2` |
| ING-01 | ✓ SATISFIED | Live stream carries records the ingest wrote from MQTT; e2e (previous) |
| ING-03 | ✓ SATISFIED | Truth 13 |
| SERVE-01 | ✓ SATISFIED | Truth 4 |
| SERVE-02 | ✓ SATISFIED | Truth 3; the table lists the stream's vehicles; plan 01-20 added a 120 s storage bound (truth 34) |
| SERVE-03 | ✓ SATISFIED | Attribution seen by me on the dark map; `config.json` holds the style URL; the page fetches it itself (truth 29) |
| SERVE-10 | ✓ SATISFIED in code and by sight; fading unasserted (human) | Truths 19 to 26 and 28 to 36. The requirement names fading explicitly, so it is only as proven as truth 26; the user's second look is open |
| CONTRACT-01 | ✓ SATISFIED | Truth 12 |
| VER-01 | ✓ SATISFIED | Previous Gradle run; inputs unchanged |
| VER-02 | ✓ SATISFIED | `mypy --strict`, ruff rules (the 01-21 fast gate ran both: SUMMARY claim) |
| VER-03 | ✓ SATISFIED | `check_test_map.py`, 20 modules (re-run) |
| VER-04 | ✓ SATISFIED (open warnings) | Plans 01-19 to 01-21 each show cases red under a one-line flip (SUMMARY claims, 18 flips in 01-21); review-tests and Rushmore warnings are not each accepted or fixed; Full review is owed for 01-21's files (human_verification) |
| VER-05 | ? NEEDS HUMAN (narrowed) | G1 (poison-pill Kafka record) untested; 01-VALIDATION.md keeps `nyquist_compliant: false`. Plan 01-19 and 01-21 added boundary cases on the client |
| VER-06 | ✓ SATISFIED | Truth 15 |
| SPIKE-01 | ✓ SATISFIED | Truth 11 |
| SPIKE-02 | ✓ SATISFIED as run and recorded; its pass observation was not obtained | See the suggested override |
| ACC-01 | ✓ SATISFIED | Truths 3 and 5 |

REQUIREMENTS.md bookkeeping: PLAT-01, PLAT-07, PLAT-09, EVT-01, EVT-03, EVT-05, EVT-06, SERVE-01 to SERVE-03, SERVE-10 and ACC-01 read `Complete` (12 of the 30); the other 18 read `Pending` while their evidence is in this report. That is a record to update on close, not a missing implementation. SERVE-10 is marked `Complete` before its fading claim has been seen by a person.

### Decision Coverage

The nine locked CONTEXT decisions were checked by hand in the first report. Nothing they name changed except D-05 and D-06, which plans 01-18 and 01-20 touched: D-05 (deck.gl through `@deck.gl/maplibre`, the same vehicles as a text table, no `@deck.gl/mapbox`) holds (import count 0; the table reads `live.vehicles`). D-06 (attribution visible, style URL as configuration, the page reaches only console-server and the map origin) holds on what I saw and on the origin test I re-ran; the page now makes the style request itself, to the same origin. D-04 (the Content-Security-Policy) and D-09 (the push-stream contract) are unchanged by an empty diff. The ADR 0010 and 0011 bullets added by plan 01-20 I did not re-read.

### Test Quality Audit

| Test File | Linked Req | Skipped | Circular | Verdict |
| --- | --- | --- | --- | --- |
| `hfp_feed_ingest/**/test_*.py`, `scripts/checks/tests/*`, console-server and e2e tests | ING, EVT, VER, PLAT | 0 | none | Unchanged since the last report |
| `vehicleStore.test.ts`, `deadReckoning.test.ts`, `darkBasemap.test.ts` | SERVE-10, SERVE-03 | 0 | none; literals (01-21 replaced the fixture-derived layer list with a literal of 111 pairs) | Full review exists (01-20-REVIEW-TESTS-FULL.md: 397 mutants, 97 survivors read; the user named the load-bearing ones and 01-21 pinned them). Open: Rushmore X-03 on the `stoppedAfter` helper, five shape-pin cases, the Full review's PARTIAL items |
| `useBasemapStyle.test.ts` (new in 01-21), `equirectangular.test.ts`, `drawnVehicles.test.ts`, `useVehicleStream.test.ts` | SERVE-03, SERVE-10 | 0 | none (real fetch over `data:` URLs, no stub) | No Full review. Not read by me beyond their pass |
| `cluster-smoke.spec.ts` (9 `@live`) | SERVE-02, 03, 10 | 0 | the `minzoom` is read from the live style | Not in the gate by design; `@live vehicles move` depends on the time of day (earlier WR-11) |

CLAUDE.md requires `/review-tests --depth full` over every test file the phase added and `/rushmore review` over the phase's diff. Neither was run by me; the gap is listed in human_verification.

### Anti-Patterns Found

No debt marker. 01-REVIEW.md (reviewed 2026-11-29, 17 files of plans 01-19 to 01-21: 0 critical, 3 warning, 4 info) is untriaged. I read the code behind WR-01 and WR-03 and the Ingest-time arithmetic of WR-02; the rest I took from the review.

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `map/darkBasemap.ts:67-87`, `darkBasemap.test.ts:172-184` | WR-01: layers painted by `fill-pattern` (`landcover_wetland`, `road_area_pattern`) are not darkened, while the comment and doc say every colour is replaced and a later layer does not stay light; the test lists only `-color` properties so it cannot see them | ⚠️ Warning | Confirmed in code (no handling of `fill-pattern` or `line-pattern`) and in my screenshot (white hatching on the dark ground). Plan 01-20's truth carves these two layers out, so this is a claim in a comment, not a failed truth |
| `stream/vehicleStore.ts:253-269` | WR-02: one stored report with an Ingest time far ahead sets `newest`, and `evictSilent` then forgets every other vehicle on every tick until reload | ⚠️ Warning | I read the arithmetic and it holds. Low likelihood (one platform clock stamps every message): my 10 s sample showed an ingest time 0.7 s behind the event time at most in the one record I read, a sample too small to say |
| `scripts/cluster/down_cluster.fish:18-21`, `:29-33` | WR-03: a failed `k3d cluster list` prints "does not exist, nothing to stop" and exits 0; "already stopped" is decided from the load balancer container alone | ⚠️ Warning | Read in code: `k3d cluster list hsl >/dev/null 2>&1` failing for any reason, including `k3d` not on PATH, takes the "does not exist" branch. A caller trusting exit 0 may leave a running cluster. Not exercised (it would stop the cluster) |
| `stream/vehicleStore.ts:110-126` | IN-01, IN-02: a negative `speed_ms` counts as slow; the stopped spell survives a silence and a trail break | ℹ️ Info | The store and `reckonedPosition` disagree about a negative speed |
| `map/useBasemapStyle.ts:16, 55-81` | IN-03: the style fetch has no timeout or abort | ℹ️ Info | A style host that never answers leaves "Loading the map style" on screen with no alert |
| `constants.ts` comments; `darkBasemap.ts` rewrite of every `-color` | IN-04: stale `FRAME_MS` comment, a colour written twice, an over-wide claim | ℹ️ Info | Nothing wrong for the recorded style |
| `hfp-feed-ingest/record.py`, `__main__.py`, `health.py`; `up_cluster.fish`; `ThinPathStack.java`; `README.md` | The earlier review's WR-01 to WR-13 (no `enable.idempotence`, unguarded `on_message`, liveness false after 120 s of silence, a second `up_cluster.fish` run not rolling pods onto rebuilt images, a README that says the one-command start is unfinished, and others) | ⚠️ Warning | Carried from the previous report; none of these files changed. The ingest pod's 6 restarts during this cluster's start-up are the sort of start-up exit the earlier WR-01/WR-02 describe; I read the last exit (code 1, 12:29:47Z, 10 s after start) but not its log |

### Human Verification Required

Seven items, in the frontmatter. UAT items persist in `01-UAT.md`: items 1 and 8 carry the user's 2026-11-28 `issue` results (the look differs from the trips example; dots jump; the store never removed a silent vehicle), which plans 01-20 and 01-21 answer in code; the file's summary counts still read `pending: 8, issues: 0`, which is stale (the file's own results contradict it). Items 2, 3, 5 and 7 are `[pending]`; item 4 is satisfied by 01-SECURITY.md; item 6 is superseded by item 7.

1. **The user's second look** (SERVE-10, UAT items 1 and 8): look, trail fading, motion, ring, the pattern-layer hatching, smoothness on a real GPU, on a console-client built from HEAD.
2. **The one-command cold start** (UAT item 2).
3. **`git config core.hooksPath .githooks`**, or record that it stays off (UAT item 3).
4. **SPIKE-02**: partitions=1 and retention 2 days stand on a judgment (UAT item 5).
5. **VER-05 G1**: the untested poison-pill Kafka record (UAT item 7).
6. **Triage of open review findings** (new in this list, covering 01-REVIEW.md and the dispositions).
7. **Review runs owed by CLAUDE.md** over plans 01-19 and 01-21 (new in this list).

Dropped from the previous list: the separate "page look in a normal browser" item, merged into item 1 (the user has looked once at the plan-18 build; the plan-20 build has not been looked at).

### Suggested Override (not applied)

The SPIKE-02 pass observation was not met as written. To have a re-verification carry SPIKE-02 as PASSED (override), add this to the frontmatter once the user has accepted it:

```yaml
overrides:
  - must_have: "SPIKE-02: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average, from a recording started at 08:00 Helsinki time"
    reason: "C-019 ran 6 of 12 cells on a 14:55-15:55 Helsinki hour on a shared host; no count passed; the user chose partitions=1 as a judgment in plan 01-15 (option custom). SPIKE-03 and SPIKE-04 re-measure."
    accepted_by: "{user}"
    accepted_at: "{ISO timestamp}"
```

### Gaps Summary

There are no gaps: no truth failed, no artifact is missing or a stub, no key link is broken in code, and every suite I could run without loading the host passes at HEAD (137 client tests, tsc, 199 ingest tests, 266 check tests, the schema regeneration, the lockfile scan, six live browser tests). The phase stays `human_needed` because: SERVE-10's fading claim, the look and the motion have no test and only a still image behind them, and the user's second look at the plan-20 work is open; the alert render and the frame loop are wired but not exercised by a test; the one-command start rests on executor logs plus my read of a cluster whose start I did not witness; the pre-commit hook is still off; two judgments wait for the user; open review findings are untriaged; and `/review-tests` at Full and `/rushmore review` have not run over plans 01-19 and 01-21.

One thing a reader could miss: the running cluster serves the plan-20 page, so "six live tests passed" says nothing about plan 01-21's code in a browser. Rebuilding the console-client image and importing it (item 1) closes that, and the same rebuild is what the user's second look needs.

---

_Verified: 2026-11-29T12:46:00Z_
_Verifier: Claude (gsd-verifier)_
