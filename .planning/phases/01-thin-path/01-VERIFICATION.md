---
phase: 01-thin-path
verified: 2026-11-28T19:18:00Z
status: human_needed
score: 23/26 must-haves verified
covered_files: [".githooks/pre-commit",".github/workflows/gate.yml",".github/workflows/supply-chain.yml",".github/workflows/thin-path-e2e.yml",".planning/phases/01-thin-path/01-01-PLAN.md",".planning/phases/01-thin-path/01-01-SUMMARY.md",".planning/phases/01-thin-path/01-02-PLAN.md",".planning/phases/01-thin-path/01-02-SUMMARY.md",".planning/phases/01-thin-path/01-03-PLAN.md",".planning/phases/01-thin-path/01-03-SUMMARY.md",".planning/phases/01-thin-path/01-04-PLAN.md",".planning/phases/01-thin-path/01-04-SUMMARY.md",".planning/phases/01-thin-path/01-05-PLAN.md",".planning/phases/01-thin-path/01-05-SUMMARY.md",".planning/phases/01-thin-path/01-06-PLAN.md",".planning/phases/01-thin-path/01-06-SUMMARY.md",".planning/phases/01-thin-path/01-07-PLAN.md",".planning/phases/01-thin-path/01-07-SUMMARY.md",".planning/phases/01-thin-path/01-08-PLAN.md",".planning/phases/01-thin-path/01-08-SUMMARY.md",".planning/phases/01-thin-path/01-09-PLAN.md",".planning/phases/01-thin-path/01-09-SUMMARY.md",".planning/phases/01-thin-path/01-10-PLAN.md",".planning/phases/01-thin-path/01-10-SUMMARY.md",".planning/phases/01-thin-path/01-11-PLAN.md",".planning/phases/01-thin-path/01-11-SUMMARY.md",".planning/phases/01-thin-path/01-12-PLAN.md",".planning/phases/01-thin-path/01-12-SUMMARY.md",".planning/phases/01-thin-path/01-13-PLAN.md",".planning/phases/01-thin-path/01-13-SUMMARY.md",".planning/phases/01-thin-path/01-14-PLAN.md",".planning/phases/01-thin-path/01-14-SUMMARY.md",".planning/phases/01-thin-path/01-15-PLAN.md",".planning/phases/01-thin-path/01-15-SUMMARY.md",".planning/phases/01-thin-path/01-16-PLAN.md",".planning/phases/01-thin-path/01-16-SUMMARY.md",".planning/phases/01-thin-path/01-17-PLAN.md",".planning/phases/01-thin-path/01-17-SUMMARY.md",".planning/phases/01-thin-path/01-18-PLAN.md",".planning/phases/01-thin-path/01-18-SUMMARY.md",".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md",".zed/tasks.json","contracts/event-log.json","contracts/vehicle-position-event.schema.json","deploy/base/console-server/config.json","deploy/base/console-server/deployment.yaml","deploy/base/console-server/kustomization.yaml","deploy/base/console-server/service.yaml","deploy/base/console-server/serviceaccount.yaml","deploy/base/hfp-feed-ingest/deployment.yaml","deploy/base/hfp-feed-ingest/kustomization.yaml","deploy/base/hfp-feed-ingest/serviceaccount.yaml","deploy/base/kafka/kafka.yaml","deploy/base/kafka/kustomization.yaml","deploy/base/kafka/nodepool.yaml","deploy/base/kafka/topics.yaml","deploy/base/schema-registry/deployment.yaml","deploy/base/schema-registry/kustomization.yaml","deploy/base/schema-registry/service.yaml","deploy/base/schema-registry/serviceaccount.yaml","deploy/base/strimzi-operator/kustomization.yaml","deploy/base/strimzi-operator/namespace.yaml","deploy/components/hardened-workload/baseline/baseline.yaml","deploy/components/hardened-workload/baseline/kustomization.yaml","deploy/components/hardened-workload/kustomization.yaml","deploy/k3d/cluster.yaml","deploy/overlays/local-operators/kustomization.yaml","deploy/overlays/local-services/kustomization.yaml","deploy/overlays/local/kustomization.yaml","docs/spikes/C-015-ingest-libraries.md","docs/spikes/C-019-partitions-and-retention.md","mise.toml","pyproject.toml","schemas/StopEvent.avsc","schemas/VehiclePosition.avsc","scripts/checks/check_event_log_registry.py","scripts/checks/check_image_digests.py","scripts/checks/check_python_pins.py","scripts/checks/check_schema_regen.fish","scripts/checks/check_test_map.py","scripts/checks/check_workload_spec.py","scripts/checks/gate.fish","scripts/checks/repo_tree.py","scripts/checks/tests/check_harness.py","scripts/checks/tests/conftest.py","scripts/checks/tests/test_check_event_log_registry.py","scripts/checks/tests/test_check_image_digests.py","scripts/checks/tests/test_check_python_pins.py","scripts/checks/tests/test_check_test_map.py","scripts/checks/tests/test_check_workload_spec.py","scripts/cluster/build_images.fish","scripts/cluster/down_cluster.fish","scripts/cluster/manage_schema_registry.py","scripts/cluster/up_cluster.fish","scripts/feed/capture_hfp_at.fish","scripts/feed/load_recorded_hfp.py","scripts/feed/sample_hfp.py","scripts/generate/generate_python_models.py","services/console-client/Dockerfile","services/console-client/index.html","services/console-client/package.json","services/console-client/pnpm-lock.yaml","services/console-client/pnpm-workspace.yaml","services/console-client/src/App.tsx","services/console-client/src/config/loadClientConfig.test.ts","services/console-client/src/config/loadClientConfig.ts","services/console-client/src/contracts/vehicle-position-event.d.ts","services/console-client/src/main.tsx","services/console-client/src/map/VehicleMap.tsx","services/console-client/src/map/trailPlayhead.test.ts","services/console-client/src/map/trailPlayhead.ts","services/console-client/src/stream/useVehicleStream.test.ts","services/console-client/src/stream/useVehicleStream.ts","services/console-client/src/stream/vehicleStore.test.ts","services/console-client/src/stream/vehicleStore.ts","services/console-client/src/styles.css","services/console-client/src/table/VehicleTable.test.tsx","services/console-client/src/table/VehicleTable.tsx","services/console-client/tsconfig.json","services/console-client/vite.config.ts","services/console-server/Dockerfile","services/console-server/build.gradle.kts","services/console-server/config/checkstyle/checkstyle.xml","services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java","services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java","services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java","services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java","services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java","services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java","services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java","services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java","services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java","services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java","services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java","services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java","services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java","services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java","services/console-server/src/main/resources/application.yml","services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java","services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java","services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java","services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java","services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java","services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java","services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java","services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java","services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java","services/console-server/src/test/resources/application.properties","services/console-server/src/test/resources/junit-platform.properties","services/console-server/test-map.json","services/hfp-feed-ingest/Dockerfile","services/hfp-feed-ingest/hfp_feed_ingest/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/__main__.py","services/hfp-feed-ingest/hfp_feed_ingest/accept.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py","services/hfp-feed-ingest/hfp_feed_ingest/health.py","services/hfp-feed-ingest/hfp_feed_ingest/log.py","services/hfp-feed-ingest/hfp_feed_ingest/normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py","services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py","services/hfp-feed-ingest/hfp_feed_ingest/record.py","services/hfp-feed-ingest/hfp_feed_ingest/settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json","services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py","services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py","services/hfp-feed-ingest/pyproject.toml","services/hfp-feed-ingest/test-map.json","settings.gradle.kts","tests/browser/cluster-smoke.spec.ts","tests/browser/package.json","tests/browser/playwright.config.ts","tests/browser/tsconfig.json","tests/e2e/build.gradle.kts","tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java","tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java","tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java","tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java","tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java","tests/e2e/src/test/resources/junit-platform.properties","tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:4dc3635f282ee184c68a0241cedd7fcad1e791f6403e746cf660526ac17ee42f"
behavior_unverified: 1
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 15/18
  gaps_closed: []
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "Each vehicle's trail fades from a dark head to a faint tail over about 120 s (SERVE-10)"
    test: "Open http://127.0.0.1:18473 in a normal browser against the running cluster, wait a minute at the opening view (pitch 45, zoom 14) and watch a few vehicles move."
    expected: "Behind each dot a blue line that follows the street and thins out toward its tail over about two minutes, with the dot at the head, and a tail that has vanished once it is older than the window. Trails stay readable against the grey 3D buildings."
    why_human: "Nothing in the page exposes opacity or trail geometry, so no test asserts fading. Plan 01-18 and 01-VALIDATION G4 say the same. Presence checks cannot see it: the layer is wired and compiled (a test reads the shader), the window is enforced in the store (unit tests), but the visual result depends on TripsLayer's trailLength and currentTime meeting the playhead, which is only seen. I saw trails with tapered ends in one headless screenshot taken 40 s after load; I did not watch them fade over time."
coincidental_reliance_items:
  - truth: "Every record on hfp.vehicle-position.v1 in the end-to-end run is framed with the registry's schema id 1"
    reason: incidental-ordering
    harden: "The literal 1 holds only because the harness registers the VehiclePosition schema first and the registry hands out ids from 1 in registration order (the drill subject reuses the same schema, so it keeps id 1). Nothing in the code enforces that order. Declare the precondition in ThinPathStack (assert the id by a registry lookup of the subject) rather than by order. Carried from the previous report; the e2e inputs are unchanged."
human_verification:
  - test: "SERVE-10, the view of the trails: open http://127.0.0.1:18473 in a normal (non-headless) browser on a machine with a real GPU and watch the map for a minute."
    expected: "Tilted map with extruded buildings, each vehicle a dot at the head of a blue trail that follows the streets and fades toward its tail, trails readable against the buildings, the map still smooth while about 30 frames a second are redrawn (ADR 0010's frame-rate trigger is unmeasured on a real GPU). Judge also the two choices the plan made: opening zoom 14 shows about an eighth of the area of zoom 12.5 (55 to 60 of about 630 vehicles in view, from the 01-18 SUMMARY), and the trails are 3 px at opacity 0.6, not the deck.gl example's 2 px at 0.3."
    why_human: "Fading and trail geometry are not asserted by any test (behavior_unverified_items above, 01-VALIDATION G4). Whether the view is what the user meant by the trips example is a judgment. Headless SwiftShader is not a frame-rate measurement."
  - test: "The page look, in a normal browser (UAT item 1): basemap, dots, attribution, table."
    expected: "Helsinki streets and buildings, vehicles shifting position between looks a few seconds apart, the attribution line OpenFreeMap © OpenMapTiles Data from OpenStreetMap readable in a corner, and the table below listing the same vehicles."
    why_human: "I re-ran two named live Playwright tests and a third with a 30 s wait against the running cluster and viewed two screenshots, which settles that the page works in headless Chromium with software WebGL (below). It does not replace a person looking in a normal browser; this was the open human-check of plans 01-17 and 01-18 and UAT item 1 stays pending until the user records it."
  - test: "The one-command cold start (UAT item 2): from a host with no cluster run `fish scripts/cluster/up_cluster.fish` once, then read `kubectl --context k3d-hsl -n hsl-platform get pods` and `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:18473/actuator/health/readiness`."
    expected: "Exit 0, six pods 1/1 Running, the script ends with `console: http://127.0.0.1:18473`, readiness 200, and the page of the item above shows vehicles with no step in between."
    why_human: "I did not start a cluster (the brief forbids it). What I saw on the running one: readiness 200, console-server, hsl-dual-0, hfp-feed-ingest and schema-registry 1/1 Running, the live SSE stream carrying records stamped at the wall-clock second. But strimzi-cluster-operator was 0/1 CrashLoopBackOff with 22 restarts (last exit 1 at 19:12:03Z, log: `Stopped being a leader => exiting`, a lost leader-election lease), hsl-entity-operator has 6 restarts and hfp-feed-ingest 5 (exit 137 at 16:27:52Z, during start-up). The host had 94 MB free and about 2 GB available of 8.9 GB at the time. Cold-start timings (673 s from nothing, 232 s stop then start, one 300 s registry-rollout failure fixed by the 900 s timeout, one later no-op start of 921 s with no cause found) come from the orchestrator's brief for this session, not from my measurement. The 921 s no-op start is unexplained, and a person should decide whether an operator that cannot hold its lease on this host counts as the cluster being up."
  - test: "Run `git config core.hooksPath .githooks` (the hook file exists and is correct) or record that it is deliberately left off."
    expected: "A commit touching code runs `fish scripts/checks/gate.fish --fast` before it lands; a commit touching only `.planning/` skips it."
    why_human: "`git config core.hooksPath` still exits 1 (unset), so plan 01-14's truth that a pre-commit hook runs the fast gate is not in effect, and every commit since, including all of plan 01-18, went in without it. 01-SECURITY.md accepts the threat as AR-09 but does not make the truth true. Setting git config is the user's call. A fast gate takes about 11 minutes while `data/` holds the recordings."
  - test: "Accept or reject the SPIKE-02 deviations (suggested override below), and decide whether the afternoon-hour measurement stands until SPIKE-03 / SPIKE-04 re-measure."
    expected: "A recorded decision that partitions=1 and retention 2 days stand on a judgment, not on a measured pick."
    why_human: "docs/spikes/C-019-partitions-and-retention.md states that no partition count (1, 2, 4, 8) kept maximum lag under 10 s at 1.5 times the average rate, that the recording is 14:55 to 15:55 Helsinki and not 08:00, that 6 of the plan's 12 cells ran, and that retention was sized from a stated 256 GB VPS budget and not from the free disk of the host. The partition count is a one-way door (EVT-03)."
  - test: "Decide whether the remaining VER-05 gap is acceptable for Phase 1: an undeserializable Kafka record is skipped and the next record still arrives (VALIDATION G1)."
    expected: "Either an accepted note that this stays untested in Phase 1, or a poison-pill case added to tests/e2e (produce foreign bytes, then a valid record, assert the valid one arrives), or a seam in VehiclePositionConsumer."
    why_human: "`VehiclePositionConsumer.pollOnce` is private and builds its own KafkaConsumer, so no test can reach it without a broker. 01-VALIDATION.md keeps `nyquist_compliant: false` for this. 01-REVIEW-TESTS.md warnings and the 35 findings of 01-REVIEW.md (0 critical, 18 warnings, 17 info, all `open` in 01-REVIEW-DISPOSITION.md) are not each accepted or fixed."
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-11-28T19:18:00Z
**Status:** human_needed
**Re-verification:** Yes, after plan 01-18 (SERVE-10, the tilted trips view), the security, validation, UI and code-review documents, and local tooling changes

## Summary

No truth failed and no gap reopened. The previous report was stale because plan 01-18 and later commits changed covered files (HEAD is now 6dce36c; the last report was taken at 266c57d). I added eight truths for SERVE-10 and re-checked the old ones against the current tree. The goal is met in code and, for the first time, I saw it live: the cluster `hsl` was running, I read its state, sampled the stream and ran three existing `@live` Playwright tests against it. Six items still need a person: the look of the trails (new), the page in a normal browser, the one-command cold start (the running cluster has an operator in a crash loop), the pre-commit hook, and two decisions (SPIKE-02, the poison-pill record).

What I ran myself, and what I did not, is in the next table. A claim I did not re-run is labelled "SUMMARY" or "previous report".

### What I ran myself, at HEAD 6dce36c

| Check | Result |
| --- | --- |
| `pnpm --dir services/console-client run test` | 5 files, 53 passed (seed printed). Was 36 at the last report; the 17 added are the trail, playhead and hook cases of plan 01-18 |
| `pnpm --dir services/console-client exec tsc --noEmit` | exit 0 |
| `uv --directory services/hfp-feed-ingest run pytest -q` | 199 passed |
| `uv run pytest scripts/checks/tests -q` | 266 passed |
| `check_image_digests.py` / `check_test_map.py` / `check_python_pins.py` | 45 references / 20 modules / 24 references, all pass |
| `fish scripts/checks/check_schema_regen.fish` | Java, Python and the TypeScript type match; `git status` unchanged afterwards |
| `osv-scanner scan source --config osv-scanner.toml -L services/console-client/pnpm-lock.yaml` | 321 packages, "No issues found", exit 0 |
| `yq` count of `fflate@0.7.4` and `image-size@0.7.4` in the lockfile | 0 |
| zoom guard from 01-18 task 2 (initial zoom literal in `VehicleMap.tsx` against the live style's `building-3d` `minzoom`, fetched from tiles.openfreemap.org) | prints `initial zoom 14 building-3d minzoom 14`, exit 0 |
| `grep -c "pitch: 45"` in `VehicleMap.tsx`; `@deck.gl/mapbox` imports under `src` | 1; 0 |
| `git diff --stat 3d07726 HEAD -- services/console-server contracts deploy` | empty: the stream contract, the Content-Security-Policy and the manifests did not change in plan 01-18 |
| `git diff --stat 266c57d HEAD -- services/console-server services/hfp-feed-ingest tests/e2e contracts schemas deploy scripts/checks .github settings.gradle.kts` | empty: every input of the Gradle and e2e suites is unchanged since the last report |
| Debt markers (`rg -w` TBD, FIXME, XXX, TODO, HACK, PLACEHOLDER over services, scripts, deploy, contracts, schemas, tests, .github, minus build output and lockfiles) | none, so the debt-marker gate does not fire |
| `fish -n scripts/cluster/down_cluster.fish`; `git config core.hooksPath` | syntax ok; hook path unset (exit 1) |
| Live, read-only: readiness endpoint; `kubectl ... get pods`; the served `/config.json` and response headers | readiness 200; five pods 1/1 Running and the operator 0/1 CrashLoopBackOff (see truth 2); `map_style_url` is the OpenFreeMap liberty style; the Content-Security-Policy header is the one in `SecurityHeadersFilter` (script-src 'self', connect-src 'self' plus tiles.openfreemap.org, worker-src 'self' blob:) |
| Live, read-only: 10 s of `GET /api/v1/vehicle-positions/stream` | 7,842 records; `event_time` minus `ingest_time` between -8.2 s and +0.4 s, so no vehicle clock was ahead in this sample (relevant to WR-14 below; one 10 s sample, not a population) |
| Playwright, three named `@live` tests, `--retries=0`, against the running cluster | `@live the map canvas and the vehicle table appear` (11.3 s), `@live the map opens tilted at a zoom that draws 3D buildings` (8.4 s) and `@live vehicles move` (47.4 s) all passed. The full 9-test suite was not run (brief) |
| Two screenshots viewed with the Read tool (`map-and-table.png` 7 s after load, `map-after-30s.png` 40 s after load) | Tilted Helsinki basemap with extruded buildings, blue dots, the attribution `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` readable bottom right, the table below with event times 19:12:51Z and 19:16:10Z (the wall clock at the time). At 7 s the dots had no visible tails; at 40 s blue lines run along streets behind the dots and thin out toward their tails |

Not re-run by me: `./gradlew :console-server:check`, `:console-server:test` and `:tests:e2e:test`. The host showed 94 MB free and about 2 GB available beside a cluster that was already losing a leader lease; the e2e starts Kafka, the registry, Mosquitto and two images in Testcontainers, so I did not add that load. Their results (29 and 5 of 5 passed) are from the previous report, whose inputs are byte-for-byte unchanged (the empty diff above). Also not run: the full `gate.fish` (about 11 minutes), the other six Playwright tests (their results are from the 01-18 SUMMARY), `trivy`, `gitleaks`, `hadolint`, the flip procedure (the flips below are from the 01-18 SUMMARY; I read each named production line and it is present as described), the Docker image build, and `/review-tests` and `/rushmore review` (see Test Quality Audit).

## Goal Achievement

### Observable Truths

Source: the five ROADMAP success criteria (split where one mixes a static and a live claim), the plan-level truths of plans 01-07, 01-10 and 01-14, and the must_haves truths of plan 01-18. Rows 1 to 18 are the previous report's; rows 19 to 26 are new.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1, static: manifests define Kafka (Strimzi 1.3.1, Kafka 4.3.2, RF 1), the Schema Registry, `hfp-feed-ingest`, `console-server`, `console-client`; every workload has requests, limits, probes; no credential in an image or the repository | ✓ VERIFIED | No diff under `deploy/` since the last report. `check_image_digests.py` 45 references pass (re-run). `01-SECURITY.md` T-01-08 and T-01-41: `check_workload_spec.py` on 3 overlays and gitleaks clean, taken from the auditor's run, not mine |
| 2 | SC1, live: one command (`scripts/cluster/up_cluster.fish`) takes a host with no cluster to the running platform with no manual step | ? UNCERTAIN | Not verified: I did not cold-start. A cluster started by that script is running and serves the page (readiness 200, live stream). Against the claim: the Strimzi operator was in CrashLoopBackOff (22 restarts, lease lost, exit 1 at 19:12:03Z), the entity operator and ingest restarted 6 and 5 times during start-up, and the brief reports one 921 s no-op start with no cause found. See human_verification |
| 3 | SC2, live: the console page shows live HSL vehicles moving on a tilted OpenFreeMap basemap with the required attribution text | ✓ VERIFIED (headless; a normal-browser look stays a human item) | I sampled the live stream (event times equal the wall clock), ran `@live vehicles move` (passed) and viewed two screenshots: vehicles on a tilted 3D basemap, the attribution line, the table. Software WebGL in headless Chromium only. The attribution is carried by the style's TileJSON, not a repo string, and the test `@live attribution is visible in full` (not re-run by me) asserts it; I saw it in both screenshots |
| 4 | SC2, wiring: the stream is fed from `hfp.vehicle-position.v1` and the browser reaches only `console-server` | ✓ VERIFIED | e2e and the 405 test are from the previous report (inputs unchanged). New: the live stream I sampled carries `ingest_time` stamps from the ingest, and the served CSP lists only 'self' and the map origin. `@live the page contacts only console-server and the map origin` was not re-run by me (SUMMARY: passed in 4 runs) |
| 5 | SC3: the Testcontainers end-to-end test for the thin path passes (ACC-01) | ✓ VERIFIED (previous report) | Previous report: 5 of 5 PASSED at 266c57d, XML 0 failures, 0 skipped. Not re-run now; its inputs are unchanged (empty `git diff` above) |
| 6 | SC4: the `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not the payload's `oper` | ✓ VERIFIED | 199 ingest tests pass (re-run); `divergentOper_stillKeysByTopicOperator` from the previous e2e run |
| 7 | SC4: topic and subject names, including the Drill subject, are recorded | ✓ VERIFIED | `contracts/event-log.json`, held by `check_event_log_registry.py`; 266 check tests pass (re-run) |
| 8 | SC4: compatibility is set per subject and its CI check passes | ✓ VERIFIED | `BACKWARD_TRANSITIVE` per subject; `ThinPathStack.start()` runs `register-all` and `check-compat` (previous e2e). Limit IN-09 (on a plain push the baseline is HEAD, so the compare is the schema with itself) is unchanged |
| 9 | SC4: the Avro schemas regenerate for Java and Python with no diff | ✓ VERIFIED | `check_schema_regen.fish` re-run: match, no diff |
| 10 | SC4: partition count and retention in days come from the recorded SPIKE-02 result | ✓ VERIFIED (caveats in human_verification) | `contracts/event-log.json` records `partitions: 1`, `retention_days: 2` with a `decision` object calling the count "a judgment, not a measured pick". No count passed the 10 s test at 1.5 times |
| 11 | SC4: the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written | ✓ VERIFIED | `docs/spikes/C-015-ingest-libraries.md` precedes `record.py` in git time; `check_python_pins.py` 24 references pass (re-run) |
| 12 | SC4: the push-stream JSON Schema exists | ✓ VERIFIED | `contracts/vehicle-position-event.schema.json`; `PushContract` in the console-server and e2e tests (previous report); the TypeScript type regenerates from it with no diff (re-run) |
| 13 | SC4: the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | ✓ VERIFIED | 199 ingest tests pass (re-run); expected values are literals |
| 14 | SC5: CI fails on an image reference without a digest, an unpinned Python dependency, a `kafka-clients` other than 4.3.2, a module with no test or `test-map.json` entry, and a Java or Python totality violation | ✓ VERIFIED | Check scripts and their 266 tests pass (re-run). `verifyKafkaClients` and `verifyClosedSetRule` ran in the previous report's Gradle build, inputs unchanged. `check_pin_gate_fails` and `gate.fish` as a whole not re-run. The workflows have never run on GitHub (no remote) |
| 15 | SC5: the suites pass alone and in randomized order, with an injected clock and no live network | ✓ VERIFIED | Random-order config is present in both JUnit projects (`MethodOrderer$Random`, `ClassOrderer$Random`, read now), vitest prints its seed (re-run), `pytest-randomly` in both Python projects. The Java suites were not re-run. 01-REVIEW.md notes `JunitRandomOrderConfigTest` was deleted in 268644b, so nothing pins the property file, which is the recommended state of the test review |
| 16 | Plan 01-14: a pre-commit hook through `core.hooksPath` runs the fast gate and skips `.planning/`-only commits | ? UNCERTAIN | `.githooks/pre-commit` exists, but `git config core.hooksPath` exits 1 (unset): not in effect. 01-SECURITY.md accepts it as AR-09 |
| 17 | Plan 01-07: a human confirmed the one-way contract set before plans 01-09, 01-10 and 01-11 built against it | ✓ VERIFIED | Unchanged: 01-07-SUMMARY checkpoint `approve-as-drafted`; contract files predate every consumer in git. No diff under `contracts/` or `schemas/` since |
| 18 | Plan 01-10 (ADR 0009): bounded send pool, heartbeats, drop policy, serialised sends, a slow client does not delay another, connections above the cap get 503 | ✓ VERIFIED (previous report) | Behaviour-dependent; named tests passed in the previous report's `:console-server:test --rerun`; no diff under `services/console-server` since |
| 19 | SERVE-10: the console opens tilted at pitch 45 at a zoom at or above the style's `building-3d` `minzoom`, so 3D buildings are drawn in the first view | ✓ VERIFIED | Asserted: `@live the map opens tilted at a zoom that draws 3D buildings`, re-run by me, passed (pitch literal 45 read from the map instance, zoom against the `minzoom` fetched from the live style). The zoom guard also exits 0 (14 against 14) and `pitch: 45` is in `VehicleMap.tsx:22`. Seen: extruded buildings in my screenshots. Zoom 14 sits exactly at the minimum, so a style change that raises the `minzoom` would fail the test and the guard, which is what they are for |
| 20 | SERVE-10: a vehicle with two or more reports in its last 120 s has a trail of at most 120 points, none more than 120 s behind its newest report, built in the browser from the pushed messages | ✓ VERIFIED | Asserted by unit tests that I re-ran (53 pass): window, `maxPoints`, same-time replacement, an older report left out, per-vehicle trails, no trail for one point. I read `vehicleStore.ts:58-89`: the cutoff and the cap are as the tests say. The flips named in the 01-18 SUMMARY (`<` to `>` red 9 of 20, and others) are from the SUMMARY, not re-run, by my choice not to edit source |
| 21 | SERVE-10: the trail is drawn by `TripsLayer` (id `trails`) beneath the vehicle dot (id `vehicles`), the dot at its head | ✓ VERIFIED (seen, not asserted for geometry) | `VehicleMap.tsx:70-91`: `TripsLayer` first, `ScatterplotLayer` second, interleaved `MapLibreOverlay` from `@deck.gl/maplibre`, no `@deck.gl/mapbox` import. A test asserts only that the layer's shader is compiled (`trips.currentTime`; not re-run by me). I saw blue trails behind dots in the 40 s screenshot. No test asserts that a trail is visible or where its head is |
| 22 | SERVE-10 / D-04 / D-09: the stream contract is unchanged: `services/console-server`, `contracts/` and `deploy/` have no diff against 3d07726 | ✓ VERIFIED | `git diff --stat 3d07726 HEAD -- services/console-server contracts deploy` is empty (re-run) |
| 23 | SERVE-10: a report whose event time does not parse neither starts a trail nor fixes the timeline origin | ✓ VERIFIED | `vehicleStore.test.ts:206-234` (two cases with literal expected values: timestamps `0, 5`, `newestEventSeconds()` 5; and a table row with no trail), part of the 53 passing; guard at `vehicleStore.ts:62-64` read |
| 24 | SERVE-10: the lockfile holds no package with an open advisory that has a fix, and every package it gained has a recorded registry review | ✓ VERIFIED (scan re-run; review from SUMMARY) | `osv-scanner` exit 0 on 321 packages (re-run); `fflate@0.7.4` and `image-size@0.7.4` count 0; `pnpm-workspace.yaml` holds both overrides with advisory ids, and the Dockerfile's first `COPY` carries the file (`Dockerfile:12`). The 94-row review table is in the 01-18 SUMMARY; 01-SECURITY.md records that the auditor compared the lockfile's added keys with the table (92 of 92) and walked the graph from geo-layers. I did not re-query the registry. `trivy` not re-run. No ignore entry was added |
| 25 | SERVE-10: in a real browser the attribution is visible, the page contacts only the console-server and map origins, the table lists the same vehicles, and no console error, page error or policy violation appears while the trails animate | ✓ VERIFIED (attribution, table: mine; origins, no errors: SUMMARY) | Attribution and table seen in both screenshots; the table still reads `live.vehicles` (`App.tsx:42` passes it to `VehicleTable`, `:36` passes `live` to `VehicleMap`; hook tests assert `vehicles`). `@live the page contacts only ...` and `@live the trails run without a console error ...` were not re-run by me; the SUMMARY records each read red under its own flip (a throwing `getPath` for the console-error claim, `PLATFORM_CSP_EXTRA_ORIGINS` for the policy claim) and green on the final build |
| 26 | SERVE-10: each trail fades from head to tail over about 120 s | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Wired: `trailLength: TRAIL_SECONDS`, `currentTime` from `trailPlayhead(live, now)` carried by a 33 ms animation clock; `trailPlayhead.test.ts` (4 cases, re-run) pins the playhead arithmetic. Not asserted: anything about opacity or geometry. I saw tapered tails in one screenshot but did not watch them fade. Routed to human_verification and `behavior_unverified_items` |

**Score:** 23/26 truths verified (1 present, behavior-unverified; 2 uncertain). Truths 2 and 16 are the uncertain ones.

Which parts of SERVE-10 are asserted, seen or uncovered, as the brief asked:

| SERVE-10 claim | Asserted by | Seen (by me this round) | Not covered |
| --- | --- | --- | --- |
| Pitch 45 | `@live ... opens tilted ...` (re-run, passed); `pitch: 45` count gate | screenshots show the tilt | |
| 3D buildings in the first view | same test and the zoom guard (both re-run) | extruded buildings | |
| 120 s / 120-point trail window, built in the browser | `vehicleStore.test.ts` (re-run) | | |
| Unparseable event time skipped | `vehicleStore.test.ts:206-234` (re-run) | | |
| Playhead arithmetic | `trailPlayhead.test.ts`, one hook case (re-run) | | |
| Trails drawn by `TripsLayer`, dot on top | layer compiled in the page (SUMMARY, not re-run); layer order by source reading | blue trails behind dots at 40 s | trail visibility and head position are not asserted |
| Fading | nothing | tapered tails in a still image | not asserted; needs a human look or a golden-image check against a pinned tile source and a replayed feed |
| Attribution, origins, table, no console error or policy violation | existing and new `@live` tests (two re-run, rest SUMMARY) | attribution and table | |
| Contract unchanged | `git diff` gate (re-run) | | |
| Rendering without WebGL2 | none | | The 01-18 probe (SUMMARY) shows a blank page with no table; SERVE-09 (Phase 2) owns the degrade, accepted as AR-14 |

### Deferred Items

Items not met now but explicitly owned by a later phase of this milestone.

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | A visitor without WebGL2 gets a blank page; the table does not render (01-UI-REVIEW.md's one BLOCKER, 01-SECURITY.md AR-14) | Phase 2 | REQUIREMENTS.md SERVE-09: "where the map uses 3D it degrades when the graphics context is unavailable"; traceability maps SERVE-09 to Phase 2 |
| 2 | A vehicle that stops reporting keeps its faded trail and its table row until reload (T-01-49 residual, AR-15; 01-REVIEW IN-08) | Phase 2 | SERVE-08: a Vehicle leaves the map 30 s after its last accepted report |

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
| --- | --- | --- | --- |
| 1 | 01-SECURITY.md notes `astral-sh/setup-uv` without a `version:` and unpinned `apt-get install fish` in CI, and flags W1 (Testcontainers ports) and W2 (Ryuk image by tag) at low severity | other | below the configured `block_on: high`, not a roadmap criterion; carried from the previous report |

The 18 warnings of 01-REVIEW.md are not in this table: they are in the code-review document, all `open`, and the ones that bear on the goal are under Anti-Patterns.

### Required Artifacts

Plan frontmatter paths for plans 01-01 to 01-17 drifted after planning (see the previous report); I checked files at their real paths. Plan 01-18's paths are correct.

| Artifact | Status | Details |
| --- | --- | --- |
| `deploy/**`, `schemas/*.avsc`, `contracts/*`, `services/hfp-feed-ingest/**`, `services/console-server/**`, `tests/e2e/**`, `scripts/checks/**` | ✓ VERIFIED | Present; no diff since the last report; suites re-run where cheap (above) |
| `scripts/cluster/up_cluster.fish` | ✓ VERIFIED (code) / ? live | 900 s schema-registry rollout timeout present (`:136`, comment says why). A live cold start was not run by me |
| `scripts/cluster/down_cluster.fish` | ✓ VERIFIED (syntax) | New local tooling, not a requirement. `fish -n` passes; the fix quotes the empty `docker inspect` result. Not run (it would stop the cluster) |
| `.zed/tasks.json` | ✓ present | Two tasks, "Start stack" and "Stop stack", running the two scripts. Local tooling, not a requirement |
| `services/console-client/src/stream/vehicleStore.ts` | ✓ VERIFIED | `TRAIL_SECONDS`, `TRAIL_MAX_POINTS`, `TrailOptions`, `VehicleTrail`, `trails()`, `newestEventSeconds()` present; 114 lines |
| `services/console-client/src/stream/useVehicleStream.ts` | ✓ VERIFIED | `LiveSnapshot` with `vehicles`, `trails`, `newestEventSeconds`, `takenAtMs` |
| `services/console-client/src/map/trailPlayhead.ts` | ✓ VERIFIED | 15 lines, pure function, tested |
| `services/console-client/src/map/VehicleMap.tsx` | ✓ VERIFIED | Pitch 45, zoom 14, `TripsLayer` under the dots, animation clock |
| `services/console-client/pnpm-workspace.yaml` | ✓ VERIFIED | Two exact overrides with advisory ids; copied by the Dockerfile |
| `tests/browser/cluster-smoke.spec.ts` | ✓ VERIFIED | 9 `@live` tests (plan asked 7 or more) |
| `.githooks/pre-commit`, `.github/workflows/*` | ⚠️ PRESENT, NOT ACTIVE | Hook not enabled; workflows never run on GitHub |
| `docs/spikes/C-015-*.md`, `C-019-*.md` | ✓ VERIFIED | Present |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `VehicleMap.tsx` | `trailPlayhead.ts` | `trailPlayhead(live, now)` supplies `currentTime` | WIRED | `VehicleMap.tsx:65` |
| `useVehicleStream.ts` | `vehicleStore.ts` | `store.trails()`, `store.newestEventSeconds()` fill the snapshot each tick | WIRED | `useVehicleStream.ts:60-65`; hook test asserts the trail |
| `Dockerfile` | `pnpm-workspace.yaml` | first `COPY` brings the override file in | WIRED | `Dockerfile:12`. The image build itself was not re-run by me; the SUMMARY records it ran with `--frozen-lockfile` and no `ERR_PNPM_*` |
| `cluster-smoke.spec.ts` | `config.json` | reads `/config.json` at run time for the style and its `building-3d` `minzoom` | WIRED | `:19-37` |
| `record.py` to registry; `VehiclePositionConsumer` to broadcaster; `VehicleStreamController` tests to JSON Schema; `up_cluster.fish` to `manage_schema_registry.py`; `service.yaml` to `cluster.yaml`; `topics.yaml` to `event-log.json` | | | WIRED | As in the previous report; inputs unchanged |
| `.githooks/pre-commit` | `scripts/checks/gate.fish` | `fish scripts/checks/gate.fish --fast` | NOT_WIRED in this checkout | `core.hooksPath` unset (truth 16) |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `VehicleMap.tsx` trails | `live.trails` | `useVehicleStream` store, from the SSE `vehicle-position` events, from console-server's Kafka consumer, from the ingest, from MQTT | Yes: live stream sampled (7,842 records in 10 s, stamped at the wall clock); trails seen in the 40 s screenshot | ✓ FLOWING |
| `VehicleTable.tsx` / dots | `live.vehicles` | same | Yes; table rows with current event times | ✓ FLOWING |
| `VehicleStreamBroadcaster`, `Recorder` | position reports | Kafka consumer, MQTT | Yes (previous e2e; live stream now) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Client logic | `pnpm --dir services/console-client run test` | 53 passed | ✓ PASS |
| Client types | `tsc --noEmit` | exit 0 | ✓ PASS |
| Ingest / check scripts | `pytest` in both | 199 / 266 passed | ✓ PASS |
| Schema regeneration | `check_schema_regen.fish` | match | ✓ PASS |
| Lockfile advisories | `osv-scanner ... pnpm-lock.yaml` | No issues, exit 0 | ✓ PASS |
| Opening view | named Playwright test, zoom guard | pass, exit 0 | ✓ PASS |
| Live page, vehicles move | named Playwright test | passed in 47.4 s | ✓ PASS |
| Thin path end to end | `./gradlew :tests:e2e:test` | not re-run (inputs unchanged; previous 5 of 5) | ? SKIP (host memory) |
| console-server build and tests | `./gradlew :console-server:check` | not re-run (previous 29 passed) | ? SKIP (host memory) |
| One-command start from nothing | `fish scripts/cluster/up_cluster.fish` | not run (brief) | ? SKIP (human) |

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh`, and none exists under `scripts/*/tests/`.

### Requirements Coverage

All 30 IDs in the phase brief appear in at least one plan's `requirements:` frontmatter (read from the 18 PLAN files), and the Phase 1 rows of REQUIREMENTS.md traceability are exactly those 30. PLAT-08 (Descoped) and ING-02, ING-04 (Phase 2) are claimed by no plan. Nothing is orphaned.

| Requirement | Source Plans | Status | Evidence |
| --- | --- | --- | --- |
| PLAT-01 | 02, 08, 16, 17 | ✓ SATISFIED (cold start not repeated; see truth 2) | Truths 1 to 3 |
| PLAT-02, PLAT-03 | 08 | ✓ SATISFIED | Kafka and registry manifests; the running cluster serves records from Kafka through the registry; e2e uses the same images |
| PLAT-04 | 05, 14 | ✓ SATISFIED | `check_image_digests.py`, 45 references (re-run) |
| PLAT-05 | 01, 04, 05, 09, 14 | ✓ SATISFIED | `check_python_pins.py` (re-run); lockfiles; plan 01-18 added `pnpm-workspace.yaml` overrides and a reviewed 92-package set |
| PLAT-06 | 03, 04, 09, 10, 14 | ✓ SATISFIED | `verifyKafkaClients` 4.3.2 in the previous Gradle run; inputs unchanged |
| PLAT-07 | 05, 08, 16 | ✓ SATISFIED | `check_workload_spec.py` per 01-SECURITY.md |
| PLAT-09 | 01, 05, 16 | ✓ SATISFIED | No `Secret`; gitleaks clean per 01-SECURITY.md |
| EVT-01 | 07, 15 | ✓ SATISFIED | `contracts/event-log.json` |
| EVT-02 | 09, 12 | ✓ SATISFIED | Truth 6 |
| EVT-03 | 13, 15 | ✓ SATISFIED (judgment) | Truth 10 |
| EVT-04 | 07 | ✓ SATISFIED | Truth 9 |
| EVT-05 | 15 | ✓ SATISFIED (IN-09 limit) | Truth 8 |
| EVT-06 | 13, 15 | ✓ SATISFIED (sized from a stated 256 GB VPS budget) | `retention_days: 2` |
| ING-01 | 09 | ✓ SATISFIED | Live: the stream carries records the ingest wrote from the MQTT feed; e2e (previous) |
| ING-03 | 09 | ✓ SATISFIED | Truth 13 |
| SERVE-01 | 10, 16 | ✓ SATISFIED | Truth 4 |
| SERVE-02 | 11, 16, 17, 18 | ✓ SATISFIED | Truth 3 |
| SERVE-03 | 11, 16, 17 | ✓ SATISFIED | Attribution seen by me; `config.json` holds the style URL |
| SERVE-10 | 18 | ✓ SATISFIED in code and by sight; fading unasserted (human) | Truths 19 to 26. The requirement text names fading explicitly, so SERVE-10 is only as proven as truth 26: a person must look |
| CONTRACT-01 | 07, 11 | ✓ SATISFIED | Truth 12 |
| VER-01 | 04, 10 | ✓ SATISFIED | `ArchitectureTest`, `NullMarkedPackagesTest`, Checkstyle, `verifyClosedSetRule` (previous Gradle run) |
| VER-02 | 02, 09 | ✓ SATISFIED | `mypy --strict`, ruff rules |
| VER-03 | 05, 14 | ✓ SATISFIED | `check_test_map.py`, 20 modules (re-run) |
| VER-04 | 09, 10 | ✓ SATISFIED (open warnings) | Three FAILs fixed in 268644b; `01-REVIEW-TESTS.md` warnings not each accepted or fixed; the 01-18 test files were not covered by it (see Test Quality Audit) |
| VER-05 | 09, 10 | ? NEEDS HUMAN (narrowed) | Ingest and check scripts well above 3:1. G1 (poison-pill Kafka record) is untested and 01-VALIDATION.md keeps `nyquist_compliant: false` for it |
| VER-06 | 04, 09, 12, 14 | ✓ SATISFIED | Truth 15 |
| SPIKE-01 | 03 | ✓ SATISFIED | Truth 11 |
| SPIKE-02 | 06, 13 | ✓ SATISFIED as run and recorded; its pass observation was not obtained | See the suggested override |
| ACC-01 | 12, 16, 17 | ✓ SATISFIED | Truths 3 and 5 (e2e from the previous report on unchanged inputs; the live view seen by me) |

REQUIREMENTS.md bookkeeping: PLAT-01, PLAT-07, PLAT-09, EVT-01, EVT-03, EVT-05, EVT-06, SERVE-01 to SERVE-03, SERVE-10 and ACC-01 read `Complete` (12 of the 30); the other 18 of the 30 are still `Pending` (PLAT-02 to PLAT-06, EVT-02, EVT-04, ING-01, ING-03, CONTRACT-01, VER-01 to VER-06, SPIKE-01, SPIKE-02, while their evidence is in this report). That is a record to update on close, not a missing implementation. SERVE-10 is marked `Complete` before its fading claim has been seen by a person.

### Decision Coverage

The nine locked CONTEXT decisions were checked by hand in the first report and nothing they name changed, except D-05 and D-06, which plan 01-18 touched: D-05 (deck.gl through `@deck.gl/maplibre`, same vehicles as a text table, no `@deck.gl/mapbox`) holds (import count 0, table reads `live.vehicles`); D-06 (attribution visible, style URL configuration, the page reaches only console-server and the map origin) holds on what I saw and on the SUMMARY's origin test. D-04 (the Content-Security-Policy) and D-09 (the push-stream contract) are unchanged by an empty diff. ADR 0010 gained a dated Consequences bullet for the trips layer (docs commit 57f438d, which I did not re-read in full).

### Test Quality Audit

| Test File | Linked Req | Skipped | Circular | Verdict |
| --- | --- | --- | --- | --- |
| `hfp_feed_ingest/**/test_*.py`, `scripts/checks/tests/*`, console-server and e2e tests | ING, EVT, VER, PLAT | 0 | none | Unchanged since the last report |
| `vehicleStore.test.ts` (20 cases, 10 trail cases and 2 non-finite-time cases new) | SERVE-10 | 0 | none; literal expected values | OK. 01-REVIEW WR-16: two cases (`:195-204`, `:206-224`) hold more than one act or outcome (X-03) |
| `trailPlayhead.test.ts` (4) | SERVE-10 | 0 | none | OK |
| `useVehicleStream.test.ts` (4) | SERVE-02, SERVE-10, VER-05 | 0 | none | OK for logic; WR-17: it runs on a hand-written `EventSource` fake and a `console.warn` spy (EP-01) |
| `cluster-smoke.spec.ts` (9 `@live`) | SERVE-02, 03, 10 | 0 | the `minzoom` is read from the live style, not the harness | Not in the gate by design. `@live vehicles move` depends on the time of day (WR-11) and the tilt test reads the map through React fiber internals (it passed on every run I made and in 4 SUMMARY runs) |

CLAUDE.md requires `/review-tests` over every test file the phase added and `/rushmore review` over the phase's diff. `01-REVIEW-TESTS.md` predates plan 01-18 (it counts six `@live` tests and does not list `trailPlayhead.test.ts` or the new cases), and I did not find a `/rushmore review` result in the phase directory. I ran neither. 01-REVIEW.md (a code review, not a `/rushmore review`) is the nearest evidence: it flags the EP-01, EP-13 and X-03 deviations above. Both skill runs remain owed before the phase closes, and CLAUDE.md says their FAIL, BLOCKER and ERROR findings are fixed or accepted by the user.

### Anti-Patterns Found

No debt marker. 01-REVIEW.md (35 findings: 0 critical, 18 warning, 17 info, all `open`; the disposition file lists 35 of 35 as open) is untriaged and I did not re-read the code behind every finding. The ones closest to the goal:

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `vehicleStore.ts:65-67`, `trailPlayhead.ts:14` | The playhead is the maximum event time of any vehicle and never decreases (WR-14) | ⚠️ Warning | One report whose event time is more than 120 s ahead hides every other trail until reload. I read the arithmetic and it holds. In my one 10 s live sample no event time was ahead of its ingest time (max +0.4 s), so I have no sign it happens, but the sample is small |
| `hfp-feed-ingest/record.py` | No `enable.idempotence` although per-Vehicle ordering is the design (WR-03) | ⚠️ Warning | A retried batch can land after a later one in the same partition |
| `hfp-feed-ingest/__main__.py` | `on_message` unguarded (WR-01); `on_connect` ignores `reason_code` (WR-02) | ⚠️ Warning | Crash-loop or readiness 200 with nothing flowing |
| `hfp-feed-ingest/health.py` | Liveness false after 120 s of upstream silence (WR-06); the pod log I read ends in a `BrokenPipeError` traceback from `do_GET` writing the health body | ⚠️ Warning | Restart loop during a feed outage; a prober that closes early produces noisy tracebacks (I did not check how often) |
| `scripts/cluster/up_cluster.fish` | A second run does not roll pods onto rebuilt `:dev` images (WR-04) | ⚠️ Warning | Re-running after a code edit shows old code |
| `tests/e2e/.../ThinPathStack.java` | Dead 60 s timeout (WR-08); no registration retry (WR-09) | ⚠️ Warning | A start-up race fails every e2e class |
| `README.md` | Says the one-command start is unfinished (WR-13) | ⚠️ Warning | A reader is told the main deliverable does not work |
| trail constants and the new tests | EP-13, EP-10, X-03, EP-01 (WR-15 to WR-17); the 405 test says "NoSubscriber" without asserting it (WR-18) | ℹ️ Info for the goal | Style and test-honesty findings, not behaviour |

### Human Verification Required

Six items, in the frontmatter. UAT items persist in `01-UAT.md` (all `[pending]`; the file still lists the secure-phase item as test 4 and the old VER-05 ratio as test 6, which this report supersedes, and has no entry for the new SERVE-10 look).

1. **SERVE-10, the view of the trails** (new): fading, trail geometry, readability against the buildings, smoothness on a real GPU, and the plan's two choices (zoom 14, trail 3 px at 0.6).
2. **The page look in a normal browser** (UAT item 1), narrowed: I settled that it works in headless Chromium.
3. **The one-command cold start** (UAT item 2), with the new evidence: operator in CrashLoopBackOff on a loaded host, a 921 s no-op start unexplained.
4. **`git config core.hooksPath .githooks`**, or record that it stays off.
5. **SPIKE-02**: partitions=1 and retention 2 days stand on a judgment.
6. **VER-05 G1**: the untested poison-pill Kafka record.

Dropped from the previous list: none outright. Settled in part: the live-page item (a person's look remains). The `/gsd-secure-phase 1` item was dropped in the last report.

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

There are no gaps: no truth failed, no artifact is missing or a stub, no key link is broken in code, and every suite I could run without loading the host passes at the current tree (53 client tests, tsc, 199 ingest tests, 266 check tests, the schema regeneration, the lockfile scan, and three live browser tests). The phase stays `human_needed` because: SERVE-10's fading claim has no test and only a still image behind it; the one-command start and the page in a normal browser still rest on executor logs plus my read-only look at a cluster that already had an operator in a restart loop; the pre-commit hook is still off; two judgments wait for the user; and `/review-tests` and `/rushmore review` have not run over plan 01-18's files.

---

_Verified: 2026-11-28T19:18:00Z_
_Verifier: Claude (gsd-verifier)_
