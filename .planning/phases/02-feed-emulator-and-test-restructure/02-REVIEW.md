---
phase: 02-feed-emulator-and-test-restructure
reviewed: 2026-12-04T18:55:00Z
depth: standard
files_reviewed: 116
files_reviewed_list:
  - .github/workflows/gate.yml
  - .gitignore
  - .trivyignore.yaml
  - contracts/scenario.schema.json
  - deploy/base/mosquitto/deployment.yaml
  - deploy/base/mosquitto/kustomization.yaml
  - deploy/base/mosquitto/mosquitto.conf
  - deploy/base/mosquitto/service.yaml
  - deploy/base/mosquitto/serviceaccount.yaml
  - deploy/overlays/test/kustomization.yaml
  - pyproject.toml
  - scripts/checks/check_image_digests.py
  - scripts/checks/check_schema_compat.fish
  - scripts/checks/check_test_mode.py
  - scripts/checks/gate.fish
  - scripts/checks/schema-compat.compose.yaml
  - scripts/checks/tests/test_check_image_digests.py
  - scripts/checks/tests/test_check_test_mode.py
  - scripts/cluster/build_images.fish
  - scripts/cluster/cluster_state.fish
  - scripts/cluster/enter_test_mode.fish
  - scripts/cluster/leave_test_mode.fish
  - scripts/cluster/run_stack_tests.fish
  - scripts/cluster/test_mode.fish
  - scripts/cluster/up_cluster.fish
  - scripts/cluster/with_test_broker.fish
  - scripts/feed/feed_scenario.py
  - scripts/feed/publish_scenario.py
  - scripts/feed/scenarios/burst-with-duplicates.json
  - scripts/feed/tests/test_feed_scenario.py
  - services/console-server/Dockerfile
  - services/console-server/build.gradle.kts
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/StageAgeObserver.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumer.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/package-info.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/package-info.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/RecentPositions.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/StreamEventName.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleBacklogEvent.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehiclePositionEvent.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcaster.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/package-info.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilter.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/web/VehicleStreamController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapters/web/package-info.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/PipelineConfig.java
  - services/console-server/src/main/java/dev/transitfeed/console/model/Origin.java
  - services/console-server/src/main/java/dev/transitfeed/console/model/PositionReport.java
  - services/console-server/src/main/java/dev/transitfeed/console/model/VehicleId.java
  - services/console-server/src/main/java/dev/transitfeed/console/model/package-info.java
  - services/console-server/src/main/java/dev/transitfeed/console/pipeline/Deliver.java
  - services/console-server/src/main/java/dev/transitfeed/console/pipeline/Pipeline.java
  - services/console-server/src/main/java/dev/transitfeed/console/pipeline/package-info.java
  - services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapper.java
  - services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/package-info.java
  - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/StageAgeObserverTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionDeserializationTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionDispatchTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamBacklogTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcasterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamLifecycleTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/web/ManagementEndpointsTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/web/StaticAssetCachingTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapters/web/VehicleStreamControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapperTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java
  - services/console-server/src/test/resources/application.properties
  - services/hfp-feed-ingest/conftest.py
  - services/hfp-feed-ingest/pyproject.toml
  - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/tests/test_event_log.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/health.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/models.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/accept.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/normalize.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/feed_payload.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/test_feed_payload.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/tests/test_topic.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/topic.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/pipeline.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/record.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/__init__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_accept.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_normalize.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_pipeline.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_record.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_tracer_one_report.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_settings.py
  - services/mosquitto/Dockerfile
  - settings.gradle.kts
  - tests/browser/event-log.ts
  - tests/browser/feed-burst.spec.ts
  - tests/browser/feed-malformed.spec.ts
  - tests/browser/feed-properties.spec.ts
  - tests/browser/map-trails.ts
  - tests/browser/package.json
  - tests/browser/playwright.config.ts
  - tests/browser/publish-scenario.ts
  - tests/browser/scenario-arbitrary.ts
findings:
  critical: 0
  warning: 7
  info: 8
  total: 15
  necessity: 0
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-12-04T18:55:00Z
**Depth:** standard
**Files Reviewed:** 116
**Status:** issues_found

## Summary

The review covers the phase diff `3de1b4d..HEAD`: the feed emulator, test mode, the pipes and
filters move in `console-server` and `hfp-feed-ingest`, the restructured tests, and the gate and
workflow changes. I found no Critical defect and no necessity finding. There are 7 Warnings and
8 Info items. The Warnings with a runtime or build effect are non-finite floats passing the payload
parser, a recovery instruction that can be refused, exact Alpine revision pins, and test mode being
reported as healthy without saying so.

What the verdict rests on:

- Read: the main sources, scripts, manifests and tests, in full or as diffs.
  `StageAgeObserverTest`, `VehicleStreamBacklogTest` and `VehicleStreamBroadcasterTest` change only
  their package line, and only that change was read.
- Run: small probes of the payload parser, the scenario parser and the suggested fix for WR-01.
- Not run: the gate, any test suite, the cluster, any image build. No mutation run.
- The `/review-tests` Full procedure and the `/review-comments` scan were **not** run. Their
  rubrics informed the reading only, so the phase gates that call them are still open.
- `/rushmore review` rules were applied by reading. Findings under X-01, X-04, EP-01, EP-08,
  EP-10, EP-12 and EP-13. No violation seen for X-02, X-05, EP-02, EP-09 and EP-11. Not judged:
  X-03, EP-03, EP-04, EP-06 (not checked case by case), EP-05 (no cache or removal change judged),
  EP-07 (no run, so no artifacts observed).

Known open items in `deferred-items.md` are not counted again: the non-UTF-8 MQTT topic, the
`tests/browser` type check, the building-tile case, the Strimzi restarts, the lost port-forward and
memory check, the empty end-offset read, the two image scan items, and the failed GitHub workflows
of 2026-11-30.

One accepted consequence is worth keeping in view: with `tests/e2e` removed, CI builds the images
but never starts them (Constitution Section 5 records this).

A docs-only commit (`8fd3131`, one todo file) landed during the review. It changes nothing in scope.

## Warnings

### WR-01: `NaN` and `Infinity` pass the payload parser into the event log

**File:** `services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/parsing/feed_payload.py:52-55`
**Issue:** `spd`, `lat` and `long` are plain `float | None`. Probed on the current parser:
`"lat":NaN`, `"spd":Infinity`, `"lat":1e999` and a 400-digit integer are all accepted, as `nan` or
`inf`. `1e999` is syntactically valid JSON. This is data from outside the process, and the record
and push contracts expect a number.
Downstream, by reading: `VehiclePositionMapper` only drops nulls, so a non-finite coordinate is
published. The client's backlog parser skips non-finite points (`vehicle-backlog.ts:68`), but the
live path casts the parsed JSON without a check (`create-vehicle-stream.ts:51`). I did not verify
what `console-server` writes on the wire for `NaN`, or what the map then does.
D-09 limited this phase's fix to integers and timestamps, and `deferred-items.md` does not list the
float case. The property test draws `st.floats()` and counts a "produced" non-finite value as a pass.
**Fix:** Refuse non-finite values at the boundary and pin it with parser cases. Probed: this setting
refuses `NaN` and `1e999` and keeps `60.1` and `null`.

```python
class FeedPayload(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True, allow_inf_nan=False)
```

If dropping the whole message for a bad `spd` is not wanted, map non-finite values to `None`
instead, or record the item in `deferred-items.md`.

### WR-02: The recovery command after a failed restore can be refused

**File:** `scripts/cluster/run_stack_tests.fish:87`
**Issue:** The message says
`run: fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/up_cluster.fish`.
`restore_real_overlay` ends in `wait_healthy` (`test_mode.fish:73`), so one way to reach this message
is an unhealthy cluster. `with_cluster.fish:50` runs the same `wait_healthy` and exits 1 without
running the command, so `up_cluster.fish` never starts. `CLAUDE.md` says to run it directly in that
state, and `enter_test_mode.fish` and `leave_test_mode.fish` print the direct form.
**Fix:**

```fish
echo "restoring the live feed failed; run: fish scripts/cluster/up_cluster.fish, then fish scripts/cluster/close_cluster.fish" >&2
```

### WR-03: Exact Alpine revision pins will break the broker image build

**File:** `services/mosquitto/Dockerfile:9-11`
**Issue:** `busybox=1.37.0-r32`, `libssl3=3.5.10-r0` and the other pins name one package revision.
Alpine's repository normally keeps only the newest revision of a package in a release branch, so
`apk add` fails once a newer one is published (general Alpine behaviour, not reproduced here).
`gate.fish --full` builds this image (`build-broker-image`), so the integration tests and the push
and pull request gate would fail with no change in the repository.
**Fix:** State the security floor instead of an exact revision:

```dockerfile
RUN apk add --no-cache --upgrade \
        'busybox>=1.37.0-r32' 'busybox-binsh>=1.37.0-r32' 'ssl_client>=1.37.0-r32' \
        'libcrypto3>=3.5.10-r0' 'libssl3>=3.5.10-r0' \
    && rm /sbin/apk
```

This trades byte-for-byte reproducibility for a build that keeps working. If exact pins are the
intent, record the expected failure and the bump procedure.

### WR-04: A cluster left in test mode is reported healthy without saying so

**File:** `scripts/cluster/cluster_state.fish:150-170`
**Issue:** `wait_healthy` publishes warm-up reports when the ingest is in test mode and then prints
the same `healthy after N s` line as for the live feed. The test scripts state that SIGHUP, SIGKILL
and a reboot leave test mode on. After that, `with_cluster.fish -- <command>` runs a live-feed spec
or a UAT session against a quiet test broker, with an empty map and no hint why.
**Fix:** Say which feed the health check proved, once, on the success path:

```fish
if ingest_in_test_mode
    echo "NOTE: the ingest reads the TEST broker, not HSL; leave with: fish scripts/cluster/leave_test_mode.fish"
end
```

### WR-05: New identifiers use words the glossary says to avoid (X-01)

**File:** `services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java:86,92-105`; `scripts/feed/feed_scenario.py:40,87-92`; `contracts/scenario.schema.json:172-200`; `tests/browser/scenario-arbitrary.ts:114`
**Issue:** `lagSeconds`, `leastLagSeconds` and `mostLagSeconds` name Ingest time minus Event time.
`CONTEXT.md:95` reserves `lag` for consumer lag, and this is X-01's own Bad example.
The new scenario contract names a message sent again `repeat` (`Repeat`, `repeats`, `removeRepeats`),
while `CONTEXT.md:117` lists `repeat` under "Avoid" for Duplicate.
**Fix:** Rename the test fields to `ingestAfterEventSeconds` (and the two bounds to match). For the
scenario format, rename to `duplicate` / `duplicate_of` now, while the publisher and the browser
tests are the only writers, or add a glossary entry or override that gives "Repeat" its own meaning
for the emulator.

### WR-06: Message kinds are string literals at each use site (X-04)

**File:** `tests/browser/publish-scenario.ts:19,26-27,62`; `tests/browser/feed-burst.spec.ts:27,31,33`; `tests/browser/feed-malformed.spec.ts:26`; `tests/browser/scenario-arbitrary.ts:130`
**Issue:** The scenario's `kind` is a closed set, and new code writes `"raw"`, `"repeat"` and
`"position_report"` as literals in four files. X-04 asks for one named `as const` object in
TypeScript. The type union still catches a typo, which limits the risk to rename cost.
**Fix:** Add `message-kind.ts` (X-05):

```ts
export const MESSAGE_KIND = { POSITION_REPORT: "position_report", REPEAT: "repeat", RAW: "raw" } as const;
```

Build repeats and raw messages with it, or with `createRepeat` and `createRawMessage` helpers beside
`createPositionReport`.

### WR-07: New property tests use a mock registry and a stub producer (EP-01)

**File:** `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py:19,108,197`
**Issue:** The new properties serialize against `mock://ingest-properties` and send into
`StubProducer`. EP-01 is "never mock", and the project's `## Overrides` relaxes only EP-07, EP-08
and EP-09. D-10 sends integration tests to real dependencies and allows many cases for pure logic,
and the module docstring states the choice, but neither is an override of EP-01.
**Fix:** Either record an EP-01 override with its scope (in-process properties of `ingest_message`,
with the registry and Kafka hop held by `test_service_integration.py`), or keep these properties at
the `send` callable and drop the registry mock.

## Info

### IN-01: The test-mode gate does not look inside a Secret

**File:** `scripts/checks/check_test_mode.py:42-48`
**Issue:** `TEST_ENVIRONMENT` is checked as a ConfigMap `data` key and as an `env` entry name. A
Secret with that key, consumed through `envFrom.secretRef`, passes the EMU-02 gate. I saw no
overlay that does this.
**Fix:** Apply the key check to `Secret` `data` and `stringData` as well, with one case in
`test_check_test_mode.py`.

### IN-02: Emulator traffic goes into the live event log

**File:** `scripts/feed/feed_scenario.py:48-53`, `tests/browser/publish-scenario.ts:37-39`
**Issue:** Test mode writes synthetic Vehicles into `hfp.vehicle-position.v1`, where they stay for
the topic's retention and reach the backlog and stage-age meters of the same cluster. The replan
design accepts that test events persist. Nothing I read tells a later consumer, such as a history
store, to exclude operator `9000`. The scenario model also accepts any four-digit operator id, so a
hand-written scenario can publish under a real Operator.
**Fix:** Record the reserved test Operator as a requirement for the history phase, and consider
restricting `operator_id` to it in the scenario model.

### IN-03: Layering checks miss what they do not name

**File:** `services/hfp-feed-ingest/pyproject.toml:62-72`; `services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:64-79`
**Issue:** "Only the entry point imports adapters" lists its source modules, so a new top-level
module is not held by it. The `model` rule forbids Spring and the outer packages but allows Kafka,
Avro, Confluent and Jackson imports.
**Fix:** Add a "new top-level module" trigger to the Constitution's "How to Maintain", and extend the
model rule with the library packages the pipeline rule already lists.

### IN-04: Two oracles are weaker than their case names

**File:** `tests/browser/feed-malformed.spec.ts:36-37`; `services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java:64-87`
**Issue:** The malformed spec counts one record under the Vehicle but does not show it is the valid
one. The pipeline property checks that nothing live is remembered, but not that nothing from history
is published (an example test covers that direction).
**Fix:** Read the recorded value's Event time or position in the spec. Add the matching `noneMatch`
on `pushed` in the property.

### IN-05: Related constants are flat, and shared values are copied (EP-10, EP-13)

**File:** `services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py:24-25`; `tests/browser/scenario-arbitrary.ts:13-27`; `scripts/feed/publish_scenario.py:33-35`; `scripts/cluster/with_test_broker.fish:25`
**Issue:** `TEST_BROKER_HOST`/`TEST_BROKER_PORT` and the `STEP_*`, `FIRST_*` and `*_REPORTS` sets are
tied only by their names. Port 18883 is written in both the publisher and the port-forward script.
`pydantic==2.14.4` is pinned in three places, and `Mode` is defined in both `feed_scenario.py` and
the ingest's `models.py`; I saw no check that keeps either set of copies in agreement. The Kafka and
registry image digests are also repeated in the new compose file and in both integration suites.
**Fix:** Group each concept into one object or enum, and add a small check for the copies that must
agree (pins, `Mode`, image digests).

### IN-06: Suppression reasons are not on the suppressed line (EP-08)

**File:** `services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java:66-67`; `services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/RecentPositionsPropertyTest.java:73-74`; `services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerTest.java:84-85`
**Issue:** Each `@SuppressWarnings` has its reason on the line above. The EP-08 override asks for the
reason on the line itself.
**Fix:** Move each reason to a trailing comment on the annotation.

### IN-07: A test name and a docstring are stale

**File:** `services/hfp-feed-ingest/src/hfp_feed_ingest/pipeline/tests/test_accept.py:24`; `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/mqtt_feed.py:6`
**Issue:** `..._unsupported_until_phase_two` is still asserted in phase 2. The docstring says a hung
loop fails the liveness probe, which is no longer true in test mode.
**Fix:** Rename to `..._are_unsupported`, and add "outside test mode" to the docstring.

### IN-08: `cluster_state.fish` now holds test-mode behaviour (EP-12)

**File:** `scripts/cluster/cluster_state.fish:49,127,135`
**Issue:** The file that opens and closes the cluster also runs the test-mode lock, publishes the
test warm-up and reads the ingest's mode, while `test_mode.fish` exists beside it. The pending
script cleanup todo is a natural place for this.
**Fix:** Move the three functions to `test_mode.fish`, or to a file that it and `cluster_state.fish`
both source.

---

_Reviewed: 2026-12-04T18:55:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
