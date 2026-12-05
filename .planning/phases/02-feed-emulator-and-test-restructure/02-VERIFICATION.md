---
phase: 02-feed-emulator-and-test-restructure
verified: 2026-12-05T00:35:00Z
status: passed
score: 21/21 must-haves verified
covered_files: [".github/workflows/gate.yml", ".gitignore", ".planning/phases/02-feed-emulator-and-test-restructure/02-01-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-01-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-02-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-02-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-03-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-03-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-04-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-04-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-05-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-05-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-06-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-06-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-07-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-07-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-08-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-08-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-09-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-09-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-10-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-10-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-11-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-11-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-12-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-12-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-13-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-13-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-14-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-14-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-15-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-15-SUMMARY.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-16-PLAN.md", ".planning/phases/02-feed-emulator-and-test-restructure/02-16-SUMMARY.md", ".trivyignore.yaml", "contracts/scenario.schema.json", "deploy/base/mosquitto/deployment.yaml", "deploy/base/mosquitto/kustomization.yaml", "deploy/base/mosquitto/mosquitto.conf", "deploy/base/mosquitto/service.yaml", "deploy/base/mosquitto/serviceaccount.yaml", "deploy/overlays/test/kustomization.yaml", "pyproject.toml", "scripts/checks/check_image_digests.py", "scripts/checks/check_schema_compat.fish", "scripts/checks/check_test_mode.py", "scripts/checks/gate.fish", "scripts/checks/schema-compat.compose.yaml", "scripts/checks/tests/test_check_image_digests.py", "scripts/checks/tests/test_check_test_mode.py", "scripts/cluster/build_images.fish", "scripts/cluster/cluster_state.fish", "scripts/cluster/enter_test_mode.fish", "scripts/cluster/leave_test_mode.fish", "scripts/cluster/run_stack_tests.fish", "scripts/cluster/test_mode.fish", "scripts/cluster/up_cluster.fish", "scripts/cluster/with_test_broker.fish", "scripts/feed/feed_scenario.py", "scripts/feed/publish_scenario.py", "scripts/feed/scenarios/burst-with-duplicates.json", "scripts/feed/tests/test_feed_scenario.py", "services/console-client/vite.config.ts", "services/console-server/Dockerfile", "services/console-server/build.gradle.kts", "services/console-server/gradle.lockfile", "services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/StageAgeObserver.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumer.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/RecentPositions.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/StreamEventName.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleBacklogEvent.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehiclePositionEvent.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcaster.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilter.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/web/VehicleStreamController.java", "services/console-server/src/main/java/dev/transitfeed/console/adapters/web/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java", "services/console-server/src/main/java/dev/transitfeed/console/config/PipelineConfig.java", "services/console-server/src/main/java/dev/transitfeed/console/model/Origin.java", "services/console-server/src/main/java/dev/transitfeed/console/model/PositionReport.java", "services/console-server/src/main/java/dev/transitfeed/console/model/VehicleId.java", "services/console-server/src/main/java/dev/transitfeed/console/model/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/Deliver.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/Pipeline.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/package-info.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapper.java", "services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/package-info.java", "services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/StageAgeObserverTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionDeserializationTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionDispatchTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamBacklogTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcasterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamLifecycleTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/ManagementEndpointsTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilterTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/StaticAssetCachingTest.java", "services/console-server/src/test/java/dev/transitfeed/console/adapters/web/VehicleStreamControllerTest.java", "services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java", "services/console-server/src/test/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapperTest.java", "services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java", "services/console-server/src/test/resources/application.properties", "services/console-server/src/test/resources/junit-platform.properties", "services/hfp-feed-ingest/README.md", "services/hfp-feed-ingest/conftest.py", "services/hfp-feed-ingest/pyproject.toml", "services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_event_log.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_mqtt_feed.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/health.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/models.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/accept.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/normalize.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/feed_payload.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/test_feed_payload.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/test_topic.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/topic.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/pipeline.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/record.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/__init__.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_accept.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_normalize.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_pipeline.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_record.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_tracer_one_report.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_package_layout.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py", "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_settings.py", "services/mosquitto/Dockerfile", "settings.gradle.kts", "tests/browser/cluster-smoke.spec.ts", "tests/browser/event-log.ts", "tests/browser/feed-burst.spec.ts", "tests/browser/feed-malformed.spec.ts", "tests/browser/feed-properties.spec.ts", "tests/browser/map-trails.ts", "tests/browser/package.json", "tests/browser/playwright.config.ts", "tests/browser/pnpm-lock.yaml", "tests/browser/publish-scenario.ts", "tests/browser/scenario-arbitrary.ts", "uv.lock"]
covered_digest: "v4:sha256:c86f42593bc6f3ae08fa544a8bc924ba717e0b2675aa9948a80d52b0c44f6e85"
behavior_unverified: 2
overrides_applied: 1
overrides:
  - must_have: "Each new test has been shown failing first"
    reason: "The user waived 'first' in ROADMAP success criterion 4 (the rule left CLAUDE.md in 2a13845). The tests have been shown able to fail; the last one, the history case of d3ae733, failed on 2026-12-05 with HistoryReplay.none() in place of HistoryReplay.begin (expected HISTORY, was LIVE) and passed restored."
    accepted_by: "RudVlad473"
    accepted_at: "2026-12-05T00:00:00Z"
re_verification:
  previous_status: gaps_found
  previous_score: 18/21
  gaps_closed:
    - "The full gate, the images mode and the remote image scan pass (plan 02-15)"
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "run_stack_tests.fish restores the real overlay after a failing command and after an interrupt, and starts the command only after the ingest names the test broker (plans 02-05, 02-16)"
    test: "fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/run_stack_tests.fish -- false ; then a second run interrupted with Ctrl-C during its command"
    expected: "Non-zero exit; no mosquitto Deployment afterwards; the ingest's broker_selected line names mqtt.hsl.fi"
    why_human: "No automated test exists and the check changes cluster state. It was run by hand in 02-05 and 02-11; this verification did not observe it."
  - truth: "While the test-mode lock is held a second run and up_cluster.fish are refused; the cluster wrapper reports a cluster in test mode healthy; enter and leave switch and restore; with_test_broker.fish forwards for one command only (plan 02-05)"
    test: "enter_test_mode.fish; with_cluster.fish -- true; start run_stack_tests.fish twice at once; with_test_broker.fish -- true, then ss -ltn for 18883; leave_test_mode.fish"
    expected: "Healthy in test mode; the second run refused; no listener on 18883 after the command; live feed back after leave"
    why_human: "Shell scripts driving a cluster, with no automated test. Hand runs are recorded in 02-05 and 02-15."
human_verification:
  - test: "Run `fish scripts/cluster/enter_test_mode.fish`, then `fish scripts/cluster/with_test_broker.fish -- uv run --script scripts/feed/publish_scenario.py scripts/feed/scenarios/burst-with-duplicates.json`, open http://127.0.0.1:18473 before publishing a second time, and finish with `fish scripts/cluster/leave_test_mode.fish`."
    expected: "Two vehicles with short trails near central Helsinki and no live traffic; after leaving, the live HSL vehicles are back."
    why_human: "This is the manual play of D-01 and its judgment is visual."
  - test: "fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/run_stack_tests.fish -- false ; then a second run interrupted with Ctrl-C during its command"
    expected: "Non-zero exit; no mosquitto Deployment afterwards; the ingest names mqtt.hsl.fi. Alternatively accept the 02-05 and 02-11 hand runs."
    why_human: "Changes cluster state; no automated test"
  - test: "enter_test_mode.fish; with_cluster.fish -- true; two run_stack_tests.fish at once; with_test_broker.fish -- true, then ss -ltn for 18883; leave_test_mode.fish"
    expected: "Healthy in test mode; second run refused; no listener on 18883 afterwards; live feed back. Alternatively accept the 02-05 and 02-15 hand runs."
    why_human: "Changes cluster state; no automated test"
  - test: "Run /review-tests --depth full over test_mqtt_feed.py and test_package_layout.py, or accept that they were not reviewed"
    expected: "No unaccepted FAIL finding"
    why_human: "CLAUDE.md requires it over every test file the phase added; Full depth runs a mutation tool, which this verification was told not to run"
  - test: "After a push, read the gate workflow and the branch protection settings"
    expected: "gate green; no required check still named thin-path-e2e"
    why_human: "GitHub state; no phase 2 commit has run there"
---

# Phase 2: Feed emulator and test restructure Verification Report

**Phase Goal:** A developer sends chosen events and bursts, duplicates included, into the running stack and asserts the result; end-result tests are driven from the browser, each service's integration tests live inside the service, and the thin-path suite is gone.
**Verified:** 2026-12-05T00:35:00Z, at `dddb3ca`
**Status:** human_needed
**Re-verification:** Yes, after the user's decisions (`ef2e195`, `374c978`, `466454d`, `5471238`)

## Summary

No gap remains. The remote image scan passes with three findings accepted, the EP-01 error has a recorded exception, the "first" clause is waived, and the non-UTF-8 topic is fixed with a test that fails without the fix. The status is `human_needed`, not `passed`: two script behaviors have no evidence beyond recorded hand runs, and the manual map check has not been run.

The decisions are taken from what those commits record, each naming a user decision of 2026-12-05.

## What this rests on

**Run in this re-verification:**

- `gate.fish --remote-images`: exit 0, 5 remote images scanned (37 s).
- `gate.fish --fast`: exit 0, 25 PASS lines (288 s).
- Ingest unit suite: 254 passed, 5 deselected. Ingest integration: 5 passed.
- `lint-imports`: 2 contracts kept.
- `test_check_test_mode.py` and `scripts/feed/tests`: 34 passed.
- `test_mqtt_feed.py` against the fixed module: passed. Against `mqtt_feed.py` as it was before `5471238` (loaded in memory): failed with `UnicodeDecodeError`.

**Run in the initial verification, not repeated (the inputs did not change):**

- The four rendered overlays through `check_test_mode.py`; the publisher's dry run and schema comparison; the in-memory flips of truth 5.
- Gradle XML read then: 98 tests, 0 failures. Those files have since been replaced by the single-class run of the history case.

**Resting only on records:**

- Stack run 5 passed and live run 14 passed (quick task 261204-wjt). Both predate `5471238`, which changes the ingest's message callback. No console, deploy or script file changed with it, so `CLAUDE.md` does not call for a browser run.
- Console suite 98 and Vitest 158 (same quick task). No console file changed since.
- `gate.fish --full` and `--images` passed at plan 02-15, before the later fixes. Neither was rerun.
- The history case's red run: the commit message of `466454d` and the override. Its output is not kept. The XML on disk shows `VehiclePositionConsumerIT` 5 tests, 0 failures at 00:17Z, and the production code calls `HistoryReplay.begin`.
- The ignore entries' statement that no fixed release exists: not checked here.
- No workflow has run any phase 2 commit.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: one command applies a test overlay adding Mosquitto and setting the flag; off by default; real overlays never set it; the ingest logs its broker | VERIFIED | `deploy/overlays/test/kustomization.yaml`; `Settings.test_environment: bool = False`; `__main__.py` logs `BROKER_SELECTED`; `run_stack_tests.fish`; render check |
| 2 | SC2: a script publishes a scenario given as data, model designed with `data-modeling` | VERIFIED | `feed_scenario.py`, `publish_scenario.py`; dry run. That the skill was used rests on 02-06-SUMMARY |
| 3 | SC3: a burst of 10 with duplicates keeps every copy on the event log, one vehicle per identity on the map, no extra trail point | VERIFIED | `feed-burst.spec.ts` asserts 6 and 4 records, one trail each, 4 and 3 points; stack run (record). The map has no vehicle marker layer, so "one vehicle" is one trail |
| 4 | SC4a: what concerns one service is tested inside it | VERIFIED | `hfp_feed_ingest/tests/test_service_integration.py`; `VehiclePositionConsumerIT.java`; `tests/` holds only `browser` |
| 5 | SC4b: each new test has been shown failing first | PASSED (override) | "First" waived (frontmatter). See "Shown failing" below |
| 6 | SC5: `tests/e2e`, gate mode, workflow and live mentions removed, each case rehomed | VERIFIED | Directory and workflow still absent; no mention of the path, mode or workflow in live code and docs; table in 02-11-SUMMARY. Two Info notes under Anti-Patterns |
| 7 | SC6: foreign bytes then a valid record, and the valid one arrives (G1) | VERIFIED | `record_afterForeignBytes_isStillPushed`; the IT XML, 0 failures |
| 8 | A real overlay carrying test mode fails the gate | VERIFIED | `gate.fish` step `no-test-mode-in-real-overlays`; both directions run initially; fast gate now |
| 9 | An idle ingest in test mode stays live; a stuck delivery still ends liveness | VERIFIED | `test_health.py` in the 254 |
| 10 | No topic and payload make the ingest raise; range bounds hold; seeds replay | VERIFIED | `test_ingest_properties.py`, `test_feed_payload.py` in the 254. The adapter-level case, a non-UTF-8 topic, is now held by `test_mqtt_feed.py` |
| 11 | Scenario contract: invalid refused, schema equals the model, times relative, repeats byte-identical | VERIFIED | 34 passed; schema diff empty (initial) |
| 12 | `run_stack_tests.fish` restores after failure and interrupt; command runs only in confirmed test mode | PRESENT_BEHAVIOR_UNVERIFIED | Code present and wired; hand runs only; nothing new since the initial verification |
| 13 | Lock refusal, health in test mode, enter and leave, port-forward lifetime | PRESENT_BEHAVIOR_UNVERIFIED | Same |
| 14 | Browser malformed and generated properties run in test mode; a plain run excludes `@emulator` | VERIFIED | Specs and `grepInvert`; stack run (record) |
| 15 | Ingest integration tests use real broker, Kafka and registry; the full gate runs them | VERIFIED | 5 passed now; `gate.fish` step `pytest-hfp-feed-ingest-integration` |
| 16 | The main workflow checks compatibility and builds and scans images; a breaking schema fails | VERIFIED | `gate.yml`, `check_schema_compat.fish`; breaking probe exit 1 (02-10 record). Never run on GitHub |
| 17 | Ingest `pipeline/` package with import contracts | VERIFIED | 2 contracts kept now |
| 18 | `console-server` pipes and filters, ArchUnit rule, history remembered and live published | VERIFIED | Code unchanged since the initial verification, where the XML showed 98 passed |
| 19 | Constitution, router and README describe the phase as built | VERIFIED | README sections; 02-15 records that the engineering rows were never approved row by row |
| 20 | Full gate, images mode and remote image scan pass | VERIFIED | Remote scan exit 0 now. Full gate and images mode: the 02-15 run (record), with only what the later fixes touched rerun |
| 21 | One stack run passes and the cluster is left on the live feed | VERIFIED | Stack run 5 passed, restore succeeded (record) |

**Score:** 19/21 truths verified, 1 of them by override (2 present, behavior-unverified)

Not scored: plan 02-01's truth that packages and images were approved before being added. It is a past conversation, recorded in 02-01-SUMMARY.

### The closed gap: remote image scan

| Check | Result |
|-------|--------|
| `.trivyignore.yaml` | Entries for CVE-2026-107494 and CVE-2026-124709 (`fluent-bit:5.2.1`) and CVE-2026-120194 (`strimzi` kafka and operator 1.3.1), each limited to the image reference with its digest, with a statement, expiring 2027-05-27 |
| Rescan | exit 0 |
| `.planning/WINDOWS.md` | Entry 4 `waived` with the decision as reason; `open_count: 0` |

The pass means the three findings are accepted, not fixed. Whether the flaws are reachable here was not checked.

### The non-UTF-8 topic fix (`5471238`)

`MqttFeed.handle_message` catches `UnicodeDecodeError`, logs `parse_failure` with reason `invalid_topic` and drops the message. I read paho 2.2.0: `_handle_publish` and `_handle_on_message` both guard their own decoding, so the callback was the place the error escaped. The test was checked in both directions (above). HSL's broker was not probed. The test calls the private `_client._handle_on_message`, so a paho upgrade can break it.

### Shown failing

The plan SUMMARYs record red runs for the test files of plans 01 to 14. Of the tests added after the review, four groups were flipped in memory in the initial verification (non-finite cases, package layout, two-seeds case, scenario bound cases), the history case was run red and green per `466454d`, and `test_mqtt_feed.py` was seen red here. Some single assertions were never seen red (02-07: burst point counts, the malformed spec's one-record assertion). "First" is not shown for the post-review tests; the override covers that.

### Artifacts, links, data flow

Quick regression: the key files of truths 1, 2, 3, 12 and 15 and of SC6 exist and are non-empty; `tests/e2e` and the old workflow are absent. The only service files changed since the initial verification are `mqtt_feed.py` and its new test, and `mqtt_feed.py` keeps its link to `Settings.broker_address()`. The initial artifact and link results stand: all verified and wired, with four plan paths moved by 02-14.

### Requirements Coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| EMU-01 | 06, 07 | SATISFIED | truths 2, 11. The publisher itself has no automated test; the browser specs drive it |
| EMU-02 | 01, 02, 05, 15, 16 | SATISFIED | truths 1, 8, 9 |
| VER-11 | 05, 07, 08 | SATISFIED | truths 3, 14 |
| VER-12 | 03, 04, 09, 12, 13, 14 | SATISFIED | truths 4, 7, 15, 18 |
| VER-13 | 10, 11, 15 | SATISFIED | truths 6, 16 |

All five are mapped to Phase 2 in `REQUIREMENTS.md`; no orphans.

### Phase-closing review gates (project `CLAUDE.md`)

| Gate | State |
|------|-------|
| `/review-tests` Full | Run; three FAIL findings addressed by `d3ae733` (no mutation rerun). **Not covered:** `test_package_layout.py` and `test_mqtt_feed.py`, both added afterwards |
| `/rushmore review` | Run; X-02 and EP-02 fixed. EP-01 now has an override in `ENGINEERING_PREFERENCES.md`, limited to `test_ingest_properties.py` (`374c978`). Closed |
| `/review-comments` | Run; verdicts applied in `838db1b` |
| Changes after the reviews | `21c5bab` and `5471238` had none of the three run on them, as far as the records show |

The three review reports exist only in the gitignored `build/` directory.

### Advisory (New Scope, Unevidenced)

None.

### Anti-Patterns Found

No debt marker in `mqtt_feed.py`, its test or `.trivyignore.yaml`.

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `services/mosquitto/Dockerfile:9-11` | Exact Alpine revision pins (WR-03, open) | Warning | The image build can break with no repository change |
| `scripts/cluster/cluster_state.fish:160-165` | A cluster left in test mode reports plain "healthy" (WR-04, open) | Warning | A live run can silently read the quiet test broker |
| WR-05 to WR-07 | Glossary words, kind literals; the mock registry part now has the EP-01 override | Warning | See `02-REVIEW.md` |
| `docs/architecture/hsl-event-platform-prototype.md:25,59` | Still describes a Testcontainers end-to-end test | Info | If it counts as a live document, mark it retired |
| `.planning/PROJECT.md:22` | Success metric names that test without saying it was retired | Info | Fix at phase transition |

Still open in `deferred-items.md`: `tests/browser` type check, Strimzi restarts, empty end-offset read, lost port-forward, empty `console-client` image scan, the building-tile case that can pass on basemap requests, and the failed GitHub workflows of 2026-11-30.

### Human Verification Required

1. **Manual map check** (plan 02-06). Not run; I found no record of it. Steps and expected result are in `human_verification`.
2. **Restore on failure and interrupt** (truth 12). Run it, or accept the 02-05 and 02-11 hand runs as an override.
3. **Lock, health, enter and leave, port-forward** (truth 13). Run it, or accept the 02-05 and 02-15 hand runs as an override.
4. **Two unreviewed test files.** Run `/review-tests` at Full depth over them, or accept.
5. **First CI run after a push.** Can only happen after the phase's commits are pushed.

Items 2 and 3 have not been accepted by any decision recorded so far, so they stay unverified.

---

## Closing evidence (2026-12-05, after this report)

The user chose to run items 2 to 4 above and to complete the phase.

- **Truth 12, observed.** `run_stack_tests.fish -- false` exited 1, and a run interrupted with INT to its process group ended its command with 130. After each, no Mosquitto Deployment was left and the ingest's `broker_selected` line named `mqtt.hsl.fi`.
- **Truth 13, observed.** In test mode the cluster wrapper reported healthy; a second `run_stack_tests.fish` and `up_cluster.fish` were refused by the lock; no listener on 18883 after `with_test_broker.fish -- true`; the live feed was back after `leave_test_mode.fish`.
- **Not clean on the way.** The first `enter_test_mode.fish` failed ("no warm-up report in 60 s", cluster 74 s to healthy) and restored the live feed. The session ended before the close, and some hours later the cluster was unhealthy (ingest in CrashLoopBackOff, node recently NotReady); `up_cluster.fish` recovered it. The cause was not investigated.
- **Two test files, `/review-tests` Full.** No FAIL. Rule 1 PARTIAL: `test_mqtt_feed.py` enters through a private paho method, and `test_package_layout.py` asserts file layout on purpose. Report: `build/02-review-tests-late.md`.
- **`21c5bab`** was read inline against the engineering preferences, with no BLOCKER or ERROR found. The three review skills were not run on it.
- **Defect found while preparing item 1.** console-server's Kafka consumer had died at 16:28Z on a DNS failure while the pod stayed Ready with an empty stream. The health wait did not notice, so the "healthy" results of the truth 13 run say nothing about the console receiving records. Cleared by a rollout restart; todo `2026-12-05-make-console-server-recover-when-its-kafka-consumer-dies.md`.
- **Item 1, evidence for the user's judgment.** After the restart, a publish in test mode drew one bus and one tram trail in central Helsinki and no live traffic (`build/uat-02/map-after-20000.png`); after `leave_test_mode.fish` the live vehicles were back (`build/uat-02/map-live.png`). The user has not judged them yet.
- **Item 1, passed.** The user approved the two screenshots on 2026-12-05 (`02-UAT.md`), and chose to fix the console consumer defect after the push.
- **Status.** Set to `passed`, 21 of 21, on the evidence of this section; the body above and its `behavior_unverified` frontmatter are the earlier report as written. The first CI run (item 5) follows the push.

---

_Verified: 2026-12-05T00:35:00Z_
_Verifier: Claude (gsd-verifier)_
