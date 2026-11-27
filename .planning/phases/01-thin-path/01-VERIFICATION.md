---
phase: 01-thin-path
verified: 2026-11-27T21:40:00Z
status: human_needed
score: 15/18 must-haves verified
covered_files: [".githooks/pre-commit", ".github/workflows/gate.yml", ".github/workflows/supply-chain.yml", ".github/workflows/thin-path-e2e.yml", ".planning/phases/01-thin-path/01-01-PLAN.md", ".planning/phases/01-thin-path/01-01-SUMMARY.md", ".planning/phases/01-thin-path/01-02-PLAN.md", ".planning/phases/01-thin-path/01-02-SUMMARY.md", ".planning/phases/01-thin-path/01-03-PLAN.md", ".planning/phases/01-thin-path/01-03-SUMMARY.md", ".planning/phases/01-thin-path/01-04-PLAN.md", ".planning/phases/01-thin-path/01-04-SUMMARY.md", ".planning/phases/01-thin-path/01-05-PLAN.md", ".planning/phases/01-thin-path/01-05-SUMMARY.md", ".planning/phases/01-thin-path/01-06-PLAN.md", ".planning/phases/01-thin-path/01-06-SUMMARY.md", ".planning/phases/01-thin-path/01-07-PLAN.md", ".planning/phases/01-thin-path/01-07-SUMMARY.md", ".planning/phases/01-thin-path/01-08-PLAN.md", ".planning/phases/01-thin-path/01-08-SUMMARY.md", ".planning/phases/01-thin-path/01-09-PLAN.md", ".planning/phases/01-thin-path/01-09-SUMMARY.md", ".planning/phases/01-thin-path/01-10-PLAN.md", ".planning/phases/01-thin-path/01-10-SUMMARY.md", ".planning/phases/01-thin-path/01-11-PLAN.md", ".planning/phases/01-thin-path/01-11-SUMMARY.md", ".planning/phases/01-thin-path/01-12-PLAN.md", ".planning/phases/01-thin-path/01-12-SUMMARY.md", ".planning/phases/01-thin-path/01-13-PLAN.md", ".planning/phases/01-thin-path/01-13-SUMMARY.md", ".planning/phases/01-thin-path/01-14-PLAN.md", ".planning/phases/01-thin-path/01-14-SUMMARY.md", ".planning/phases/01-thin-path/01-15-PLAN.md", ".planning/phases/01-thin-path/01-15-SUMMARY.md", ".planning/phases/01-thin-path/01-16-PLAN.md", ".planning/phases/01-thin-path/01-16-SUMMARY.md", ".planning/phases/01-thin-path/01-17-PLAN.md", ".planning/phases/01-thin-path/01-17-SUMMARY.md", ".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md", "contracts/event-log.json", "contracts/vehicle-position-event.schema.json", "deploy/base/console-server/config.json", "deploy/base/console-server/deployment.yaml", "deploy/base/console-server/kustomization.yaml", "deploy/base/console-server/service.yaml", "deploy/base/console-server/serviceaccount.yaml", "deploy/base/hfp-feed-ingest/deployment.yaml", "deploy/base/hfp-feed-ingest/kustomization.yaml", "deploy/base/hfp-feed-ingest/serviceaccount.yaml", "deploy/base/kafka/kafka.yaml", "deploy/base/kafka/kustomization.yaml", "deploy/base/kafka/nodepool.yaml", "deploy/base/kafka/topics.yaml", "deploy/base/schema-registry/deployment.yaml", "deploy/base/schema-registry/kustomization.yaml", "deploy/base/schema-registry/service.yaml", "deploy/base/schema-registry/serviceaccount.yaml", "deploy/base/strimzi-operator/kustomization.yaml", "deploy/base/strimzi-operator/namespace.yaml", "deploy/components/hardened-workload/baseline/baseline.yaml", "deploy/components/hardened-workload/baseline/kustomization.yaml", "deploy/components/hardened-workload/kustomization.yaml", "deploy/k3d/cluster.yaml", "deploy/overlays/local-operators/kustomization.yaml", "deploy/overlays/local-services/kustomization.yaml", "deploy/overlays/local/kustomization.yaml", "docs/spikes/C-015-ingest-libraries.md", "docs/spikes/C-019-partitions-and-retention.md", "mise.toml", "pyproject.toml", "schemas/StopEvent.avsc", "schemas/VehiclePosition.avsc", "scripts/checks/check_event_log_registry.py", "scripts/checks/check_image_digests.py", "scripts/checks/check_python_pins.py", "scripts/checks/check_schema_regen.fish", "scripts/checks/check_test_map.py", "scripts/checks/check_workload_spec.py", "scripts/checks/gate.fish", "scripts/checks/repo_tree.py", "scripts/checks/tests/check_harness.py", "scripts/checks/tests/conftest.py", "scripts/checks/tests/test_check_event_log_registry.py", "scripts/checks/tests/test_check_image_digests.py", "scripts/checks/tests/test_check_python_pins.py", "scripts/checks/tests/test_check_test_map.py", "scripts/checks/tests/test_check_workload_spec.py", "scripts/cluster/build_images.fish", "scripts/cluster/manage_schema_registry.py", "scripts/cluster/up_cluster.fish", "scripts/feed/capture_hfp_at.fish", "scripts/feed/load_recorded_hfp.py", "scripts/feed/sample_hfp.py", "scripts/generate/generate_python_models.py", "services/console-client/Dockerfile", "services/console-client/index.html", "services/console-client/package.json", "services/console-client/src/App.tsx", "services/console-client/src/config/loadClientConfig.test.ts", "services/console-client/src/config/loadClientConfig.ts", "services/console-client/src/contracts/vehicle-position-event.d.ts", "services/console-client/src/main.tsx", "services/console-client/src/map/VehicleMap.tsx", "services/console-client/src/stream/useVehicleStream.ts", "services/console-client/src/stream/vehicleStore.test.ts", "services/console-client/src/stream/vehicleStore.ts", "services/console-client/src/styles.css", "services/console-client/src/table/VehicleTable.test.tsx", "services/console-client/src/table/VehicleTable.tsx", "services/console-client/tsconfig.json", "services/console-client/vite.config.ts", "services/console-server/Dockerfile", "services/console-server/build.gradle.kts", "services/console-server/config/checkstyle/checkstyle.xml", "services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java", "services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java", "services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java", "services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java", "services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java", "services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java", "services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java", "services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java", "services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java", "services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java", "services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java", "services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java", "services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java", "services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java", "services/console-server/src/main/resources/application.yml", "services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java", "services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java", "services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java", "services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java", "services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java", "services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java", "services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java", "services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java", "services/console-server/src/test/resources/application.properties", "services/console-server/src/test/resources/junit-platform.properties", "services/console-server/test-map.json", "services/hfp-feed-ingest/Dockerfile", "services/hfp-feed-ingest/hfp_feed_ingest/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/__main__.py", "services/hfp-feed-ingest/hfp_feed_ingest/accept.py", "services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py", "services/hfp-feed-ingest/hfp_feed_ingest/health.py", "services/hfp-feed-ingest/hfp_feed_ingest/log.py", "services/hfp-feed-ingest/hfp_feed_ingest/normalize.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py", "services/hfp-feed-ingest/hfp_feed_ingest/record.py", "services/hfp-feed-ingest/hfp_feed_ingest/settings.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json", "services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py", "services/hfp-feed-ingest/pyproject.toml", "services/hfp-feed-ingest/test-map.json", "settings.gradle.kts", "tests/browser/cluster-smoke.spec.ts", "tests/browser/package.json", "tests/browser/playwright.config.ts", "tests/browser/tsconfig.json", "tests/e2e/build.gradle.kts", "tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java", "tests/e2e/src/test/resources/junit-platform.properties", "tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:092868cf8f985bb235a282943c49ba283481ed712bb1b85aa9e07307d15b38bd"
behavior_unverified: 0
overrides_applied: 0
coincidental_reliance_items:
  - truth: "Every record on hfp.vehicle-position.v1 in the end-to-end run is framed with the registry's schema id 1"
    reason: incidental-ordering
    harden: "The literal 1 holds only because the harness registers the VehiclePosition schema first and the registry hands out ids from 1 in registration order (the drill subject reuses the same schema, so it keeps id 1). Nothing in the code enforces that order; a second schema registered earlier would change the id and fail the test for a reason unrelated to the ingest. Declare the precondition in ThinPathStack (assert the id by a registry lookup of the subject) rather than by order."
human_verification:
  - test: "Open http://127.0.0.1:18473 in a normal (non-headless) browser against a cluster started with `fish scripts/cluster/up_cluster.fish`, and look at the page."
    expected: "Helsinki streets and buildings on the basemap, vehicles drawn as dots that shift position between looks a few seconds apart, the attribution line OpenFreeMap © OpenMapTiles Data from OpenStreetMap readable in a corner of the map, and the table below listing the same vehicles. (Harvested from the plan 01-17 human-check; the block carries no separate expected text.)"
    why_human: "Plan 01-17's human-check was not done: the cluster was deleted before anyone looked. The only evidence is six passing headless-Chromium tests with software WebGL and a screenshot. I read that screenshot (live Helsinki basemap, blue vehicle dots, attribution line, table rows with event time 2026-11-27T20:28Z), but the cluster is not running now, so I could not re-run or look at it live."
  - test: "From a host with no cluster, run `fish scripts/cluster/up_cluster.fish` once and read the end of its output and `kubectl --context k3d-hsl -n hsl-platform get pods`."
    expected: "Exit 0; six pods (console-server, hfp-feed-ingest, hsl-dual-0, hsl-entity-operator, schema-registry, strimzi-cluster-operator) 1/1 Running; the script ends with `console: http://127.0.0.1:18473`; `curl -s http://127.0.0.1:18473/actuator/health/readiness` answers 200."
    why_human: "Could not verify. The cluster is not running and a cold start takes 6 to 14 minutes and about 3 GB of the 8 GB host. The 01-16 and 01-17 SUMMARYs report five cold starts (381 s to 552 s) with zero restarts, which I treat as a claim, not as evidence. Static checks of every manifest, the exposure rule and the script pass."
  - test: "Run `git config core.hooksPath .githooks` (the hook file exists and is correct) or record that it is deliberately left off."
    expected: "A commit touching code runs `fish scripts/checks/gate.fish --fast` before it lands; a commit touching only `.planning/` skips it."
    why_human: "core.hooksPath is unset in this checkout (`git config core.hooksPath` exits 1), so plan 01-14's truth that a pre-commit hook runs the fast gate is not in effect here, and commits including 268644b went in without the gate. Setting a git config is the user's call. Note the deferred item in deferred-items.md: with the 2.7 GB and 3.3 GB recordings under data/, `gitleaks dir .` makes a fast gate take about 11 minutes, so enabling the hook as it stands slows every commit."
  - test: "Run `/gsd-secure-phase 1`, or record why it is waived."
    expected: "A 01-SECURITY.md that verifies the T-01-* threat mitigations, with no open finding at or above the configured `security_block_on: high`."
    why_human: ".planning/config.json has `workflow.security_enforcement: true`. No *-SECURITY.md exists for this phase; only 01-SECURITY-HARDENING-SUMMARY.md (a supply-chain and least-privilege pass, with trivy, OSV-Scanner and gitleaks green in the gate). That summary is not the per-threat verification the gate asks for."
  - test: "Accept or reject the SPIKE-02 deviations (suggested override below), and decide whether the afternoon-hour measurement stands until SPIKE-03 / SPIKE-04 re-measure."
    expected: "A recorded decision that partitions=1 and retention 2 days stand on a judgment, not on a measured pick."
    why_human: "docs/spikes/C-019-partitions-and-retention.md states that no partition count (1, 2, 4, 8) kept maximum lag under 10 s at 1.5 times the average rate, that the recording is 14:55 to 15:55 Helsinki and not 08:00, that 6 of the plan's 12 cells ran, and that retention was sized from a stated 256 GB VPS budget and not from the free disk of the host. The user chose partitions=1 as a judgment (plan 01-15 checkpoint, option custom). The partition count is a one-way door (EVT-03)."
  - test: "Decide whether the test-count ratio of the console layers (VER-05) is acceptable for Phase 1."
    expected: "Either an accepted note that about three negative or boundary tests per positive is held for ingest and the check scripts and is under that for console-server and console-client, or added tests."
    why_human: "01-REVIEW-TESTS.md (Light depth) rates rule 2 PARTIAL: VehiclePositionMapperTest has 2 negative of 5, vehicleStore.test.ts and VehicleTable.test.tsx are mostly positive, and it lists untested cases (an undeserializable Kafka record in the consumer, a non-GET on the stream endpoint, any client-side stream error). Whether a transition exists there to test is the implementation's call, and the review could not settle it. Also open from that review: its non-FAIL warnings were not each accepted or fixed."
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-11-27T21:40:00Z
**Status:** human_needed
**Re-verification:** No, initial verification

## Summary

No truth failed. The code, the manifests, the gates and the end-to-end test all exist, are wired and pass when I run them at HEAD (268644b). Three things stop it from being `passed`: the live parts of the goal (the one-command start and the page in a real browser) could not be re-run by me because the cluster is not running, and six decisions or gates sit with the user. The git tree holds only `.planning/config.json` (modified) and `.planning/state.json` (untracked); both predate this run.

What I ran myself, at HEAD:

| Check | Result |
| --- | --- |
| `./gradlew :console-server:check` (compile, ErrorProne and NullAway, Checkstyle, ArchUnit, 26 test cases, `verifyKafkaClients`, `verifyClosedSetRule`) | BUILD SUCCESSFUL; 26 tests, 0 failed, 0 skipped (read from the XML results written at 22:27) |
| `./gradlew :tests:e2e:test --rerun` (Testcontainers: Mosquitto, Kafka 4.3.2, Schema Registry, the real `hfp-feed-ingest:dev` and `console-server:dev` images) | BUILD SUCCESSFUL; 5 of 5 passed in random order (seed printed in the log) |
| `uv --directory services/hfp-feed-ingest run pytest` | 199 passed |
| `uv run pytest scripts/checks/tests` | 266 passed |
| `pnpm --dir services/console-client run test` | 33 passed (random seed printed) |
| `ruff check .`, `ruff format --check .`, `mypy` (strict) on the ingest, `uv lock --check` (both) | all clean |
| `check_image_digests.py` / `check_python_pins.py` / `check_test_map.py` | 45 references / 24 references / 20 modules, all pass |
| `check_workload_spec.py` on the three overlays; `kustomize` exposure listing; `hadolint`; `actionlint` | 1 + 3 + 2 workloads pass; only `console-server` is NodePort (`schema-registry` is ClusterIP); hadolint and actionlint exit 0 |
| `fish scripts/checks/check_schema_regen.fish` | Java, Python and the TypeScript type match; `git status` shows no diff afterwards |

The orchestrator's `/tmp/gate-full.log` (27 PASS, `gate: full passed`, 22:12) was written 13 minutes before commit 268644b changed four test files. The Gradle, end-to-end, pytest and vitest runs above are mine and post-date that commit. I did not re-run `gitleaks`, `trivy`, `osv-scanner` or `kubeconform`; their PASS lines rest on that log.

## Goal Achievement

### Observable Truths

Source: the five ROADMAP success criteria (split where one criterion mixes a static and a live claim), plus plan-level truths that the roadmap does not state.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1, static: manifests in the repository define Kafka (Strimzi 1.3.1 operator, Kafka 4.3.2, RF 1), the Schema Registry, `hfp-feed-ingest`, `console-server`, `console-client`; every workload has requests, limits and probes; no credential in an image or the repository | ✓ VERIFIED | `deploy/base/kafka/kafka.yaml`: `version: 4.3.2`, `metadataVersion: 4.3-IV0`, all replication and min-ISR settings 1, `auto.create.topics.enable: false`, one internal listener. `nodepool.yaml`: one `KafkaNodePool` with `controller` and `broker`. `strimzi-cluster-operator-1.3.1.yaml` vendored. `check_workload_spec.py` passes on all three overlays. `check_image_digests.py` checked 45 references. No `Secret` object exists; `gitleaks` PASS in the gate log. `console-client` runs as init containers of the `console-server` pod filling a shared `emptyDir` (01-16 decision), not as a pod of its own |
| 2 | SC1, live: one command (`scripts/cluster/up_cluster.fish`) takes a host with no cluster to the running platform with no manual step | ? UNCERTAIN | Could not verify: no cluster is running and I did not cold-start one. The script is read in full: ten stages, every `kubectl` call names `--context k3d-hsl`, retries the registry registration, imports the images, waits on rollouts. Corroboration, not proof: the 01-16 and 01-17 SUMMARYs report five cold starts (381 to 552 s) with zero restarts, and independent artifacts from a run against that cluster exist (truth 3). See human_verification |
| 3 | SC2, live: the console page shows live HSL vehicles moving on an OpenFreeMap basemap with the required attribution text | ? UNCERTAIN | Could not verify live. `tests/browser/test-results/.last-run.json` reads `"status": "passed", "failedTests": []`, written 2026-11-27 21:29. I opened `map-and-table.png` (21:28): Helsinki streets and coastline, about 300 blue vehicle dots, the line `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` at the bottom right of the map, and a table whose first rows read `0012/00002 bus 400 60.176126 24.922252 146 2026-11-27T20:28:15.256Z`. That time is the screenshot's own capture time in UTC, which fits live data. The attribution text is not a string in the repo: it is carried by the style's TileJSON, so only a run against the live tiles proves it. Movement over 30 s is asserted by the Playwright test (0 of 20 sampled vehicles changing fails it, per the 01-17 flip table) but I have only the SUMMARY's word for the flip |
| 4 | SC2, wiring: the stream is fed from `hfp.vehicle-position.v1` and the browser reaches only `console-server` | ✓ VERIFIED | `VehiclePositionConsumer` (kafka-clients 4.3.2, assigns all partitions, starts at the end) feeds `VehicleStreamBroadcaster.publish` and `VehicleStreamController` (`SseEmitter` on `/api/v1/vehicle-positions/stream`). The browser-facing exposure is one Service: the rendered overlays list `console-server NodePort` and `schema-registry ClusterIP`, and `gate.fish` `check_exposed_services` fails unless the exposed list is exactly `console-server`. `deploy/k3d/cluster.yaml` maps `127.0.0.1:18473:30080` and sets `kubeAPI.hostIP: 127.0.0.1` (the 01-16 threat flag is fixed). `SecurityHeadersFilterTest` (5 cases) passes, covering the CSP. The page fetches only `/config.json` and the stream from its own origin plus the map origin (`rg` finds no other fetch) |
| 5 | SC3: the Testcontainers end-to-end test for the thin path passes (ACC-01) | ✓ VERIFIED | Re-run by me at HEAD: `ThinPathEndToEndIT.onePositionReport_reachesTheBrowserStream`, `ThinPathNegativeEndToEndIT.{malformedPayload_isDropped_andIngestStaysReady, lateVehicle_isPushedWithPositiveDelay, divergentOper_stillKeysByTopicOperator, reportWithoutCoordinates_isNotPushed}` all PASSED, through the real ingest and console-server images, real Kafka 4.3.2 and a real registry, with a local MQTT broker and no live network. No test is `@Disabled` or skipped (`rg` over services, scripts, tests: none) |
| 6 | SC4: the `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not the payload's `oper` | ✓ VERIFIED | `test_tracer_one_report.py:68-79` loops `oper` over 12, 55, 6, 195 and asserts `record_key(...) == "0055/01216"` while `operating_contractor_id == oper`; `test_normalize.py:115-118` the same with `oper=12`. On the real topic, `ThinPathNegativeEndToEndIT.divergentOper_stillKeysByTopicOperator` passed in my e2e run and `ThinPathEndToEndIT` asserts the key `0055/01216` on `hfp.vehicle-position.v1`. `record.py` builds the key from the topic-derived fields only |
| 7 | SC4: topic and subject names, including the Drill subject, are recorded | ✓ VERIFIED | `contracts/event-log.json` lists topics `hfp.vehicle-position.v1`, `hfp.dlq.v1`, `hfp.stop-event.v1`, `gtfs.{routes,stops,trips}.v1`, `drill.hfp.vehicle-position.v1`, `drill.hfp.dlq.v1` and subjects `hfp.vehicle-position.v1-value`, `drill.hfp.vehicle-position.v1-value`, `hfp.stop-event.v1-value`, each tagged `adr`, `convention` or `derived`. `check_event_log_registry.py` holds the manifest to it (266 check tests pass) |
| 8 | SC4: compatibility is set per subject and its CI check passes | ✓ VERIFIED | `event-log.json` sets `BACKWARD_TRANSITIVE` on each subject. `manage_schema_registry.py` has `register-all` and `check-compat`; `ThinPathStack.start()` runs both against its own registry and my e2e run passed through that start-up; `up_cluster.fish` runs both on the cluster. Limit, recorded as IN-09 in 01-REVIEW.md: on a plain `push` the baseline falls back to `HEAD`, so the compare is the schema with itself; `gate.yml` runs no compat check. The workflows have never run on GitHub (no remote) |
| 9 | SC4: the Avro schemas regenerate for Java and Python with no diff | ✓ VERIFIED | I ran `check_schema_regen.fish`: it regenerated the Python models, the Java classes and the TypeScript type, passed, and left `git status` unchanged |
| 10 | SC4: partition count and event-log retention in days come from the recorded SPIKE-02 result | ✓ VERIFIED (caveats in human_verification) | `contracts/event-log.json` records `partitions: 1`, `retention_days: 2`, `retention_bytes: 81500000000` with a `decision` object naming `docs/spikes/C-019-partitions-and-retention.md` as source and calling the count "a judgment, not a measured pick". `deploy/base/kafka/topics.yaml` carries the same values (1, 172800000 ms, 81500000000) and the node pool volume is 82 Gi from the same budget. The spike document says openly that no count passed the 10 s test at 1.5 times, so the number rests on a user decision, not on a measured pass |
| 11 | SC4: the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written | ✓ VERIFIED | `docs/spikes/C-015-ingest-libraries.md` names `paho-mqtt` 2.2.0, `confluent-kafka[avro]` 2.16.2, `fastavro` 1.13.1, with 663,884 messages in, 663,884 out, 0 lost. Git: the document was added 2026-11-25 18:25:46; `record.py` of the ingest was first added 19:03:37. `services/hfp-feed-ingest/pyproject.toml` pins exactly those versions |
| 12 | SC4: the push-stream JSON Schema exists | ✓ VERIFIED | `contracts/vehicle-position-event.schema.json`, added 2026-11-25 18:31, before the consumer and client plans. It is exercised by `PushContract` in `VehicleStreamControllerTest` and the e2e (`PushContract.violations(event.data())` returns empty), and the client's type is generated from it with a regenerate-and-diff check. Client-side Ajv was removed by the user on purpose and is not counted as a gap |
| 13 | SC4: the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | ✓ VERIFIED | `test_normalize.py:31` parametrizes `(-57, 57), (0, 0), (84, -84), (7200, -7200), (-7201, 7201)`; `:45` parametrizes `("1", 0), ("2", 1)`. The expected values are literals. 199 ingest tests pass. `normalize.py` flips the sign (`-raw_delay_seconds`), keeps `None` as `None`, and ends its `match` in `assert_never` |
| 14 | SC5: CI fails on an image reference without a digest, an unpinned Python dependency, a `kafka-clients` other than 4.3.2, a module with no test or `test-map.json` entry, and a Java or Python totality violation | ✓ VERIFIED | All of these are steps of `scripts/checks/gate.fish`, which both `.github/workflows/gate.yml` and `.githooks/pre-commit` call; each check script has its own tests showing a failing fixture (266 pass) and exits 2 when it scans nothing. `gate.fish` `check_pin_gate_fails` runs the build with `-PkafkaClientsVersion=4.4.0` and passes only when the build fails with the pin's own message. Java totality: `FutureReturnValueIgnored` and `NullAway` at `error` in `build.gradle.kts:81`, Checkstyle `IllegalCatch`, `verifyClosedSetRule` finds all 3 default forms in the fixture (my Gradle log), ArchUnit rules for `GenericRecord` and `@RequestParam`, and no `default` label in `src/main/java` (`rg` finds none). Python totality: `mypy --strict` with `disallow_any_expr` on `parsing` and `settings`, ruff `RUF013 BLE001 S110 RUF006` selected (`pyproject.toml`). The workflows have not run on GitHub (no remote); REQUIREMENTS PLAT-04 allows the first gate to run locally |
| 15 | SC5: the suites pass alone and in randomized order, with an injected clock and no live network | ✓ VERIFIED | Order: `MethodOrderer$Random` and `ClassOrderer$Random` in both `junit-platform.properties` (the e2e log prints its seed), `pytest-randomly==5.1.0` in both Python projects, vitest prints a seed. Network: `--disable-socket` (pytest-socket) in both pytest configs; the e2e feed is a local Mosquitto. Clock: `normalize(accepted, clock)` and `HealthState(clock)` take an injected clock (`FIXED_NOW` in tests). "Alone": I ran each suite whole, not each test by itself; the 01-17 SUMMARY reports single-case Python and Gradle runs (1.1 s and 9.7 s) |
| 16 | Plan 01-14: a pre-commit hook through `core.hooksPath` runs the fast gate and skips `.planning/`-only commits | ? UNCERTAIN | `.githooks/pre-commit` exists and does what the plan says (skips when every staged path starts with `.planning/`, else runs `gate.fish --fast`). `git config core.hooksPath` exits 1 (unset), so it is not in effect in this checkout. The 01-14, 01-15, 01-16 and 01-17 SUMMARYs each record this. See human_verification |
| 17 | Plan 01-07: a human confirmed the one-way contract set before plans 01-09, 01-10 and 01-11 built against it | ✓ VERIFIED | 01-07-SUMMARY records the blocking checkpoint answered `approve-as-drafted` on 2026-11-26, given as "use best judgment" after the full presentation. The contract files predate every consumer file in git. The approval is a delegation, which I note and do not second-guess |
| 18 | Plan 01-10 (ADR 0009): bounded send pool, heartbeats, drop policy; sends to one emitter serialised; a client that never reads does not delay another; connections above the cap get 503 | ✓ VERIFIED | Behaviour-dependent, so presence is not enough. These tests ran and passed in my Gradle run: `VehicleStreamBroadcasterTest.slowClient_neverReading_doesNotDelayAnotherClientAndIsClosed`, `heartbeat_idleConnection_arrivesAgainWithinTheInterval`, `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest`, `EmitterCap.subscribe_thirdConnectionBeyondCapOfTwo_gets503AndRetryAfter`, `EmitterLifetime.emitterTimeout_...`. The deleted `assertThat(stalled.isClosed()).isFalse()` (commit 268644b) was an assertion on the test's own socket; the `subscriberCount` waits remain the real check |

**Score:** 15/18 truths verified (0 present, behavior-unverified). The three that are not: truths 2 and 3 could not be verified live by me; truth 16 is unmet in this checkout.

### Deferred Items

None. The open gaps are not scheduled in a later phase. For information, 01-REVIEW.md IN-08 (`VehicleStore` never ages a vehicle out) is covered by SERVE-07 and SERVE-08 in Phase 3 and is not a Phase 1 must-have.

### Required Artifacts

Plan frontmatter paths moved after planning (`console-server/` became `services/console-server/`, `scripts/up_cluster.fish` became `scripts/cluster/up_cluster.fish`, `tests/e2e/browser` became `tests/browser` by user decision, `scripts/tests` became `scripts/checks/tests`). I checked the files at their actual paths and the verbs `verify.artifacts` / `verify.key-links` against the plans' original paths would report them missing, which is a path drift and not a missing artifact.

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `deploy/base/kafka/{kafka,nodepool,topics}.yaml` | Strimzi Kafka 4.3.2, one dual-role node, one topic | ✓ VERIFIED | Read in full; values agree with `contracts/event-log.json` and `check_event_log_registry.py` |
| `deploy/base/schema-registry/*`, `deploy/base/strimzi-operator/*` | Registry and operator 1.3.1 | ✓ VERIFIED | Present, digest-pinned, probes and limits declared; registry is ClusterIP |
| `deploy/base/{console-server,hfp-feed-ingest}/*`, `deploy/overlays/local-services` | Service workloads, the one NodePort | ✓ VERIFIED | `check_workload_spec.py` passes on the rendered overlay |
| `deploy/k3d/cluster.yaml` | k3d config, Traefik and metrics-server off, loopback ports | ✓ VERIFIED | Read in full; image pinned by digest |
| `scripts/cluster/up_cluster.fish` | The one-command start | ✓ VERIFIED (code) / ? live | Read in full. Live run not repeated by me |
| `schemas/VehiclePosition.avsc`, `schemas/StopEvent.avsc` | Single source of the event records | ✓ VERIFIED | Regeneration check passes. `StopEvent` has no Phase 1 consumer (01-REVIEW IN-02) |
| `contracts/event-log.json`, `contracts/vehicle-position-event.schema.json` | Recorded names, key, decision; push contract | ✓ VERIFIED | Read in full |
| `services/hfp-feed-ingest/**` | Parse, normalize, key, Avro producer, health, Dockerfile | ✓ VERIFIED | `normalize.py`, `record.py`, `__main__.py`, `health.py` read; 199 tests pass; mypy strict clean |
| `services/console-server/**` | Consumer, mapper, bounded SSE broadcaster, headers, Dockerfile | ✓ VERIFIED | Gradle `check` green at HEAD; Boot 4.2.0, Java 21, virtual threads in `application.yml`, `kafka-clients` pinned in `build.gradle.kts` |
| `services/console-client/**` | React, `react-map-gl` 8.1.3, MapLibre 6.4.1, deck.gl 9.4.2, text table | ✓ VERIFIED | `rg` finds no `@deck.gl/mapbox` and no `innerHTML` or `dangerouslySetInnerHTML`; `AttributionControl compact={false}`, `setWorkerUrl`, `ScatterplotLayer` in `VehicleMap.tsx`; 33 tests pass |
| `tests/e2e/**` | Testcontainers thin-path test | ✓ VERIFIED | Ran at HEAD, 5 passed |
| `tests/browser/**` | Playwright check against the cluster | ✓ VERIFIED (exists, ran by the executor) | Artifacts from 21:28 to 21:29 present; I did not re-run (needs the cluster) |
| `scripts/checks/*` and `scripts/checks/gate.fish` | Four checks, the gate | ✓ VERIFIED | 266 tests pass; steps read |
| `.githooks/pre-commit`, `.github/workflows/{gate,thin-path-e2e,supply-chain}.yml` | Hook and CI files | ⚠️ PRESENT, NOT ACTIVE | Workflows pass `actionlint` but have never run (no remote); the hook is not enabled (truth 16) |
| `docs/spikes/C-015-*.md`, `docs/spikes/C-019-*.md` | Spike results | ✓ VERIFIED | Read in full |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `record.py` | `schemas/VehiclePosition.avsc` | `AvroSerializer` with `auto.register.schemas: False`, `use.latest.version: True` | WIRED | Read; the e2e passes through it |
| `normalize.py` | `generated/events.py` | returns the generated `VehiclePosition` | WIRED | Regeneration check passes |
| `VehiclePositionConsumer` | `VehicleStreamBroadcaster` | mapper output to `publish` | WIRED | e2e shows a record on the topic arrives as an SSE event |
| `VehicleStreamController` tests | `contracts/vehicle-position-event.schema.json` | `PushContract` validation | WIRED | Passes in Gradle and e2e |
| `console-client` `useVehicleStream` | `/api/v1/vehicle-positions/stream` | `EventSource`, event `vehicle-position` | WIRED | Playwright table fills with live rows (screenshot) |
| `up_cluster.fish` | `manage_schema_registry.py` | port-forward, `register-all`, `check-compat` | WIRED | Read; same two subcommands run in `ThinPathStack.start()` |
| `deploy/base/console-server/service.yaml` | `deploy/k3d/cluster.yaml` | nodePort 30080 to `127.0.0.1:18473` | WIRED | Both read |
| `topics.yaml` | `contracts/event-log.json` | name, partitions, retention held by `check_event_log_registry.py` | WIRED | Check and its tests pass |
| `.githooks/pre-commit` | `scripts/checks/gate.fish` | `fish scripts/checks/gate.fish --fast` | NOT_WIRED in this checkout | `core.hooksPath` unset (truth 16) |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `VehicleTable.tsx` / `VehicleMap.tsx` | vehicles from `vehicleStore` | `EventSource` on the stream, fed by `console-server`, fed by the Kafka consumer, fed by the ingest from MQTT | Yes: the e2e carries one report end to end; the screenshot shows live rows with a current event time | ✓ FLOWING |
| `VehicleStreamBroadcaster` | `PositionReport` | `VehiclePositionConsumer` over `hfp.vehicle-position.v1` | Yes (e2e) | ✓ FLOWING |
| `hfp-feed-ingest` `Recorder` | `VehiclePosition` | `accept` then `normalize` on a real MQTT message | Yes (e2e, SPIKE-01 663,884 messages) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Thin path end to end | `./gradlew :tests:e2e:test --rerun` | 5 passed, BUILD SUCCESSFUL | ✓ PASS |
| console-server build and rules | `./gradlew :console-server:check` | 26 tests, 0 failed; `verifyKafkaClients` 4.3.2 on runtime and test classpaths | ✓ PASS |
| Ingest logic | `uv --directory services/hfp-feed-ingest run pytest -q` | 199 passed | ✓ PASS |
| Repository checks | `uv run pytest scripts/checks/tests -q` | 266 passed | ✓ PASS |
| Client | `pnpm --dir services/console-client run test` | 33 passed | ✓ PASS |
| Schema regeneration | `fish scripts/checks/check_schema_regen.fish` | match, no diff | ✓ PASS |
| One-command start from nothing | `fish scripts/cluster/up_cluster.fish` | not run: cluster not running, 6 to 14 minutes, about 3 GB | ? SKIP (human) |
| Page in a browser | `pnpm --dir tests/browser exec playwright test` | not run: needs the cluster and the live feed | ? SKIP (human) |

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh` and `find scripts -path '*/tests/probe-*.sh'` finds none; its executable checks are the gate steps and tests listed above.

### Requirements Coverage

Every one of the 29 IDs in the phase brief appears in at least one plan's `requirements:` frontmatter, and the Phase 1 rows of REQUIREMENTS.md traceability are exactly those 29, so nothing is orphaned and nothing is claimed that REQUIREMENTS.md maps elsewhere (PLAT-08 and ING-02/04 are Phase 2 and no plan claims them).

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| PLAT-01 | 02, 08, 16, 17 | One command creates the k3d cluster and deploys from manifests | ✓ SATISFIED (live run not repeated by me) | `up_cluster.fish`, `deploy/k3d/cluster.yaml`, overlays; see truths 1 to 3 |
| PLAT-02 | 08 | Kafka 4.3.2 by Strimzi 1.3.1, one node pool, RF 1 | ✓ SATISFIED | `kafka.yaml`, `nodepool.yaml`, vendored operator 1.3.1 |
| PLAT-03 | 08 | Schema Registry as a workload | ✓ SATISFIED | `deploy/base/schema-registry/`; e2e uses the same image |
| PLAT-04 | 05, 14 | Images by digest; CI check | ✓ SATISFIED | `check_image_digests.py`, 45 references, tests; in `gate.yml` |
| PLAT-05 | 01, 04, 05, 09, 14 | Python `name==version`, `uv lock --check`, Gradle pins | ✓ SATISFIED | `check_python_pins.py` (24), both `uv lock --check`, Gradle lockfiles |
| PLAT-06 | 03, 04, 09, 10, 14 | `kafka-clients` 4.3.2 gate | ✓ SATISFIED | `verifyKafkaClients` in console-server and the e2e build; `check_pin_gate_fails` proves the gate rejects 4.4.0; the Python client rule is in C-015. `live-processor` does not exist yet (Phase 2) |
| PLAT-07 | 05, 08, 16 | Requests, limits, probes, external config | ✓ SATISFIED | `check_workload_spec.py` on three overlays |
| PLAT-09 | 01, 05, 16 | No secret in images or repository | ✓ SATISFIED | No `Secret` object; `gitleaks` PASS (gate log); feed and tiles need no key |
| EVT-01 | 07, 15 | Names recorded | ✓ SATISFIED | `contracts/event-log.json` |
| EVT-02 | 09, 12 | Key is topic `operator_id` plus `vehicle_number` | ✓ SATISFIED | Unit tests and the real-topic e2e (truth 6) |
| EVT-03 | 13, 15 | Partition count from SPIKE-02, fixed on the first path | ✓ SATISFIED (judgment, see caveat) | Truth 10 |
| EVT-04 | 07 | Avro for Java and Python from one source; CI diff | ✓ SATISFIED | Truth 9 |
| EVT-05 | 15 | Compatibility explicit per subject; CI check | ✓ SATISFIED (IN-09 limit) | Truth 8 |
| EVT-06 | 13, 15 | Retention in days from SPIKE-02 | ✓ SATISFIED (sized from a stated 256 GB VPS budget, by the user's direction, not from the measured host disk) | `retention_days: 2`, `retention.bytes` cap, `C-019` Retention section |
| ING-01 | 09 | Subscribe to the feed, parse the whole shape, write Avro through the registry | ✓ SATISFIED | e2e through the real image; SPIKE-01 run against the live feed |
| ING-03 | 09 | Normalize once on the way in | ✓ SATISFIED | Truth 13 |
| SERVE-01 | 10, 16 | `console-server` is the only service browsers call; consumes the raw topic; SSE | ✓ SATISFIED | Truth 4 |
| SERVE-02 | 11, 16, 17 | React, `react-map-gl`, MapLibre, deck.gl show live vehicles | ✓ SATISFIED (live view not re-run) | Truth 3 and `VehicleMap.tsx` |
| SERVE-03 | 11, 16, 17 | OpenFreeMap basemap, style URL is configuration, attribution visible | ✓ SATISFIED (live view not re-run) | `deploy/base/console-server/config.json` holds the style URL; screenshot shows the attribution |
| CONTRACT-01 | 07, 11 | Push-stream JSON Schema exists | ✓ SATISFIED | Truth 12 |
| VER-01 | 04, 10 | Java totality rules | ✓ SATISFIED | Truth 14, `ArchitectureTest` (4), `NullMarkedPackagesTest`, Checkstyle |
| VER-02 | 02, 09 | Python totality rules | ✓ SATISFIED | Truth 14; `StrEnum`/`assert_never` in `normalize.py` and parsing |
| VER-03 | 05, 14 | Every module has a test or a `test-map.json` entry | ✓ SATISFIED | `check_test_map.py` checked 20 modules, passes |
| VER-04 | 09, 10 | Tests assert on observable surfaces, expected values from specs | ✓ SATISFIED (with open warnings) | The three FAILs of the test review were fixed in 268644b; its warnings (for example `test_tracer_one_report.py:79` reusing the `oper` variable as the expected value) were not each accepted or fixed |
| VER-05 | 09, 10 | About 3 negative or boundary tests per positive; bounds tested at the bound and one past | ? NEEDS HUMAN | Ingest parsing, settings and check scripts are well above 3:1 with bounds at 8192/8193 bytes, ports 0/1/65535/65536, liveness at the timeout and one microsecond past. Console layers are under it (see human_verification). The clean-stage and Trip-match counts the requirement names do not exist until Phase 2 |
| VER-06 | 04, 09, 12, 14 | Random order, injected clock, no live network | ✓ SATISFIED | Truth 15. The six `@live` Playwright tests need the live feed by design and are kept out of the gate by their tag |
| SPIKE-01 | 03 | Library spike recorded before the ingest is written | ✓ SATISFIED | Truth 11 |
| SPIKE-02 | 06, 13 | Capacity spike before the partition count is fixed | ✓ SATISFIED as run and recorded; its pass observation was not obtained | The spike ran 6 of 12 cells on an afternoon hour and found no count under 10 s at 1.5 times; the document says so. See the suggested override |
| ACC-01 | 12, 16, 17 | Cluster shows live vehicles from the raw topic; Testcontainers end-to-end test passes | ✓ SATISFIED (end-to-end re-run by me; cluster view corroborated by artifacts) | Truths 3 and 5 |

REQUIREMENTS.md bookkeeping is stale: 18 of these 29 (PLAT-02 to PLAT-06, EVT-02, EVT-04, ING-01, ING-03, CONTRACT-01, VER-01 to VER-06, SPIKE-01, SPIKE-02) are still unticked and `Pending` in its traceability table, and the ROADMAP Phase 1 line is still `[ ]`. That is a record to update on close, not a missing implementation.

### Decision Coverage

The `check.decision-coverage-verify` query skipped: CONTEXT.md's decisions are written as `ADR 0001 -` lines, not as trackable D-NN entries, so it found none. I checked the nine locked decisions by hand against the code.

| CONTEXT decision | Honored | Where |
| --- | --- | --- |
| ADR 0001: Kafka 4.3.2 KRaft combined, RF 1 everywhere, key = topic `operator_id` plus `vehicle_number` | Yes | `kafka.yaml`, `nodepool.yaml`, truth 6 |
| ADR 0002: Avro with the Confluent registry, subjects per topic, Drill subject, explicit compatibility, regen without diff | Yes | Truths 7 to 9 |
| ADR 0003: `kafka-clients` pinned to 4.3.2 by CI | Yes | `verifyKafkaClients`, `check_pin_gate_fails` |
| ADR 0009: Spring Boot 4.2.0, MVC `SseEmitter`, virtual threads, bounded pool, heartbeats, drop policy, serialised sends, client override | Yes | `build.gradle.kts` (Boot `4.2.0`, Java 21), `application.yml`, truth 18 |
| ADR 0010: `react-map-gl` 8.1.3 (maplibre entry), `@deck.gl/maplibre`, MapLibre 5 or 6, no `@deck.gl/mapbox`, explicit worker URL, text table | Yes | `package.json`, `VehicleMap.tsx` (`setWorkerUrl`), `VehicleTable.tsx` |
| ADR 0011: OpenFreeMap, attribution visible, style URL is configuration, browser reaches only `console-server` for data | Yes (live view not re-run) | `config.json`, truth 3 |
| ADR 0012: k3d, Traefik and metrics-server disabled, Kubernetes 1.32 or newer, mapped port | Yes | `cluster.yaml` (k3s v1.35.5) |
| ADR 0013: Strimzi 1.3.1, one `KafkaNodePool`, RF 1 | Yes | `kafka.yaml`, `nodepool.yaml` |
| ADR 0017: provider-driven contract artifacts; Phase 1 owns the push-stream JSON Schema | Yes | Truth 12. The boundary tests against the real other side in the cluster are Phase 3 (VER-09) |

CONTEXT's scope fence (no live processor, Delay computation, message outcomes, health panel, Drills, replay, history, marts, scheduler, Planner console, ingress, authentication) was respected: none of it is in the tree.

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| `hfp_feed_ingest/tests/test_normalize.py`, `test_tracer_one_report.py`, `test_record.py` | ING-03, EVT-02 | yes | 0 | none found; expected values are literals | Value | OK. `oper` variable reused as expected value at `test_tracer_one_report.py:79` is borderline (review-tests warning) |
| `parsing/tests/*`, `test_accept.py`, `test_settings.py`, `test_health.py` | ING-01, VER-05 | yes | 0 | none | Value, with bounds | OK |
| `scripts/checks/tests/*` (5 files) | PLAT-04/05/07, VER-03, EVT-05 | yes | 0 | none | Behavioral (exit codes on fixtures) | OK |
| `console-server` tests (10 classes, 26 cases) | SERVE-01, VER-01 | yes | 0 | none | Value / Behavioral over real HTTP | OK; 3 weak assertions listed in review-tests (`hasSizeGreaterThanOrEqualTo(2)` and similar) |
| `console-client` tests (3 files, 33 cases) | SERVE-02, SERVE-03 | yes | 0 | none | Value | `useVehicleStream.ts` has no test (01-17 SUMMARY: coverage lost with the Ajv parser) |
| `tests/e2e` (2 classes, 5 cases) | ACC-01, EVT-02 | yes | 0 | schema id was circular; fixed in 268644b to a literal (see coincidental-reliance note) | Behavioral | OK. WR-10 in 01-REVIEW.md: two negative cases can pass without proving the report was ever received |
| `tests/browser/cluster-smoke.spec.ts` (6 `@live`) | SERVE-02, SERVE-03 | yes | 0 | map origin read from the system's own `/config.json` (review-tests warning) | Behavioral | Not in the gate by design; time-of-day dependent (WR-11) |

**Disabled tests on requirements:** 0.
**Circular patterns detected:** 0 remaining (3 FAILs from 01-REVIEW-TESTS.md fixed in 268644b; I read the diff: `JunitRandomOrderConfigTest` deleted, the schema-id oracle replaced by a literal, one own-socket assertion removed; Gradle and e2e re-run green after it).
**Insufficient assertions:** several warnings listed in 01-REVIEW-TESTS.md, none a BLOCKER.

CLAUDE.md requires `/review-tests` over every test file the phase added and its FAILs fixed or accepted before the phase closes: the review ran (01-REVIEW-TESTS.md, 276 cases in 29 files) and its three FAILs are fixed. I did not re-run `/review-tests` after the fix, and did not run the project's flip procedure again.

### Anti-Patterns Found

Debt markers: `rg -w "TBD|FIXME|XXX"` and `rg -w "TODO|HACK|PLACEHOLDER"` over services, scripts, deploy, contracts, schemas, tests, workflows return nothing, so the debt-marker gate does not fire.

01-REVIEW.md (0 critical, 13 warning, 12 info, all recorded `open` in 01-REVIEW-DISPOSITION.md) is the larger list. I read the code behind four of its warnings and they hold as written. None blocks a roadmap criterion; the ones that bear on the goal are these:

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| `services/hfp-feed-ingest/hfp_feed_ingest/record.py` | 76-85 | No `enable.idempotence` although the comment and the design rest on per-Vehicle ordering (WR-03) | ⚠️ Warning | A retried batch can land after a later one in the same partition. It touches the ordering the one-way-door key exists to give; Phase 2 reads in offset order |
| `services/hfp-feed-ingest/hfp_feed_ingest/__main__.py` | 68-74 | `on_message` unguarded: a `KafkaException` from `produce` leaves `loop_forever` and skips the flush (WR-01) | ⚠️ Warning | One unlucky record can crash-loop the pod. No input found that triggers it |
| `services/hfp-feed-ingest/hfp_feed_ingest/__main__.py` | 46-56 | `on_connect` ignores `reason_code`; a refused CONNACK reports ready (WR-02) | ⚠️ Warning | Readiness 200 with nothing flowing |
| `services/hfp-feed-ingest/hfp_feed_ingest/health.py` | 14, 41-42 | Liveness is false after 120 s of upstream silence, so a feed or broker outage restarts the pod in a loop (WR-06); `_has_producer` can never read false (WR-07) | ⚠️ Warning | Slower recovery after an outage; a dormant branch |
| `scripts/cluster/up_cluster.fish` | 178-188 | A second run does not roll pods onto rebuilt `:dev` images (WR-04); the 01-16 SUMMARY records the same | ⚠️ Warning | Re-running after a code edit shows the old code |
| `tests/e2e/.../ThinPathStack.java` | 274-279, 128-131 | `readAllBytes()` before `waitFor` makes the 60 s timeout dead code (WR-08); registration is retried in the script but not in the e2e (WR-09) | ⚠️ Warning | A start-up race fails every e2e class; I did not see it in my run |
| `scripts/feed/load_recorded_hfp.py` | 215-227 | `produce` deletes and recreates whatever topic `--topic` names (WR-12) | ⚠️ Warning | Pointed at the cluster it destroys the event log; the script is a spike tool |
| `README.md` | 104, 116, 126, 151-154 | States the one-command start is unfinished and the gate has 20 steps (WR-13) | ⚠️ Warning | A reader is told the main deliverable does not work |
| `deploy/base/kafka/nodepool.yaml` | limits | Broker memory limit is 1 Gi with a 512 MB heap | ℹ️ Info | C-019 Notes: that setting stalled at 1.5 times this hour's rate on this host and the spike moved to 2 GiB; it is left to SPIKE-04. The cold starts ran clean at the live rate |

### Human Verification Required

Six items, listed in the frontmatter. In short:

1. **Page in a normal browser** (plan 01-17's own human-check, not done): Helsinki basemap, dots shifting position, attribution readable, table matching. Why human: the cluster was deleted before anyone looked, and headless software-WebGL Chromium is not a user's browser. I read the executor's screenshot but could not look live.
2. **One cold start by hand** of `fish scripts/cluster/up_cluster.fish`. Why human: could not verify, cluster not running, 6 to 14 minutes and about 3 GB.
3. **`git config core.hooksPath .githooks`**, or record that it stays off. Mind the 11-minute fast gate while `data/` holds the recordings.
4. **`/gsd-secure-phase 1`**: `security_enforcement` is true and no `*-SECURITY.md` exists.
5. **SPIKE-02 deviations**: accept that partitions=1 and 2-day retention rest on a judgment.
6. **VER-05 ratio** in the console layers.

### Suggested Override (not applied)

The SPIKE-02 pass observation was not met as written (no partition count kept lag under 10 s at 1.5 times the rate; afternoon hour not 08:00; 6 of 12 cells), and the user decided on the count anyway. To record that acceptance and have a re-verification carry SPIKE-02 as PASSED (override), add to this file's frontmatter, once the user has accepted it:

```yaml
overrides:
  - must_have: "SPIKE-02: the smallest partition count that keeps consumer lag under 10 s at 1.5 times the measured average, from a recording started at 08:00 Helsinki time"
    reason: "C-019 ran 6 of 12 cells on a 14:55-15:55 Helsinki hour on a shared host; no count passed; the user chose partitions=1 as a judgment in plan 01-15 (option custom). SPIKE-03 and SPIKE-04 re-measure."
    accepted_by: "{user}"
    accepted_at: "{ISO timestamp}"
```

### Gaps Summary

There are no gaps: no truth failed, no artifact is missing or a stub, and no key link is broken in the code. The phase is `human_needed` because two of the goal's live claims (the one-command start, the page in a browser) were not re-run by me and rest on executor logs plus independent Playwright artifacts, and because the pre-commit hook is not enabled, the security gate has not run, and two judgments (SPIKE-02, the console test ratio) wait for the user.

Method note: I started from the assumption that the goal was missed and tried to find where. The places it could have been missed (the key rule, the compatibility check, the regeneration diff, the exposure rule, the bounded broadcaster, the end-to-end test after the last test-only commit) each held when run.

---

_Verified: 2026-11-27T21:40:00Z_
_Verifier: Claude (gsd-verifier)_
