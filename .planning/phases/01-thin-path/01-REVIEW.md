---
phase: 01-thin-path
reviewed: 2026-11-28T19:06:27Z
depth: standard
files_reviewed: 20
files_reviewed_list:
  - .zed/tasks.json
  - scripts/cluster/down_cluster.fish
  - scripts/cluster/up_cluster.fish
  - services/console-client/Dockerfile
  - services/console-client/package.json
  - services/console-client/pnpm-workspace.yaml
  - services/console-client/src/App.tsx
  - services/console-client/src/map/VehicleMap.tsx
  - services/console-client/src/map/trailPlayhead.ts
  - services/console-client/src/map/trailPlayhead.test.ts
  - services/console-client/src/stream/useVehicleStream.ts
  - services/console-client/src/stream/useVehicleStream.test.ts
  - services/console-client/src/stream/vehicleStore.ts
  - services/console-client/src/stream/vehicleStore.test.ts
  - services/console-server/src/test/java/dev/transitfeed/console/JunitRandomOrderConfigTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java
  - tests/browser/cluster-smoke.spec.ts
  - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java
findings:
  critical: 0
  warning: 18
  info: 17
  total: 35
  necessity: 5
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-11-28T19:06:27Z
**Depth:** standard
**Files Reviewed:** 20 (this pass); the 25 carried findings come from the earlier 90-file review
**Status:** issues_found

## Summary

This pass covers the 20 files changed since `d2666b6`: the tilted trails view (SERVE-10: `vehicleStore.ts`, `useVehicleStream.ts`, `trailPlayhead.ts`, `VehicleMap.tsx`), its tests, the Zed start and stop tasks, the pnpm override file, and small test edits in `console-server` and `tests/e2e`. I read every listed file in full, then read `ENGINEERING_PREFERENCES.md` (X-01 to X-03) and the preset (EP-01 to EP-13). I ran the console Vitest suite once: 53 passed, 3.4 s. I did not run the Java suites, the e2e suite, the Playwright suite or the cluster.

No finding is Critical. I found no injection path, secret or authentication gap in the changed files.

**Continuity.** The earlier report (`git show d2666b6:.planning/phases/01-thin-path/01-REVIEW.md`) holds 25 findings, not 21: WR-01 to WR-13 and IN-01 to IN-12. `01-REVIEW-DISPOSITION.md` lists the same 25, so I kept all of them with the same ids. The brief named IN-01 to IN-08 as the last range, so new Info ids start at IN-13 to avoid reusing IN-09 to IN-12. New warnings start at WR-14.

How the carried findings were checked against the current tree:
- `git diff --name-only d2666b6..HEAD` over `services/hfp-feed-ingest`, `scripts/feed`, `scripts/cluster/manage_schema_registry.py`, `.github`, `deploy`, `.dockerignore`, `services/console-server/src/main`, `services/console-client/src/config`, `schemas`, `contracts` and `ThinPathNegativeEndToEndIT.java` prints nothing. Those files are byte-identical to the earlier review, so their findings still apply at the same lines. I did not re-read them.
- Files that did change (`up_cluster.fish`, `ThinPathStack.java`, `cluster-smoke.spec.ts`, `vehicleStore.ts`, `useVehicleStream.ts`, `README.md`) were re-read, and the lines below are updated.
- None of the 25 is fixed. The "Resolved since the last review" table is empty.

The new weak points are these:
- The trails' playhead is the maximum event time of any vehicle, so one early clock shifts every trail (WR-14).
- The new constants and tests do not follow the rules added today, EP-13 and X-03, and the hook test is built on a hand-written fake that EP-01 rules out (WR-15 to WR-17).
- A new Java test claims more than it asserts and can hang instead of failing (WR-18).

Not reviewed: `JunitRandomOrderConfigTest.java` is in the scope list but was deleted in `268644b`, so I could not read it. The Constitution still says random order is the JUnit default; after the deletion only `junit-platform.properties` holds that, and nothing pins it. The phase test review recommended the deletion (FAIL-1), so I record it and do not list it as a finding.

No external-reviewer evidence or structural findings were supplied.

## Resolved since the last review

| Finding | Status | Evidence |
|---------|--------|----------|
| none | none of the 25 carried findings was fixed | `git diff d2666b6..HEAD` touches none of the lines they cite, except as noted at WR-04, WR-08, WR-11, WR-13, IN-05 and IN-08 (line numbers moved, defect remains) |

## Warnings

### WR-01: An exception from `record()` leaves paho's loop, ends the process and skips the flush

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/__main__.py:68-74` (with `record.py:89-121`)
**Status:** still applies (file unchanged since `d2666b6`).
**Issue:** `on_message` calls `normalize(...)` and `recorder.record(...)` with no guard. paho re-raises any exception from `on_message` unless `suppress_exceptions` is set. The default is False (`.venv/.../paho/mqtt/client.py:866` and `:4457-4461`). The exception leaves `loop_forever`, so `recorder.flush()` and `health_server.shutdown()` at lines 88-89 never run, and the container exits.

`Recorder.record` catches only `SerializationError` and `SchemaRegistryError` around the serializer, and `BufferError` around `produce`. `Producer.produce` can also raise `KafkaException` (for example a local message-size or argument error). That path is uncaught. A single record that provokes it would crash-loop the pod and lose the producer's unflushed queue each time.

I did not find an input that triggers it. The point is that the failure outcomes the code enumerates (Constitution Section 3) do not cover every exception `produce` documents.
**Fix:** In `Recorder._produce`, catch `KafkaException` beside `BufferError` and log `record_dropped` with `reason="produce_failed"`. Pin it with a `Producing` stub whose `produce` raises `KafkaException`, as `test_record.py` already does for the full queue. Run the loop under `try/finally` so the flush also runs on an escaping error:

```python
try:
    client.loop_forever(retry_first_connection=True)
finally:
    recorder.flush()
    health_server.shutdown()
```

### WR-02: A refused CONNACK is treated as a connect: the service reports ready and subscribes

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/__main__.py:46-56`
**Status:** still applies (file unchanged).
**Issue:** paho calls `on_connect` for every CONNACK, including a refusal, with a failure `reason_code` (`_handle_connack`, `client.py:3849-3905`). The handler ignores `reason_code`. It calls `client.subscribe`, `health.connected()` (readiness 200 and a fresh liveness stamp) and logs `mqtt_connected`. A broker that refuses the client (server unavailable, not authorized, a quota) therefore makes `/healthz/ready` answer 200 while nothing is flowing. The log line also says "connected".
**Fix:**

```python
def on_connect(client, userdata, flags, reason_code, properties):
    if reason_code.is_failure:
        log_event("mqtt_refused", reason=str(reason_code))
        return
    client.subscribe(settings.mqtt_topic_filter)
    health.connected()
    log_event("mqtt_connected", reason=str(reason_code))
```

Add a test that drives `on_connect` with a failure `ReasonCode` and asserts the state stays not ready. The handler is currently a closure inside `main`, so extract it to be testable.

### WR-03: The producer has no `enable.idempotence`, so a retried batch can reorder one Vehicle's records

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/record.py:76-85`
**Status:** still applies (file unchanged).
**Issue:** The key and partitioner are treated as a one-way door for "per-Vehicle ordering" (`record.py:29-30`, README table row 2, `event-log.json`). The Producer config sets `acks=all`, `linger.ms` and compression, but not `enable.idempotence`. librdkafka's default for it is false. With idempotence off and retries on (the default), a failed first batch that is retried after a second batch has been sent lands after it in the same partition. The partitioner check (`check_event_log_registry.py`) pins `partitioner` and nothing about ordering.

The console store masks it for the map, because it compares `event_time`. The log is the product, and Phase 2 processors read it in offset order.
**Fix:** Add `"enable.idempotence": True` to the producer config. librdkafka then enforces `acks=all` and bounds in-flight requests so retries cannot reorder. If idempotence is deliberately left off, record that in the `record.py` comment, since the current comment promises ordering that the config does not guarantee.

### WR-04: A second `up_cluster.fish` run does not roll the pods onto rebuilt `:dev` images

**File:** `scripts/cluster/up_cluster.fish:181-191` (header claim at `:7-8`)
**Status:** still applies; lines moved by +3 after `3d07726`, which changed only the registry rollout timeout (`:133-136`).
**Issue:** The script rebuilds the three images, runs `k3d image import` (`:182`), then applies `local-services` (`:185`). Both Deployments name a constant tag with `imagePullPolicy: Never` (`deployment.yaml:28` in `hfp-feed-ingest`; `:29`, `:45`, `:63` in `console-server`). When only the code changed, the applied manifest is byte-identical, so Kubernetes starts no new ReplicaSet and the running pods keep the old image. The header says a second run "changes nothing that did not change", which is true of the manifest and false of the running code. `rg "rollout restart"` over `scripts/` finds nothing.

New since the earlier review: the Zed task "Start stack" runs this script as the everyday restart. A stop then start does pick up an imported image, because the pods restart and containerd resolves the tag again. A start on a running cluster does not. A developer who edits the client and presses "Start stack" twice sees the old page.
**Fix:** After step 8, restart the workloads whose image id changed. The simplest form is `kubectl --context k3d-hsl -n $namespace rollout restart deploy/hfp-feed-ingest deploy/console-server` before the rollout wait at `:191`. A tighter form stamps `docker image inspect -f '{{.Id}}'` into a pod-template annotation so an unchanged image does not restart. This cannot be unit-tested. Run it once on a running cluster after a code change and record that.

### WR-05: Runtime image of `hfp-feed-ingest` pins exact Debian package versions and runs `apt-get` in the final stage

**File:** `services/hfp-feed-ingest/Dockerfile:27-31`
**Status:** still applies (file unchanged).
**Issue:** The layer installs `libpam-modules=1.5.2-6+deb12u3` and three siblings by exact version after `apt-get update`. Two problems follow.

First, the build is not idempotent over time. When Debian's security archive supersedes that version, the `=...deb12u3` pin stops resolving and the image build fails. That takes down `gate --e2e`, `gate --scan` and `up_cluster.fish` together. The comment says to remove the layer once the base digest is newer, but nothing detects that moment.

Second, Constitution Section 4 states every image has "a final stage without a package installer". This final stage runs one. `apt` stays in a Debian slim base regardless, but the claim is not literally true and the layer is a runtime-stage `apt-get`.
**Fix:** Move the upgrade to a build-only stage or pick a base digest that already carries the fix, and drop the layer. Until then, add a check that fails when the pinned version is no longer older than the base's installed version, so the layer cannot silently rot. Or reword the Constitution sentence to name this accepted exception with the CVE and an expiry, as the trivy policy does.

### WR-06: Liveness treats upstream silence as a hung process, so a feed or broker outage restarts the pod in a loop

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/health.py:14,41-42`; `deploy/base/hfp-feed-ingest/deployment.yaml:47-53`
**Status:** still applies (files unchanged).
**Issue:** `is_live` is true only if a connect, a disconnect or a message was seen within 120 s. During a real outage (the HSL broker down, or reconnect attempts failing) paho emits none of those: `on_disconnect` fires once, and `on_connect_fail` is not wired. Liveness then fails 120 s in, and after three failed probes (20 s apart) the kubelet kills a process that was healthy and retrying correctly. The restart repeats `Recorder.from_settings`, hits the same outage, and suffers kubelet back-off that grows to 5 minutes, which delays recovery after the feed returns. The docstring intends "a hung MQTT loop is restarted", but the signal cannot tell a hung loop from a quiet or unreachable upstream.
**Fix:** Drive liveness from the loop's own progress. For example, stamp `HealthState` from `on_connect_fail` and from a periodic loop heartbeat (paho's `on_log` at the retry points, or a check on `client.is_connected()` plus a reconnect-attempt count), so reconnect attempts count as alive. Keep readiness as the signal for "not receiving". Add a test in `test_health.py` that a long disconnected period with recorded reconnect attempts stays live.

### WR-07: Impossible-state guard: `HealthState._has_producer` can never be observed false

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/health.py:25,38-39,45` (call site `__main__.py:38-42`)
**Category:** necessity
**Status:** still applies (files unchanged).
**Issue:** `is_ready` requires `_has_producer`, and the docstring says this keeps traffic away "from a pod that cannot yet do its job". But `main` calls `health.producer_ready()` at line 39 before `serve_health` is even constructed (line 41). If `Recorder.from_settings` raises, the process exits before any probe can be answered. No code path resets the flag. So no probe can ever read `_has_producer == False`; the state is unreachable at the only place it is read. Proven from the repository: the only non-test call is `__main__.py:39`, and `rg "_has_producer|producer_ready"` finds no other writer.
**Fix:** Delete `_has_producer` and `producer_ready()` and let `is_ready` return `_is_connected`. If a real producer-health signal is wanted later (a delivery-failure counter, for example), add it then with a writer that can set it false, and record that intent in the plan rather than as a dormant branch.

### WR-08: `runRegistryCommand` reads the whole output before waiting, so its 60-second timeout can never fire

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java:269-274`
**Status:** still applies; lines moved by -5 when `registeredSchemaId()` was deleted (`268644b`).
**Issue:** `process.getInputStream().readAllBytes()` (`:270`) blocks until the process closes its stdout, which for a hung child means never. `process.waitFor(60, SECONDS)` on the next line is reached only after the child has already exited, so `destroyForcibly()` (`:272`) is dead code. A hang in `uv`, in the registry call, or in `git` leaves the test JVM blocked until the CI job's 45-minute timeout. The 30 s urllib timeout in the script makes this rare, not impossible: `uv run` resolution and the `git` subprocess have none that reaches here.
**Fix:** Read the output on a separate thread (or write it to a temp file with `redirectOutput`), call `waitFor(60, SECONDS)` first, and read the output after it returns or after `destroyForcibly()`:

```java
Path log = Files.createTempFile("registry-command", ".log");
command.redirectOutput(log.toFile());
Process process = command.start();
if (!process.waitFor(60, TimeUnit.SECONDS)) { process.destroyForcibly(); ... }
String output = Files.readString(log).strip();
```

Remember to delete the temp file (EP-07).

### WR-09: The end-to-end start registers schemas once, although the repo's own cluster script records that this call fails in a start-up window

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java:82,128-131`; evidence `scripts/cluster/up_cluster.fish:159-171`
**Status:** still applies; the cluster script's retry loop moved by +3.
**Issue:** `up_cluster.fish` documents that `GET /subjects` answers before the registry elects its leader, and that a config update in that window is answered 500 "leader is unknown" (50004). It therefore retries the pair six times at 10 s intervals. The e2e stack waits for the registry with the same `Wait.forHttp("/subjects")` and then calls `register-all` exactly once, with no retry. `register-all` starts with `PUT /config/<subject>`, which is the call that fails. A start that loses that race fails every test class with an `IllegalStateException` from `@BeforeAll`. I did not reproduce the race. The evidence is the repository's own comment against the e2e's identical wait condition.
**Fix:** Retry `register-all` inside `registerSchemas` (the call is idempotent, as `start()` already proves by running it twice), or move the retry into `manage_schema_registry.py register-all` so both callers get it and `up_cluster.fish` can drop its loop.

### WR-10: Two negative end-to-end tests can pass without the system ever having received the report they claim was rejected

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java:29-54, 56-79`
**Status:** still applies (file unchanged).
**Issue:** `reportWithoutCoordinates_isNotPushed` publishes the coordinate-less report once, by QoS 0 `mosquitto_pub`, then publishes the control vehicle until it is seen, sleeps a fixed 2 s, and asserts the first vehicle never appeared. If the first publish is lost, or the ingest drops it for a different reason, or the consumer simply has not read that partition yet, the assertion still holds. Nothing proves the record reached Kafka with null coordinates, which is the precondition that makes "not pushed" mean "the server dropped it". The same shape applies to the malformed payloads in `malformedPayload_isDropped_andIngestStaysReady`: nothing shows the three malformed messages were consumed and refused (the ingest logs a `parse_failure` line that no test reads). The `pause(2s)` is an unstated bound on the consumer's lag.

Under the project's "Test tasks" rule, flipping the server's drop rule would turn the first test red, but flipping the ingest's parse rejection may not turn the second red. The first test's passing proves less than its name says.
**Fix:** In `reportWithoutCoordinates_isNotPushed`, read the topic with `stack.topicReader()` until a record for `withoutCoordinates` with null `latitude` and `longitude` is present, and only then assert the stream stayed silent. That also replaces the fixed sleep with a condition. For the malformed case, assert on the ingest container's log (`parse_failure` with the three reasons) or on a counter. Run the flip for each as the plan requires.

### WR-11: "Vehicles move" samples the first 20 table rows, which are the same lowest-numbered vehicles on every run

**File:** `tests/browser/cluster-smoke.spec.ts:74-87,118-137`
**Status:** still applies; the file grew by 124 lines but these two blocks are unchanged, and the table is still sorted by key (`vehicleStore.ts:92-96`).
**Issue:** The table rows are sorted by key, and `samplePositions` takes `elements.slice(0, limit)` with `SAMPLE_ROWS = 20`. Those are always the vehicles of the lowest operator number present, not a random or active sample. If those 20 are parked at a depot, or it is the quiet hours of the Helsinki night, none changes position in 30 s and the test fails although the platform is correct. `retries: 1` in `playwright.config.ts` hides some of this and doubles the 90-second run when it fails. The test is time-of-day and operator dependent.
**Fix:** Sample across the whole list (take every Nth row, or pick the vehicles whose speed is above a threshold by reading a speed column) and require movement among those. Alternatively compare the set of positions across all rows, not the first 20.

### WR-12: `load_recorded_hfp.py produce` deletes and recreates whatever topic `--topic` names

**File:** `scripts/feed/load_recorded_hfp.py:215-227, 252` (docstring `:17`)
**Status:** still applies (file unchanged).
**Issue:** `create_topic` deletes an existing topic of that name, with no confirmation and no guard on the name. Pointed at the cluster by a port-forward with `--topic hfp.vehicle-position.v1`, it destroys up to two days of the event log, which the platform's retention decision exists to protect. The Strimzi topic operator would then recreate an empty topic from the manifest, so the loss is silent. The script is a SPIKE-02 load generator. The docstring says it recreates the topic, but nothing stops a typo or a copied command line from hitting a real topic.
**Fix:** Refuse any topic that does not start with a spike prefix (for example `spike.`), and exit 2 with a message:

```python
if not args.topic.startswith("spike."):
    print("--topic must start with spike.; produce deletes and recreates it", file=sys.stderr)
    return 2
```

Add a test for the refusal (the script has no test file today).

### WR-13: README states things the repository contradicts

**File:** `README.md:33,82,93,103,129-131,135`
**Status:** still applies; the README was edited (`10c3d25`, `19be093`) but none of these lines was corrected, and a sixth contradiction was added to the list below.
**Issue:**
- Line 93 says "The one-command cluster start is not finished (plan 01-16 of 17)". Constitution Section 6 and the git history (`docs(01-17): complete the browser check`) say it runs and was timed at 552 s. The Zed "Start stack" task now runs it daily.
- Lines 33 and 103 say the gate has "20 steps". `gate.fish --full` as written runs 27 (17 fast, 8 more in full, then OSV-Scanner and Trivy), counted at `gate.fish:235-270` in the earlier review.
- The status checklist at 129-131 leaves plans 01-15, 01-16 and 01-17 unchecked.
- Line 82 says the schema compatibility check "lands in plan 01-15", but `check-compat` already runs in `ThinPathStack.start()` and `up_cluster.fish`.
- New, line 135: "no write timeout for a stalled client, still undecided". `VehicleStreamBroadcaster.java:33,119,256-271` implements a `send-timeout` watchdog that closes a stalled client's stream, and `VehicleStreamBroadcasterTest` (`slowClient_neverReading_...IsClosed`) tests it.

A reader following the quick start is told the main deliverable does not work.
**Fix:** Update those places, and have the step count derive from the gate (or drop the number). The Constitution already states the facts, so link to Section 6 instead of restating.

### WR-14: One vehicle's event time ahead of the rest moves the playhead past every other trail, for the rest of the session

**File:** `services/console-client/src/stream/vehicleStore.ts:65-67`; `services/console-client/src/map/trailPlayhead.ts:14`; `services/console-client/src/map/VehicleMap.tsx:80-81`
**Issue:** `newestSeconds` is `Math.max` over the event times of every vehicle (`vehicleStore.ts:67`), and the playhead is that value plus the wall-clock time since the snapshot (`trailPlayhead.ts:14`). TripsLayer draws a point only while `currentTime - timestamp <= trailLength` (120 s). A single report whose `event_time` is more than 120 s ahead of the rest (a vehicle with a wrong clock) sets `newestSeconds` to its value, and from then on every other vehicle's newest point is older than `trailLength`: no other trail is drawn. The maximum never decreases, so the map stays that way until the page is reloaded. The same follows if the first report the store sees is far ahead: it fixes the origin (`firstEventMs`, `:65`), and later normal reports get negative seconds below the playhead.

`event_time` is "when the Vehicle's own clock says the report happened" (`vehicle-position-event.schema.json:76`), and no layer compares it with `ingest_time`, which is in the same message. I read this from the code and did not see it in the live feed, so the likelihood is unknown. The cost when it happens is the whole SERVE-10 view.
**Fix:** Do not let one report decide the timeline. Options, in order of simplicity: take the playhead from a robust statistic (for example the 90th percentile of each vehicle's newest event time), or clamp each report's seconds to `ingest_time` plus a small tolerance before it enters `newestSeconds` and the trail. Pin it with a store test in which one vehicle reports at 10:10:00 while three others report at 10:00:00 and 10:00:05, and assert `newestEventSeconds()` stays near 5.

### WR-15: The trail constants form one concept in four top-level constants in two files (EP-13), and a shared tunable lives beside one of its users (EP-10)

**File:** `services/console-client/src/stream/vehicleStore.ts:4-6`; `services/console-client/src/map/VehicleMap.tsx:23-30,10`
**Issue:** The diff adds `TRAIL_SECONDS` and `TRAIL_MAX_POINTS` (`vehicleStore.ts:4,6`) and `TRAIL_WIDTH_PIXELS` and `TRAIL_OPACITY` (`VehicleMap.tsx:27-28`), tied only by the `TRAIL_` prefix. That is the preset's EP-13 "Bad" example almost verbatim (`TRAIL_SECONDS`, `TRAIL_MAX_POINTS`, `TRAIL_WIDTH_PIXELS`). The two vehicle-marker constants (`VEHICLE_COLOUR`, `VEHICLE_RADIUS_PIXELS`, `:23-24`) are a second group. EP-13 was added today and these lines are new in this diff, so it applies.

`TRAIL_SECONDS` is also read by two modules: `vehicleStore.ts` uses it as the store window and `VehicleMap.tsx:80` imports it as `trailLength`. EP-10 asks for a constant shared by two or more modules, or a tunable, to live in a constants module, not beside its users. The two uses must agree (a store window shorter than `trailLength` makes the tail end early), and nothing but the import ties them. `TICK_MS` (`useVehicleStream.ts:8`) and `FRAME_MS` (`VehicleMap.tsx:30`) are tunables of the same kind.
**Fix:** Add `services/console-client/src/map/trailSettings.ts` (or `src/constants.ts`) with named groups, and import it from both modules:

```ts
export const TRAIL = { SECONDS: 120, MAX_POINTS: 120, WIDTH_PIXELS: 3, OPACITY: 0.6 } as const;
export const VEHICLE_MARKER = { COLOUR: [0, 90, 170], RADIUS_PIXELS: 6 } as const;
export const REFRESH_MS = { SNAPSHOT: 1000, FRAME: 33 } as const;
```

### WR-16: New tests interleave acts and assertions and name several behaviours in one case (X-03)

**File:** `services/console-client/src/stream/useVehicleStream.test.ts:48-57,88-102`; `services/console-client/src/stream/vehicleStore.test.ts:195-204,206-224`; `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java:22-54`
**Issue:** X-03 was added today and `useVehicleStream.test.ts` is entirely new in this diff, so its cases are held to it. They break the rule's own "Bad" example:
- `:48-57` "publishes a received vehicle after the one-second tick": act (`emit`, `:52`), assert (`:53`), act (`advanceTimersByTime`, `:54`), assert (`:56`). Two acts; the `toEqual([])` at `:53` is an assertion between them, not a precondition on arranged state.
- `:88-102` "drops a message that is not valid JSON, warns, and keeps serving later messages": two acts (`:93-94` and `:99-100`), assertions between them, and three behaviours in one name. The second act depends on state the first left, which is what X-03 forbids.
- `vehicleStore.test.ts:195-204`: two calls in the act phase (`:200-201`) after an arrange that also has a precondition. `:206-224`: the act is two `apply` calls, and the case asserts two outcomes (`trails()` and `newestEventSeconds()`).
- `ThinPathEndToEndIT.java:22-54` (edited in this diff): the act `publishUntilSeen` and a second act, `topicReader().readAll()` at `:47`, with assertions between them. The name says "reaches the browser stream" and the second half asserts Kafka framing.

The single-act cases elsewhere in `vehicleStore.test.ts` show the form the rule wants.
**Fix:** Split each case so it has one act: "publishes nothing before the tick" and "publishes the vehicle at the tick"; "drops a message that is not valid JSON and warns" and "serves a valid message after an invalid one" (arrange the invalid one, act on the valid); one case each for `trails()` and `newestEventSeconds()` in the unparseable-time test; and split the e2e case into "stream event carries the example's figures" and "topic record is keyed and framed with the registry's first id".

### WR-17: The hook test runs against a hand-written `FakeEventSource`, and spies on `console.warn` (EP-01)

**File:** `services/console-client/src/stream/useVehicleStream.test.ts:5-29,39,89`
**Issue:** EP-01: "Never mock; test against an environment that replicates production." `FakeEventSource` replaces the browser's `EventSource` with a class the test wrote, so the hook's behaviour under real SSE framing, reconnect and `event`-type routing is never exercised, and the test stays green if the real `EventSource` API differs from the fake (for example the fake delivers events synchronously, a browser does not). It is the preset's `FakeDb` "Bad" case. `vi.spyOn(console, "warn").mockImplementation(...)` at `:89` is a second stub. Neither file is covered by the Playwright suite as a unit; `cluster-smoke.spec.ts` drives the real stream, but only against the live cluster and by hand.

The comment says jsdom has no `EventSource`, which is true, and gives the reason for the fake. EP-01's remedy is a real instance or a recorded real exchange, not a stand-in.
**Fix:** Serve a real SSE stream from a small Node `http` server started in the test (the repo already has the wire format in `contracts/` and `SseTestClient`), and give jsdom a real implementation (the `eventsource` package, pinned) instead of a class written here. Assert the warning through the real `console.warn` output captured by Vitest's `onConsoleLog`, or keep the spy and name it as the one accepted stub. If the project decides jsdom plus a fake is the accepted level for this unit, record that in the Constitution's testing section with its reason.

### WR-18: The 405 test claims "NoSubscriber" without asserting it, and hangs instead of failing if the endpoint streams

**File:** `services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java:71-86`
**Issue:**
- The name says `isRejectedWith405AndNoSubscriber`, but no line reads `broadcaster.subscriberCount()`, which is already autowired in this class (`:33`). A POST that returned 405 while still registering an emitter would pass.
- The request has no `.timeout(...)` and `HttpResponse.BodyHandlers.ofString()` waits for the body to end. If the controller regressed to accept POST and answered with `text/event-stream`, `send` would block for as long as heartbeats keep the stream open. The failing state of this test is a hang, not a red assertion, and `junit-platform.properties` sets no default timeout.
- `HttpClient.newHttpClient()` is created per invocation and never closed (the client is `AutoCloseable` since Java 21), so each of the three cases leaves a selector thread behind.
**Fix:**

```java
int before = broadcaster.subscriberCount();
try (HttpClient client = HttpClient.newHttpClient()) {
    HttpRequest request = HttpRequest.newBuilder(URI.create(...))
            .method(method, HttpRequest.BodyPublishers.noBody())
            .timeout(Duration.ofSeconds(5))
            .build();
    HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
    assertThat(response.statusCode()).isEqualTo(405);
    ...
}
assertThat(broadcaster.subscriberCount()).isEqualTo(before);
```

Flip check for the test: make the controller accept POST and read the case go red in 5 s.

## Info

### IN-01: Content-Security-Policy `child-src blob:` permits blob iframes the page never uses

**File:** `services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java:38`
**Category:** necessity
**Status:** still applies (file unchanged). The new deck.gl layers add no frames, so nothing here changes it.
**Issue:** `worker-src 'self' blob:` (line 37) already governs workers, so `child-src` only matters as the fallback for `frame-src`. The page has no frames (`index.html`, `App.tsx`). The directive therefore only allows `<iframe src="blob:...">`, which nothing needs. The reason it exists is not stated, and `SecurityHeadersFilterTest` does not pin it. This rests on judgment: an old browser that reads `child-src` for workers is the one reason to keep it, and no target browser is named. The directive is defense-in-depth tightening, not a defect.
**Fix:** Remove `child-src blob:` and re-run `pnpm --dir tests/browser exec playwright test`, as `LESSONS_LEARNED.md` requires for a CSP change. Or add a comment naming the browser it serves.

### IN-02: `schemas/StopEvent.avsc` and its generated classes have no consumer in Phase 1

**File:** `schemas/StopEvent.avsc` (generated code is regenerated for Java and Python by `check_schema_regen.fish`)
**Category:** necessity
**Status:** still applies (files unchanged); `contracts/event-log.json:132` still has `register_in_phase: 2`.
**Issue:** The record serves ARR/DEP reports, which `accept.py:24-26` rejects as `UNSUPPORTED_EVENT_TYPE` until Phase 2, and its subject is `register_in_phase: 2` (`event-log.json`). Every `gate --full` regenerates and diffs generated Java and Python classes for a type nothing in this phase uses, and the `hfp.stop-event.v1` topic entry has all-null decision fields. Whether this is waste or deliberate up-front contract work is a judgment, since the schema is a contract and may be cheaper to settle early. I did not find a lapse of the requirement, so this is Info.
**Fix:** Either keep it and say in the plan that early contracts are intended, or move `StopEvent.avsc` to the phase that first produces it.

### IN-03: Docker build contexts and the ingest runtime image carry material they do not need

**File:** `.dockerignore:7`; `services/hfp-feed-ingest/Dockerfile:34`
**Status:** still applies (files unchanged).
**Issue:**
- The `.dockerignore` line `console-client` matches only a top-level path of that name. No such directory exists (the client lives at `services/console-client`). The line does nothing and suggests a rule that is not there.
- The ingest Dockerfile copies the whole `hfp_feed_ingest/` package, which includes `tests/` and `tests/fixtures/`. The runtime image ships test code and fixtures (and `parsing/tests/`). They import `pytest`, which is not installed, so they are inert, but they are in the image Trivy scans and in every pod.
**Fix:** Delete the stray `.dockerignore` line, and add `**/tests` to it (the e2e reads the fixture from the source tree via `repo.root`, not from an image, so nothing depends on it). Check that `check_test_map.py` does not rely on those files being in a build context.

### IN-04: Both workflows run twice per pull-request push, and `apt-get install` has no `update`

**File:** `.github/workflows/gate.yml:6-9,41`; `.github/workflows/thin-path-e2e.yml:7-9,41`
**Status:** still applies (files unchanged).
**Issue:** Each workflow triggers on `push:` and `pull_request:` with no branch filter, so a commit on a PR branch runs each 45-minute job twice, with no `concurrency` group to cancel the superseded run. These are CI-only workflows, so `cancel-in-progress` is an optimization, not a defect. `sudo apt-get install -y fish` runs against the runner image's package index without `apt-get update`, which can fail with a 404 when the index is stale. The runner's fish may also be an older release than the 4.2.1 the scripts were written and tested on, and no step prints the version. The Constitution already notes these workflows have not run on GitHub.
**Fix:** Filter `push` to the default branch, add `concurrency: { group: ${{ github.workflow }}-${{ github.ref }}, cancel-in-progress: true }`, run `sudo apt-get update && sudo apt-get install -y fish`, and add a `fish --version` step.

### IN-05: The end-to-end topic has three partitions and is created by the test, while production has one from the manifest

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java:43,223-234`; `deploy/base/kafka/topics.yaml:13`
**Status:** still applies; lines moved by -5 after `268644b`.
**Issue:** The recorded decision is one partition (`contracts/event-log.json`), and `check_event_log_registry.py` holds the manifest to it. The e2e creates its own topic with `PARTITIONS = 3` through the Admin API, with no retention settings, so the test never exercises the deployed topic shape. The negative tests even depend on it (the comment at `ThinPathNegativeEndToEndIT.java:70-72`: "sits on another partition"). EP-01 asks for an environment that replicates production as closely as possible. Nothing holds the test's 3 to any recorded value.
**Fix:** Either read partitions and config from `contracts/event-log.json` in `createTopic`, so a change to the decision reaches the test, or state in a comment that 3 is chosen on purpose to exercise key placement and add one test class at the recorded count.

### IN-06: The map's origin is stated twice and nothing checks the two agree

**File:** `deploy/base/console-server/config.json:2`; `deploy/base/console-server/deployment.yaml:73-74`
**Status:** still applies (files unchanged).
**Issue:** `config.json` holds the style URL (`https://tiles.openfreemap.org/styles/liberty`) and the deployment holds `PLATFORM_CSP_EXTRA_ORIGINS=https://tiles.openfreemap.org`. A change to one without the other leaves a blank map with a CSP violation in the console, which no unit test sees (the browser test is run by hand and reads the origin from `config.json`, not the CSP).
**Fix:** Derive the CSP origin from `config.json` at render time (a kustomize replacement), or add a check in the gate that compares the two. A cheap form is an assertion in `check_service_accounts`-style gate code over the rendered overlay.

### IN-07: `loadClientConfig` documents "Never rejects" and contains a `throw`

**File:** `services/console-client/src/config/loadClientConfig.ts:32,41-45`; `services/console-client/src/App.tsx:13`
**Status:** still applies (`loadClientConfig.ts` unchanged; `App.tsx:13` still calls `void loadClientConfig().then(...)` with no `.catch`).
**Issue:** The doc comment promises the promise never rejects. The catch block rethrows any error that is not a `TypeError` or `SyntaxError`, per the Constitution's catch rule. `App` calls it as `void loadClientConfig().then(...)` with no `.catch`. A rethrown error becomes an unhandled rejection, and the page stays on "Loading the map configuration" with no message. I could not construct a likely error of another class from `fetch` or `response.json()` here, so this is a contract mismatch, not a demonstrated bug. `useVehicleStream.ts:46-51` uses the same rethrow shape inside an event listener.
**Fix:** Either make the contract true (map unknown errors to `{ ok: false, reason }`) or correct the comment and add a `.catch` in `App` that sets a failure result.

### IN-08: `VehicleStore` never removes a vehicle, so ended trips stay on the map and in the table

**File:** `services/console-client/src/stream/vehicleStore.ts:35-36,54-55`; `services/console-client/src/stream/useVehicleStream.ts:57-67`
**Status:** still applies; the store now also keeps a `points` map beside `latest`, and neither is ever pruned.
**Issue:** `apply` only inserts or replaces. A vehicle that stops reporting (end of service, GPS loss) remains at its last position indefinitely, and the table shows its old `event_time` as if live. Since SERVE-10, its trail also stays in `trails()` (`:99-108`), is rebuilt and copied on every tick, and is handed to the layer although it is fully faded, until the page reloads. The `README` now lists "vehicles leaving the map" as the next live-map item (`README.md:130` area, "Next: live map behaviour"), so it is scoped out for now (it is SERVE-08 in Phase 2).
**Fix:** Drop entries whose `event_time` is older than a documented limit in `snapshot()` and `trails()`, and delete the `points` entry together with the `latest` one, or record the omission beside the `README` "Not done" paragraph.

### IN-09: The schema-compatibility baseline is the schema itself on every push build

**File:** `.github/workflows/thin-path-e2e.yml:24-28`; `scripts/cluster/manage_schema_registry.py:21-24,287-289`
**Status:** still applies (files unchanged).
**Issue:** `SCHEMA_BASELINE_REF` is set only for `pull_request` events. On `push`, `check-compat` falls back to `HEAD`, so the working-tree schema is compared with itself and always passes. A breaking schema change committed straight to a branch is checked only when a PR exists, and `gate.yml` (`--full`) runs no compatibility check at all. This matches the script's documented behaviour, so it is a coverage gap, not a bug.
**Fix:** On `push`, set the baseline to the previous commit (`github.event.before`), or state in the Constitution that the check is PR-only.

### IN-10: `load_recorded_hfp.py produce --dry-run --duration` below 1 crashes

**File:** `scripts/feed/load_recorded_hfp.py:192-203`
**Status:** still applies (file unchanged).
**Issue:** `rates = [per_second[s] for s in range(int(args.duration))]` is empty when `--duration` is between 0 and 1, and `min(rates)` then raises `ValueError`. `main` validates only `duration > 0` and catches only `KafkaException`, so the user sees a traceback. For a fractional duration the list also drops the last partial second, so `min` and `max` ignore it.
**Fix:** Use `range(math.ceil(args.duration))`, and require a duration of at least 1 in `main`, or handle the empty list.

### IN-11: The README "Highlights" list reads as a showcase

**File:** `README.md:28-35`
**Status:** still applies; the section was not touched by the README edits since `d2666b6`. The project memory entry "No showcase framing in docs" confirms the preference; I read only its one-line summary.
**Issue:** Bullets such as "Tests are shown failing first" (`:34`) and "Every technology choice has an exit" (`:35`) describe process as accomplishment rather than describing what the platform does. This is a judgment about tone, not a defect in behaviour.
**Fix:** Cut the section or reduce it to measured, reader-facing facts (the capacity and disk figures) without the process claims.

### IN-12: The Schema Registry accepts schema writes from any pod, so the producer-side "cannot register" control is advisory

**File:** `deploy/base/schema-registry/deployment.yaml`; `services/hfp-feed-ingest/hfp_feed_ingest/record.py:62-70`
**Status:** still applies (files unchanged).
**Issue:** `record.py` cites T-01-21 ("a producer cannot register an unreviewed schema") and sets `auto.register.schemas: False`. That limits this client only. The registry is a ClusterIP service with no authentication and no NetworkPolicy exists in the base manifests, so any pod in the namespace can `POST /subjects/.../versions` or change a subject's compatibility. The README and Phase 1 explicitly leave authentication out, and the cluster is local, so this is accepted risk. I note only that the control is described more strongly than it holds.
**Fix:** Say "this client does not register" in the comment, or add a default-deny NetworkPolicy plus an allow rule from `hfp-feed-ingest` and `console-server` (k3s enforces NetworkPolicy), and put the registry in `READONLY` mode after `register-all` if the contract should be fixed at start.

### IN-13: `extendTrail` guards an event time that console-server can never send unparseable

**File:** `services/console-client/src/stream/vehicleStore.ts:60-64`; tests `vehicleStore.test.ts:206-234`
**Category:** necessity
**Issue:** The guard `if (!Number.isFinite(eventMs)) return;` and its two tests handle a report whose `event_time` does not parse. The server builds that field from `java.time.Instant` (`VehiclePositionEvent.java:26`) and serialises it as RFC 3339, the schema requires `format: date-time` (`vehicle-position-event.schema.json:75-79`), and `useVehicleStream.ts:44` says "console-server is the party that validates". So the unparseable state cannot come out of this stack, and the hook trusts the rest of the message (latitude, longitude, keys) without a check. The guard is the only field the client defends. It rests on a judgment about defence in depth, so this is Info, not Warning. If it is kept, it also leaves a gap: a NaN report still replaces `latest` (`:54`) before the early return, so the held position changes without a trail point.
**Fix:** Delete the guard and its two tests, or keep it and move the `latest.set` after the check so a report that cannot be placed in time is dropped whole.

### IN-14: No test pins the trail-window boundary

**File:** `services/console-client/src/stream/vehicleStore.test.ts:155-162`; production `vehicleStore.ts:84`
**Issue:** The window test uses event times 0, 60, 130 and 140 s with a 120 s window: the cutoff is 20 s, and no point sits at it. Changing `< cutoff` to `<= cutoff` (or `+ 1` on `trailSeconds`) leaves the test green, so the "flip one line" check the project requires would not turn this case red for the boundary. The other branch (`maxPoints`, `:83`) is covered with 5 points against 3.
**Fix:** Add a case with a point exactly `trailSeconds` older than the newest (for example `10:00:00` and `10:02:00` with a 120 s window) and assert that it is kept, as the code's `<` says.

### IN-15: The comment above `HELSINKI` names a check that does not exist

**File:** `services/console-client/src/map/VehicleMap.tsx:20-22`
**Issue:** The comment says "A check reads this literal from the source and compares it with the live style, so keep it a number." No script, gate step or test reads the source (`rg "building-3d|HELSINKI"` over `scripts/`, `tests/`, `.github/`, `docs/engineering-practices/` finds only `cluster-smoke.spec.ts` and this file). The real check, `cluster-smoke.spec.ts:185-196`, reads the zoom from the running map through the React fiber tree, so the "keep it a number" constraint is not needed and the reader is told a guard exists that reads text. It also runs only by hand against the live cluster (EP-04: a claim about enforcement needs the enforcement).
**Fix:** Reword to "`cluster-smoke.spec.ts` compares the opening zoom with the live style's `building-3d` minzoom (run by hand)", and drop "so keep it a number".

### IN-16: `useMemo` in `VehicleMap` cannot hit once data has arrived

**File:** `services/console-client/src/map/VehicleMap.tsx:68-93`
**Category:** necessity
**Issue:** The memo's dependency list includes `currentTime`, which is `trailPlayhead(live, now)` and `now` is refreshed every 33 ms by `useAnimationClock`. After the first snapshot, `currentTime` differs on every render, so the callback runs on every render and the memo only adds a dependency comparison. It hits only before any vehicle has reported (`currentTime` stays 0). The layers are new objects each frame either way, and deck.gl diffs them by props, so the memo guards nothing.
**Fix:** Drop `useMemo` and build the two layers inline. If the aim is to avoid recreating the layers, split the layer props that change per frame (`currentTime`) from the ones that change per snapshot (`data`) with `layer.clone({ currentTime })`.

### IN-17: `down_cluster.fish` reads Docker's answer through an unquoted substitution and reports a failed `k3d` call as "does not exist"

**File:** `scripts/cluster/down_cluster.fish:18-26`
**Issue:**
- Line 23: `test (docker inspect ... 2>/dev/null) != running`. When `docker inspect` prints nothing (the container is missing, or Docker is not answering), the substitution expands to zero arguments and `test != running` fails with `test: Missing argument at index 3` (reproduced with `fish -c 'test (echo -n) != running'`, status 1). The script prints that error and falls through to `k3d cluster stop hsl`. `up_cluster.fish:98-99` handles the same call correctly with `set -l running (...)` and `test "$running" = running`.
- Line 18: any failure of `k3d cluster list hsl` (for example Docker not reachable) prints "cluster hsl does not exist, nothing to stop" and exits 0. That is a claim the script did not check (EP-03). The consequence is small, since a cluster cannot run with Docker down, but the message is wrong.
**Fix:**

```fish
set -l running (docker inspect -f '{{.State.Status}}' k3d-hsl-serverlb 2>/dev/null)
if test "$running" != running
    echo "cluster hsl is already stopped"
    exit 0
end
```

Check `docker info >/dev/null 2>&1` first and exit 1 with "docker does not answer" so a failed `k3d cluster list` is told apart from a missing cluster.

---

_Reviewed: 2026-11-28T19:06:27Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
