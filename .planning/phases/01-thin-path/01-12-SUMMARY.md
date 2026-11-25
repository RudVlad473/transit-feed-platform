---
phase: 01-thin-path
plan: 12
subsystem: e2e-test
tags: [testcontainers, kafka, schema-registry, mosquitto, sse, junit, gradle]
requires: [01-03, 01-04, 01-07, 01-09, 01-10]
provides:
  - ":tests:e2e Gradle project: Testcontainers end-to-end test of the thin path (ACC-01)"
  - "ThinPathStack: Kafka 4.3.2, Schema Registry 8.4.1, Mosquitto 2.0.23 and both first-party images on one network"
  - "scripts/cluster/manage_schema_registry.py register, the command plan 01-15 extends"
  - "scripts/cluster/build_images.fish, the first-party image build"
affects: [01-15, 01-16, 01-17]
tech-stack:
  added: [testcontainers 2.0.5, testcontainers-kafka 2.0.5, "kafka-clients 4.3.2 (test, strictly)", "avro 1.12.1 (test)", "json-schema-validator 3.0.9 (test)", "jackson 3.1.8 (test)", "eclipse-mosquitto 2.0.23 (test image)"]
  patterns: [publish-until-seen against a consumer that starts at the end, probe-vehicle warm-up so the gateway consumer is known to be current, one stack per JVM shared by both test classes, Gradle chooses and prints the random-order seed]
key-files:
  created:
    - tests/e2e/build.gradle.kts
    - tests/e2e/gradle.lockfile
    - tests/e2e/src/test/resources/junit-platform.properties
    - tests/e2e/src/test/resources/mosquitto.conf
    - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java
    - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java
    - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java
    - tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java
    - tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java
    - tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java
    - tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java
    - scripts/cluster/build_images.fish
    - scripts/cluster/manage_schema_registry.py
  modified:
    - settings.gradle.kts
key-decisions:
  - "Testcontainers 2.0.5 (artifact names testcontainers-kafka and testcontainers-junit-jupiter); the plan's org.testcontainers:kafka is the 1.x name, and 1.21.4 is the last 1.x"
  - "The in-network Kafka address is the one passed to KafkaContainer.withListener(\"kafka:19092\") with the network alias kafka; the class has no accessor that reports it"
  - "Each test uses a vehicle of its own, and publishUntilSeen skips events of other vehicles, so the tail of one test's publishing cannot be read as another test's event"
status: complete
estimate:
  tokens: 80000
  tasks: 2
actuals:
  tokens: 12100
  tasks: 2
  commits: 3
plan_head_before: bcc23a4be0186d121c608de9f84afe5dcf3e329b
plan_head_after: 110e0cc046d8c5df6be9bc1db1566cf68e336782
requirements-completed: [ACC-01, EVT-02, VER-06]
---

# Phase 1 Plan 12: End-to-end test of the thin path Summary

One MQTT message published to a local Mosquitto comes out of the real `console-server` image as a schema-valid server-sent event, through the real `hfp-feed-ingest` image, Kafka 4.3.2 and Schema Registry 8.4.1; the record on `hfp.vehicle-position.v1` is keyed `0055/01216` for the HSL example even with a divergent `oper`, and the run needs no live network.

`actuals.tokens` is chars/4 over the 13 authored files plus the edited `settings.gradle.kts` (48,433 characters, lockfile excluded); the harness's own token use was not measured. The plan lists 10 files and the diff touches 14 paths (extras: `HslExample`, `PushContract`, `SseClient`, `TopicReader`). `commits: 3` is `git rev-list --count bcc23a4..HEAD` before this summary's own commit.

## Tasks

1. Tracer, one message to one event through real containers: commit `ffc171f`. The tracer gate (interactive mode, `human_verify_mode` end-of-phase, automated-only verify) was run end to end: `fish scripts/cluster/build_images.fish`, `./gradlew :tests:e2e:test --tests ...ThinPathEndToEndIT`, `./gradlew :tests:e2e:verifyKafkaClients`. All passed, so expansion continued.
2. Negative paths, divergent oper, random order: commit `e335cff`.
3. Not a plan task: `110e0cc` drops the unused `testcontainers-junit-jupiter` dependency (the stack is started by `ThinPathStack`, not by the `@Testcontainers` extension) and rewrites the lockfile.

## Verification (all run in this worktree, final tree)

| Check | Result |
|-------|--------|
| `./gradlew :tests:e2e:check` (after `110e0cc`) | exit 0: five tests PASSED, `kafka-clients 4.3.2 verified in testRuntimeClasspath` |
| `ThinPathEndToEndIT` alone | PASSED; `TEST-dev.transitfeed.e2e.ThinPathEndToEndIT.xml` lists `onePositionReport_reachesTheBrowserStream()` |
| `ThinPathNegativeEndToEndIT` alone | four methods PASSED |
| Three consecutive `./gradlew :tests:e2e:test` | all exit 0; seeds 544312102937858007, 3802392993020625676, 6536787506463299365; class order and method order differed in each run (for example run 2 started with `ThinPathEndToEndIT`, run 1 ended with it) |
| `-Pe2eSeed=544312102937858007` repeated | the same order as run 1 (the seed is honoured) |
| `uv run python scripts/checks/check_image_digests.py --root .` | exit 0, "checked 42 references" (37 before this plan) |
| `ruff check . && ruff format --check .` | "All checks passed!", "116 files already formatted" |
| `uv run python scripts/checks/check_test_map.py --root .` | exit 0, "checked 20 modules" |
| `uv run python scripts/checks/check_python_pins.py` | exit 0 |
| `uv run pytest -q` (repository checks) | 225 passed |
| `fish -n scripts/cluster/build_images.fish`, then the script | syntax ok; both builds exit 0 (cached layers) |
| Registering the same schema twice | `ThinPathStack` runs `manage_schema_registry.py register` twice and fails the stack start unless both print the same id; every run passed |
| Containers, networks | none of this plan's containers or networks remain (Ryuk exits a few seconds after the JVM) |

### Tests were shown able to fail

- Tracer: expected `delay_seconds` changed from `-dl` to `dl` made `onePositionReport_reachesTheBrowserStream` FAIL (`expected: <600> but was: <-600>`); reverted, passes.
- `reportWithoutCoordinates_isNotPushed`: with the vehicle given a latitude it FAILED, listing the pushed event; `malformedPayload_isDropped_andIngestStaysReady`: with the "truncated" payload replaced by a complete one carrying latitude 61.5 it FAILED (`expected: <60.2001> but was: <61.5>`). Both reverted, both pass.
- Not mutation-checked: `lateVehicle_isPushedWithPositiveDelay` and `divergentOper_stillKeysByTopicOperator` against a changed service (that needs a rebuilt image; plan 01-09's own tests already kill the key and sign mutations).

## What was observed against a real broker (the open items from earlier reviews)

Evidence is the container logs of this plan's runs and of one throwaway experiment (a Kafka container with only `console-server` and no registry; its test class was deleted, never committed).

| Item | Observed |
|------|----------|
| Consumer assigns all partitions and seeks to the end | Log: assigned `hfp.vehicle-position.v1-0,-1,-2`, "Seeking to ... latest" for each, then "consuming 3 partition(s) ... from the end". Only seen on an empty topic; seek-to-end with records already present was not exercised. |
| Backoff while the topic does not exist | Retry delays logged as 0.5 s, 1, 2, 4, 8, then 10 s (the cap). A missing topic came back as an empty partition list ("does not exist yet"), not a metadata timeout. After the topic was created the consumer was assigned within 10.6 s (the next retry). |
| Skipping undecodable records | Four non-Avro records on three partitions gave four "skipping an undecodable record" WARN lines with the partition and offset; no "stopped on an unexpected failure" line. Not shown: a valid record decoding after a skipped one (the experiment had no registry), and a registry outage. |
| Wakeup and shutdown | `docker stop` took 848 ms; log "the vehicle position consumer was woken to stop", then "Graceful shutdown complete"; exit code 143 (SIGTERM). |
| Stalled SSE client and the cap slot | NOT reproduced. With cap 1, a heartbeat of 1 ms and a client that connected with a 1 KB receive buffer and never read, a second connection got 503 for the whole 420 s watched, so a connected, silent client keeps its slot at least that long. No "a send exceeded" watchdog line and no WARN or ERROR appeared, so the server's writes never blocked in that time; the question whether Tomcat's default releases a client whose socket really stalls is still open. The emitter lifetime of 30 minutes was not waited for. |
| `IllegalStateException` seen once in 01-10's slow-client test | Not seen. The saved `console-server` logs of five runs have no ERROR or exception lines; none of these runs included a slow client, so this says nothing about its cause. |

Other observations:

- The ingest log for the malformed run holds exactly three `parse_failure` lines: `json_decode_error` twice (empty and half payload) and `missing_wrapper` once (the `ARR` wrapper on a VP topic); `/healthz/ready` answered 200 afterwards.
- The report with null `lat` and `long` produced no ingest log line, so the ingest accepted it and the gateway is what dropped it. I did not read the topic for that vehicle, so "a record with null coordinates sits on the topic" is inferred, not seen. If Phase 2 changes where this is dropped, the test still holds because it asserts only on the stream.
- The HSL documentation example has `lat` and `long` swapped (24.9435 and 60.1967), as 01-09 recorded. The expected values come from the fixture literally, so the pushed `latitude` is 24.9435; the schema's range check admits it.
- Both the registry framing and the registration agree: every record on the topic carried the schema id the registration command printed, asserted in the tracer test.

## Deviations from Plan

**1. [Rule 3 - Blocking] Testcontainers 2.x artifact names.** The plan names `org.testcontainers:kafka` and `:junit-jupiter`; on 2.0.5 they are `testcontainers-kafka` and `testcontainers-junit-jupiter`. 2.0.5 was chosen because the host's Docker engine is 29.1.3 (API 1.52). `testcontainers-junit-jupiter` was then removed again as unused (`110e0cc`).

**2. [Rule 3 - Blocking] `asCompatibleSubstituteFor("apache/kafka")`.** With a tag and a digest, Testcontainers keeps `apache/kafka:4.3.2` as the repository, so `KafkaContainer`'s own compatibility check threw on the first run. The substitution is declared in `ThinPathStack`, with a comment.

**3. [Plan wording] `verifyKafkaClients` checks only `testRuntimeClasspath`.** This project has no main source set, its `runtimeClasspath` is empty, and the copied task's absent-artifact failure would trip on every run. The literal 4.3.2 and the absent-artifact failure are kept. Verified passing; the failing direction (a drifted version) was not run in this module.

**4. [Rule 2 - Missing] Consumer warm-up in the stack.** Before any test publishes, a probe vehicle (`0099/09999`) is published until one event of it comes out of the stream, so the gateway consumer is known to be assigned and caught up. Without it the negative tests could publish malformed payloads before the consumer's seek-to-end and pass vacuously.

**5. [Choice within plan] Helper classes and per-test vehicles.** `HslExample` (fixture reader and payload variants), `PushContract` (the JSON Schema check, as in console-server's tests), `SseClient` (specification-style frame parser) and `TopicReader` (earliest-offset plain consumer plus Confluent framing and Avro decode against `schemas/VehiclePosition.avsc`). The first test's single method also asserts the key and the schema id on the topic and that the ingest container's environment has `MQTT_HOST=mosquitto`, instead of separate tests.

**6. [Plan wording] Seed log.** JUnit's "default seed" line did not appear with a JUL config through `JAVA_TOOL_OPTIONS`, with `--info` or with `--debug` (the Gradle test worker does not surface it here). Instead `tests/e2e/build.gradle.kts` picks a random seed per run (or takes `-Pe2eSeed`), passes it as `junit.jupiter.execution.order.random.seed` and prints it; the repeated-seed run reproduced the order. The `junit-platform.properties` keys are the same as plan 01-04's.

**7. [Rule 2 - Missing] Diagnostics and non-caching.** `-Pe2eLogsDir=<dir>` saves every container's log at stack stop; the `Test` task is never up to date (`outputs.upToDateWhen { false }`), because rebuilt images are not Gradle inputs.

**8. Ledger file.** The per-plan commit ledger could not be written (the git directory is shared and outside the worktree, as in plans 01-04 to 01-11); `plan_head_before` is the base commit named in the dispatch.

**9. Image digests.** `eclipse-mosquitto:2.0.23@sha256:6a332cc7...` is the index digest Docker Hub listed for tag 2.0.23 (also tagged 2.0 and 2-openssl at the time); `docker pull` by that digest succeeded. Kafka and registry digests are those of plan 01-03. `docker buildx` is still absent.

## Not verified, and gaps

- The Ryuk image `testcontainers/ryuk:0.14.0` is pulled by Testcontainers by tag; it is not a literal in this repository, so `check_image_digests.py` cannot see it and it carries no digest (T-01-29 covers only literals). Testcontainers can be told to use a pinned Ryuk image, not done.
- Testcontainers publishes each container port on a random host port on all host interfaces, so while a test runs, the anonymous Mosquitto, the plaintext Kafka and the registry are reachable from the local network. The plan's T-01-30 accepted the Docker socket only; this is new and was not mitigated.
- Not run: the e2e module under Checkstyle, Error Prone or NullAway (none is wired for it; the Constitution's Java rules name `console-server` only). `CONSTITUTION.md` Sections 2 and 5 still say no test exists and no gate runs; `rushmore update` is due before the phase ships (CLAUDE.md).
- The cluster-side registration (plan 01-15) and the browser half (plans 01-16, 01-17) are not covered here.
- Not run: the module's `check` on a machine without the images (the precondition built them first); wall time of one test class alone is about 35 s, dominated by stack start.
- Constitution Section 2's edit-run loop asks for wall times after the first phase with tests: full module 33 to 45 s (five runs), single class about 28 to 41 s.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: exposed-test-ports | tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java | Anonymous Mosquitto, plaintext Kafka and the registry get random host ports on all interfaces for the length of a test run |
| threat_flag: unpinned-ryuk | tests/e2e/build.gradle.kts | Testcontainers pulls `testcontainers/ryuk` by tag, outside the digest check |

T-01-29 (digest pins, scanned by `check_image_digests.py`), T-01-31 (empty, truncated and wrong-wrapper payloads dropped, stream and ingest healthy) and T-01-SC (no pip or npm package installed; the schema script uses the standard library only) are implemented as planned. Maven coordinates are not covered by plan 01-01's pip and npm review; they are exact versions held by `tests/e2e/gradle.lockfile`.

## Self-Check: PASSED

- Files present (checked against `git ls-files`): all 13 created files and `settings.gradle.kts`.
- Commits `ffc171f`, `e335cff`, `110e0cc` are ancestors of HEAD.
