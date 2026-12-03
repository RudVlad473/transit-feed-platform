---
phase: 01-thin-path
plan: 10
subsystem: console-server
tags: [spring-boot, sse, kafka-avro, virtual-threads, csp, dockerfile]
requires: [01-04, 01-07]
provides:
  - GET /api/v1/vehicle-positions/stream, SSE event vehicle-position, data validated against contracts/vehicle-position-event.schema.json
  - VehicleStreamBroadcaster with a bounded, serialised, heartbeat-and-drop send path and a connection cap
  - VehiclePositionConsumer (assign all partitions, start at the end, skip undecodable records)
  - SecurityHeadersFilter, PlatformSettings, BroadcastConfig
  - services/console-server/Dockerfile (digest-pinned, non-root), services/console-server/test-map.json
affects: [01-11, 01-12, 01-16]
tech-stack:
  added: [io.confluent:kafka-avro-serializer 8.4.1, com.networknt:json-schema-validator 3.0.9 (test)]
  patterns: [sealed queue item matched without default, per-subscriber bounded queue with one drain, watchdog sweep for stalled sends]
key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/{config,domain,kafka,stream,web}/ (see git)
    - services/console-server/Dockerfile
    - services/console-server/test-map.json
    - services/console-server/src/test/resources/application.properties
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/{PushContract,SseTestClient,SamplePositions}.java
  modified:
    - services/console-server/build.gradle.kts
    - services/console-server/gradle.lockfile
    - services/console-server/src/main/resources/application.yml
key-decisions:
  - "Spring writes the SSE fields as event:vehicle-position and :heartbeat (no space after the colon, which the SSE specification allows); tests parse frames as the specification says instead of matching a literal 'event: vehicle-position' line"
  - "Nothing is sent to an emitter until Spring is attaching the response (OpeningEmitter.extendResponse), because Spring buffers earlier sends without bound"
  - "NullAway:UnannotatedSubPackages=dev.transitfeed.events: the generated Avro records carry no nullness annotations"
  - "Executors are built inside BroadcastConfig and owned by the broadcaster, not exposed as beans, so Spring Boot keeps its applicationTaskExecutor"
status: complete
estimate:
  tokens: 97000
  tasks: 3
actuals:
  tokens: 19200
  tasks: 3
  commits: 3
plan_head_before: c4305941b025e248df4acdf63f7ac573d3bb3c1a
plan_head_after: 6195c575cd2104e65f7a3b1b81ad94e9134d30fa
---

# Phase 1 Plan 10: console-server stream, consumer, headers and image Summary

console-server turns a `VehiclePosition` Avro record into one schema-valid server-sent event `vehicle-position` over real HTTP, caps and bounds every connection, sends the security headers on every response, and builds as a digest-pinned non-root image. The Kafka hop against a real broker was not run here (plan 01-12).

`actuals.tokens` is chars/4 over the 28 authored files of the diff (76,990 characters, lockfile excluded); the harness's own token use was not measured, so the "context actually used" against the 97,000 estimate is not known. `commits: 3` is `git rev-list --count c430594..HEAD` before this summary's commit; the per-plan ledger file was not written, so `plan_head_before` is the base commit named in the dispatch. The diff touches 29 files against the 24 the plan lists (extras: three test-support classes, `VehiclePositionDeserializationTest`, `src/test/resources/application.properties`).

## Tasks

1. Tracer, record to event over HTTP: commit `4194ebf`. Gate re-run end to end (mapper and controller tests, `verifyKafkaClients`): passed.
2. Bounded send pool, heartbeats, drop policy, cap, headers, consumer: commit `8f771a3`.
3. Dockerfile, test map: commit `6195c57`.

## Security review item: what the final broadcaster has, and the test for each

The review flagged the task-1 form (`SseEmitter(0L)`, unbounded set). That form exists only in commit `4194ebf`; `8f771a3` replaces it. The final `VehicleStreamBroadcaster` has all four, each pinned over real HTTP in `VehicleStreamBroadcasterTest`:

| Property | Final code | Test |
|----------|------------|------|
| Cap with HTTP 503 | `subscribe()` throws `CapacityExceededException` at `max-emitters` (default 500); the controller answers 503 with `Retry-After: 5`; the slot is given back only when the connection has really ended | `EmitterCap.subscribe_thirdConnectionBeyondCapOfTwo_gets503AndRetryAfter` (cap 2, third gets 503) |
| Finite lifetime | every emitter has `emitter-timeout` (default 30 min), never 0 | `EmitterLifetime.emitterTimeout_connectionOutlivesIt_isEndedAndReleased` (timeout 1 s, heartbeat 1 h so only the timeout can remove it; asserts count 1 right after open, then 0) |
| Heartbeat-driven removal of dead connections | a scheduled `heartbeat` goes through every queue; a send that fails releases the slot | `heartbeat_clientThatDisconnected_isRemovedWhenTheNextSendFails` (nothing published, 300 ms heartbeat is the only thing that can find the dead client); `heartbeat_idleConnection_arrivesAgainWithinTheInterval` (floor and ceiling) |
| Bounded queue per subscriber | `ArrayDeque` capped at `queue-capacity` (default 256), drop-oldest | `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest` (300 events of 100 KB to a client that does not read, capacity 32: fewer than 150 arrive, the marker published last arrives, order kept) |

Also in the final code: sends run on virtual threads bounded by a `send-pool-size` semaphore; a watchdog sweep gives a stalled send's permit back after `send-timeout` and closes that stream; `slowClient_neverReading_doesNotDelayAnotherClientAndIsClosed` (raw socket that never reads, 400 paced 100 KB events plus 20,000 small ones, a second client receives the marker within 2 s, and the stalled stream is released). The watchdog was seen firing in the log ("a send exceeded PT1S").

Residual, not closed:

- The cap slot of a stalled client is released when its connection ends, which for a client that never reads is Tomcat's write timeout. The tests set `server.tomcat.connection-timeout=2s`; `application.yml` sets none, so the production bound is Tomcat's default (value not verified here). I did not set it because I did not verify that a short value leaves idle SSE connections alone. 01-16 or Phase 3 should set and measure it.
- Spring buffers, without bound, whatever is sent before it attaches the response to the emitter. This was found because the stall test was flaky (the drain filled that buffer instead of the socket). The fix gates sending on `extendResponse`, which runs just before the attachment; the few microseconds between those two calls are not closed.
- A deliberate attacker can still hold send permits for one send-timeout at a time (ADR 0009, Phase 3 measures it).

## Closed-set rule, both halves observed (`StreamItem`)

- Added `default -> ...` to the switch over `StreamItem`: `checkstyleMain` FAILED, `VehicleStreamBroadcaster.java:318:17: A closed set is matched without default ... [closedSetSwitchDefault]`.
- Removed it, added a third nested record `ProbeItem implements StreamItem`: `compileJava` FAILED, `error: the switch expression does not cover all possible input values` at the switch.
- Both reverted (`grep` for `ProbeItem`, `probe`, `MUTATION` over `src/main` is empty; the committed tree passes `check`).

## Verification (all run in this worktree, final tree)

| Check | Result |
|-------|--------|
| `./gradlew :console-server:check --rerun-tasks` | exit 0, 27 tests PASSED, `verifyKafkaClients` 4.3.2 on runtime and test classpaths, `verifyClosedSetRule` 3 of 3, Checkstyle, ArchUnit, NullMarked |
| `ruff check . && ruff format --check .` | "All checks passed!", "89 files already formatted" |
| `uv run pytest -q` | 222 passed |
| `uv run python scripts/checks/check_test_map.py --root .` | exit 0, "checked 11 modules" |
| `uv run python scripts/checks/check_image_digests.py --root .` | exit 0, "checked 33 references" |
| `docker build -f services/console-server/Dockerfile -t console-server:dev .` | succeeded, image 518 MB |
| `docker run --rm --entrypoint id console-server:dev -u` | `10001` |
| Both `FROM` lines carry `@sha256:` | 2 of 2 |
| Container smoke run | `/actuator/health/readiness` 200, CSP and `X-Content-Type-Options: nosniff` present, `/actuator/env` 404; container stopped, no container of this image left |

TDD: task 1 tests were run first and failed (compile errors, the types did not exist). The task 2 tests were written after the implementation, so a RED run was not observed for them; instead, replacing the queued send with an inline send on the publisher's thread made the slow-client and heartbeat tests FAIL, and the revert made them pass. Cap, header, lifetime and queue tests were not mutation-checked. `VehicleStreamBroadcasterTest` was green in 6 consecutive full-class runs after the final fixes (it had been flaky before them, see below).

## Deviations from Plan

**1. [Rule 1 - Bug] Unbounded buffering before the response is attached**
- **Found during:** task 2, slow-client test failing intermittently.
- **Issue:** Spring buffers sends made before it attaches the response; the drain emptied the bounded queue into that buffer, so a client that never reads was not stalled and was never closed.
- **Fix:** `OpeningEmitter` overrides `extendResponse`; the drain starts only after it; a stream never opened within `send-timeout` is released by the sweep.
- **Files:** `stream/VehicleStreamBroadcaster.java`. **Commit:** `8f771a3`.

**2. [Rule 1 - Bug] Tests that depended on timing**
- The heartbeat floor measured the gap between the opening heartbeat and the first scheduled one, which can be 40 ms; it now measures two scheduled heartbeats. The slow-client test relied on the publishing speed to fill socket buffers; it now paces 400 bulky events. A `@BeforeEach` waits for subscribers of an earlier test to be released. Commit `8f771a3`.
- One run showed `IllegalStateException` at `AsyncContextImpl.java:666` in the slow-client test; I did not isolate its source. `complete()` and `completeWithError()` calls on the send path are now guarded against an already-completed request, and it did not recur in the runs after that. Cause not verified.

**3. [Rule 3 - Blocking] NullAway and the generated Avro package**
- Tests and the mapper handle the null optional fields of the generated records, which NullAway rejected. `NullAway:UnannotatedSubPackages=dev.transitfeed.events` added to `build.gradle.kts`.

**4. [Plan wording] SSE field spacing**
- The plan's acceptance names the line `event: vehicle-position`; Spring writes `event:vehicle-position`. Tests assert the event name and heartbeat comment as parsed by the SSE rules. The contract's `$comment` also says `: heartbeat`; the contract file was not changed (it is the approved one-way set).

**5. [Rule 2 - Missing functionality] Additions**
- `platform.kafka.consumer-auto-start` (default true) so the Boot tests do not start the consumer; set false by `src/test/resources/application.properties`. `CapacityExceededException` is nested in the broadcaster so it needs no test-map entry. Added `VehiclePositionDeserializationTest` (the consumer's own client settings through Confluent's deserializer and the registry's in-memory mock yield the generated `VehiclePosition`).
- `docker buildx` is absent: digests come from `docker pull` (both single `linux/amd64` pulls).

## Not verified

- The Kafka hop against a real broker: `seekToEnd`, the wait for a missing topic, the skip of an undecodable record (`RecordDeserializationException` then seek), wakeup on stop. Plan 01-12 owns it; `test-map.json` marks the consumer `end-to-end`.
- A registry outage makes every record undecodable, so the consumer would skip all of them (logged) until it recovers. Not tested.
- Behaviour with the 500-connection default cap at load (Phase 3, SERVE-04); ASVS V8 compliance (ADR 0009 records it as partial).
- The Docker image was run without Kafka or the browser assets; the consumer retried quietly and no ERROR line appeared in the first seconds.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register: T-01-22 (cap, bounded queue, send pool, watchdog, emitter lifetime, heartbeats), T-01-23 (only `health` exposed, `/actuator/env` 404, no stack trace in a 500 body), T-01-24 (CSP on every response including 404 and errors; no `Access-Control-Allow-Origin`), T-01-25 (undecodable record skipped by name; not exercised against a broker).

## Self-Check: PASSED

- Files present: `services/console-server/Dockerfile`, `services/console-server/test-map.json`, `VehicleStreamBroadcaster.java`, `VehiclePositionConsumer.java`, `SecurityHeadersFilter.java`, `PlatformSettings.java`, `BroadcastConfig.java`, `VehiclePositionMapper.java`.
- Commits `4194ebf`, `8f771a3`, `6195c57` are ancestors of HEAD.

## Rushmore warnings

From `01-RUSHMORE-REVIEW.md` (2026-12-02), attributed to this plan by `git blame` of the cited lines; not re-checked against later code.

- X-04, EP-13: the SSE event names are one closed set held as separate constants (`VehicleStreamBroadcaster.java`).
- EP-12: `VehiclePositionConsumer` and `VehicleStreamBroadcaster` need "and" to state their responsibility.
