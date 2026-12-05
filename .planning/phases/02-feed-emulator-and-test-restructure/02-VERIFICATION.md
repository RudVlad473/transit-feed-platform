---
phase: 02-feed-emulator-and-test-restructure
verified: 2026-12-05T00:05:00Z
status: gaps_found
score: 18/21 must-haves verified
covered_files: [".github/workflows/gate.yml", ".gitignore", ".planning/phases/02-feed-emulator-and-test-restructure/02-01-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-01-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-02-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-02-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-03-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-03-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-04-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-04-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-05-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-05-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-06-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-06-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-07-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-07-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-08-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-08-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-09-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-09-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-10-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-10-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-11-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-11-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-12-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-12-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-13-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-13-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-14-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-14-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-15-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-15-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-16-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-16-SUMMARY.md", ".trivyignore.yaml", "contracts/scenario.schema.json", "deploy/base/mosquitto/deployment.yaml", "deploy/base/mosquitto/kustomization.yaml", "deploy/base/mosquitto/mosquitto.conf", "deploy/base/mosquitto/service.yaml", "deploy/base/mosquitto/serviceaccount.yaml", "deploy/overlays/test/kustomization.yaml", "pyproject.toml", "scripts/checks/check_image_digests.py", "scripts/checks/check_schema_compat.fish", "scripts/checks/check_test_mode.py", "scripts/checks/gate.fish", "scripts/checks/schema-compat.compose.yaml", "scripts/checks/tests/test_check_image_digests.py", "scripts/checks/tests/test_check_test_mode.py", "scripts/cluster/build_images.fish", "scripts/cluster/cluster_state.fish", "scripts/cluster/enter_test_mode.fish", "scripts/cluster/leave_test_mode.fish", "scripts/cluster/run_stack_tests.fish", "scripts/cluster/test_mode.fish", "scripts/cluster/up_cluster.fish", "scripts/cluster/with_test_broker.fish", "scripts/feed/feed_scenario.py", "scripts/feed/publish_scenario.py", "scripts/feed/scenarios/burst-with-duplicates.json", "scripts/feed/tests/test_feed_scenario.py", "services/console-client/vite.config.ts", "services/console-server/Dockerfile", "services/console-server/build.gradle.kts", "services/console-server/gradle.lockfile", "services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/StageAgeObserver.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumer.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/RecentPositions.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/StreamEventName.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleBacklogEvent.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehiclePositionEvent.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcaster.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilter.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/web/VehicleStreamController.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/web/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java", "services/console-server/src/main/java/dev/transitfeed/console/config/PipelineConfig.java", "services/console-server/src/main/java/dev/transitfeed/console/model/Origin.java", "services/console-server/src/main/java/dev/transitfeed/console/model/PositionReport.java", "services/console-server/src/main/java/dev/transitfeed/console/model/VehicleId.java", "services/console-server/src/main/java/dev/transitfeed/console/model/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/Deliver.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/Pipeline.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapper.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/package-info.java", "services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/StageAgeObserverTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionDeserializationTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionDispatchTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamBacklogTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcasterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamLifecycleTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/ManagementEndpointsTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/StaticAssetCachingTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/VehicleStreamControllerTest.java", "services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java", "services/console-server/src/test/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapperTest.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java", "services/console-server/src/test/resources/application.properties", "services/console-server/src/test/resources/junit-platform.properties", "services/hfp-feed-ingest/README.md", "services/hfp-feed-ingest/conftest.py", "services/hfp-feed-ingest/pyproject.toml", "services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_event_log.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/health.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/models.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/accept.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/normalize.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/feed_payload.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/test_feed_payload.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/test_topic.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/topic.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/pipeline.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/record.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_accept.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_normalize.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_pipeline.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_record.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_tracer_one_report.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_package_layout.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_settings.py", "services/mosquitto/Dockerfile", "settings.gradle.kts", "tests/browser/cluster-smoke.spec.ts", "tests/browser/event-log.ts", "tests/browser/feed-burst.spec.ts", "tests/browser/feed-malformed.spec.ts", "tests/browser/feed-properties.spec.ts", "tests/browser/map-trails.ts", "tests/browser/package.json", "tests/browser/playwright.config.ts", "tests/browser/pnpm-lock.yaml", "tests/browser/publish-scenario.ts", "tests/browser/scenario-arbitrary.ts", "uv.lock"]
covered_digest: "v4:sha256:46b403243c88a922db027fad037fcc77ffc42b6b71d250054c62d5043a8a71d7"
behavior_unverified: 2
overrides_applied: 1
overrides:
  - must_have: "Each new test has been shown failing first"
    reason: "The user waived 'first' in ROADMAP success criterion 4 (the rule left CLAUDE.md in 2a13845). The tests have been shown able to fail; the last one, the history case of d3ae733, failed on 2026-12-05 with HistoryReplay.none() in place of HistoryReplay.begin (expected HISTORY, was LIVE) and passed restored."
    accepted_by: "RudVlad473"
    accepted_at: "2026-12-05T00:00:00Z"
gaps:
  - truth: "The full gate, the images mode and the remote image scan pass (plan 02-15)"
    status: partial
    reason: "gate.fish --remote-images exited 1 at plan 02-15 and no pin or ignore entry has been recorded for it since; the scan was not rerun in this verification. The full gate and the images mode passed in that run."
    artifacts:
      - path: ".trivyignore.yaml"
        issue: "No entry for CVE-2026-107494, CVE-2026-124709 (fluent-bit 5.2.1, libssl3t64) or CVE-2026-120194 (strimzi kafka and operator 1.3.1, json-glib)"
      - path: ".planning/WINDOWS.md"
        issue: "Entry 4 is open, which blocks /gsd-ship"
    missing:
      - "The user's decision: move a pin to a rebuilt image, add accepted .trivyignore.yaml entries, or accept an override for this must-have"
behavior_unverified_items:
  - truth: "run_stack_tests.fish restores the real overlay after a failing command and after an interrupt, and starts the command only after the ingest names the test broker (plans 02-05, 02-16)"
    test: "fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/run_stack_tests.fish -- false ; then a second run interrupted with Ctrl-C during its command"
    expected: "Non-zero exit; no mosquitto Deployment afterwards; the ingest's broker_selected line names mqtt.hsl.fi"
    why_human: "No automated test exists and the check changes cluster state. It was run by hand in 02-05 and 02-11; this verification did not observe it."
  - truth: "While the test-mode lock is held a second run and up_cluster.fish are refused; the cluster wrapper reports a cluster in test mode healthy; enter and leave switch and restore; with_test_broker.fish forwards for one command only (plan 02-05)"
    test: "enter_test_mode.fish; with_cluster.fish -- true; start run_stack_tests.fish twice at once; with_test_broker.fish -- true, then ss -ltn for 18883; leave_test_mode.fish"
    expected: "Healthy in test mode; the second run refused; no listener on 18883 after the command; live feed back after leave"
    why_human: "Shell scripts driving a cluster, with no automated test. Hand runs are recorded in 02-05 and 02-15."
---

# Phase 2: Feed emulator and test restructure Verification Report

**Phase Goal:** A developer sends chosen events and bursts, duplicates included, into the running stack and asserts the result; end-result tests are driven from the browser, each service's integration tests live inside the service, and the thin-path suite is gone.
**Verified:** 2026-12-05T00:05:00Z
**Status:** gaps_found
**Re-verification:** No, initial verification

## Summary

The phase goal is achieved in the code. Five of the six ROADMAP success criteria are verified; the "shown failing first" clause of criterion 4 is the exception and needs a decision. The status is `gaps_found` because one plan-level must-have is failing: the remote image scan of plan 02-15, on third-party images. Closing it is the user's decision about those images.

## What this rests on

**Run in this verification:**

- Ingest unit suite: 253 passed, 5 deselected.
- `test_check_test_mode.py` and `scripts/feed/tests`: 34 passed.
- `lint-imports`: 2 contracts kept.
- `check_test_mode.py` over the four rendered overlays: `local`, `local-services`, `local-operators` exit 0; `test` exit 1 with 6 violations.
- Publisher `--dry-run` of the example scenario: 10 lines. `--schema` output equals `contracts/scenario.schema.json`.
- In-memory flips of four post-review test groups (see truth 5). No file in the tree was changed.

**Read from files left by an earlier run:**

- Gradle XML results: 98 tests, 0 failures, 0 errors, written 2026-12-04 about 23:55 to 23:58 local, after the last Java change.
- `tests/browser/test-results/.last-run.json`: passed (the live run's directories).

**Resting only on records (not rerun, not observed):**

- Stack run 5 passed, live run 14 passed, ingest integration 5 passed, console Vitest 158, repository checks 241 (quick task 261204-wjt).
- `gate.fish --full` (40 steps) and `--images` passed at plan 02-15, before the review fixes (`d3ae733`, `f4ca64d`, `4ceb958`, `838db1b`, `1a1cc45`) and `21c5bab`. Since then the records show only `--fast` and single suites.
- `--remote-images` failing (02-15). Mutation results (`build/02-review-tests.md`). Cluster hand runs (02-05, 02-11).
- No workflow has run any phase 2 commit; `main` is 270 commits ahead of `origin/main`.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: one command applies a test overlay adding Mosquitto and setting the flag; off by default; real overlays never set it; the ingest logs its broker | VERIFIED | `deploy/overlays/test/kustomization.yaml`; `Settings.test_environment: bool = False`; `__main__.py` logs `BROKER_SELECTED`; `run_stack_tests.fish`; render check above |
| 2 | SC2: a script publishes a scenario given as data, model designed with `data-modeling` | VERIFIED | `feed_scenario.py` (events, repeats, order, `wait_seconds`), `publish_scenario.py`; dry run. That the skill was used rests on 02-06-SUMMARY's data-model section |
| 3 | SC3: a burst of 10 with duplicates keeps every copy on the event log, one vehicle per identity on the map, no extra trail point | VERIFIED | `feed-burst.spec.ts` asserts 6 and 4 records, one trail each, 4 and 3 points; passed in the stack run after the last code change (record). The map has no vehicle marker layer, so "one vehicle" is one trail |
| 4 | SC4a: what concerns one service is tested inside it | VERIFIED | `hfp_feed_ingest/tests/test_service_integration.py`; `console/adapters/kafka/VehiclePositionConsumerIT.java`; `tests/` holds only `browser` |
| 5 | SC4b: each new test has been shown failing first | PASSED (override) | "First" waived, accepted by RudVlad473 on 2026-12-05; see the frontmatter override and below |
| 6 | SC5: `tests/e2e`, gate mode, workflow and live mentions removed, each case rehomed | VERIFIED | Directory and workflow absent; `settings.gradle.kts` includes only `console-server`; search of README, docs, services, scripts, deploy and workflows found no mention of `tests/e2e`, its mode or its workflow; case-to-home table in 02-11-SUMMARY, cited tests exist (moved by 02-12 and 02-14). Notes on `PROJECT.md` and the prototype record under Anti-Patterns |
| 7 | SC6: foreign bytes then a valid record, and the valid one arrives (G1) | VERIFIED | `record_afterForeignBytes_isStillPushed` (missing magic byte and unknown schema id), in the Gradle XML with 0 failures |
| 8 | A real overlay carrying test mode fails the gate | VERIFIED | `gate.fish` step `no-test-mode-in-real-overlays`; script run above, both directions |
| 9 | An idle ingest in test mode stays live; a stuck delivery still ends liveness | VERIFIED | `HealthState(..., idle_ends_liveness=not settings.test_environment)`; `test_health.py` in the 253 |
| 10 | No topic and payload make the ingest raise; range bounds hold; seeds replay | VERIFIED | `test_ingest_properties.py`, `test_feed_payload.py` in the 253. A non-UTF-8 topic can still raise in the adapter callback (deferred) |
| 11 | Scenario contract: invalid refused, schema equals the model, times relative, repeats byte-identical | VERIFIED | 34 passed; schema diff empty |
| 12 | `run_stack_tests.fish` restores after failure and interrupt; command runs only in confirmed test mode | PRESENT_BEHAVIOR_UNVERIFIED | Code present and wired (`restore_in_own_session`, INT and TERM handler); hand runs only |
| 13 | Lock refusal, health in test mode, enter and leave, port-forward lifetime | PRESENT_BEHAVIOR_UNVERIFIED | Same; hand runs only |
| 14 | Browser malformed and generated properties run in test mode; a plain run excludes `@emulator` | VERIFIED | `feed-malformed.spec.ts`, `feed-properties.spec.ts`, `grepInvert` in `playwright.config.ts`; stack run (record) |
| 15 | Ingest integration tests use real broker, Kafka and registry; the full gate runs them | VERIFIED | `tests/conftest.py` fixtures; `gate.fish` steps `build-broker-image` and `pytest-hfp-feed-ingest-integration`; 5 passed (record) |
| 16 | The main workflow checks compatibility and builds and scans images; a breaking schema fails | VERIFIED | `gate.yml`, `check_schema_compat.fish`; breaking probe exit 1 (02-10 record). Never run on GitHub |
| 17 | Ingest `pipeline/` package with import contracts | VERIFIED | Layout present; 2 contracts kept now; violation seen red in 02-12 (record) |
| 18 | `console-server` pipes and filters, ArchUnit rule, history remembered and live published | VERIFIED | `Pipeline`, `Deliver`, `PipelineConfig`, `ArchitectureTest`; `PipelineTest`, `VehiclePositionDispatchTest` in the XML |
| 19 | Constitution, router and README describe the phase as built | VERIFIED | README sections for stack tests and manual play; 02-15 records that the engineering rows were never approved row by row |
| 20 | Full gate, images mode and remote image scan pass | FAILED | Remote scan exit 1 (02-15); see Gaps |
| 21 | One stack run passes and the cluster is left on the live feed | VERIFIED | Stack run 5 passed, restore succeeded (record) |

**Score:** 18/21 truths verified, 1 of them by override (2 present, behavior-unverified; 1 failed)

**After this report (2026-12-05):** the history case below was run red and green, and the user waived "first" (frontmatter override). The text under "Truth 5" is the finding as it was.

Not scored: plan 02-01's truth that packages and images were approved before being added. It is a past conversation, recorded in 02-01-SUMMARY, and cannot be checked from code.

### Truth 5: shown failing first

The plan SUMMARYs record a red run for the test files that plans 01 to 14 added, including the 02-13 backlog case settled afterwards (`0f3db78`). Some single assertions were never seen red (02-07: burst point counts, the malformed spec's one-record assertion), though their tests were.

For the tests added after the review I found no recorded red run in the SUMMARYs, commit messages or planning records. I flipped four groups in memory now:

| Test | Flip | Result |
|------|------|--------|
| non-finite parser cases (`f4ca64d`) | `allow_inf_nan=False` removed | 15 failed |
| `test_package_layout.py` (`4ceb958`) | one `__init__.py` reported absent | failed |
| two-seeds case (`d3ae733`) | probe run without the service conftest | failed |
| scenario refuse and accept-at-bound cases (`d3ae733`) | bounds and strictness loosened, then tightened | 7 and 4 failed, covering all 11 new cases |
| `consumer_startingOverARecordAlreadyOnTheTopic_handsItOnAsHistory` (`d3ae733`) | not flipped | by reading, `HistoryReplay.none()` would hand on `LIVE` and fail it; not run |

These show the tests can fail. They do not show "first". Commit `2a13845` removed the show-it-fail rule from `CLAUDE.md` at the user's request, but ROADMAP criterion 4 still says it. If the removal was meant to cover the criterion, this override settles it (it is not applied):

```yaml
overrides:
  - must_have: "Each new test has been shown failing first"
    reason: "The user removed the rule in 2a13845; recorded flips cover plans 01-14"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

### Required Artifacts

`verify.artifacts` passed for every plan except 02-03 and 02-13, whose four "File not found" results are paths that plan 02-14 moved to `adapters/kafka/` and `adapters/stream/`. All four files exist there and are substantive (66 to 310 lines).

| Artifact | Status |
|----------|--------|
| `deploy/overlays/test/`, `deploy/base/mosquitto/`, `services/mosquitto/Dockerfile` | VERIFIED |
| `scripts/cluster/{run_stack_tests,test_mode,enter_test_mode,leave_test_mode,with_test_broker}.fish` | VERIFIED (present, wired; behavior see truths 12, 13) |
| `scripts/feed/{feed_scenario,publish_scenario}.py`, `contracts/scenario.schema.json` | VERIFIED |
| `tests/browser/feed-{burst,malformed,properties}.spec.ts` and helpers | VERIFIED |
| Service integration and property tests | VERIFIED |
| `scripts/checks/{check_test_mode.py,check_schema_compat.fish}`, `.github/workflows/gate.yml` | VERIFIED |

### Key Link Verification

`verify.key-links` reported many unverified results because the links go through module names, resource directories or sourced functions, not literal paths. Checked by reading or search: all wired.

| From | To | Status |
|------|----|--------|
| test overlay | mosquitto base; `TEST_ENVIRONMENT` read as `Settings.test_environment` | WIRED |
| `mqtt_feed.py` | `Settings.broker_address()` | WIRED |
| `run_stack_tests.fish` | `test_mode.fish`, `cluster_state.fish`, `FEED_TEST_MODE=1` | WIRED |
| `publish_scenario.py` | `feed_scenario.py` | WIRED |
| browser specs | publisher (`publish-scenario.ts`) | WIRED |
| ingest integration fixtures | `manage_schema_registry.py register-all`, `mosquitto:dev` | WIRED |
| `__main__.py` | `pipeline.ingest_message` | WIRED |
| `PipelineConfig` | `Pipeline`, broadcaster and consumer | WIRED |
| `build.gradle.kts` | `property.seed` | WIRED |
| `Dockerfile` (console-server) | `settings.gradle.kts` | WIRED |

### Data-Flow Trace (Level 4)

The path scenario file, publisher, test broker, ingest, event log, `console-server`, browser trails carries real data: the browser specs assert on both the log and the page's trail layer. This rests on the recorded stack run.

### Behavioral Spot-Checks and Probes

Spot-checks are listed under "Run in this verification"; all passed. No `probe-*.sh` is declared by the phase.

### Requirements Coverage

All five IDs are declared by plans and mapped to Phase 2 in `REQUIREMENTS.md`. No orphans.

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| EMU-01 | 06, 07 | SATISFIED | truths 2, 11. The publisher itself has no automated test; the browser specs drive it |
| EMU-02 | 01, 02, 05, 15, 16 | SATISFIED | truths 1, 8, 9 |
| VER-11 | 05, 07, 08 | SATISFIED | truths 3, 14. Duplicate tests assert today's behaviour |
| VER-12 | 03, 04, 09, 12, 13, 14 | SATISFIED | truths 4, 7, 15, 18 |
| VER-13 | 10, 11, 15 | SATISFIED | truths 6, 16 |

### Phase-closing review gates (project `CLAUDE.md`)

| Gate | State |
|------|-------|
| `/review-tests` Full | Run. Three FAIL findings addressed by `d3ae733`; no mutation rerun here. `test_package_layout.py` was added after the review and was not covered by it |
| `/rushmore review` | Run. X-02 fixed (`d3ae733`), EP-02 fixed (`4ceb958`). **EP-01 (ERROR) is still in the code** (`test_ingest_properties.py`, `mock://` registry at line 123 and `StubProducer` at line 230) and I found no recorded fix, override or user acceptance. WARNINGs are listed in the SUMMARYs |
| `/review-comments` | Run, 19 non-keep verdicts; applied in `838db1b` (spot-checked). `.fish` and `.toml` comments have no parser and were not graded |
| Follow-up `21c5bab` (`cluster-smoke.spec.ts`) | Made after the three reviews; 02-15-SUMMARY says none was run on it |

The three review reports exist only in the gitignored `build/` directory.

### Anti-Patterns Found

No `TBD`, `FIXME` or `XXX` in the phase's changed files (lockfiles excluded). One `TODO` (`services/mosquitto/Dockerfile:4`) cites a tracked todo file.

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `services/mosquitto/Dockerfile:9-11` | Exact Alpine revision pins (review WR-03, open) | Warning | The full gate builds this image and can break with no repository change |
| `scripts/cluster/cluster_state.fish:160-165` | A cluster left in test mode reports plain "healthy" (WR-04, open) | Warning | A live run or UAT can silently read the quiet test broker |
| glossary words, kind literals, mock registry (WR-05 to WR-07, open) | Review warnings | Warning | See `02-REVIEW.md` |
| `docs/architecture/hsl-event-platform-prototype.md:25,59` | Still describes a Testcontainers end-to-end test; a prototype scope record that 02-11 left | Info | If it counts as a live document, SC5 needs these two sentences marked retired |
| `.planning/PROJECT.md:22` | States the success metric as the Testcontainers end-to-end test passing, without saying it was retired | Info | Same question as above; fix at phase transition |

`deferred-items.md` also holds open items that I did not find in any later phase's roadmap text: non-UTF-8 topic, `tests/browser` type check, Strimzi restarts, empty end-offset read, lost port-forward, empty `console-client` image scan, the building-tile case that can pass on basemap requests, and the failed GitHub workflows of 2026-11-30.

### Human Verification Required

1. **Manual play (plan 02-06 `<human-check>`, not run).**
   - Test: "Run `fish scripts/cluster/enter_test_mode.fish`, then `fish scripts/cluster/with_test_broker.fish -- uv run --script scripts/feed/publish_scenario.py scripts/feed/scenarios/burst-with-duplicates.json`, open http://127.0.0.1:18473 before publishing a second time, and finish with `fish scripts/cluster/leave_test_mode.fish`."
   - Expected: "Two vehicles with short trails near central Helsinki and no live traffic; after leaving, the live HSL vehicles are back."
   - Why human: "This is the manual play of D-01 and its judgment is visual."
2. **Restore on failure and interrupt** (truth 12). Steps in `behavior_unverified_items`; or accept the 02-05 and 02-11 hand runs.
3. **Lock, health, enter and leave, port-forward** (truth 13). Same.
4. **Shown failing first** (truth 5). Accept the override above, or have the history case run red.
5. **EP-01 ERROR.** Fix it, or accept it as an exception (for example an override in `ENGINEERING_PREFERENCES.md`). `CLAUDE.md` requires one of the two before the phase closes.
6. **First CI run after a push.** `gate` workflow green; no branch protection rule still requires `thin-path-e2e`.

### Gaps Summary

One gap. `gate.fish --remote-images` fails on HIGH findings that have a distro fix in `fluent-bit:5.2.1` and the `strimzi` 1.3.1 images. At 02-15 no newer release existed; I did not check again. `--scan` runs the same step, so the weekly `supply-chain.yml` would fail too after a push. It is not part of the phase goal or its ROADMAP criteria, only of plan 02-15's must-haves, and it waits on the user. If accepted as known, this records it:

```yaml
overrides:
  - must_have: "The full gate, the images mode and the remote image scan pass"
    reason: "Third-party image findings with no published release to move to; tracked in WINDOWS.md entry 4"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

With that override the status would become `human_needed`, not `passed`, because of the items above. A planning round (`/gsd-plan-phase --gaps`) is not worth running for this gap before the decision is made.

---

_Verified: 2026-12-05T00:05:00Z_
_Verifier: Claude (gsd-verifier)_
