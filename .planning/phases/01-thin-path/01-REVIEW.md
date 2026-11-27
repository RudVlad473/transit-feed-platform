---
phase: 01-thin-path
reviewed: 2026-11-27T21:07:49Z
depth: standard
files_reviewed: 90
files_reviewed_list:
  - .dockerignore
  - .github/workflows/gate.yml
  - .github/workflows/thin-path-e2e.yml
  - README.md
  - contracts/event-log.json
  - contracts/vehicle-position-event.schema.json
  - deploy/base/console-server/config.json
  - deploy/base/console-server/deployment.yaml
  - deploy/base/console-server/kustomization.yaml
  - deploy/base/console-server/service.yaml
  - deploy/base/hfp-feed-ingest/deployment.yaml
  - deploy/base/hfp-feed-ingest/kustomization.yaml
  - deploy/base/kafka/kafka.yaml
  - deploy/base/kafka/kustomization.yaml
  - deploy/base/kafka/nodepool.yaml
  - deploy/base/kafka/topics.yaml
  - deploy/base/schema-registry/deployment.yaml
  - deploy/base/schema-registry/kustomization.yaml
  - deploy/base/schema-registry/service.yaml
  - deploy/base/strimzi-operator/kustomization.yaml
  - deploy/base/strimzi-operator/namespace.yaml
  - deploy/k3d/cluster.yaml
  - deploy/overlays/local-operators/kustomization.yaml
  - deploy/overlays/local-services/kustomization.yaml
  - deploy/overlays/local/kustomization.yaml
  - docs/engineering-practices/CONSTITUTION.md
  - docs/engineering-practices/LESSONS_LEARNED.md
  - mise.toml
  - pyproject.toml
  - schemas/StopEvent.avsc
  - schemas/VehiclePosition.avsc
  - scripts/checks/check_event_log_registry.py
  - scripts/checks/check_python_pins.py
  - scripts/checks/check_schema_regen.fish
  - scripts/checks/gate.fish
  - scripts/checks/tests/test_check_event_log_registry.py
  - scripts/checks/tests/test_check_python_pins.py
  - scripts/cluster/build_images.fish
  - scripts/cluster/manage_schema_registry.py
  - scripts/cluster/up_cluster.fish
  - scripts/feed/load_recorded_hfp.py
  - services/console-client/Dockerfile
  - services/console-client/index.html
  - services/console-client/package.json
  - services/console-client/src/App.tsx
  - services/console-client/src/config/loadClientConfig.test.ts
  - services/console-client/src/config/loadClientConfig.ts
  - services/console-client/src/main.tsx
  - services/console-client/src/map/VehicleMap.tsx
  - services/console-client/src/stream/useVehicleStream.ts
  - services/console-client/src/stream/vehicleStore.test.ts
  - services/console-client/src/stream/vehicleStore.ts
  - services/console-client/src/styles.css
  - services/console-client/src/table/VehicleTable.test.tsx
  - services/console-client/src/table/VehicleTable.tsx
  - services/console-client/tsconfig.json
  - services/console-client/vite.config.ts
  - services/console-server/Dockerfile
  - services/console-server/build.gradle.kts
  - services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java
  - services/console-server/src/main/resources/application.yml
  - services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java
  - services/hfp-feed-ingest/Dockerfile
  - services/hfp-feed-ingest/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/hfp_feed_ingest/accept.py
  - services/hfp-feed-ingest/hfp_feed_ingest/health.py
  - services/hfp-feed-ingest/hfp_feed_ingest/log.py
  - services/hfp-feed-ingest/hfp_feed_ingest/normalize.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/feed_payload.py
  - services/hfp-feed-ingest/hfp_feed_ingest/parsing/topic.py
  - services/hfp-feed-ingest/hfp_feed_ingest/record.py
  - services/hfp-feed-ingest/hfp_feed_ingest/settings.py
  - services/hfp-feed-ingest/pyproject.toml
  - settings.gradle.kts
  - tests/browser/cluster-smoke.spec.ts
  - tests/browser/package.json
  - tests/browser/playwright.config.ts
  - tests/browser/tsconfig.json
  - tests/e2e/build.gradle.kts
  - tests/e2e/src/test/java/dev/transitfeed/e2e/HslExample.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/PushContract.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/SseClient.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java
  - tests/e2e/src/test/java/dev/transitfeed/e2e/TopicReader.java
  - tests/e2e/src/test/resources/junit-platform.properties
  - tests/e2e/src/test/resources/mosquitto.conf
findings:
  critical: 0
  warning: 13
  info: 12
  total: 25
  necessity: 3
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-11-27T21:07:49Z
**Depth:** standard
**Files Reviewed:** 90
**Status:** issues_found

## Summary

I read every listed file in full, then judged them against `CLAUDE.md`, the Constitution, `ENGINEERING_PREFERENCES.md` (X-01, X-02) and the preset's EP-01 to EP-12. I also read the necessity rubric and the CI/CD rubric before classifying.

No finding is Critical. I found no injection path, no hardcoded secret, and no authentication bypass in the reviewed files. The parse boundary in `hfp-feed-ingest` is sound. Two findings are checked against library source in the project's `.venv` (paho-mqtt) rather than from memory (WR-01, WR-02).

The weak points are these:
- The ingest process's failure handling at the paho callback boundary (WR-01, WR-02, WR-06).
- A producer setting that undercuts the ordering guarantee the design is built around (WR-03).
- A cluster script that does not do what its header says on a second run (WR-04).
- End-to-end tests that can pass without proving the thing they name (WR-08 to WR-10).

Checked and found sound, so not reported:
- The `exposed-services` yq expression in `gate.fish`. I ran it on a crafted multi-document input holding a NodePort, a LoadBalancer, an Ingress and a non-internal Kafka listener, and it listed all four.
- The fail-closed behaviour of `set -l x (kustomize build ... | string collect); or return 1` on empty output (fish 4.2.1).
- The topic-name regex and the pin regex in the two check scripts, against their tests.

Not reviewed: generated code, the vendored Strimzi manifest, and the Java sources of `console-server` other than `SecurityHeadersFilter`. They were outside the supplied list. The `hfp-feed-ingest` test files and `check_workload_spec.py`, `check_image_digests.py`, `check_test_map.py` and `repo_tree.py` were also outside the list. Nothing was run beyond the two verifications above. In particular I did not run the gate, the Java suites or the cluster.

No external-reviewer evidence or structural findings were supplied.

## Warnings

### WR-01: An exception from `record()` leaves paho's loop, ends the process and skips the flush

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/__main__.py:68-74` (with `record.py:89-121`)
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
**Issue:** The key and partitioner are treated as a one-way door for "per-Vehicle ordering" (`record.py:29-30`, README table row 2, `event-log.json`). The Producer config sets `acks=all`, `linger.ms` and compression, but not `enable.idempotence`. librdkafka's default for it is false. With idempotence off and retries on (the default), a failed first batch that is retried after a second batch has been sent lands after it in the same partition. The partitioner check (`check_event_log_registry.py`) pins `partitioner` and nothing about ordering.

The console store masks it for the map, because it compares `event_time`. The log is the product, and Phase 2 processors read it in offset order.
**Fix:** Add `"enable.idempotence": True` to the producer config. librdkafka then enforces `acks=all` and bounds in-flight requests so retries cannot reorder. If idempotence is deliberately left off, record that in the `record.py` comment, since the current comment promises ordering that the config does not guarantee.

### WR-04: A second `up_cluster.fish` run does not roll the pods onto rebuilt `:dev` images

**File:** `scripts/cluster/up_cluster.fish:178-188` (header claim at `:7-8`)
**Issue:** The script rebuilds the three images, runs `k3d image import`, then applies `local-services`. Both Deployments name a constant tag with `imagePullPolicy: Never` (`deployment.yaml:27-28` in `hfp-feed-ingest` and `console-server`). When only the code changed, the applied manifest is byte-identical, so Kubernetes starts no new ReplicaSet and the running pods keep the old image. The header says a second run "changes nothing that did not change", which is true of the manifest and false of the running code. A developer who edits and re-runs sees the old behaviour. `rg "rollout restart"` over `scripts/`, the engineering-practices docs and the README finds nothing.
**Fix:** After step 8, restart the workloads whose image id changed. The simplest form is `kubectl --context k3d-hsl -n $namespace rollout restart deploy/hfp-feed-ingest deploy/console-server` before the rollout wait. A tighter form stamps `docker image inspect -f '{{.Id}}'` into a pod-template annotation so an unchanged image does not restart. This cannot be unit-tested. Run it once on a running cluster after a code change and record that.

### WR-05: Runtime image of `hfp-feed-ingest` pins exact Debian package versions and runs `apt-get` in the final stage

**File:** `services/hfp-feed-ingest/Dockerfile:27-31`
**Issue:** The layer installs `libpam-modules=1.5.2-6+deb12u3` and three siblings by exact version after `apt-get update`. Two problems follow.

First, the build is not idempotent over time. When Debian's security archive supersedes that version, the `=...deb12u3` pin stops resolving and the image build fails. That takes down `gate --e2e`, `gate --scan` and `up_cluster.fish` together. The comment says to remove the layer once the base digest is newer, but nothing detects that moment.

Second, Constitution Section 4 states every image has "a final stage without a package installer". This final stage runs one. `apt` stays in a Debian slim base regardless, but the claim is not literally true and the layer is a runtime-stage `apt-get`.
**Fix:** Move the upgrade to a build-only stage or pick a base digest that already carries the fix, and drop the layer. Until then, add a check that fails when the pinned version is no longer older than the base's installed version, so the layer cannot silently rot. Or reword the Constitution sentence to name this accepted exception with the CVE and an expiry, as the trivy policy does.

### WR-06: Liveness treats upstream silence as a hung process, so a feed or broker outage restarts the pod in a loop

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/health.py:14,41-42`; `deploy/base/hfp-feed-ingest/deployment.yaml:47-53`
**Issue:** `is_live` is true only if a connect, a disconnect or a message was seen within 120 s. During a real outage (the HSL broker down, or reconnect attempts failing) paho emits none of those: `on_disconnect` fires once, and `on_connect_fail` is not wired. Liveness then fails 120 s in, and after three failed probes (20 s apart) the kubelet kills a process that was healthy and retrying correctly. The restart repeats `Recorder.from_settings`, hits the same outage, and suffers kubelet back-off that grows to 5 minutes, which delays recovery after the feed returns. The docstring intends "a hung MQTT loop is restarted", but the signal cannot tell a hung loop from a quiet or unreachable upstream.
**Fix:** Drive liveness from the loop's own progress. For example, stamp `HealthState` from `on_connect_fail` and from a periodic loop heartbeat (paho's `on_log` at the retry points, or a `threading.Timer`-free check on `client.is_connected()` plus reconnect-attempt count), so reconnect attempts count as alive. Keep readiness as the signal for "not receiving". Add a test in `test_health.py` that a long disconnected period with recorded reconnect attempts stays live.

### WR-07: Impossible-state guard: `HealthState._has_producer` can never be observed false

**File:** `services/hfp-feed-ingest/hfp_feed_ingest/health.py:25,38-39,45` (call site `__main__.py:38-42`)
**Category:** necessity
**Issue:** `is_ready` requires `_has_producer`, and the docstring says this keeps traffic away "from a pod that cannot yet do its job". But `main` calls `health.producer_ready()` at line 39 before `serve_health` is even constructed (line 41). If `Recorder.from_settings` raises, the process exits before any probe can be answered. No code path resets the flag. So no probe can ever read `_has_producer == False`; the state is unreachable at the only place it is read. Proven from the repository: the only non-test call is `__main__.py:39`, and `rg "_has_producer|producer_ready"` finds no other writer.
**Fix:** Delete `_has_producer` and `producer_ready()` and let `is_ready` return `_is_connected`. If a real producer-health signal is wanted later (a delivery-failure counter, for example), add it then with a writer that can set it false, and record that intent in the plan rather than as a dormant branch.

### WR-08: `runRegistryCommand` reads the whole output before waiting, so its 60-second timeout can never fire

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java:274-279`
**Issue:** `process.getInputStream().readAllBytes()` blocks until the process closes its stdout, which for a hung child means never. `process.waitFor(60, SECONDS)` on the next line is reached only after the child has already exited, so `destroyForcibly()` is dead code. A hang in `uv`, in the registry call, or in `git` leaves the test JVM blocked until the CI job's 45-minute timeout. The 30 s urllib timeout in the script makes this rare, not impossible: `uv run` resolution and the `git` subprocess have none that reaches here.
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

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java:82,128-131`; evidence `scripts/cluster/up_cluster.fish:156-175`
**Issue:** `up_cluster.fish` documents that `GET /subjects` answers before the registry elects its leader, and that a config update in that window is answered 500 "leader is unknown" (50004). It therefore retries the pair six times at 10 s intervals. The e2e stack waits for the registry with the same `Wait.forHttp("/subjects")` and then calls `register-all` exactly once, with no retry. `register-all` starts with `PUT /config/<subject>`, which is the call that fails. A start that loses that race fails every test class with an `IllegalStateException` from `@BeforeAll`. I did not reproduce the race. The evidence is the repository's own comment against the e2e's identical wait condition.
**Fix:** Retry `register-all` inside `registerSchemas` (the call is idempotent, as `start()` already proves by running it twice), or move the retry into `manage_schema_registry.py register-all` so both callers get it and `up_cluster.fish` can drop its loop.

### WR-10: Two negative end-to-end tests can pass without the system ever having received the report they claim was rejected

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java:29-54, 56-79`
**Issue:** `reportWithoutCoordinates_isNotPushed` publishes the coordinate-less report once, by QoS 0 `mosquitto_pub`, then publishes the control vehicle until it is seen, sleeps a fixed 2 s, and asserts the first vehicle never appeared. If the first publish is lost, or the ingest drops it for a different reason, or the consumer simply has not read that partition yet, the assertion still holds. Nothing proves the record reached Kafka with null coordinates, which is the precondition that makes "not pushed" mean "the server dropped it". The same shape applies to the malformed payloads in `malformedPayload_isDropped_andIngestStaysReady`: nothing shows the three malformed messages were consumed and refused (the ingest logs a `parse_failure` line that no test reads). The `pause(2s)` is an unstated bound on the consumer's lag.

Under the project's "Test tasks" rule, flipping the server's drop rule would turn the first test red, but flipping the ingest's parse rejection may not turn the second red. The first test's passing proves less than its name says.
**Fix:** In `reportWithoutCoordinates_isNotPushed`, read the topic with `stack.topicReader()` until a record for `withoutCoordinates` with null `latitude` and `longitude` is present, and only then assert the stream stayed silent. That also replaces the fixed sleep with a condition. For the malformed case, assert on the ingest container's log (`parse_failure` with the three reasons) or on a counter. Run the flip for each as the plan requires.

### WR-11: "Vehicles move" samples the first 20 table rows, which are the same lowest-numbered vehicles on every run

**File:** `tests/browser/cluster-smoke.spec.ts:28-40,71-90`
**Issue:** The table rows are sorted by key (`vehicleStore.ts:22-26`), and `samplePositions` takes `elements.slice(0, 20)`. Those are always the vehicles of the lowest operator number present, not a random or active sample. If those 20 are parked at a depot, or it is the quiet hours of the Helsinki night, none changes position in 30 s and the test fails although the platform is correct. `retries: 1` in `playwright.config.ts` hides some of this and doubles the 90-second run when it fails. The test is time-of-day and operator dependent. It was only run in the daytime that the plan ran.
**Fix:** Sample across the whole list (take every Nth row, or pick the vehicles whose `speed_ms` is above a threshold by reading a speed column) and require movement among those. Alternatively compare the set of positions across all rows, not the first 20.

### WR-12: `load_recorded_hfp.py produce` deletes and recreates whatever topic `--topic` names

**File:** `scripts/feed/load_recorded_hfp.py:215-227, 252` (docstring `:17`)
**Issue:** `create_topic` deletes an existing topic of that name, with no confirmation and no guard on the name. Pointed at the cluster by a port-forward with `--topic hfp.vehicle-position.v1`, it destroys up to two days of the event log, which the platform's retention decision exists to protect. The Strimzi topic operator would then recreate an empty topic from the manifest, so the loss is silent. The script is a SPIKE-02 load generator. The docstring says it recreates the topic, but nothing stops a typo or a copied command line from hitting a real topic.
**Fix:** Refuse any topic that does not start with a spike prefix (for example `spike.`), and exit 2 with a message:

```python
if not args.topic.startswith("spike."):
    print("--topic must start with spike.; produce deletes and recreates it", file=sys.stderr)
    return 2
```

Add a test for the refusal (the script has no test file today).

### WR-13: README states things the repository contradicts

**File:** `README.md:104,116,126,151-154`
**Issue:**
- Line 116 says "The one-command cluster start is not finished (plan 01-16 of 17)". Constitution Section 6 and the git history (`docs(01-17): complete the browser check`) say it runs and was timed at 552 s.
- Lines 33 and 126 say the gate has "20 steps". `gate.fish --full` as written runs 27 (17 fast, 8 more in full, then OSV-Scanner and Trivy). I counted the `step` lines at `gate.fish:235-270`.
- The status checklist at 151-154 leaves plans 01-15, 01-16 and 01-17 unchecked.
- Line 104 says the schema compatibility check "lands in plan 01-15", but `check-compat` already runs in `ThinPathStack.start()` and `up_cluster.fish`.

A reader following the quick start is told the main deliverable does not work.
**Fix:** Update those four places, and have the step count derive from the gate (or drop the number). The Constitution already states the facts, so link to Section 6 instead of restating.

## Info

### IN-01: Content-Security-Policy `child-src blob:` permits blob iframes the page never uses

**File:** `services/console-server/src/main/java/dev/transitfeed/console/web/SecurityHeadersFilter.java:38`
**Category:** necessity
**Issue:** `worker-src 'self' blob:` (line 37) already governs workers, so `child-src` only matters as the fallback for `frame-src`. The page has no frames (`index.html`, `App.tsx`). The directive therefore only allows `<iframe src="blob:...">`, which nothing needs. The reason it exists is not stated, and `SecurityHeadersFilterTest` does not pin it. This rests on judgment: an old browser that reads `child-src` for workers is the one reason to keep it, and no target browser is named. The directive is defense-in-depth tightening, not a defect.
**Fix:** Remove `child-src blob:` and re-run `pnpm --dir tests/browser exec playwright test`, as `LESSONS_LEARNED.md` requires for a CSP change. Or add a comment naming the browser it serves.

### IN-02: `schemas/StopEvent.avsc` and its generated classes have no consumer in Phase 1

**File:** `schemas/StopEvent.avsc` (generated code is regenerated for Java and Python by `check_schema_regen.fish`)
**Category:** necessity
**Issue:** The record serves ARR/DEP reports, which `accept.py:24-26` rejects as `UNSUPPORTED_EVENT_TYPE` until Phase 2, and its subject is `register_in_phase: 2` (`event-log.json`). Every `gate --full` regenerates and diffs generated Java and Python classes for a type nothing in this phase uses, and the `hfp.stop-event.v1` topic entry has all-null decision fields. Whether this is waste or deliberate up-front contract work is a judgment, since the schema is a contract and may be cheaper to settle early. I did not find a lapse of the requirement, so this is Info.
**Fix:** Either keep it and say in the plan that early contracts are intended, or move `StopEvent.avsc` to the phase that first produces it.

### IN-03: Docker build contexts and the ingest runtime image carry material they do not need

**File:** `.dockerignore:7`; `services/hfp-feed-ingest/Dockerfile:34`
**Issue:**
- The `.dockerignore` line `console-client` matches only a top-level path of that name. No such directory exists (`ls` of the repo root; the client lives at `services/console-client`). The line does nothing and suggests a rule that is not there.
- The ingest Dockerfile copies the whole `hfp_feed_ingest/` package, which includes `tests/` and `tests/fixtures/`. The runtime image ships test code and fixtures (and `parsing/tests/`). They import `pytest`, which is not installed, so they are inert, but they are in the image Trivy scans and in every pod.
**Fix:** Delete the stray `.dockerignore` line, and add `**/tests` to it (the e2e reads the fixture from the source tree via `repo.root`, not from an image, so nothing depends on it). Check that `check_test_map.py` does not rely on those files being in a build context.

### IN-04: Both workflows run twice per pull-request push, and `apt-get install` has no `update`

**File:** `.github/workflows/gate.yml:6-9,41`; `.github/workflows/thin-path-e2e.yml:7-9,41`
**Issue:** Each workflow triggers on `push:` and `pull_request:` with no branch filter, so a commit on a PR branch runs each 45-minute job twice, with no `concurrency` group to cancel the superseded run. These are CI-only workflows, so `cancel-in-progress` is an optimization, not a defect. `sudo apt-get install -y fish` runs against the runner image's package index without `apt-get update`, which can fail with a 404 when the index is stale. The runner's fish may also be an older release than the 4.2.1 the scripts were written and tested on, and no step prints the version. The Constitution already notes these workflows have not run on GitHub.
**Fix:** Filter `push` to the default branch, add `concurrency: { group: ${{ github.workflow }}-${{ github.ref }}, cancel-in-progress: true }`, run `sudo apt-get update && sudo apt-get install -y fish`, and add a `fish --version` step.

### IN-05: The end-to-end topic has three partitions and is created by the test, while production has one from the manifest

**File:** `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathStack.java:43,228-239`; `deploy/base/kafka/topics.yaml:13`
**Issue:** The recorded decision is one partition (`contracts/event-log.json`), and `check_event_log_registry.py` holds the manifest to it. The e2e creates its own topic with `PARTITIONS = 3` through the Admin API, with no retention settings, so the test never exercises the deployed topic shape. The negative tests even depend on it (the comment at `ThinPathNegativeEndToEndIT.java:70-72`: "sits on another partition"). EP-01 asks for an environment that replicates production as closely as possible. Nothing holds the test's 3 to any recorded value.
**Fix:** Either read partitions and config from `contracts/event-log.json` in `createTopic`, so a change to the decision reaches the test, or state in a comment that 3 is chosen on purpose to exercise key placement and add one test class at the recorded count.

### IN-06: The map's origin is stated twice and nothing checks the two agree

**File:** `deploy/base/console-server/config.json:2`; `deploy/base/console-server/deployment.yaml:73-74`
**Issue:** `config.json` holds the style URL (`https://tiles.openfreemap.org/styles/liberty`) and the deployment holds `PLATFORM_CSP_EXTRA_ORIGINS=https://tiles.openfreemap.org`. A change to one without the other leaves a blank map with a CSP violation in the console, which no unit test sees (the browser test is run by hand and reads the origin from `config.json`, not the CSP).
**Fix:** Derive the CSP origin from `config.json` at render time (a kustomize replacement), or add a check in the gate that compares the two. A cheap form is an assertion in `check_service_accounts`-style gate code over the rendered overlay.

### IN-07: `loadClientConfig` documents "Never rejects" and contains a `throw`

**File:** `services/console-client/src/config/loadClientConfig.ts:32,41-45`; `services/console-client/src/App.tsx:13`
**Issue:** The doc comment promises the promise never rejects. The catch block rethrows any error that is not a `TypeError` or `SyntaxError`, per the Constitution's catch rule. `App` calls it as `void loadClientConfig().then(...)` with no `.catch`. A rethrown error becomes an unhandled rejection, and the page stays on "Loading the map configuration" with no message. I could not construct a likely error of another class from `fetch` or `response.json()` here, so this is a contract mismatch, not a demonstrated bug.
**Fix:** Either make the contract true (map unknown errors to `{ ok: false, reason }`) or correct the comment and add a `.catch` in `App` that sets a failure result.

### IN-08: `VehicleStore` never removes a vehicle, so ended trips stay on the map and in the table

**File:** `services/console-client/src/stream/vehicleStore.ts:12-19`; `services/console-client/src/stream/useVehicleStream.ts:43-48`
**Issue:** `apply` only inserts or replaces. A vehicle that stops reporting (end of service, GPS loss) remains at its last position indefinitely, and the table shows its old `event_time` as if live. `CONTEXT.md` distinguishes Vehicle age from Staleness, and this phase is the thin path, so Flagged and staleness handling is plausibly Phase 2 (the schema's `$comment` says so for coordinates). I mention it because the table is titled "Live vehicles" today. I could not read `CONTEXT.md` or the roadmap, so I cannot say whether the omission is scoped out.
**Fix:** Drop entries whose `event_time` is older than a documented limit in `snapshot()`, or record the omission as a known Phase 2 item beside the `README` "Not done" paragraph.

### IN-09: The schema-compatibility baseline is the schema itself on every push build

**File:** `.github/workflows/thin-path-e2e.yml:24-28`; `scripts/cluster/manage_schema_registry.py:21-24,287-289`
**Issue:** `SCHEMA_BASELINE_REF` is set only for `pull_request` events. On `push`, `check-compat` falls back to `HEAD`, so the working-tree schema is compared with itself and always passes. A breaking schema change committed straight to a branch is checked only when a PR exists, and `gate.yml` (`--full`) runs no compatibility check at all. This matches the script's documented behaviour, so it is a coverage gap, not a bug.
**Fix:** On `push`, set the baseline to the previous commit (`github.event.before`), or state in the Constitution that the check is PR-only.

### IN-10: `load_recorded_hfp.py produce --dry-run --duration` below 1 crashes

**File:** `scripts/feed/load_recorded_hfp.py:192-203`
**Issue:** `rates = [per_second[s] for s in range(int(args.duration))]` is empty when `--duration` is between 0 and 1, and `min(rates)` then raises `ValueError`. `main` validates only `duration > 0` and catches only `KafkaException`, so the user sees a traceback. For a fractional duration the list also drops the last partial second, so `min` and `max` ignore it.
**Fix:** Use `range(math.ceil(args.duration))`, and require a duration of at least 1 in `main`, or handle the empty list.

### IN-11: The README "Highlights" list reads as a showcase

**File:** `README.md:28-35`
**Issue:** The project's memory records a preference to keep the portfolio, CV or show-off motive out of all project documents. I saw only that entry's one-line summary, not the file. Bullets such as "Tests are shown failing first" and "Every technology choice has an exit" describe process as accomplishment rather than describing what the platform does. This is a judgment about tone, not a defect in behaviour.
**Fix:** Read the memory entry and, if it applies, cut the section or reduce it to measured, reader-facing facts (the capacity and disk figures) without the process claims.

### IN-12: The Schema Registry accepts schema writes from any pod, so the producer-side "cannot register" control is advisory

**File:** `deploy/base/schema-registry/deployment.yaml`; `services/hfp-feed-ingest/hfp_feed_ingest/record.py:62-70`
**Issue:** `record.py` cites T-01-21 ("a producer cannot register an unreviewed schema") and sets `auto.register.schemas: False`. That limits this client only. The registry is a ClusterIP service with no authentication and no NetworkPolicy exists in the base manifests, so any pod in the namespace can `POST /subjects/.../versions` or change a subject's compatibility. The README and Phase 1 explicitly leave authentication out, and the cluster is local, so this is accepted risk. I note only that the control is described more strongly than it holds.
**Fix:** Say "this client does not register" in the comment, or add a default-deny NetworkPolicy plus an allow rule from `hfp-feed-ingest` and `console-server` (k3s enforces NetworkPolicy), and put the registry in `READONLY` mode after `register-all` if the contract should be fixed at start.

---

_Reviewed: 2026-11-27T21:07:49Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
