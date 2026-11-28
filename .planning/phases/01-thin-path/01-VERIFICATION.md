---
phase: 01-thin-path
verified: 2026-11-28T14:58:00Z
status: human_needed
score: 15/18 must-haves verified
covered_files: [".githooks/pre-commit", ".github/workflows/gate.yml", ".github/workflows/supply-chain.yml", ".github/workflows/thin-path-e2e.yml", ".planning/phases/01-thin-path/01-01-PLAN.md", ".planning/phases/01-thin-path/01-01-SUMMARY.md", ".planning/phases/01-thin-path/01-02-PLAN.md", ".planning/phases/01-thin-path/01-02-SUMMARY.md", ".planning/phases/01-thin-path/01-03-PLAN.md", ".planning/phases/01-thin-path/01-03-SUMMARY.md", ".planning/phases/01-thin-path/01-04-PLAN.md", ".planning/phases/01-thin-path/01-04-SUMMARY.md", ".planning/phases/01-thin-path/01-05-PLAN.md", ".planning/phases/01-thin-path/01-05-SUMMARY.md", ".planning/phases/01-thin-path/01-06-PLAN.md", ".planning/phases/01-thin-path/01-06-SUMMARY.md", ".planning/phases/01-thin-path/01-07-PLAN.md", ".planning/phases/01-thin-path/01-07-SUMMARY.md", ".planning/phases/01-thin-path/01-08-PLAN.md", ".planning/phases/01-thin-path/01-08-SUMMARY.md", ".planning/phases/01-thin-path/01-09-PLAN.md", ".planning/phases/01-thin-path/01-09-SUMMARY.md", ".planning/phases/01-thin-path/01-10-PLAN.md", ".planning/phases/01-thin-path/01-10-SUMMARY.md", ".planning/phases/01-thin-path/01-11-PLAN.md", ".planning/phases/01-thin-path/01-11-SUMMARY.md", ".planning/phases/01-thin-path/01-12-PLAN.md", ".planning/phases/01-thin-path/01-12-SUMMARY.md", ".planning/phases/01-thin-path/01-13-PLAN.md", ".planning/phases/01-thin-path/01-13-SUMMARY.md", ".planning/phases/01-thin-path/01-14-PLAN.md", ".planning/phases/01-thin-path/01-14-SUMMARY.md", ".planning/phases/01-thin-path/01-15-PLAN.md", ".planning/phases/01-thin-path/01-15-SUMMARY.md", ".planning/phases/01-thin-path/01-16-PLAN.md", ".planning/phases/01-thin-path/01-16-SUMMARY.md", ".planning/phases/01-thin-path/01-17-PLAN.md", ".planning/phases/01-thin-path/01-17-SUMMARY.md", ".planning/phases/01-thin-path/01-SECURITY-HARDENING-SUMMARY.md", "contracts/event-log.json", "contracts/vehicle-position-event.schema.json", "deploy/base/console-server/config.json", "deploy/base/console-server/deployment.yaml", "deploy/base/console-server/kustomization.yaml", "deploy/base/console-server/service.yaml", "deploy/base/console-server/serviceaccount.yaml", "deploy/base/hfp-feed-ingest/deployment.yaml", "deploy/base/hfp-feed-ingest/kustomization.yaml", "deploy/base/hfp-feed-ingest/serviceaccount.yaml", "deploy/base/kafka/kafka.yaml", "deploy/base/kafka/kustomization.yaml", "deploy/base/kafka/nodepool.yaml", "deploy/base/kafka/topics.yaml", "deploy/base/schema-registry/deployment.yaml", "deploy/base/schema-registry/kustomization.yaml", "deploy/base/schema-registry/service.yaml", "deploy/base/schema-registry/serviceaccount.yaml", "deploy/base/strimzi-operator/kustomization.yaml", "deploy/base/strimzi-operator/namespace.yaml", "deploy/components/hardened-workload/baseline/baseline.yaml", "deploy/components/hardened-workload/baseline/kustomization.yaml", "deploy/components/hardened-workload/kustomization.yaml", "deploy/k3d/cluster.yaml", "deploy/overlays/local-operators/kustomization.yaml", "deploy/overlays/local-services/kustomization.yaml", "deploy/overlays/local/kustomization.yaml", "docs/spikes/C-015-ingest-libraries.md", "docs/spikes/C-019-partitions-and-retention.md", "mise.toml", "pyproject.toml", "schemas/StopEvent.avsc", "schemas/VehiclePosition.avsc", "scripts/checks/check_event_log_registry.py", "scripts/checks/check_image_digests.py", "scripts/checks/check_python_pins.py", "scripts/checks/check_schema_regen.fish", "scripts/checks/check_test_map.py", "scripts/checks/check_workload_spec.py", "scripts/checks/gate.fish", "scripts/checks/repo_tree.py", "scripts/checks/tests/check_harness.py", "scripts/checks/tests/conftest.py", "scripts/checks/tests/test_check_event_log_registry.py", "scripts/checks/tests/test_check_image_digests.py", "scripts/checks/tests/test_check_python_pins.py", "scripts/checks/tests/test_check_test_map.py", "scripts/checks/tests/test_check_workload_spec.py", "scripts/cluster/build_images.fish", "scripts/cluster/manage_schema_registry.py", "scripts/cluster/up_cluster.fish", "scripts/feed/capture_hfp_at.fish", "scripts/feed/load_recorded_hfp.py", "scripts/feed/sample_hfp.py", "scripts/generate/generate_python_models.py", "services/console-client/Dockerfile", "services/console-client/index.html", "services/console-client/package.json", "services/console-client/src/App.tsx", "services/console-client/src/config/loadClientConfig.test.ts", "services/console-client/src/config/loadClientConfig.ts", "services/console-client/src/contracts/vehicle-position-event.d.ts", "services/console-client/src/main.tsx", "services/console-client/src/map/VehicleMap.tsx", "services/console-client/src/stream/useVehicleStream.test.ts", "services/console-client/src/stream/useVehicleStream.ts", "services/console-client/src/stream/vehicleStore.test.ts", "services/console-client/src/stream/vehicleStore.ts", "services/console-client/src/styles.css", "services/console-client/src/table/VehicleTable.test.tsx", "services/console-client/src/table/VehicleTable.tsx", "services/console-client/tsconfig.json", "services/console-client/vite.config.ts", "services/console-server/Dockerfile", "services/console-server/build.gradle.kts", "services/console-server/config/checkstyle/checkstyle.xml", "services/console-server/src/generated/java/dev/transitfeed/events/StopEvent.java", "services/console-server/src/generated/java/dev/transitfeed/events/VehiclePosition.java", "services/console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java", "services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java", "services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java", "services/console-server/src/main/java/dev/transitfeed/console/config/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java", "services/console-server/src/main/java/dev/transitfeed/console/domain/VehicleId.java", "services/console-server/src/main/java/dev/transitfeed/console/domain/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java", "services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionMapper.java", "services/console-server/src/main/java/dev/transitfeed/console/kafka/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java", "services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java", "services/console-server/src/main/java/dev/transitfeed/console/stream/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java", "services/console-server/src/main/java/dev/transitfeed/console/web/VehicleStreamController.java", "services/console-server/src/main/java/dev/transitfeed/console/web/package-info.java", "services/console-server/src/main/resources/application.yml", "services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java", "services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java", "services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java", "services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java", "services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java", "services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java", "services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java", "services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java", "services/console-server/src/test/resources/application.properties", "services/console-server/src/test/resources/junit-platform.properties", "services/console-server/test-map.json", "services/hfp-feed-ingest/Dockerfile", "services/hfp-feed-ingest/hfp_feed_ingest/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/__main__.py", "services/hfp-feed-ingest/hfp_feed_ingest/accept.py", "services/hfp-feed-ingest/hfp_feed_ingest/generated/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/generated/events.py", "services/hfp-feed-ingest/hfp_feed_ingest/health.py", "services/hfp-feed-ingest/hfp_feed_ingest/log.py", "services/hfp-feed-ingest/hfp_feed_ingest/normalize.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py", "services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py", "services/hfp-feed-ingest/hfp_feed_ingest/record.py", "services/hfp-feed-ingest/hfp_feed_ingest/settings.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/__init__.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json", "services/hfp-feed-ingest/hfp_feed_ingest/tests/hsl_example.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py", "services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py", "services/hfp-feed-ingest/pyproject.toml", "services/hfp-feed-ingest/test-map.json", "settings.gradle.kts", "tests/browser/cluster-smoke.spec.ts", "tests/browser/package.json", "tests/browser/playwright.config.ts", "tests/browser/tsconfig.json", "tests/e2e/build.gradle.kts", "tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java", "tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java", "tests/e2e/src/test/resources/junit-platform.properties", "tests/e2e/src/test/resources/mosquitto.conf"]
covered_digest: "v4:sha256:7243a4c6441f217e2a62874d287100e8b7c8022d34706bcb365d103d44ac8ad8"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 15/18
  gaps_closed: []
  gaps_remaining: []
  regressions: []
coincidental_reliance_items:
  - truth: "Every record on hfp.vehicle-position.v1 in the end-to-end run is framed with the registry's schema id 1"
    reason: incidental-ordering
    harden: "The literal 1 holds only because the harness registers the VehiclePosition schema first and the registry hands out ids from 1 in registration order (the drill subject reuses the same schema, so it keeps id 1). Nothing in the code enforces that order; a second schema registered earlier would change the id and fail the test for a reason unrelated to the ingest. Declare the precondition in ThinPathStack (assert the id by a registry lookup of the subject) rather than by order."
human_verification:
  - test: "Open http://127.0.0.1:18473 in a normal (non-headless) browser against a cluster started with `fish scripts/cluster/up_cluster.fish`, and look at the page."
    expected: "Helsinki streets and buildings on the basemap, vehicles drawn as dots that shift position between looks a few seconds apart, the attribution line OpenFreeMap © OpenMapTiles Data from OpenStreetMap readable in a corner of the map, and the table below listing the same vehicles. (Harvested from the plan 01-17 human-check; the block carries no separate expected text.)"
    why_human: "Plan 01-17's human-check was not done: the cluster was deleted before anyone looked. The only evidence is six passing headless-Chromium tests with software WebGL and a screenshot taken by the executor. No k3d cluster exists now (`k3d cluster list` is empty), so I could not look at it live."
  - test: "From a host with no cluster, run `fish scripts/cluster/up_cluster.fish` once and read the end of its output and `kubectl --context k3d-hsl -n hsl-platform get pods`."
    expected: "Exit 0; six pods (console-server, hfp-feed-ingest, hsl-dual-0, hsl-entity-operator, schema-registry, strimzi-cluster-operator) 1/1 Running; the script ends with `console: http://127.0.0.1:18473`; `curl -s http://127.0.0.1:18473/actuator/health/readiness` answers 200."
    why_human: "Could not verify. A cold start takes 6 to 14 minutes and about 3 GB of the 8 GB host. The 01-16 and 01-17 SUMMARYs report five cold starts (381 s to 552 s) with zero restarts, which is a claim, not evidence."
  - test: "Run `git config core.hooksPath .githooks` (the hook file exists and is correct) or record that it is deliberately left off."
    expected: "A commit touching code runs `fish scripts/checks/gate.fish --fast` before it lands; a commit touching only `.planning/` skips it."
    why_human: "`git config core.hooksPath` still exits 1 (unset) in this checkout, so plan 01-14's truth that a pre-commit hook runs the fast gate is not in effect, and the commits since the last report (including 133d92e) went in without it. 01-SECURITY.md records this as accepted risk AR-09, which accepts the threat but does not make the truth true. Setting a git config is the user's call. deferred-items.md: with the 2.7 GB and 3.3 GB recordings under data/, a fast gate takes about 11 minutes."
  - test: "Accept or reject the SPIKE-02 deviations (suggested override below), and decide whether the afternoon-hour measurement stands until SPIKE-03 / SPIKE-04 re-measure."
    expected: "A recorded decision that partitions=1 and retention 2 days stand on a judgment, not on a measured pick."
    why_human: "docs/spikes/C-019-partitions-and-retention.md states that no partition count (1, 2, 4, 8) kept maximum lag under 10 s at 1.5 times the average rate, that the recording is 14:55 to 15:55 Helsinki and not 08:00, that 6 of the plan's 12 cells ran, and that retention was sized from a stated 256 GB VPS budget and not from the free disk of the host. The user chose partitions=1 as a judgment (plan 01-15 checkpoint, option custom). The partition count is a one-way door (EVT-03)."
  - test: "Decide whether the remaining VER-05 gap is acceptable for Phase 1: an undeserializable Kafka record is skipped and the next record still arrives (VALIDATION G1)."
    expected: "Either an accepted note that this stays untested in Phase 1, or a poison-pill case added to tests/e2e (produce foreign bytes, then a valid record, assert the valid one arrives), or a seam in VehiclePositionConsumer."
    why_human: "01-VALIDATION.md escalated G1: `VehiclePositionConsumer.pollOnce` is private and builds its own KafkaConsumer, so no test can reach it without a broker. The other two VER-05 gaps (non-GET on the stream, client malformed JSON, unmount, tick) were filled by commit 133d92e and pass. Client stream error and reconnect has no behaviour to assert, because `useVehicleStream.ts` defines no `onerror`. 01-REVIEW-TESTS.md warnings are also still not each accepted or fixed."
---

# Phase 1: Thin path Verification Report

**Phase Goal:** A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.
**Verified:** 2026-11-28T14:58:00Z
**Status:** human_needed
**Re-verification:** Yes, after the Nyquist validation tests (133d92e), 01-SECURITY.md and 01-VALIDATION.md were added

## Summary

No truth failed and no earlier gap reopened. The previous report was stale because 133d92e added tests after it was written. I re-ran every suite that does not need a cluster against the current tree (HEAD 266c57d; the three commits after 133d92e touch `.planning/` and README only, and `git diff --stat 133d92e HEAD` over `services tests scripts deploy contracts schemas` is empty). All pass. Five items still need a person. One item from the previous report, the secure-phase run, is closed by 01-SECURITY.md and is dropped.

Git tree: `.planning/config.json` modified and `.planning/state.json` untracked, both unrelated to the phase.

### What changed since the previous report

| Item | Previous | Now |
| --- | --- | --- |
| Secure-phase human item | open, no `*-SECURITY.md` | **Closed.** `01-SECURITY.md`: `status: verified`, `threats_open: 0`, 46 threats closed, two low-severity flags (W1 Testcontainers ports, W2 Ryuk image by tag) open below `block_on: high`, deviations D1 and D2 accepted by the user. The auditor says it did not run Gradle, the e2e or the browser suite; I ran the first two below, and both pass |
| VER-05 test-ratio human item | three untested cases named | **Narrowed to one.** `VehicleStreamControllerTest.stream_nonGetRequest_isRejectedWith405AndNoSubscriber` (POST, PUT, DELETE) and `useVehicleStream.test.ts` (3 tests) now exist and pass. G1 (poison-pill record) remains |
| Console-server test count | 26 | 29 (the three parametrized 405 cases) |
| Console-client test count | 33 | 36 |
| Pre-commit hook (truth 16), live view (truth 3), cold start (truth 2), SPIKE-02 | open | unchanged, still open (UAT items 1 to 3 and 5, all `[pending]`) |

### What I ran myself, at HEAD

| Check | Result |
| --- | --- |
| `./gradlew :console-server:check` | BUILD SUCCESSFUL; `verifyClosedSetRule` found all 3 default forms; `verifyKafkaClients` 4.3.2 on runtime and test classpaths. The `test` task was UP-TO-DATE, so I forced it: |
| `./gradlew :console-server:test --rerun` | BUILD SUCCESSFUL; XML results: 29 tests, 0 failures, 0 errors, 0 skipped; the 405 case reads `[1] method = "POST"`, `[2] "PUT"`, `[3] "DELETE"` |
| `./gradlew :tests:e2e:test --rerun` (Testcontainers: Mosquitto, Kafka, Schema Registry, the real `hfp-feed-ingest:dev` and `console-server:dev` images, which exist locally) | BUILD SUCCESSFUL in 1 m; 5 of 5 PASSED: `ThinPathEndToEndIT.onePositionReport_reachesTheBrowserStream`, `ThinPathNegativeEndToEndIT.{malformedPayload_isDropped_andIngestStaysReady, divergentOper_stillKeysByTopicOperator, lateVehicle_isPushedWithPositiveDelay, reportWithoutCoordinates_isNotPushed}`; XML 4 + 1 tests, 0 failures, 0 skipped |
| `uv --directory services/hfp-feed-ingest run pytest -q` | 199 passed |
| `uv run pytest scripts/checks/tests -q` | 266 passed |
| `pnpm --dir services/console-client run test` | 4 files, 36 passed (random seed printed) |
| `fish scripts/checks/check_schema_regen.fish` | Java, Python and the TypeScript type match; `git status` unchanged afterwards |
| `check_image_digests.py` / `check_test_map.py` / `check_python_pins.py` | 45 references / 20 modules / 24 references, all pass |
| Debt markers (`rg -w` for TBD, FIXME, XXX, TODO, HACK, PLACEHOLDER over services, scripts, deploy, contracts, schemas, tests, .github) | none, so the debt-marker gate does not fire |
| Skipped or disabled tests | none (my first skip pattern also matched `sys.exit(`; all hits were that) |
| `k3d cluster list`; `git config core.hooksPath` | no cluster; hook path unset (exit 1) |

Not re-run by me this time: `gitleaks`, `trivy`, `osv-scanner`, `kubeconform`, `hadolint`, `actionlint`, the full `gate.fish` (about 11 minutes while `data/` holds the recordings), the Playwright suite (needs the cluster) and the flip procedure for the two new test files. The two flips in 01-VALIDATION.md (`@GetMapping` to `@RequestMapping`; removing `return;`, commenting `source.close();`, inverting `if (changed)`) are the audit's report; I read the production lines they name and they are present as described (`VehicleStreamController.java:24` `@GetMapping(path = ".../stream", produces = TEXT_EVENT_STREAM_VALUE)`; `useVehicleStream.ts` has the `return;` after the warn, `source.close()` in the cleanup, `if (changed)` in the tick). I did not edit source to repeat them.

## Goal Achievement

### Observable Truths

Source: the five ROADMAP success criteria (split where one mixes a static and a live claim), plus plan-level truths. Rows 1, 4 to 15, 17 and 18 are unchanged from the previous report; I re-checked the ones the new runs touch and say so.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1, static: manifests define Kafka (Strimzi 1.3.1, Kafka 4.3.2, RF 1), the Schema Registry, `hfp-feed-ingest`, `console-server`, `console-client`; every workload has requests, limits, probes; no credential in an image or the repository | ✓ VERIFIED | Unchanged since the last report (no diff under `deploy/`). `check_image_digests.py` 45 references pass; `01-SECURITY.md` (T-01-08, T-01-41) reports `check_workload_spec.py` on 3 overlays and gitleaks 8.30.1 over 123 commits clean, which I take as the auditor's run, not mine |
| 2 | SC1, live: one command (`scripts/cluster/up_cluster.fish`) takes a host with no cluster to the running platform with no manual step | ? UNCERTAIN | Not verified: no cluster exists and I did not cold-start one. Script read in full earlier (ten stages, every `kubectl` names `--context k3d-hsl`). Corroboration only: five reported cold starts in the 01-16 and 01-17 SUMMARYs. See human_verification |
| 3 | SC2, live: the console page shows live HSL vehicles moving on an OpenFreeMap basemap with the required attribution text | ? UNCERTAIN | Not verified live. Executor artifacts exist (`tests/browser/test-results/.last-run.json` passed; `map-and-table.png` shows Helsinki streets, about 300 dots, the attribution line, table rows with a current event time) and I read the screenshot last time. The attribution is carried by the style's TileJSON, not a repo string, so only a live run proves it. See human_verification |
| 4 | SC2, wiring: the stream is fed from `hfp.vehicle-position.v1` and the browser reaches only `console-server` | ✓ VERIFIED | Re-confirmed by the e2e run: a record on the raw topic arrives as an SSE event through the real images. `VehicleStreamController` serves the stream with `@GetMapping` only, and the new 405 test (POST, PUT, DELETE rejected, `Allow` names GET, no `text/event-stream` body) passes. One NodePort (`console-server`), registry ClusterIP, `kubeAPI.hostIP: 127.0.0.1`, per 01-SECURITY.md T-01-13 and F3 |
| 5 | SC3: the Testcontainers end-to-end test for the thin path passes (ACC-01) | ✓ VERIFIED | Re-run by me at HEAD: 5 of 5 PASSED, XML 0 failures and 0 skipped (table above) |
| 6 | SC4: the `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not the payload's `oper` | ✓ VERIFIED | 199 ingest tests pass (`test_tracer_one_report.py`, `test_normalize.py`); `divergentOper_stillKeysByTopicOperator` PASSED in the e2e run |
| 7 | SC4: topic and subject names, including the Drill subject, are recorded | ✓ VERIFIED | `contracts/event-log.json`, held by `check_event_log_registry.py` (266 check tests pass) |
| 8 | SC4: compatibility is set per subject and its CI check passes | ✓ VERIFIED | `BACKWARD_TRANSITIVE` per subject; `ThinPathStack.start()` runs `register-all` and `check-compat` and the e2e passed through that start-up. Limit IN-09 (on a plain push the baseline is HEAD, so the compare is the schema with itself) is unchanged |
| 9 | SC4: the Avro schemas regenerate for Java and Python with no diff | ✓ VERIFIED | `check_schema_regen.fish` run by me: match, no diff |
| 10 | SC4: partition count and retention in days come from the recorded SPIKE-02 result | ✓ VERIFIED (caveats in human_verification) | `contracts/event-log.json` records `partitions: 1`, `retention_days: 2` with a `decision` object calling the count "a judgment, not a measured pick"; `topics.yaml` agrees. No count passed the 10 s test at 1.5 times |
| 11 | SC4: the SPIKE-01 result naming the ingest libraries is recorded before `hfp-feed-ingest` is written | ✓ VERIFIED | `docs/spikes/C-015-ingest-libraries.md` (added 18:25) precedes `record.py` (19:03); `check_python_pins.py` 24 references pass |
| 12 | SC4: the push-stream JSON Schema exists | ✓ VERIFIED | `contracts/vehicle-position-event.schema.json`, exercised by `PushContract` in `VehicleStreamControllerTest` (29 pass) and the e2e |
| 13 | SC4: the `normalize` unit tests (`dl` -57, 0, 84; Direction "1", "2") pass | ✓ VERIFIED | 199 ingest tests pass; expected values are literals |
| 14 | SC5: CI fails on an image reference without a digest, an unpinned Python dependency, a `kafka-clients` other than 4.3.2, a module with no test or `test-map.json` entry, and a Java or Python totality violation | ✓ VERIFIED | The check scripts and their 266 tests pass; `verifyKafkaClients` and `verifyClosedSetRule` ran in my Gradle build. `gate.fish` as a whole and `check_pin_gate_fails` (builds with `-PkafkaClientsVersion=4.4.0`) were not re-run this time. The workflows have never run on GitHub (no remote) |
| 15 | SC5: the suites pass alone and in randomized order, with an injected clock and no live network | ✓ VERIFIED | Random-order config in both JUnit projects and in vitest (seed printed); `pytest-randomly` and `--disable-socket` in both Python projects. The new `useVehicleStream.test.ts` uses fake timers and a stand-in `EventSource`, no network. I ran each suite whole, not each test alone |
| 16 | Plan 01-14: a pre-commit hook through `core.hooksPath` runs the fast gate and skips `.planning/`-only commits | ? UNCERTAIN | `.githooks/pre-commit` exists and does what the plan says, but `git config core.hooksPath` exits 1 (unset), so it is not in effect. 01-SECURITY.md accepts this as AR-09 (CI runs the same gate, which has not run on GitHub either) |
| 17 | Plan 01-07: a human confirmed the one-way contract set before plans 01-09, 01-10 and 01-11 built against it | ✓ VERIFIED | Unchanged: 01-07-SUMMARY checkpoint `approve-as-drafted`; contract files predate every consumer file in git |
| 18 | Plan 01-10 (ADR 0009): bounded send pool, heartbeats, drop policy, serialised sends, a client that never reads does not delay another, connections above the cap get 503 | ✓ VERIFIED | Behaviour-dependent; the named tests are in the 29 that I re-ran and passed (`VehicleStreamBroadcasterTest.slowClient_neverReading_...`, `heartbeat_idleConnection_...`, `queue_clientThatStopsReading_...`, `EmitterCap...`, `EmitterLifetime...`) |

**Score:** 15/18 truths verified (0 present, behavior-unverified). The three that are not: truths 2 and 3 could not be verified live, truth 16 is unmet in this checkout.

### Deferred Items

None. The open items are not scheduled in a later phase. For information, 01-REVIEW.md IN-08 (`VehicleStore` never ages a vehicle out) belongs to SERVE-07 and SERVE-08 in Phase 3.

### Advisory (New Scope, Unevidenced)

None this round. `01-SECURITY.md` lists two things it noticed and did not assess (`astral-sh/setup-uv` without a `version:`, unpinned `apt-get install fish` in CI) and flags W1 and W2 at low severity. They sit under the configured `block_on: high`, are not a roadmap criterion, and I carry them as information, not as gaps.

### Required Artifacts

Unchanged from the previous report. Plan frontmatter paths drifted after planning (`console-server/` to `services/console-server/`, `scripts/up_cluster.fish` to `scripts/cluster/up_cluster.fish`, `tests/e2e/browser` to `tests/browser`, `scripts/tests` to `scripts/checks/tests`); I checked the files at their real paths, and the artifact verbs run against the original paths would report them missing, which is path drift, not a missing artifact.

| Artifact | Status | Details |
| --- | --- | --- |
| `deploy/base/**`, `deploy/k3d/cluster.yaml`, `deploy/overlays/**` | ✓ VERIFIED | Present; no change since the last report |
| `scripts/cluster/up_cluster.fish` | ✓ VERIFIED (code) / ? live | Live run not repeated |
| `schemas/*.avsc`, `contracts/*` | ✓ VERIFIED | Regeneration check passes |
| `services/hfp-feed-ingest/**` | ✓ VERIFIED | 199 tests pass |
| `services/console-server/**` | ✓ VERIFIED | `check` and 29 tests pass |
| `services/console-client/**` | ✓ VERIFIED | 36 tests pass, now including `useVehicleStream.test.ts` |
| `tests/e2e/**` | ✓ VERIFIED | 5 of 5 pass |
| `tests/browser/**` | ✓ VERIFIED (exists) | Not re-run (needs the cluster) |
| `scripts/checks/**` | ✓ VERIFIED | 266 tests pass |
| `.githooks/pre-commit`, `.github/workflows/*` | ⚠️ PRESENT, NOT ACTIVE | Hook not enabled; workflows never run on GitHub |
| `docs/spikes/C-015-*.md`, `C-019-*.md` | ✓ VERIFIED | Present |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `record.py` | `schemas/VehiclePosition.avsc` | `AvroSerializer`, `auto.register.schemas: False` | WIRED | e2e passes through it |
| `VehiclePositionConsumer` | `VehicleStreamBroadcaster` | mapper output to `publish` | WIRED | e2e: a record on the topic arrives as an SSE event |
| `VehicleStreamController` tests | `contracts/vehicle-position-event.schema.json` | `PushContract` | WIRED | Passes in Gradle and e2e |
| `useVehicleStream` | `/api/v1/vehicle-positions/stream` | `EventSource`, event `vehicle-position` | WIRED | The new hook test asserts the URL it opens; the live table fill rests on the executor's screenshot |
| `up_cluster.fish` | `manage_schema_registry.py` | `register-all`, `check-compat` | WIRED | Same subcommands run in `ThinPathStack.start()` |
| `service.yaml` | `deploy/k3d/cluster.yaml` | nodePort 30080 to `127.0.0.1:18473` | WIRED | Read earlier; no change |
| `topics.yaml` | `contracts/event-log.json` | held by `check_event_log_registry.py` | WIRED | Check and its tests pass |
| `.githooks/pre-commit` | `scripts/checks/gate.fish` | `fish scripts/checks/gate.fish --fast` | NOT_WIRED in this checkout | `core.hooksPath` unset (truth 16) |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `VehicleTable.tsx` / `VehicleMap.tsx` | vehicles from `useVehicleStream` | `EventSource`, then `console-server`, then the Kafka consumer, then the ingest from MQTT | Yes through the e2e; live rows by screenshot only | ✓ FLOWING |
| `VehicleStreamBroadcaster` | `PositionReport` | `VehiclePositionConsumer` over `hfp.vehicle-position.v1` | Yes (e2e) | ✓ FLOWING |
| `hfp-feed-ingest` `Recorder` | `VehiclePosition` | `accept` then `normalize` on a real MQTT message | Yes (e2e) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Thin path end to end | `./gradlew :tests:e2e:test --rerun` | 5 passed | ✓ PASS |
| console-server build and rules | `./gradlew :console-server:check` and `:test --rerun` | 29 tests, 0 failed, 0 skipped | ✓ PASS |
| Non-GET on the stream is refused | `VehicleStreamControllerTest.stream_nonGetRequest_isRejectedWith405AndNoSubscriber` | 3 parametrized cases pass | ✓ PASS |
| Client hook: bad JSON dropped, unmount closes, one-second tick | `pnpm --dir services/console-client run test` | 36 passed | ✓ PASS |
| Ingest logic / repository checks | `pytest` in both | 199 / 266 passed | ✓ PASS |
| Schema regeneration | `check_schema_regen.fish` | match, no diff | ✓ PASS |
| One-command start from nothing | `fish scripts/cluster/up_cluster.fish` | not run (6 to 14 minutes, about 3 GB) | ? SKIP (human) |
| Page in a browser | Playwright | not run (needs the cluster and the live feed) | ? SKIP (human) |

### Probe Execution

Step 7c: SKIPPED. The phase declares no `probe-*.sh`, and none exists under `scripts/*/tests/`.

### Requirements Coverage

All 29 IDs in the phase brief appear in at least one plan's `requirements:` frontmatter (read from the 17 PLAN files), and the Phase 1 rows of REQUIREMENTS.md traceability are exactly those 29. PLAT-08 and ING-02/04 map to Phase 2 and no plan claims them. Nothing is orphaned.

| Requirement | Source Plans | Status | Evidence |
| --- | --- | --- | --- |
| PLAT-01 | 02, 08, 16, 17 | ✓ SATISFIED (live run not repeated) | Truths 1 to 3 |
| PLAT-02, PLAT-03 | 08 | ✓ SATISFIED | Kafka and registry manifests; e2e uses the same images |
| PLAT-04 | 05, 14 | ✓ SATISFIED | `check_image_digests.py`, 45 references |
| PLAT-05 | 01, 04, 05, 09, 14 | ✓ SATISFIED | `check_python_pins.py`, `uv lock --check`, Gradle lockfiles |
| PLAT-06 | 03, 04, 09, 10, 14 | ✓ SATISFIED | `verifyKafkaClients` ran in my build, 4.3.2 |
| PLAT-07 | 05, 08, 16 | ✓ SATISFIED | `check_workload_spec.py` |
| PLAT-09 | 01, 05, 16 | ✓ SATISFIED | No `Secret`; gitleaks clean per 01-SECURITY.md |
| EVT-01 | 07, 15 | ✓ SATISFIED | `contracts/event-log.json` |
| EVT-02 | 09, 12 | ✓ SATISFIED | Truth 6 |
| EVT-03 | 13, 15 | ✓ SATISFIED (judgment) | Truth 10 |
| EVT-04 | 07 | ✓ SATISFIED | Truth 9 |
| EVT-05 | 15 | ✓ SATISFIED (IN-09 limit) | Truth 8 |
| EVT-06 | 13, 15 | ✓ SATISFIED (sized from a stated 256 GB VPS budget) | `retention_days: 2` |
| ING-01 | 09 | ✓ SATISFIED | e2e through the real image |
| ING-03 | 09 | ✓ SATISFIED | Truth 13 |
| SERVE-01 | 10, 16 | ✓ SATISFIED | Truth 4 |
| SERVE-02 | 11, 16, 17 | ✓ SATISFIED (live view not re-run) | Truth 3 |
| SERVE-03 | 11, 16, 17 | ✓ SATISFIED (live view not re-run) | `config.json` holds the style URL; screenshot shows attribution |
| CONTRACT-01 | 07, 11 | ✓ SATISFIED | Truth 12 |
| VER-01 | 04, 10 | ✓ SATISFIED | `ArchitectureTest`, `NullMarkedPackagesTest`, Checkstyle, `verifyClosedSetRule` |
| VER-02 | 02, 09 | ✓ SATISFIED | `mypy --strict`, ruff rules |
| VER-03 | 05, 14 | ✓ SATISFIED | `check_test_map.py` 20 modules |
| VER-04 | 09, 10 | ✓ SATISFIED (open warnings) | Three FAILs fixed in 268644b; warnings in 01-REVIEW-TESTS.md not each accepted or fixed |
| VER-05 | 09, 10 | ? NEEDS HUMAN (narrowed) | Ingest and check scripts well above 3:1. Console gaps G2 (405) and G3 (client hook) filled by 133d92e and passing. G1 (poison-pill Kafka record) is untested and 01-VALIDATION.md escalated it. The clean-stage and Trip-match counts the requirement names do not exist until Phase 2 |
| VER-06 | 04, 09, 12, 14 | ✓ SATISFIED | Truth 15 |
| SPIKE-01 | 03 | ✓ SATISFIED | Truth 11 |
| SPIKE-02 | 06, 13 | ✓ SATISFIED as run and recorded; its pass observation was not obtained | See the suggested override |
| ACC-01 | 12, 16, 17 | ✓ SATISFIED (e2e re-run by me; cluster view corroborated by artifacts) | Truths 3 and 5 |

REQUIREMENTS.md bookkeeping is stale in the other direction from what the previous report said: PLAT-01, PLAT-07, PLAT-09, EVT-01, EVT-03, EVT-05, EVT-06, SERVE-01 to SERVE-03 and ACC-01 are now `Complete`, but 18 are still `Pending` (PLAT-02 to PLAT-06, EVT-02, EVT-04, ING-01, ING-03, CONTRACT-01, VER-01 to VER-06, SPIKE-01, SPIKE-02). That is a record to update on close, not a missing implementation.

### Decision Coverage

The nine locked CONTEXT decisions (ADR 0001, 0002, 0003, 0009, 0010, 0011, 0012, 0013, 0017) were checked by hand in the previous report; the files they name have not changed (no diff under `deploy/`, `contracts/`, `schemas/` or `services/*/src/main`), so I carry that result forward. ADR 0009 and 0011 rest partly on the e2e (re-run) and the live view (not re-run). The scope fence (no live processor, Delay computation, Drills, replay, history, marts, ingress, authentication) is respected.

### Test Quality Audit

| Test File | Linked Req | Skipped | Circular | Verdict |
| --- | --- | --- | --- | --- |
| `hfp_feed_ingest/**/test_*.py` | ING-01, ING-03, EVT-02, VER-05 | 0 | none; expected values are literals | OK. `test_tracer_one_report.py:79` reuses `oper` as the expected value (review-tests warning) |
| `scripts/checks/tests/*` | PLAT-04/05/07, VER-03, EVT-05 | 0 | none | OK |
| `console-server` tests (29 cases) | SERVE-01, VER-01, VER-05 | 0 | none | OK. New 405 case asserts status, `Content-Type` and `Allow` header. Caveat from 01-VALIDATION.md, which I confirm from the diff: the name says "NoSubscriber" but the body does not read a subscriber count |
| `useVehicleStream.test.ts` (3) | SERVE-02, VER-05 | 0 | none; asserts on the URL, the snapshot and `closed`, with a literal sample message | OK. The `EventSource` is a hand-written stand-in because jsdom has none, so the test proves the hook's logic, not the browser's `EventSource` |
| other client tests (33) | SERVE-02, SERVE-03 | 0 | none | OK |
| `tests/e2e` (5) | ACC-01, EVT-02 | 0 | schema-id oracle fixed to a literal (see coincidental-reliance note) | OK. WR-10: two negative cases can pass without proving the report was received |
| `tests/browser/cluster-smoke.spec.ts` (6 `@live`) | SERVE-02, SERVE-03 | 0 | map origin read from the system's own `/config.json` | Not in the gate by design; time-of-day dependent (WR-11) |

Disabled tests on requirements: 0. CLAUDE.md requires `/review-tests` over every test file the phase added and its FAILs fixed or accepted: it ran (01-REVIEW-TESTS.md), the three FAILs are fixed, and I did not re-run it over the two test files added in 133d92e.

### Anti-Patterns Found

No debt marker. 01-REVIEW.md (0 critical, 13 warning, 12 info, all `open` in 01-REVIEW-DISPOSITION.md) is unchanged and I did not re-read the code behind it this round. The ones closest to the goal, carried from the previous report:

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `hfp-feed-ingest/record.py` | No `enable.idempotence` although per-Vehicle ordering is the design (WR-03) | ⚠️ Warning | A retried batch can land after a later one in the same partition |
| `hfp-feed-ingest/__main__.py` | `on_message` unguarded (WR-01); `on_connect` ignores `reason_code` (WR-02) | ⚠️ Warning | Crash-loop or readiness 200 with nothing flowing |
| `hfp-feed-ingest/health.py` | Liveness false after 120 s of upstream silence (WR-06) | ⚠️ Warning | Restart loop during a feed outage |
| `scripts/cluster/up_cluster.fish` | A second run does not roll pods onto rebuilt `:dev` images (WR-04) | ⚠️ Warning | Re-running after a code edit shows old code |
| `tests/e2e/.../ThinPathStack.java` | Dead 60 s timeout (WR-08); no registration retry (WR-09) | ⚠️ Warning | A start-up race fails every e2e class; none seen in my run |
| `README.md` | Says the one-command start is unfinished (WR-13) | ⚠️ Warning | A reader is told the main deliverable does not work |

### Human Verification Required

Five items, in the frontmatter and persisted in `01-UAT.md` (all `[pending]`; the UAT file still lists the secure-phase item as test 4 and the old VER-05 wording as test 6, which this report supersedes):

1. **Page in a normal browser** against a running cluster (plan 01-17's own human-check).
2. **One cold start by hand** of `fish scripts/cluster/up_cluster.fish`.
3. **`git config core.hooksPath .githooks`**, or record that it stays off. Mind the 11-minute fast gate while `data/` holds the recordings.
4. **SPIKE-02 deviations**: accept that partitions=1 and 2-day retention rest on a judgment.
5. **VER-05, G1 only**: accept the untested poison-pill Kafka record, or add the e2e case.

Dropped from the previous list: the `/gsd-secure-phase 1` item, satisfied by `01-SECURITY.md` (`status: verified`, `threats_open: 0`).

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

There are no gaps: no truth failed, no artifact is missing or a stub, no key link is broken in code, and every suite that can run without a cluster passes at the current tree. The phase stays `human_needed` because the two live claims of the goal (the one-command start, the page in a real browser) are still backed only by executor logs and artifacts, the pre-commit hook is still not enabled, and two judgments (SPIKE-02, the untested poison-pill record) wait for the user.

---

_Verified: 2026-11-28T14:58:00Z_
_Verifier: Claude (gsd-verifier)_
