---
created: 2026-12-09T00:00:00.000Z
title: Act on the whole-project rushmore review
area: quality
resolves_phase: 4.2
severity: major
files:
  - services/console-server/Dockerfile
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StopEventMapper.java
  - scripts/checks/gate.fish
  - scripts/server/harden.sh
  - trivy.yaml
  - docs/engineering-practices/CONSTITUTION.md
---

## Problem

A `rushmore review` of the whole project at 8d55aa9 found rule and architecture violations. No gate,
linter or test was run for it, and its findings are not verified beyond the seven the reviewer says it
spot-checked.

Start with these:

- `services/console-server/Dockerfile:13`: the runtime image ships `apt` (image not inspected).
- `StopEventMapper.java:22`: copies the 5 s limit from `project.toml`.
- `scripts/checks/gate.fish:154-168`: passes on an empty render.
- `trivy.yaml:30-31`: claims `gate.fish` prints a count it does not.
- `fetch-basemap-style.ts:20`: bare `catch`.
- `CONSTITUTION.md`: stale cluster commands, overlay folders and test tags (`rushmore update`).
- `scripts/server/harden.sh:38-41` (from an earlier run of the same day, not repeated in the report below):
  the firewall rollback leaves the new rules file in place, so a reboot reapplies it.

The name findings in the report below are incomplete. "Naming ledger findings" at the end of this file
replaces them. That ledger judged 900 of 7387 name rows (folders, files, types and a few functions), and it
still passes `scripts/feed/feed_scenario.py`, which does not follow the `<verb>_<noun>.py` script row.

## Solution

Verify each finding before fixing it. The full report follows.

## Report
[REPORT] The review of transit-feed-platform at 8d55aa9 found violations in all four areas, and the largest single problem is that the Constitution still describes a local cluster layout the code no longer has.

No gate, linter or test was run, so every item below is "mechanical check not seen". The repository is unchanged. I spot-checked these myself: the copied 5 s limit, the console-server base image against the Section 4 text, the missing browser test tags, the `cluster.fish` subcommands, the overlay folders, the `RegisteredSchema` importers and the bare `catch`. Everything else rests on the four Sonnet readers.

`S1` to `S6` are Constitution sections. EP rules carry no severity of their own, so any ERROR or WARNING on EP and preset findings is the reviewer's ranking. `?` marks an uncertain finding.

Path prefixes:
- `CS/` = `services/console-server/`, `M/` = `CS/src/main/java/dev/transitfeed/console/`, `T/` = `CS/src/test/java/dev/transitfeed/console/`
- `S/` = `services/console-client/src/`, `P/` = `S/pages/live-vehicles/`, `B/` = `tests/browser/`
- `HI/` = `services/hfp-feed-ingest/src/hfp_feed_ingest/`, `RP/` = `services/refinement-processor/src/refinement_processor/`
- `SC/` = `scripts/`

### Architecture and Constitution

**Constitution out of step with the code** (probably the text is stale; `rushmore update`)
- S6 | `SC/cluster/cluster.fish:18-27` | accepts `deploy|run|open|close`, while S6 records `up|run|open|close|down`; `test_mode.fish` and `test_mode/`, named in S2 and S6, do not exist.
- S1 Kustomize row, S6 | `deploy/overlays/nonprod/`, `deploy/overlays/services/` | the rows say `local/` and `test`, and `services` is not an environment name.
- S1 browser test rows | all nine specs in `B/` | no title carries `@live` or `@emulator`.
- S1 folder list | `SC/server/` is not a listed group; the listed `SC/spikes/` does not exist.
- S1 test-broker seam | `SC/cluster/lifecycle/state.fish:22,59-63` | builds its own HFP topic and payload; the stated exception names a file that no longer exists.
- S1 metrics seam | `deploy/base/prometheus/prometheus.yml:47` | also keeps `ignored_mode_total`.
- S1 preset names | S1 and `services/hfp-feed-ingest/README.md:112,146` cite `web-backend-*.md`, merged into `hexagonal/` on 2026-12-07.

**console-server**
- S4 least privilege, ERROR | `CS/Dockerfile:13` | the final stage is a Jammy JRE image, which ships `apt`; the recorded exception covers only the two Python services. The image itself was not inspected.
- S1 project numbers, EP-10 | `M/adapter/in/kafka/StopEventMapper.java:22` | copies `project.toml:38` (5 s) instead of reading it.
- hexagonal/README § Side names | `M/adapter/{in,out}/`, `M/application/port/{in,out}/` | the preset asks for `inbound`/`outbound`; S1 still records `in`/`out`.
- hexagonal/README § Roles ? | `M/adapter/out/stream/VehicleStreamBroadcaster.java:118-121,130-133,139-141,152-154` | the outbound adapter sequences use-case steps (S1's SSE row may allow it).
- S1 logs ? | `CS/src/main/resources/application.yml` | no structured-log setting found.
- S1 HTTP routes ? | `M/adapter/in/web/ServerTimeController.java:21` | singular `/server-time`.
- S3 comments | `StopEventMapper.java:13`, `HandlePositionReportService.java:9`, `HandleStopEventService.java:9`, `BacklogVehicleRecord.java:6` restate the code; `CS/build.gradle.kts:60-61` is stale.

**Python services**
- hexagonal/README § Domain, ERROR | `RP/domain/registered_schema.py:7` | registry id and schema text in `domain/`, used by adapters; belongs with them.
- hexagonal/python § Enforcement | `services/hfp-feed-ingest/pyproject.toml:99` | the import contract omits `prometheus_client`.
- S1 departures | `services/refinement-processor/README.md:15-34` | does not state `health.py` and `log.py` outside the layers, the `StatefulProcessor` in `domain/`, or the missing `parsing` package.
- hexagonal/README § Domain ? | `RP/domain/vehicle_cleaning_processor.py:68` | a Spark stateful operator in `domain/`.
- hexagonal/README § Which side ? | `HI/application/ports/inbound.py:6` | `Clock` is a lookup, so outbound.

**console-client**
- S1 React hook | `P/model/use-staleness.ts:22` | a hook in `model`, not `api`.
- S3 catch rule | `P/api/fetch-basemap-style.ts:20` | bare `catch`; `fetch-server-time.ts:23-28` is the good shape.
- S1 layering ? | `S/entities/vehicle/api/use-vehicle-stream.ts:77,84`, `fetch-basemap-style.ts:18` | casts outside data without parsing it.

**Scripts and tooling**
- S1 Check script | `SC/checks/check_schema_compat.fish`, `check_schema_regen.fish` have no tests; `check_schema_regen.fish:28-41` has no exit 2 for "nothing checked".
- S1 tool pins ? | `fish` (`.github/workflows/gate.yml:63`, `supply-chain.yml:23`) and `jq` (`SC/checks/check_browser_report.fish:28`) are not in `mise.toml`.

### Names
- S1 role words | `M/adapter/out/stream/records/StreamItem.java:7`, `M/application/SweepWindow.java:9` | no listed role word.
- S1 `Buffer`, EP-12 | `M/application/VehicleTrailBuffer.java:10-18` | a field holder; its behaviour is in `RecentPositionsBuffer.java:43-58`.
- S1 role words ? | `T/testsupport/PushContract.java:15`, `SamplePositions.java:9`, `SseTestClient.java:19,27`, `VehiclePositionConsumerIT.java:330`, `VehiclePositionConsumerTest.java:148`, `RecentPositionsBufferPropertyTest.java:83`, `ServerTimeControllerTest.java:28`.
- PATH-NAMES ? | `T/testsupport/` is named for a kind of code; `VehiclePositionConsumer.java:47` and `PositionIntakeConfig.java:15` also handle stop events.
- S1 Java test row ? | `ManagementEndpointsTest`, `StaticAssetCachingTest`, `VehiclePositionDeserializationTest`, `VehiclePositionDispatchTest`, `VehicleStreamBacklogTest`, `VehicleStreamLifecycleTest` are named for an aspect.
- S1 Python test file | `HI/application/tests/test_tracer_one_report.py` matches no module; `RP/tests/test_drop_metrics.py`, `HI/application/tests/test_record.py:27-36` and `test_tracer_one_report.py:69-80` sit outside their module's package. ? `SC/checks/tests/test_clean_schema_fields.py`.
- S1 private helper | `RP/adapters/outbound/schema_registry.py:9` `latest_schema` lacks the underscore.
- S1 role words ? | `HI/adapters/outbound/event_log.py:47` `Producing`.
- S1 TypeScript verbs | `readServerTimeMs` (`fetch-server-time.ts:7`), `readClockAtMount` (`use-staleness.ts:11`), `anchorPlayhead` (`P/api/use-frame-loop.ts:35`), `sortAscending` (`P/lib/frame-stats.ts:46`), `supportsWebgl2` (`P/lib/supports-webgl2.ts:6`), `getDistanceMetres` (`S/entities/vehicle/model/halt-state.ts:34`, should be `calculate`). ? `selectBestSample` (`P/lib/clock-offset.ts:20`); ? file names `staleness.ts`, `trail-colour.ts`.

### Project rules (X)
- X-01 | `S/entities/vehicle/api/use-vehicle-stream.ts:46,66,90,93,97`, `model/vehicle-store.ts:31,52,83,98,113,127`, `model/vehicle-selectors.ts:12`, `S/entities/vehicle/index.ts:4`, `P/lib/frame-stats.ts:24,87-88`, `P/api/use-frame-loop.ts:58,98-101` | browser receipt time called "arrival"; use `receivedAtMs` or similar.
- X-01 | `M/domain/enums/StopEventTypeEnum.java:8-9`, `T/application/HaltedVehiclesBufferTest.java:165,169` | `ARS`, `DEP` as identifiers.
- X-01 | `T/application/RecentPositionsBufferPropertyTest.java:83,89,93,102`; `SC/feed/measure_broker_lag.py` (name, `:29`), `analyse_report_capture.py:76-77,125,130-131`, `measure_ingest_threads.py:116,133,167` | bare `lag` and `age`.
- X-01 | wire names as identifiers: `HI/application/parsing/feed_payload.py:50,54-58,62-64,66,72-74,80`; `HI/tests/test_ingest_properties.py:93,117,200,220,232,245`; `HI/application/tests/test_accept.py:26,91`, `test_tracer_one_report.py:76`; `HI/application/parsing/tests/test_feed_payload.py:82,115,207,254`; `HI/tests/test_service_integration.py:173`.
- X-01 ? | `HI/domain/event_type.py:7-10`, `feed_payload.py:86,98`, `VehiclePositionConsumer.java:276` (`poison`), `B/feed-latency.spec.ts:26` (`LATENESS`), `SC/feed/feed_scenario.py:42,110-115` (`Repeat`), `project.toml:81` (`delay_seconds`).
- X-03, fix now, two acts or interleaved assertions:
  - `T/application/HaltedVehiclesBufferTest.java:105-107`, `T/adapter/out/stream/VehicleStreamBroadcasterTest.java:101-110`, `T/adapter/in/kafka/VehiclePositionConsumerTest.java:135-140`, `T/ArchitectureTest.java:200-201`
  - `use-vehicle-stream.test.ts:206-210,272-280,376-380`, `frame-stats.test.ts:21-23,54-61`, `B/accessibility.spec.ts:94-99`, `B/feed-quiet.spec.ts:51-56`
  - `test_feed_payload.py:176,189`, `test_tracer_one_report.py:75,83`, `HI/tests/test_health.py:208`
- X-03, fix now, phases not set apart:
  - `ArchitectureTest.java` cases at `37,50,66,89,102,115,128,141,152,164,174,183`; `VehicleStreamBroadcasterTest.java:62-75,198-204`
  - `use-vehicle-stream.test.ts:321-328`, `vehicle-backlog.test.ts:143,202`, `vehicle-store.test.ts:46,79-80,90-91,416`, `frame-stats.test.ts:29,33,50`
  - `P/lib/`: `format-metrics.test.ts:15,21,25`, `remove-style-layers.test.ts:27`, `trail-colour.test.ts:13,19`, `debug-flag.test.ts:7,13`, `latency-window.test.ts:159,163`, `trail-playhead.test.ts:22`
  - `B/cluster-smoke.spec.ts:245-250,258-268,284-303`
  - `HI/tests/test_health.py:52,59,67,124,131,142,152,165`, `RP/tests/test_health.py:55,76,85,115`, `RP/tests/test_drop_metrics.py:79`
- X-03 ?, act fused into the assertion:
  - `StopEventMapperTest.java:22,40`, `VehiclePositionMapperTest.java:43,48`
  - `test_ingest_metrics.py:26,38`; `test_feed_payload.py:67,77,82,86,93,97,102,107,115,119,124,136,140,158,181,185,196,285`
  - `test_topic.py:45,74,79,86,95,120,127,134,139,143,160,170`; `test_accept.py:49,64,82,86,91,109,115,120`
  - `test_normalize.py:40,45,49,53,58,64,68,72,90,94,105,120`; `test_record.py:27,31,35`
  - `HI/tests/test_health.py:36,76,198,218,222`; `RP/tests/`: `test_drop_metrics.py:54`, `test_drop_metrics_integration.py:65`, `test_health.py:39,72,122,132,145,149`, `test_settings.py:71`
  - Also ?: `VehicleStreamControllerTest.java:37-41`, `VehicleStreamBacklogTest.java:134-154`, `test_event_log.py:178`
- X-04, fix now | `StopEventMapper.java:30,33,36`; `M/adapter/in/kafka/StageAgeMetrics.java:28-31`; `feed_payload.py:51` with `HI/application/normalize.py:85-89`; `SC/cluster/deploy/manage_schema_registry.py:281,295`; `SC/feed/load_recorded_hfp.py:266,293,301`; `SC/checks/check_workload_spec.py:47,91,96,108,114,123`; `check_event_log_registry.py:227,232` | closed sets as string literals.
- X-04 ? | Mode held as `String` (`PositionReportRecord.java:12`, `StopEventRecord.java:11`, `HaltChangeRecord.java:13`, `VehicleTrailRecord.java:11`, `VehicleTrailBuffer.java:12`); `check_test_mode.py:46`; `RP/tests/conftest.py:352`; `HI/tests/test_service_integration.py:378`.
- X-05 | `SC/feed/feed_scenario.py:25,33,38,45` | four enums in one module; also `StageAgeMetrics.java:28-31`. ? `HI/domain/event_type.py:6,13`, `mode.py:6,14`, `parse_failure.py:7`, `event_log.py:27,32`.

### Preset rules (EP)
- EP-01 (blocker per its detail file) | hand-written doubles:
  - Java: `VehiclePositionConsumerTest.java:148-161`, `VehiclePositionDispatchTest.java:119-126`, `VehiclePositionConsumerIT.java:236-241`, `HandlePositionReportServiceTest.java:20,52`, `HandleStopEventServiceTest.java:18`, `VehiclePositionDeserializationTest.java:23` (`mock://`, outside the override)
  - TypeScript: `use-vehicle-stream.test.ts:21-43,72,159,172,189`, `fetch-server-time.test.ts:8,18,41,49`, `supports-webgl2.test.ts:10`
  - Python: `test_event_log.py:32-72,89-105,120,318`, `test_mqtt_feed.py:29`, `test_health_server.py:15-26,37`, `RP/tests/test_drop_metrics.py:28-32,108,116,127`
  - ?: `ConsoleServerApplicationTest.java:14-17`, `ServerTimeControllerTest.java:30-34`, `HI/tests/test_health.py:15`, `RP/tests/test_health.py:18`, `HI/tests/hsl_example.py:15`, `test_ingest_message.py:23-45`, `SC/checks/tests/test_check_browser_report.py:35-105`
- EP-03 | `SC/checks/gate.fish:154-168` passes on an empty render; ? `:115` hides skipped schemas.
- EP-04 | `trivy.yaml:30-31` claims the images step prints the unfixed count; `gate.fish` does not.
- EP-04 ? | untested tool-behaviour claims: `gate.fish:103-104`; `deploy/overlays/nonprod/2-platform/kustomization.yaml:14-15`, `3-services/kustomization.yaml:32-34`; `deploy/base/strimzi-operator/kustomization.yaml:8`; `SC/cluster/lifecycle/tunnel.fish:6-8`; `services/hfp-feed-ingest/conftest.py:3-4,14-17`; `mqtt_feed.py:3-6`; `test_mqtt_feed.py:3-4`; `HI/tests/conftest.py:64-67`; `RP/tests/conftest.py:77-80`; `pyproject.toml:43` (ingest) and `:44` (processor).
- EP-08 | reason not on the excusing line: `VehiclePositionConsumer.java:321`, `CS/build.gradle.kts:93`, `VehiclePositionConsumerTest.java:94,106`, `HaltedVehiclesBufferTest.java:152`, `RecentPositionsBufferPropertyTest.java:71`, `HandlePositionReportServiceTest.java:46`, `P/ui/attribution.tsx:13`, `SC/checks/tests/conftest.py:21`, `test_check_browser_report.py:17`.
- EP-10, tunables beside their users:
  - Java: `VehiclePositionConsumer.java:51-55`, `StageAgeSeries.java:14-32`, `VehicleStreamController.java:15`, `VehicleStreamBroadcaster.java:170`; `WAIT` repeated in five tests (`VehiclePositionDispatchTest:32`, `VehicleStreamBacklogTest:43`, `VehicleStreamBroadcasterTest:47`, `VehicleStreamControllerTest:27`, `VehicleStreamLifecycleTest:22`)
  - Client: `use-vehicle-stream.ts:12-13`, `use-staleness.ts:9`, `use-frame-loop.ts:24`, `fetch-server-time.ts:16`, `latency-window.ts:5`, `frame-stats.ts:3-4`, `trail-playhead.ts:12,14`, `trail-control.tsx:3-4`
  - Browser suite, redefined: `STREAM_PATH` and `FIRST_LOAD_TIMEOUT_MS` (`map-trails.ts:3-4`, `cluster-smoke.spec.ts:22-23`, `debug-readout.spec.ts:9-10`), `ATTRIBUTION`, `STALE_TEXT`, `QUIET_TIMEOUT_MS`, `FRESH_TIMEOUT_MS`, `STEP_DEGREES` (across `accessibility`, `cluster-smoke`, `feed-quiet`, `feed-latency` specs)
  - Python: `MAGIC_BYTE` and `_header` in both `confluent_avro.py` (`inbound:14`, `outbound:17`), `RP/__main__.py:27`, `HI/application/parsing/topic.py:31`, `REASONS` (`test_drop_metrics.py:25`, `test_drop_metrics_integration.py:30`)
  - Scripts: `analyse_report_capture.py:37,43` copies `project.toml` values; phases `{1,3,4}` (`manage_schema_registry.py:45`, `check_event_log_registry.py:27`); image list (`check_image_digests.py:28-30`, `build_images.fish:22`); port 18473 (`state.fish:16`, `tunnel.fish:15`, `measure_ingest_threads.py:107`); port 18883 (`run.fish:19`, `publish_scenario.py:34`); `hsl-platform` (`run.fish:78,100`, `deploy.fish:50,81`, `state.fish:61`)
- EP-11 ? | `RP/tests/test_cleaning_integration.py:21,76,92,111` re-checks branches the pure tests cover.
- EP-12 | `B/map-trails.ts:73` (page loading in a trail reader), `RP/adapters/outbound/drop_metrics.py:23-50` (counters and health), `SC/cluster/lifecycle/state.fish`, `SC/cluster/deploy/stages.fish:12-54`. ? `use-frame-loop.ts:39-133`, `check_workload_spec.py`, `load_recorded_hfp.py`.
- EP-13, related constants not grouped: `VehiclePositionConsumer.java:51-55`, `StageAgeMetrics.java:28-31`; `frame-stats.ts:3-4`, `trail-playhead.ts:12,14`, `trail-control.tsx:3-4`, `cluster-smoke.spec.ts:82-83,145,152-158`, `scenario-arbitrary.ts:13-27`; `HI/settings.py:28-29`, `RP/settings.py:21-25`, `clean_live_positions.py:18-19`; `feed_scenario.py:18-19`, `publish_scenario.py:35-36`, `manage_schema_registry.py:46-47`, `analyse_report_capture.py:37-43`. ? `HI/settings.py:24-25`, `RP/settings.py:30-31`, `vehicle_cleaning_processor.py:34-36`, `RP/tests/conftest.py:45-46`.
- EP-15 | raised timeouts with no measured duration: `cluster-smoke.spec.ts:254,272,307,338,386`, `debug-readout.spec.ts:36`, `feed-burst.spec.ts:19`, `feed-malformed.spec.ts:19`, `feed-properties.spec.ts:71,99,114`. (2026-12-10: plan 04-38 deleted `feed-malformed.spec.ts` and removed the raised limits of the burst and property specs.)

### Coverage
- **Clean:** X-02, EP-09. No finding for EP-05 (judged only in console-server and client) or EP-07 (cleanup of Playwright output and `tmp_path` retention not verified).
- **Not judged:** EP-02 and EP-06 need a change, not a path list. EP-14 had no measured run times.
- **Architecture judged against:** Constitution S1 to S6, `hexagonal/` (README, `java.md`, `python.md`), `general-python.md` where deferred, and `feature-sliced-design/typescript.md`. S1 names that last method but not the file. No FSD or Java layer-direction breach was found by reading.
- **Names compared:**

| Kind | Count |
|---|---|
| Folders | 140 |
| Files | 436 |
| Types | 234 |

Function names were checked where a role row gives a form: console-server test cases (149 test annotations) and its ports and services, 79 client functions, 495 Python and 297 script inventory records. These counts are on different bases and I did not total them. Failures are the ones under Names and X-01. Fish, YAML, TOML, Kotlin, XML, CSS, HTML and Dockerfiles have no name rules and were read by hand.

- **Skipped:** lockfiles (including `CS/gradle.lockfile`), generated Java and `.d.ts`, the vendored Strimzi YAML, `gradlew`, `gradlew.bat`, the wrapper jar, and `B/map-origin/` `.pbf`, `sprite.png` and `sprite.json`. `README.md`, `CLAUDE.md` and `CONTEXT.md` were treated as docs. No other file was left unread.

### Commands used for names and paths
```
git -C /home/andre/dev/transit-feed-platform ls-files ':!docs' ':!.planning' > /tmp/rm-files.txt
code-inventory files /home/andre/dev/transit-feed-platform > files.txt    # exit 0
code-inventory names /home/andre/dev/transit-feed-platform > names.txt    # exit 0
python3 -I split.py    # drop skipped files; split paths and records into four parts
```

### How the work was divided
Four `general-purpose` subagents ran on `sonnet`, each with one shared brief.

| Part | Scope | Listed files |
|---|---|---|
| A | console-server, Gradle root files | 93 |
| B | console-client, `tests/` | 116 |
| C | both Python services, mosquitto, schemas, contracts | 111 |
| D | scripts, deploy, CI, hooks, root config | 117 |

I merged the reports, made the spot checks above, and removed my scratch files from `/tmp` with `trash-put`.


## Naming ledger findings (2026-12-09, run 2)

One Sonnet graded 900 rows and a second Sonnet re-read 121 of them blind; where they differ, the second stands.

- `deploy/overlays/services` folder `services`: 'services' names a deploy stage and not an environment; the folder holds the services overlay that nonprod builds on.
- `scripts/checks/check_event_log_registry.py:32` function `name_of`: name_of starts with a noun and returns a document's metadata name.
- `scripts/checks/check_event_log_registry.py:37` function `dict_of`: dict_of starts with a noun and coerces a value to a dict.
- `scripts/checks/check_event_log_registry.py:41` function `phases_text`: phases_text starts with a noun and formats the checked phases.
- `scripts/checks/check_event_log_registry.py:45` function `recorded_retention_ms`: recorded_retention_ms starts with a participle and reads an entry's retention.
- `scripts/checks/check_event_log_registry.py:146` function `partitioner_literals`: partitioner_literals starts with a noun and extracts partitioner strings from source.
- `scripts/checks/check_event_log_registry.py:207` function `main`: 'main' is not a verb of the set; Python does not require the name, and habit is no exemption.
- `scripts/checks/check_image_digests.py:47` function `fail`: 'fail' is not in the verb set; the method appends a violation.
- `scripts/checks/check_image_digests.py:56` function `unverifiable`: unverifiable is an adjective; the method records a reference that cannot be verified.
- `scripts/checks/check_image_digests.py:61` function `first_party_name`: first_party_name starts with an adjective and extracts an untagged image name.
- `scripts/checks/check_image_digests.py:97` function `scalar_text`: scalar_text starts with a noun and returns a YAML node's string.
- `scripts/checks/check_image_digests.py:103` function `mapping_fields`: mapping_fields starts with a noun and returns a YAML mapping's fields.
- `scripts/checks/check_image_digests.py:109` function `skaffold_artifacts`: skaffold_artifacts starts with a noun and returns the build artifacts.
- `scripts/checks/check_image_digests.py:136` function `walk_yaml`: 'walk' is not in the verb set; the function recurses through YAML and scans containers.
- `scripts/checks/check_image_digests.py:176` function `docker_container_calls`: docker_container_calls starts with a noun and yields DockerContainer calls.
- `scripts/checks/check_image_digests.py:201` function `scanner_for`: scanner_for starts with a noun and picks the scanner for a path.
- `scripts/checks/check_image_digests.py:217` function `main`: 'main' is not a verb of the set; Python does not require the name, and habit is no exemption.
- `scripts/checks/check_python_pins.py:51` function `fail`: 'fail' is not in the verb set; the method appends a violation.
- `scripts/checks/check_python_pins.py:54` function `floor`: floor is a noun; the method reads and caches the Python floor.
- `scripts/checks/check_python_pins.py:78` function `read_floor`: 'read' is not in the verb set; the function parses the floor from the root pyproject.toml.
- `scripts/checks/check_python_pins.py:110` function `string_entries`: string_entries starts with a noun and extracts the strings of a list.
- `scripts/checks/check_python_pins.py:115` function `pyproject_dependencies`: pyproject_dependencies starts with a noun and extracts declared dependencies.
- `scripts/checks/check_python_pins.py:149` function `comment_lines_only`: comment_lines_only starts with a noun and blanks non-comment lines.
- `scripts/checks/check_python_pins.py:188` function `main`: 'main' is not a verb of the set; Python does not require the name, and habit is no exemption.
- `scripts/checks/check_test_mode.py:27` function `mappings`: mappings is a noun; the function yields every mapping of a document.
- `scripts/checks/check_test_mode.py:38` function `repository_name`: repository_name starts with a noun and extracts an image's repository name.
- `scripts/checks/check_test_mode.py:42` function `reasons`: reasons is a noun; the function yields why a document carries test mode.
- `scripts/checks/check_test_mode.py:57` function `main`: 'main' is not a verb of the set; Python does not require the name, and habit is no exemption.
- `scripts/checks/check_workload_spec.py:46` function `pod_spec`: pod_spec is a noun phrase; the function extracts the pod spec.
- `scripts/checks/check_workload_spec.py:52` function `containers_of`: containers_of starts with a noun and returns a pod's container entries.
- `scripts/checks/check_workload_spec.py:121` function `flatten`: 'flatten' is not in the verb set; the function yields documents with List items unpacked.
- `scripts/checks/check_workload_spec.py:129` function `main`: 'main' is not a verb of the set; Python does not require the name, and habit is no exemption.
- `scripts/feed/feed_scenario.py:51` class `_Strict`: '_Strict' is an adjective, and the thing is the base model with strict settings.
- `scripts/feed/measure_broker_lag.py` file `measure_broker_lag.py`: The script measures wall clock minus Event time per message, which is an age at a stage and not consumer lag.
- `services/console-client/src/entities/vehicle/model/vehicle-selectors.ts` file `vehicle-selectors.ts`: The name is a plural of the code's kind ('selectors') for several reads of the vehicle store.
- `services/console-client/src/pages/live-vehicles/lib/supports-webgl2.ts` file `supports-webgl2.ts`: The file is named for supportsWebgl2, and 'supports' is not a recorded verb.
- `services/console-server/src/main/java/dev/transitfeed/console/adapter/out/stream/records/StreamItem.java:7` interface `StreamItem`: StreamItem ends in no role word; it is the closed set of things a subscriber sends.
- `services/console-server/src/main/java/dev/transitfeed/console/application/SweepWindow.java` file `SweepWindow.java`: SweepWindow carries no role word for a package-private class that decides when a buffer sweeps.
- `services/console-server/src/main/java/dev/transitfeed/console/application/SweepWindow.java:9` class `SweepWindow`: SweepWindow ends in no role word; it decides when a sweep is due and returns the cutoff.
- `services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java` file `VehicleTrailBuffer.java`: The file's class holds one Vehicle's points but neither bounds them nor hands out copies; RecentPositionsBuffer does both.
- `services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java:10` class `VehicleTrailBuffer`: The class holds one Vehicle's points but neither bounds them nor hands out copies; RecentPositionsBuffer does both.
- `services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java` file `SwitchDefaultFixture.java`: SwitchDefaultFixture carries no role word for a package-private rule fixture.
- `services/console-server/src/ruleFixtures/java/SwitchDefaultFixture.java:4` class `SwitchDefaultFixture`: SwitchDefaultFixture ends in no role word; it is the negative case for the closed-set rule.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumerIT.java:330` record `EventLog`: EventLog is a private record holding the Kafka and registry containers.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumerTest.java:148` class `FailingObserver`: FailingObserver ends in no role word; it is a StageAgeMetrics subclass that always fails.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/in/web/ServerTimeControllerTest.java:28` class `StoppedClock`: StoppedClock ends in no role word; it is a test configuration that provides a fixed Clock.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java:167` class `WithABudgetSmallerThanTheBacklog`: A nested test group named for its setup ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java:190` class `WithABudgetOfOneBacklogAndAHalf`: A nested test group named for its setup ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java:223` class `WithABudgetEqualToTheBacklog`: A nested test group named for its setup ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java:246` class `WithNothingPublished`: A nested test group named for its setup ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBacklogTest.java:290` class `OfHaltsAndIngestTimes`: A nested test group named for its topic ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcasterTest.java:168` class `EmitterLifetime`: A nested test group named for its topic ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcasterTest.java:192` class `EmitterCap`: A nested test group named for its topic ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcasterTest.java:224` class `SendWatchdog`: A nested test group named for its topic ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamBroadcasterTest.java:261` class `Halts`: Halts is a group of tests about halts, not the glossary noun used as its own name, and ends in no role word.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamLifecycleTest.java` file `VehicleStreamLifecycleTest.java`: No unit is called VehicleStreamLifecycle; the tests drive VehicleStreamBroadcaster's never-attached and shutdown cases.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamLifecycleTest.java:20` class `VehicleStreamLifecycleTest`: No unit is called VehicleStreamLifecycle; the tests drive VehicleStreamBroadcaster's never-attached and shutdown cases.
- `services/console-server/src/test/java/dev/transitfeed/console/adapter/out/stream/VehicleStreamLifecycleTest.java:46` class `Shutdown`: A nested test group named for its topic ends in no role word, and being a test is no exemption.
- `services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java:83` record `Step`: Step is a private record describing one generated report relative to the previous one.
- `services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java:15` class `PushContract`: PushContract ends in no role word; it validates sent messages against the contract schemas.
- `services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java:9` class `SamplePositions`: SamplePositions ends in no role word; it builds sample position reports.
- `services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java:19` class `SseTestClient`: SseTestClient ends in no role word; it reads the SSE stream in tests.
- `services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java:27` record `Frame`: Frame is a record of one SSE frame.
- `services/hfp-feed-ingest/src/hfp_feed_ingest/application/accept.py:24` class `AcceptedStop`: 'AcceptedStop' claims a Stop (a place) was accepted, and it is an accepted Arrival, Departure or radius-entry report.
- `services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_ingest_message.py:23` class `Outbound`: 'Outbound' is a bare adjective, and the class records what the use case handed to its outbound ports.
- `services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_tracer_one_report.py` file `test_tracer_one_report.py`: No module is called tracer_one_report; the test runs accept, normalize and to_avro on one documentation report.

## Resolution (phase 04.2, 2026-12-12)

Every finding and naming-ledger row has a status, a plan and, where declined, a reason in
`.planning/phases/04.2-refactoring-and-shared-typescript-config/04.2-FINDINGS.md`. Two findings are not settled and
are listed there as gaps G1 and G2. Closed by plan 04.2-34.
