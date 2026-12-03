# Phase 2: Feed emulator and test restructure - Research

**Researched:** 2026-12-03
**Domain:** Kustomize test overlay on k3d, MQTT feed emulation, property-based testing (Python, Java, TypeScript), test relocation, pipes-and-filters refactor
**Confidence:** HIGH for the in-repo findings and the probes; LOW for run times and for the browser observation method, which were not run against the cluster

The cluster stayed paused. Nothing here was run against it. Probes ran on scratch copies under `build/research-02/` (removed afterwards), in throwaway containers, and with `kustomize build`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Test mode and the live feed
- **D-01:** One command applies the test overlay, runs the tests and restores the real overlay, also on failure. A second
  command leaves test mode on for manual play.

#### Scenarios
- **D-02:** A scenario is data in one JSON format, the only contract the publisher reads. Its model is designed with the
  `data-modeling` skill.
- **D-03:** Tests mostly generate scenarios (property testing) and assert rules that always hold: the event log keeps every
  copy sent; one vehicle per identity on the map; a scenario with and without repeats gives the same trails. The user: "it's
  better for it to be a somekind of mapping where the actual results are being generated, i.e. property testing".
- **D-04:** Hypothesis inside `hfp-feed-ingest`, a Java property-testing library (to be chosen) inside `console-server`,
  fast-check for the browser tests. Many cases at service level; only a few generated runs on the full stack, beside fixed
  hand-written examples. Every run prints its seed.
- **D-05:** An assertion never recomputes the code's logic to get its expected value; use counts and comparisons.

#### Refactor
- **D-06:** The pipes and filters refactor comes after the restructured tests are in place. Scope:
  `.planning/todos/pending/2026-12-03-fold-the-pipes-and-filters-refactor-into-phase-2.md`.

### Claude's Discretion
- The host reaches Mosquitto by port-forward, so no new port is exposed.
- How a test reads the event log, and how many generated full-stack runs fit this host.

### Deferred Ideas (OUT OF SCOPE)
Property tests for duplicate removal and impossible jumps belong to Phase 3's `refinement-processor`.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (short; full text in REQUIREMENTS.md) | Research support |
|----|----------------------------------------------------|------------------|
| EMU-01 | A script publishes scenarios given as data; model designed with `data-modeling` | Patterns 3 and 4; model requirements list |
| EMU-02 | Test overlay adds Mosquitto; boolean test setting, off by default, logged at startup | Patterns 1 and 2; Pitfalls 1, 2, 3, 5 |
| VER-11 | Playwright end-result tests against the whole stack; duplicates assert today's behaviour | Patterns 5 and 6; Pitfalls 6, 7, 8 |
| VER-12 | Each service's integration tests live inside the service | Pattern 7; Validation Architecture |
| VER-13 | `tests/e2e`, its gate mode and CI workflow removed after each case has a new home | Pattern 8; Pitfall 4 |

ROADMAP Phase 2 success criterion 6 (VER-05 G1: foreign bytes then a valid record, in `console-server`) is covered under Pattern 7.
</phase_requirements>

## Summary

The overlay itself is easy and was rendered in a scratch copy: a `deploy/overlays/test` that includes `local-services`, adds a Mosquitto base and merges one literal into the ingest ConfigMap changes only that ConfigMap's name and value in the existing services. The hard parts are around it, and five of them would break the phase if planned from the requirement text alone:

1. **Test mode breaks the cluster tooling.** `with_cluster.fish` calls the cluster healthy only when the topic's end offset advances. In test mode nothing advances it.
2. **The ingest restarts itself in test mode.** Liveness fails after 120 s without a message, and a quiet Mosquitto sends none.
3. **The pinned Mosquitto image fails the project's image scan** (7 HIGH findings, all with fixes, no newer official tag).
4. **`tests/e2e` and its workflow carry duties that are not among the five cases:** the only CI run of the schema compatibility check (EVT-05) and the only per-push image build and scan.
5. **The ingest can raise on feed input that parses** (an `oper` beyond int32, a `tst` that overflows on UTC conversion), which the Hypothesis tests of D-04 are likely to find.

For Java, use **jetCheck 0.3.0**. Do not use jqwik: from 1.10 its maintainer forbids use with AI agents and the library writes output aimed at them, and it is in maintenance mode.

**Primary recommendation:** plan in this order: test setting, liveness rule, overlay and runner; then scenario model and publisher; then Playwright and service tests; then remove `tests/e2e` (after giving EVT-05 and the image scan a home); then the two refactors.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary | Rationale |
|------------|--------------|-----------|-----------|
| Feed emulation (publish a scenario) | Host script (`scripts/feed/`) | Mosquitto in the cluster | Only the external producer is replaced |
| Broker selection | `hfp-feed-ingest` settings | Test overlay sets one variable | Real overlay never sets it |
| Test mode on and off | `scripts/cluster/` | Kustomize overlays | Same place as the open/close rules |
| "Event log keeps every copy" | Event log (read with Kafka tools) | Playwright asserts | Kafka is cluster-internal |
| "One vehicle per identity, no extra trail point" | Browser | none | Today the rule lives in `vehicle-state.ts` |
| Foreign bytes then valid record | `console-server` integration test | none | One-service concern |
| Malformed feed message | `hfp-feed-ingest` tests | one fixed full-stack example | One-service concern |

## Project Constraints (from CLAUDE.md and the engineering documents)

- Add `@docs/engineering-practices/CONSTITUTION.md` to the `<context>` of every plan that touches scaffolding, tooling, CI or deploy config. Run `rushmore update` before shipping (new overlay, new libraries, removed gate mode, new port types).
- Each task that adds a test flips one line of production code, shows red, restores, shows green; the SUMMARY names the line. A slow end-to-end test flips one line per scenario.
- Expected values are literals or spec values, never read from fixture or harness (`X-02`).
- Phase verification runs `/review-tests --depth full` over every added test file and `/rushmore review` over the phase diff, giving it `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`.
- Plan-checker runs once, one revision at most. At most 2 subagents at a time.
- A rule a tool enforces is defined by the tool's config, not restated in the Constitution.
- New third-party image: pin by digest, blocking human approval, add to a rendered overlay, `gate.fish --remote-images`; a finding with a fix is fixed, not accepted (Constitution Section 4).
- New Python dependencies are `name==version`; check scripts are `check_<what>.py|.fish`, exit 0/1/2, tested; fish scripts have no `set -e`.
- Global rules: fish for new scripts, `StrEnum` for new Python enums, no push, no `--no-verify`, no showcase framing in documents.

## Standard Stack

### Core

| Library | Version | Purpose | Notes |
|---------|---------|---------|-------|
| `hypothesis` | 6.170.27 (PyPI, MPL-2.0, `>=3.11`) | Property tests in the ingest | Probed this session [VERIFIED: PyPI JSON + probe] |
| `org.jetbrains:jetCheck` | 0.3.0 (Maven Central, Apache-2.0, Java 8+) | Property tests in `console-server` | Plain library called from a JUnit test, so no engine to clash with JUnit 6. One dependency: `org.jetbrains:annotations` [VERIFIED: POM] |
| `fast-check` | 4.11.0 (npm `latest`, MIT) | Generated scenarios in `tests/browser` | `5.0.0-beta` is `next`; stay on 4.x [VERIFIED: npm view] |
| `import-linter` | 2.17 (PyPI, BSD-2) | Layering contract in the ingest | Contract probed on 2.15, not 2.17 |
| `eclipse-mosquitto` | 2.0.23 `@sha256:6a332cc7a8dbe011cbc076180cbb76b37c6f0f55809682ea08e7980ef0112ad9` | Test broker | Same digest as `ThinPathStack.java:59-60`. See Pitfall 3 |
| `paho-mqtt` | 2.2.0 (already locked) | Publisher | `scripts/feed/sample_hfp.py` pins 2.1.0 in its PEP 723 block; use the service's 2.2.0 |
| `org.testcontainers:testcontainers-kafka` | 2.0.5 | `console-server` integration test | Spring Boot 4.2.0's BOM manages testcontainers 2.0.5, JUnit 6.1.3, jackson-2-bom 2.21.8 [VERIFIED: spring-boot-dependencies-4.2.0.pom] |

### Alternatives considered (Java library, the one choice D-04 left open)

| Library | Status (GitHub/Maven, read 2026-12-03) | Why not |
|---------|----------------------------------------|---------|
| jqwik 1.10.2 (EPL-2.0) | Maintenance mode. From 1.10 an "Anti-AI Usage Clause"; engine writes a line to stdout aimed at AI agents (1.10.0's line was destructive). | This project is built and tested by AI agents. [CITED: jqwik.net/release-notes.html, blog.johanneslink.net/2026/06/09/the-jqwik-anti-ai-affair] Do not add any jqwik version |
| hegel-java (`dev.hegel:hegel`, `hegel-jna`; MIT) | Active, pre-1.0 (0.14.4), several releases a week; plain `hegel` needs Java 22+, `hegel-jna` Java 17+; native engine | Churn and a native dependency |
| junit-quickcheck (MIT) | Last push 2024-11 | Stale |
| QuickTheories (Apache-2.0) | Last push 2020-10 | Abandoned |

jetCheck is small (101 stars) and says it is "by no means supposed to be feature-complete". That is enough for generating `PositionReport` lists.

**Installation:**

```bash
uv add --project services/hfp-feed-ingest --group dev hypothesis==6.170.27 import-linter==2.17
pnpm --dir tests/browser add -D fast-check@4.11.0
# console-server/build.gradle.kts:
#   testImplementation("org.jetbrains:jetCheck:0.3.0")
#   testImplementation("org.testcontainers:testcontainers-kafka")
# then: ./gradlew :console-server:dependencies --write-locks
```

## Package Legitimacy Audit

`gsd-tools query package-legitimacy check` has no Maven ecosystem, so the two Maven artifacts have no seam verdict.

| Package | Registry | Latest release | Source repo | Verdict | Disposition |
|---------|----------|----------------|-------------|---------|-------------|
| hypothesis | PyPI | 2026-11-30 | HypothesisWorks/hypothesis (Context7) | SUS (too-new, unknown downloads, no repo in metadata) | Keep; human checkpoint |
| import-linter | PyPI | 2026-11-18 | import-linter/import-linter (Context7) | SUS (same reasons) | Keep; human checkpoint |
| fast-check | npm | 2026-11-21, 70M/wk | dubzzz/fast-check | SUS (too-new); no postinstall in `scripts` | Keep; human checkpoint |
| paho-mqtt | PyPI | already installed | eclipse-paho/paho.mqtt.python | SUS (too-new) | Already locked |
| jetCheck 0.3.0 | Maven | 2026-07 | JetBrains/jetCheck | not covered; jar SHA-1 matched Central | Human checkpoint |
| testcontainers-kafka 2.0.5 | Maven | used by `tests/e2e` today | testcontainers/testcontainers-java | not covered | Already approved in Phase 1 |
| testcontainers (PyPI) | PyPI | 4.15.0 | testcontainers/testcontainers-python | SUS | Needed after D-10 (was: not recommended); approval in plan 02-01, used in plan 02-09 |

**Removed for [SLOP]:** none. **Flagged [SUS]:** hypothesis, import-linter, fast-check. The planner adds one blocking `checkpoint:human-verify` covering these, jetCheck and the Mosquitto image (the Phase 1 pattern, plan 01-01).

## Architecture Patterns

### System diagram (test mode)

```text
scenario.json --(fixed file, or generated by fast-check)--> publish_scenario.py
      |  127.0.0.1:<port>  (kubectl port-forward svc/mosquitto)
      v
  Mosquitto (ClusterIP, test overlay only) --> hfp-feed-ingest (TEST_ENVIRONMENT=true)
                                                   |
                                                   v
                                      hfp.vehicle-position.v1 ----> console-server --SSE--> browser
                                                   |                                         |
                               Playwright: count keys from a start offset      Playwright: read trails layer data
```

### Recommended structure (proposed names)

```text
deploy/base/mosquitto/                 deployment, service, serviceaccount, mosquitto.conf, kustomization
deploy/overlays/test/                  local-services + base/mosquitto + merged literal
scripts/cluster/run_stack_tests.fish   D-01 first command (apply, test, restore)
scripts/cluster/enter_test_mode.fish   D-01 second command (leave on)
scripts/cluster/leave_test_mode.fish   restore; shared by the first command and recovery
scripts/feed/publish_scenario.py       PEP 723 script, pydantic parsing of the scenario
contracts/scenario.schema.json         the one scenario contract
tests/browser/*.spec.ts                new specs at the root (eslint and tsconfig globs see only the root)
```

### Pattern 1: test overlay (rendered and checked in scratch)

```yaml
# deploy/overlays/test/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: hsl-platform
resources:
  - ../local-services
  - ../../base/mosquitto
components:
  - ../../components/hardened-workload
configMapGenerator:
  - name: hfp-feed-ingest-config
    behavior: merge
    literals:
      - TEST_ENVIRONMENT=true
```

Measured with kustomize 5.8.3 on a scratch copy of this shape [VERIFIED: probe]:
- Diff against the `local-services` render (Mosquitto documents excluded): only `TEST_ENVIRONMENT: "true"` and the hashed ConfigMap name, in the ConfigMap and in the Deployment's `envFrom`. So applying it rolls only the ingest, and `strategy: type: Recreate` (`deploy/base/hfp-feed-ingest/deployment.yaml:13-14`) prevents live and test publishing overlapping. Applying the hardening component a second time is harmless.
- Mosquitto took the full security context and `automountServiceAccountToken: false`; `check_workload_spec.py` passed ("checked 3 workloads") given resources and `tcpSocket` readiness and liveness probes.
- A container of that digest ran with `--read-only --user 10001:10001 --cap-drop ALL`, listened and delivered a message; memory 5.7 MiB idle. Suggested requests 10m/16Mi, limits 250m/64Mi.
- Config: `listener 1883`, `allow_anonymous true`, `persistence false`, `log_dest stdout`.

**Repository checks that must learn about the overlay** (`scripts/checks/gate.fish`):

| Check | Quote | Change |
|-------|-------|--------|
| `scan_overlays` (line 40) | `set -g scan_overlays deploy/overlays/local-operators deploy/overlays/local deploy/overlays/local-services` | add `deploy/overlays/test` so trivy config and the remote image scan see Mosquitto |
| `check_overlay` steps | one per overlay | add `workload-test` |
| `check_service_accounts` (line 125) | `for overlay in deploy/overlays/local-operators deploy/overlays/local deploy/overlays/local-services` | add test |
| `check_exposed_services` (lines 100, 114) | `for overlay in deploy/overlays/local deploy/overlays/local-services` ... `if test "$exposed" != console-server` | evaluate `local` + `test` as a **second, separate** pair. Probed: concatenating all three renders prints `console-server` twice and fails; `local` + `test` prints it once |
| `.trivyignore.yaml:80-86` | `id: KSV-01010`, `paths: ["local-services.yaml"]` | the test render raises the same false positive; add `test.yaml` (probe: 101 passed, 1 failed, KSV-01010) |
| `check_image_digests.py` | scans all YAML | nothing; the base's `image` line must carry the digest |

**Guard against the anti-goal** ("test mode reachable in the real deployment without anyone noticing"): add a check that renders `local` and `local-services` and fails if the output contains `TEST_ENVIRONMENT` or a `mosquitto` resource (exit 2 on an empty render), with a test in `scripts/checks/tests/`.

**Digest pins:** the overlay's only new third-party image is Mosquitto. The Constitution's approval step applies.

### Pattern 2: the setting and the startup log

Today [VERIFIED: `services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py:36-38`]: `mqtt_host: str = "mqtt.hsl.fi"`, `mqtt_port: Port = 1883`, `mqtt_topic_filter: str = "/hfp/v2/journey/ongoing/vp/#"`; the base ConfigMap sets `MQTT_HOST=mqtt.hsl.fi` (`deploy/base/hfp-feed-ingest/kustomization.yaml:12`).

- Add `test_environment: bool = False`. When true, connect to a test broker held as code constants (`mosquitto`, 1883); the overlay then sets one variable and the base's `MQTT_HOST` stays. Put the host/port choice in one function so a unit test covers it, because `__main__` has no test.
- Log one new `LogEvent` member at startup with host, port and the flag.
- Add `TEST_ENVIRONMENT` to `ENVIRONMENT_NAMES` in `tests/test_settings.py`, and to the README's variable table.
- Make the idle half of liveness not apply in test mode (Pitfall 2). Keep the delivery-wait half.

### Pattern 3: scenario data model (input for the `data-modeling` task, not the design)

The model must be able to express, from what the code accepts:

| Fact | Constraint (source) |
|------|---------------------|
| Identity | `operator_id` `^[0-9]{4}$`, `vehicle_number` `^[0-9]{5}$` (`parsing/topic.py:46-47`) |
| Mode and topic shape | at least 14 levels after `["", "hfp", "v2", "journey", "ongoing"]` (`topic.py:30-31`); mode one of `bus`, `tram`, `train`, `metro`, `ferry` (`models.py` `Mode`) |
| Event time | stored **relative** (seconds before the publish start), stamped as `tst` at publish. Never absolute, never in the future (Pitfall 6) |
| Publish timing | delay before each message; order is list order |
| Repeats | the same report sent again, byte for byte (one `tst`) |
| Position | `lat`, `long`, nullable (rehomes the no-coordinates case) |
| Optional fields | `dl`, `oper`, `dir`, `desi` |
| Malformed message | a raw payload string (empty, truncated, wrong wrapper) under a valid topic |
| Size | payload at most `MAX_PAYLOAD_BYTES = 8192` (`settings.py:18`) |

Use JSON Schema in `contracts/scenario.schema.json` as the contract and a strict pydantic model as the publisher's parser. `check_schema_regen.fish` generates TypeScript only for the two push schemas it names, so a third file in `contracts/` is not picked up.

### Pattern 4: publisher and port-forward

- `scripts/feed/publish_scenario.py`, PEP 723 header with `requires-python = ">=3.13"`, `paho-mqtt==2.2.0`, `pydantic==2.14.4` (`check_python_pins.py` reads PEP 723 blocks).
- Port-forward lifecycle as `up_cluster.fish` stage 7 does it for the registry: check the local port is free with `ss`, start `kubectl --context k3d-hsl -n hsl-platform port-forward svc/mosquitto 18883:1883 &`, poll until usable, `kill` whatever the result. `kubectl` is pinned in `mise.toml`, so the runner re-execs under `mise exec` as `up_cluster.fish` does. Binding to loopback by default is [ASSUMED]; pass `--address 127.0.0.1` to be explicit.
- Publish with QoS 1 and wait for each publish to complete. The ingest subscribes at QoS 0, so loss under a large burst is possible in principle [ASSUMED]; the count assertion would show it.
- Readiness does not prove the subscription exists (`connected()` is set on CONNACK, `subscribe` is sent in the same callback). Before any test, publish a warm-up vehicle until it shows in the event log.

### Pattern 5: reading the event log (discretion: recommendation)

**Run Kafka's own tools in the Kafka pod and count keys.** The topic has `partitions: 1` (`deploy/base/kafka/topics.yaml:15`) and keys are `<operator_id>/<vehicle_number>`, so one start offset and a key count answer "every copy is kept" without decoding Avro.

```bash
# before publishing: end offset (cluster_state.fish already runs this tool in this pod)
docker exec k3d-hsl-server-0 kubectl -n hsl-platform exec hsl-dual-0 -c kafka -- \
  env KAFKA_HEAP_OPTS=-Xmx64m bin/kafka-get-offsets.sh --bootstrap-server localhost:9092 --topic hfp.vehicle-position.v1
# after: keys from that offset
docker exec k3d-hsl-server-0 kubectl -n hsl-platform exec hsl-dual-0 -c kafka -- \
  env KAFKA_HEAP_OPTS=-Xmx64m bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 \
  --topic hfp.vehicle-position.v1 --partition 0 --offset "$START" --timeout-ms 5000 \
  --formatter-property print.key=true --formatter-property print.value=false
```

- `--formatter-property` exists and `--property` is marked deprecated in 4.3.2 [VERIFIED: `--help` of `apache/kafka:4.3.2`].
- **Set the heap.** The script defaults to `-Xmx512M` when `KAFKA_HEAP_OPTS` is empty [VERIFIED: script in `apache/kafka:4.3.2`]; the pod's limit is `memory: 1Gi` with a 512m broker heap (`deploy/base/kafka/nodepool.yaml:32-41`), so a default consumer risks an OOM kill of the broker.
- Not verified: the command against the Strimzi image, its exit status on `--timeout-ms`, and whether 64m is enough.
- From Playwright use `execFile` with an argument array (no shell).
- Rejected: a Kafka client on the host (the advertised listener is cluster-internal [ASSUMED]); the Avro console consumer in the registry pod (512Mi limit, second JVM). Fallback if values are ever needed: pipe a Python reader into `kubectl exec -i deploy/hfp-feed-ingest -- python -`, whose image has the client and Avro libraries.

### Pattern 6: Playwright against the map

**Observation (not verified in a browser; make it the first task of the plan, a short spike).** The page draws on a canvas and has no vehicle list. The data is reachable: the frame loop calls `deckRef.current?.deck?.setProps({ layers: ... })` (`use-frame-loop.ts:52`), `Deck.setProps` does `Object.assign(this.props, props)` (`@deck.gl/core` 9.4.2), the ref handle exposes `get deck()` (`@deck.gl/react` 9.4.2), and the trails layer has `id: "trails"`, `data: trails` (`create-trails-layer.ts:21-22`), where each item is `{key, mode, path, eventSeconds}`. `cluster-smoke.spec.ts` already walks React fibers from `.maplibregl-map` to read the map "without production code to expose it"; do the same, walking `return` until a fiber whose `ref.current.deck` exists. If that walk fails, the fallback is a per-identity line in the `?debug=1` readout (production code; ask first).

**What is on the map** [VERIFIED: `vehicle-state.ts`, `project.toml`]:
- A trail needs two joined points (`if (end - start >= 2)`, line 233). A vehicle with one distinct position is invisible.
- Points join when elapsed is above 0 and at most `max_gap_seconds = 10`, at `max_speed_ms = 60` at most.
- Same event time replaces the point (`trail.eventSeconds.at(-1) === seconds`, line 95); an older report is ignored (line 156); a same-position repeat within `max_repeat_seconds = 3` adds no point.
- `placedMs = Math.min(eventMs, ingestMs + max_event_ahead_seconds * 1000)` (line 168), `max_event_ahead_seconds = 5`.
- `seconds = 180` bounds trail length and silent-vehicle removal.

**Fixed example (criterion 3), values literal in the test:** two identities, 10 messages: A sends 4 distinct reports and 2 copies, B sends 3 and 1. Assert log count A = 6, B = 4; trail keys among the test's identities are exactly A and B, one trail each; path lengths 4 and 3.

**Properties (D-03):** (1) log count per identity equals messages sent; (2) the set of trail keys equals the set of identities sent (given two or more distinct, joinable positions each); (3) publish the same movement as identity X without repeats and identity Y with repeats, sharing one `tst` base, and assert `path` and `eventSeconds` of X and Y are equal. None recomputes the store's rules (D-05).

**Synchronising without sleeps:** open the page and wait for the stream response before publishing; after the burst publish a two-point sentinel vehicle. One partition and one consumer keep order, so once the sentinel's trail exists everything before it has been processed.

**Identities:** a fresh operator and vehicle numbers per run, not taken from the generator (a replayed seed would reuse them). Events stay in Kafka for 2 days and in the server backlog for 3 minutes. Operator `9000` as a test range is [ASSUMED] unused by HSL.

**How many generated runs (discretion):** start with `numRuns: 5` beside the fixed examples and measure one run; no timing was taken. Set `retries: 0` for these specs (`playwright.config.ts:10` has `retries: 1`, which would rerun with a new seed and can hide a failure), and `endOnFailure: true`, since each shrink step is a full-stack round trip. Tag them `@emulator` and run only that tag in test mode: the existing `@live` specs need the real feed.

### Pattern 7: tests inside each service (VER-12)

**`hfp-feed-ingest`.** The recommendation made here (in process, no containers) is overturned by D-10: these Hypothesis cases are unit tests of pure logic (plan 02-04), and the integration tests use real containers (plan 02-09). Drive `ingest_message` (the MQTT callback's body) with Hypothesis:
- arbitrary payload bytes and topic strings never raise;
- every valid generated message produces exactly one `send` per copy, keyed `<operator_id>/<vehicle_number>` from the topic even when `oper` differs;
- through `EventLogProducer` with the real `AvroSerializer` and `SchemaRegistryClient.new_client({"url": "mock://..."})` and a recording producer, nothing escapes. `VehiclePositionDeserializationTest` already uses the registry's in-memory mock, so this has an in-project precedent. This path is where the escape of Pitfall 9 reproduced.

The container-based ingest test that D-10 requires adds `testcontainers` (PyPI) and lifts `--disable-socket` for its marker (plan 02-09; see Open Question 4).

**`console-server`:**
- `<Subject>IT` under `src/test/java` with real Kafka and a real Schema Registry in Testcontainers (Constitution Section 2: "Testcontainers for a service against real Kafka, registry and PostgreSQL"). Create the topic first (the consumer waits for partitions and auto-create is off); set `platform.kafka.consumer-auto-start=true`, which `application.properties` turns off for tests.
- Cases: a valid record arrives as a schema-valid SSE event; a record with null coordinates is not pushed while a following one is; **G1:** raw foreign bytes (no magic byte, and a magic byte with an unknown schema id), then a valid record, which arrives. Flip line for G1: the `kafka.seek(where, poison.offset() + 1)` in `VehiclePositionConsumer.pollOnce`.
- Not verified, worth one probe in this task: a well-framed record of **another** schema (`StopEvent`) would likely deserialize and then throw `ClassCastException` in `dispatch`, ending the consumer thread [ASSUMED].
- jetCheck properties at domain level, on `RecentPositions` and the consumer with a fake sink (after the port exists): one trail per identity; kept times strictly increasing; at most `maxPointsPerVehicle`; adding each report twice gives the same snapshot. Bound the last one to reports whose Event time is not after Ingest time and that fall inside the window: time is `min(eventTime, ingestTime)`, and a copy arriving after its vehicle was swept re-creates the trail. Let the property find these and decide whether they are intended.

### Pattern 8: a new home for each `tests/e2e` case (VER-13)

| e2e case | Asserts | New home | Gap to close |
|----------|---------|----------|--------------|
| `onePositionReport_reachesTheBrowserStream` | event name, identity, lat/long, `delay_seconds` -600, push contract, key `0055/01216`, schema id 1 | values: `test_tracer_one_report.py`, `test_ingest.py`; push: `console-server` IT; whole path: fixed Playwright example | Drop "schema id 1" with a stated reason (true only on a fresh registry); the IT decoding a registry-framed record covers the framing |
| `malformedPayload_isDropped_andIngestStaysReady` | empty, cut in half, wrong wrapper dropped; ingest ready | already held: empty (`test_feed_payload.py:53`, `test_ingest.py`), cut in half (`test_feed_payload.py:57`), wrong wrapper (`test_accept.py`). Add one fixed full-stack scenario: 3 malformed then 1 valid for one identity, log count exactly 1 | Full-stack count proves the ingest survived |
| `reportWithoutCoordinates_isNotPushed` | not pushed | `console-server` IT (mapper cases exist: `toDomain_nullLatitude_isNotAReport`) | IT case |
| `divergentOper_stillKeysByTopicOperator` | key `0055/01216`, `operating_contractor_id`, `operator_id`, `vehicle_number` | `test_record_key_ignores_a_payload_oper_that_differs` (key and `operating_contractor_id`); `test_normalize_takes_the_vehicle_identity_and_topic_levels_from_the_topic` (identity fields) | check that the second case's payload `oper` differs from the topic's operator; if so, none |
| `lateVehicle_isPushedWithPositiveDelay` | `dl` -57 gives 57, contract valid | `test_delay_in_the_record_is_the_negation_of_the_wire_dl`; `VehicleStreamControllerTest` (57) | the IT checks the pushed value and contract |

**Harness duties that are not test cases and also need a home** [VERIFIED: `ThinPathStack.java`, workflows, `gate.fish`]:

| Duty | Only place in CI today | Proposed home |
|------|------------------------|---------------|
| `register-all` twice, `check-compat` with `SCHEMA_BASELINE_REF` (EVT-05 requires a CI step) | `thin-path-e2e.yml` via `ThinPathStack.start` | a gate mode that starts Kafka and the registry with Docker and runs `manage_schema_registry.py`, called by a workflow that sets the merge base (`up_cluster.fish` still runs it locally) |
| Build images and `trivy image` on push and PR | `gate.fish --e2e` | add `build-images` and `trivy-images` to a push workflow (otherwise only weekly `supply-chain.yml`) |
| Container logs on failure (`-Pe2eLogsDir`) | e2e build file | runner collects `kubectl logs` of ingest, console-server and Mosquitto on failure |

**Live files naming the suite** (searched with `rg` for `tests/e2e`, `:tests:e2e`, `--e2e`, `thin.path`, `end.to.end`, `Testcontainers`, outside `.planning/`):

| File | What |
|------|------|
| `tests/e2e/` | delete, with `gradle.lockfile` |
| `settings.gradle.kts:6` | `include(":tests:e2e")` |
| `.github/workflows/thin-path-e2e.yml` | delete |
| `scripts/checks/gate.fish` | header line 6, argument case, usage line, comments, `--e2e` steps and `step e2e ./gradlew :tests:e2e:test`; keep image build/scan reachable from `--scan` |
| `scripts/cluster/build_images.fish:2` | comment |
| `scripts/checks/check_image_digests.py` + its test | `FIRST_PARTY_TESTCONTAINERS` becomes a dead exemption |
| `README.md` | badge (line 8), layout (101), status line (109) |
| `services/hfp-feed-ingest/README.md` | lines 57-62, 122 |
| `__main__.py:1`, `adapters/mqtt_feed.py:1`, `adapters/tests/test_event_log.py:4`, `tests/test_tracer_one_report.py:4` | docstrings pointing at the test |
| `services/console-server/src/test/resources/application.properties:1` | comment |
| `docs/engineering-practices/CONSTITUTION.md` | lines 18, 85, 116, 175, 177, 178, 182, 189, 234, 248 |
| `docs/rushmore/entity-router-polyglot.md` | lines 85, 131, 140 |
| `docs/stack/DEFAULTS.md` C-026, `docs/stack/CONVENTIONS.md:68`, `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md:65` | rules naming a container end-to-end test |

`docs/architecture/hsl-event-platform-prototype.md`, `docs/spikes/` and `ENGINEERING_PREFERENCES.md` `X-02`'s example are records of the past; leave them, or mark them as such.

### Pattern 9: `hfp-feed-ingest` refactor

Move `ingest.py` to `pipeline/pipeline.py` and `accept.py`, `normalize.py`, `record.py`, `parsing/` (with its tests) into `pipeline/`. `health.py`, `log.py`, `models.py`, `settings.py`, `generated/`, `adapters/` stay. The preset names the function `run_pipeline` in its example; renaming `ingest_message` is optional and not requested.

Contract, run on a scratch copy of the moved tree with import-linter 2.15: clean "2 kept, 0 broken" (exit 0); with a `paho` import and an adapter import added to `pipeline/record.py`, "0 kept, 2 broken" (exit 1) [VERIFIED: probe].

```toml
[tool.importlinter]
root_package = "hfp_feed_ingest"
include_external_packages = true

[[tool.importlinter.contracts]]
name = "the pipeline imports no adapter and no transport library"
type = "forbidden"
source_modules = ["hfp_feed_ingest.pipeline"]
forbidden_modules = ["hfp_feed_ingest.adapters", "paho", "confluent_kafka"]

[[tool.importlinter.contracts]]
name = "only the entry point imports adapters"
type = "forbidden"
source_modules = ["hfp_feed_ingest.pipeline", "hfp_feed_ingest.health", "hfp_feed_ingest.log",
                  "hfp_feed_ingest.models", "hfp_feed_ingest.settings"]
forbidden_modules = ["hfp_feed_ingest.adapters"]
```

(The probe used the INI form of the same content; the TOML form is from the preset.) Gate step beside `mypy`: `uv --directory services/hfp-feed-ingest run env PYTHONPATH=src lint-imports --no-cache` (the probe needed `PYTHONPATH=src`; the exact `uv` line was not run). Tests under `pipeline/` are part of the contract, so a test that needs an adapter or `confluent_kafka` lives outside it.

Also update: `pyproject.toml:49` (Pitfall 10), the README's Layout, dependency-direction and "No `import-linter` contract" bullets, and the Constitution rows `Python parsing module` and the Section 2 edit-run example path. The older todo `2026-12-02-hold-the-ingest-layering-rule-...` is resolved by this; its layers contract names the flat layout. That file is currently untracked in git.

### Pattern 10: `console-server` refactor (read in full: broadcaster 440 lines, its two test files 518)

**`PositionSink`** in `domain/`: `void remember(PositionReport)`, `void publish(PositionReport)`. The broadcaster implements it; `VehiclePositionConsumer` takes it instead of the broadcaster. This part is small and low risk. It also makes the untested history-to-`remember`, live-to-`publish` routing testable with a fake.

**Second port** in `stream/`, implemented in `web/`. The `SseEmitter` touches the core at six places: the return type of `subscribe()`; the `OpeningEmitter` subclass whose `extendResponse` sets `opened` and starts the drain; the `onCompletion`/`onError`/`onTimeout` callbacks; `emitter.send(toFrame(item))` with its `IOException | IllegalStateException` handling; `complete()` and `completeWithError()`; and the frame building.

```java
// stream/: what the core needs from a connection
public interface StreamConnection {
    void send(VehicleStreamBroadcaster.StreamItem item) throws IOException;
    void complete();
    void completeWithError(Throwable failure);
}
// subscribe(StreamConnection) returns a handle: opened(), closed()
```

| Moves to `web/` | Stays in `stream/` |
|-----------------|--------------------|
| `OpeningEmitter`, callback registration, `toFrame`, `StreamEventName`, the `IllegalStateException` guards | lock and snapshot-plus-register step, bounded queue, `pendingBacklog`, drain, semaphore and `SendInFlight`, watchdog, subscriber and backlog budgets, lifecycle |

**Cost (estimate from reading, not from an attempt):** about 100 lines move, about 40 new; `VehicleStreamController` builds the connection, subscribes, binds the handle and returns the emitter. `BroadcastConfig` is nearly unchanged. `StreamItem` is already public and sealed, so the default-less switch keeps exhaustiveness from `web/`. Keep `VehiclePositionEvent.from(report)` once per publish in the core, not once per subscriber. The three HTTP-level test classes use only `publish`, `remember` and `subscriberCount`, so they should compile and pass unchanged.

**Real risk:** the code that crosses the port is the part with the weakest tests.

| Behaviour | Held by a test today? |
|-----------|-----------------------|
| heartbeat, slow client, disconnect, drop-oldest, emitter timeout, cap 503, send watchdog, backlog-then-live ordering, backlog budget | yes |
| a subscription never attached by the container is released after `send-timeout` | **no** |
| nothing is sent before `extendResponse` (Spring buffers without bound otherwise) | **no direct test** |
| `stop()` ends every open stream | **no** |
| `onError` path | **no direct test** |

So: **before** the move, add a test that calls `subscribe()` with no container and awaits `subscriberCount() == 0`, and one that stops the broadcaster with a client connected (own context, since it cannot restart). **After** it, add core tests with a fake `StreamConnection`: no send before `opened()`, backlog first. Preserve the ordering: register under the lock, wire callbacks before the controller returns, `closed()` before `complete()` on timeout. The slow-client tests are timing-based; run the suite several times before the change to know its flake rate (not run in this research).

**ArchUnit rules** (shown failing first): `..console.kafka..` must not depend on `..console.stream..` or `..console.web..`; `..console.stream..` must not depend on `..console.web..`, `org.springframework.web..` or `org.springframework.http..`. `ArchitectureTest` imports test classes too, and `VehiclePositionConsumerTest` constructs the broadcaster, so import with `DO_NOT_INCLUDE_TESTS` or switch that test to a fake sink. A pattern like `..web..` also matches `org.springframework.web`; write full package names. Update the Constitution row "SSE emitter component", which says the Broadcaster "holds the `SseEmitter` set".

### Anti-patterns
- Absolute timestamps in a scenario file.
- `kubectl delete -k deploy/overlays/test` to leave test mode: the overlay includes the ingest and console-server.
- Relying on a re-apply to remove Mosquitto: `kubectl apply` does not prune.
- A fixed sleep before asserting that no extra point appeared.

## Don't Hand-Roll

| Problem | Do not build | Use |
|---------|--------------|-----|
| Generation, shrinking, replay | random loops with a seed | Hypothesis, jetCheck, fast-check |
| Reading the log | a Kafka client plus port-forward and host aliases | Kafka's tools in the pod |
| Import layering | a grep or a custom AST test | import-linter, ArchUnit |
| Overlay variants | `kubectl set env` / `kubectl patch` | the overlay |
| Cluster locking | a new lock scheme | `cluster_state.fish` and `with_cluster.fish` |

## Runtime State Inventory

| Category | Found | Action |
|----------|-------|--------|
| Stored data | Test events stay in `hfp.vehicle-position.v1` (`retention.ms: 172800000`) and in `console-server`'s 3-minute backlog | None beyond per-run identities; accepted by the design. Phase 5 history would keep what is in the topic at the time |
| Live service config | A cluster left in test mode: ingest ConfigMap with the flag, Mosquitto resources | `leave_test_mode.fish`. Old hashed ConfigMaps remain and are harmless |
| OS-registered state | `git config core.hooksPath` is unset in this checkout, so no hook runs; Zed tasks in `.zed/tasks.json` name only the cluster scripts | Run the gate by hand |
| Secrets / env vars | One new variable, `TEST_ENVIRONMENT`; no secret. `SCHEMA_BASELINE_REF` is set only by `thin-path-e2e.yml` | Move it with the compatibility check |
| Build artifacts | Deployed `:dev` images predate the setting; `tests/e2e/build/` stays on disk after deletion; README badge points at the removed workflow | Redeploy (`with_cluster.fish -- fish scripts/cluster/up_cluster.fish`) before first test mode; trash the build directory |

GitHub branch protection naming the removed workflow: not checked.

## Common Pitfalls

### Pitfall 1: test mode makes the cluster "unhealthy"
`wait_healthy` returns success only on `test $console = yes; and test -n "$previous"; and test -n "$offset"; and test $offset -gt $previous` (`cluster_state.fish:109`). A quiet test broker never advances the offset, so `with_cluster.fish` and `open_cluster.fish` time out after 300 s on a cluster in test mode: after the manual command once it is closed, or after a test run that was killed. **Avoid:** make `wait_healthy` recognise test mode (the Mosquitto deployment exists) and require the console plus the ingest rollout instead of an advancing offset; always restore before closing in the one-command path.

### Pitfall 2: the ingest is restarted for being idle
`is_live` returns `now - self._newest_event <= self._liveness_timeout and not waiting_too_long` (`health.py:57`), `LIVENESS_TIMEOUT = timedelta(seconds=120)`, and the probe has `periodSeconds: 20`, `failureThreshold: 3`. With no messages the pod fails liveness after about 2 minutes and restarts about a minute later. [Inferred from code and manifest; not observed.] **Avoid:** Pattern 2; add a unit test with an injected clock.

### Pitfall 3: the Mosquitto image fails the remote image scan
Trivy 0.76.2 with `trivy.yaml` on the e2e digest: 7 HIGH findings, all fixed upstream: `CVE-2026-140044` (busybox 1.37.0-r31 to r32), `CVE-2026-107494` and `CVE-2026-124709` (libcrypto3/libssl3 3.5.9-r0). `2.0.23`, `2.0.23-openssl` carry that digest, and `2.1.4-alpine`/`latest` (`sha256:fa12172a...`) showed the same count [VERIFIED: probe]. **Avoid:** decide before planning (Open Question 1).

### Pitfall 4: removing the suite silently removes CI duties
See Pattern 8's second table.

### Pitfall 5: an old image ignores the new variable
pydantic-settings does not fail on an unknown variable [ASSUMED], so an ingest built before this phase would stay on `mqtt.hsl.fi` in "test mode". **Avoid:** the runner reads the ingest's startup log line and refuses to publish unless it names the test broker.

### Pitfall 6: future event times distort duplicates
A burst published instantly with `tst` spaced forward lands more than 5 s ahead of Ingest time; the browser then places points by `ingestMs + 5000`, which differs between a report and its copy, so the copy adds a point. **Avoid:** back-date: `tst = publish_start - span + offset`. Keep steps within 10 s and 60 m/s.

### Pitfall 7: invisible vehicles
One distinct position gives no trail. Generators must produce at least two distinct, joinable positions per identity. The documentation fixture also has `lat` 24.9435 and `long` 60.1967 (swapped); use real Helsinki values (latitude about 60.17, longitude about 24.94) in map scenarios.

### Pitfall 8: retries hide a property failure
`retries: 1` plus a fresh seed per attempt. See Pattern 6.

### Pitfall 9: input that parses and then raises
Probed on the current code [VERIFIED: probe, Python 3.14 local venv; the image is 3.13]:

| Input | Result |
|-------|--------|
| `tst` `9999-12-31T23:59:59-01:00` | `OverflowError` out of `ingest_message` |
| `oper`, `dl` or `hdg` beyond int32 | `ValueError` from Avro encoding |
| 4000-deep nested JSON, `NaN` literal | handled |

With the real `AvroSerializer`, the `ValueError` is not caught by `except (SerializationError, SchemaRegistryError)` (`event_log.py:101`) and leaves `send`. paho's `suppress_exceptions` defaults to `False` and re-raises from the callback, so the process would likely die [inferred; not run against a broker]. A Hypothesis property will hit this. **Avoid:** plan the fix (bounds in `FeedPayload`) as its own task with a pinned regression case.

### Pitfall 10: a stale mypy override passes silently
`pyproject.toml:49`: `module = ["hfp_feed_ingest.parsing.*", "hfp_feed_ingest.models", "hfp_feed_ingest.settings"]`. Probed: after the move, with this line unchanged, an added `Any` expression in `pipeline/parsing/topic.py` gave "Success: no issues found"; with `hfp_feed_ingest.pipeline.parsing.*` it gave 2 errors. **Avoid:** change the line in the same commit and rerun that probe.

### Pitfall 11: two users of one cluster
The users lock is shared, so a second `with_cluster.fish` command can run while the tests have swapped the broker, and `up_cluster.fish` would restore the real overlay mid-run. **Avoid:** an exclusive test-mode lock beside the others in `<git-common-dir>/hsl-cluster/`.

## Code Examples

### Hypothesis: print and replay a seed on every run

Probed with hypothesis 6.170.27, pytest 9.2.0, pytest-randomly 5.1.0 [VERIFIED: probe]:
- Hypothesis prints no seed on a passing run.
- pytest-randomly's `--randomly-seed` does **not** make Hypothesis examples repeat (same seed, different examples). `--hypothesis-seed` does.
- This `conftest.py` at the service root printed the seed, and passing it back reproduced the same examples. `-q` hides the header line.

```python
# services/hfp-feed-ingest/conftest.py
import secrets

import pytest


def pytest_configure(config: pytest.Config) -> None:
    if config.getoption("--hypothesis-seed") is None:
        config.option.hypothesis_seed = str(secrets.randbits(32))


def pytest_report_header(config: pytest.Config) -> str:
    return f"hypothesis seed: --hypothesis-seed={config.getoption('--hypothesis-seed')}"
```

The repository's own pytest header already prints `--randomly-seed` for order. Hypothesis's example database writes `.hypothesis/`; add it to `.gitignore`.

### jetCheck: choose, print, replay

```java
long seed = Long.parseLong(System.getProperty("property.seed"));
PropertyChecker.customized()
        .withSeed(seed)            // @Deprecated to discourage committing a constant; suppress on this line
        .withIterationCount(200)
        .forAll(generator, property);
```

Probed on Java 21: the same seed gave identical values, another seed different ones; a failure message prints `recheckingIteration(7L, 1)`, `withSeed(7L)` and a `rechecking("...")` string [VERIFIED: probe]. Nothing is printed on success, so choose the seed in `build.gradle.kts`, pass it as a system property and `logger.lifecycle` it, as `tests/e2e/build.gradle.kts` does for the order seed (`-Pe2eSeed`). Port that precedent before deleting the file. A random system property also stops Gradle treating the test task as up to date.

### fast-check 4.11: seed outside the runner

```typescript
const seed = Number(process.env.FAST_CHECK_SEED ?? Date.now() % 2 ** 31);
console.log(`fast-check seed ${seed}; replay with FAST_CHECK_SEED=${seed}`);
await fc.assert(fc.asyncProperty(scenarioArbitrary, runScenario), {
  seed,
  numRuns: 5,
  endOnFailure: true,
});
```

`seed`, `numRuns`, `path`, `endOnFailure`, `interruptAfterTimeLimit` and `markInterruptAsFailure` are parameters in 4.11.0's `lib/fast-check.d.ts` [VERIFIED: npm tarball]. Context7 serves main-branch docs that show the v5 `plugins: [...]` form for time limits; do not copy that into 4.x.

### One command (D-01), outline

```text
run_stack_tests.fish  (itself under with_cluster.fish, test-mode lock held)
  1 preflight: real overlay healthy (the wrapper did it), local port free
  2 kustomize build deploy/overlays/test | kubectl apply --server-side --force-conflicts
  3 rollout status deploy/mosquitto deploy/hfp-feed-ingest
  4 ingest log names the test broker, else stop
  5 port-forward; warm-up vehicle until in the log
  6 playwright --grep @emulator --retries=0 ; keep the status
  7 always: kill port-forward; apply deploy/overlays/local-services;
    delete the mosquitto resources (kustomize build deploy/base/mosquitto | kubectl -n hsl-platform delete --ignore-not-found -f -);
    wait for the rollout and for the topic offset to advance
  8 exit with the test status, or 1 if the restore failed
```

fish has no `finally`: run the tests, store `$status`, restore, and define an INT/TERM handler as `with_cluster.fish`'s `_keep_waiting_on_signals` does so a Ctrl-C still reaches step 7. SIGKILL and reboot are not covered; Pitfall 1's health change is what makes recovery possible then.

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| jqwik as the Java default | usage clause and agent-directed output from 1.10; maintenance mode | use jetCheck |
| `kafka-console-consumer --property` | `--formatter-property` | the old flag is marked deprecated in 4.3.2 |
| fast-check 4 time-limit parameters | plugins in 5.0 beta | stay on 4.x |

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | The React fiber walk reaches the DeckGL ref | Pattern 6 | needs a production-code hook instead |
| A2 | Kafka tools run in the Strimzi pod with 64m heap; exit status on timeout is usable | Pattern 5 | reader needs adjusting |
| A3 | pydantic-settings ignores an unknown variable | Pitfall 5 | the log gate is still cheap |
| A4 | A foreign schema's record ends the consumer thread | Pattern 7 | no latent bug there |
| A5 | Operator `9000` is unused by HSL | Pattern 6 | collision only with 3-minute backlog remnants |
| A6 | `kubectl port-forward` binds loopback by default; Kafka's advertised listener is unreachable from the host | Patterns 4, 5 | explicit `--address` covers the first |
| A7 | QoS 0 delivery to the ingest does not drop at these burst sizes | Pattern 4 | counts fail; reduce burst or pace |
| A8 | Testcontainers Kafka plus registry fits beside a paused cluster | Environment | the IT cannot run locally while the cluster exists |

## Open Questions (RESOLVED)

1. **Mosquitto image findings.** RESOLVED by D-07, plan 02-01: a patched image built from the pinned digest, no accepted findings. Correction to Pitfall 3 (Trivy, 2026-12-03): 3.5.9-r0 is the installed `libcrypto3`/`libssl3`; the fix is 3.5.10-r0, and busybox, `busybox-binsh` and `ssl_client` are fixed in 1.37.0-r32.
2. **Where EVT-05's CI check and the per-push image scan go** once the workflow is deleted. RESOLVED by D-08, plan 02-10: both move into the main gate workflow before plan 02-11 deletes the old one.
3. **Fix the ingest escape in this phase?** RESOLVED by D-09, plan 02-04: fixed here, narrowly; the dead-letter topic stays in Phase 4.
4. **Does an in-process ingest test count as VER-12's "integration test"?** RESOLVED by D-10: no. A service's integration tests run against real running dependencies (plan 02-09, containers started by the test with `testcontainers`). The in-process properties of plan 02-04 are unit tests of pure logic. This overturns the earlier recommendation here and in Pattern 7.
5. **Generated full-stack run count and run time.** RESOLVED as a measurement left to planning discretion: plan 02-07 times a stack run and plan 02-08 sets the run count from it.

## Environment Availability

| Dependency | Needed for | Available | Version | Note |
|------------|-----------|-----------|---------|------|
| k3d / kubectl / kustomize | overlay, runner | yes, via `mise exec` | 5.9.0 / 1.36.6 / 5.8.3 | |
| Docker | cluster, Testcontainers | yes | 29.1.3 | |
| Cluster `hsl` | full-stack tests | paused | | not touched |
| uv / Python | publisher, ingest | yes | 0.13.1 / local venv 3.14.7 (image 3.13) | |
| Java | console-server | yes | 21.0.12 | |
| Node / pnpm | browser tests | yes | 24.22.2 / 11.20.0 | |
| Playwright Chromium | browser tests | yes | 1255 | |
| fish | scripts | yes | 4.2.1 | |
| Mosquitto image | overlay | yes, local | 2.0.23 | Pitfall 3 |
| `mosquitto_pub` on host | none | no | | publisher uses paho |
| Memory | everything | 2.2 to 2.7 GB available of 8.7 with the cluster paused | | measure before the first IT run |
| `web-access` MCP | research only | failed to connect | | no pages fetched; search highlights, `gh` and registry APIs used |

## Validation Architecture

### Test framework

| Property | Value |
|----------|-------|
| Ingest | pytest 9.2.0, pytest-randomly 5.1.0, pytest-socket (`--disable-socket`), plus Hypothesis; config `services/hfp-feed-ingest/pyproject.toml` |
| Server | JUnit 6 via Gradle, ArchUnit 1.5.1, plus jetCheck and Testcontainers |
| Browser | Playwright 1.65.1 in `tests/browser`, plus fast-check |
| Repository checks | `uv run pytest scripts/checks/tests` |
| Quick run | `uv --directory services/hfp-feed-ingest run pytest` or `./gradlew :console-server:test --tests '<class>' --rerun` |
| Full suite | `fish scripts/checks/gate.fish --full`, then the stack command |

No suite was run during research.

### Phase requirements to test map

| Req / criterion | Behaviour | Type | Command | Exists? |
|-----------------|-----------|------|---------|---------|
| EMU-02 / SC1 | flag off by default; chooses broker; logs it | unit | `uv --directory services/hfp-feed-ingest run pytest -k "settings or broker"` | new cases |
| EMU-02 | idle test mode stays live; delivery wait still fails | unit | `... pytest -k health` | new cases |
| SC1 / anti-goal | real overlays never carry the flag or Mosquitto | check test | `uv run pytest scripts/checks/tests -k test_mode` | Wave 0 |
| SC1 | overlay renders, hardened, nothing newly exposed | static | `fish scripts/checks/gate.fish` | steps to add |
| EMU-01 / SC2 | scenario parsing and rendering, invalid scenarios rejected | unit | `uv run pytest scripts/feed/...` (needs a home the root `testpaths` sees, or its own step) | Wave 0 |
| D-01 | restore happens after a failing test run | manual, once, on the cluster | `fish scripts/cluster/run_stack_tests.fish` with a deliberately failing spec; then check no Mosquitto and the offset advances | manual: needs the real cluster |
| VER-11 / SC3 | burst of 10: log counts, one vehicle each, no extra point | e2e | `pnpm --dir tests/browser exec playwright test --grep @emulator` (in test mode) | Wave 0 |
| D-03 | generated scenarios keep the three rules | e2e property | same | Wave 0 |
| VER-12 | ingest never raises; one send per copy | property | `uv --directory services/hfp-feed-ingest run pytest` | Wave 0 |
| SC6 / G1 | foreign bytes then a valid record | integration | `./gradlew :console-server:test --tests '*IT' --rerun` | Wave 0 |
| VER-12 | `RecentPositions` properties | property | `./gradlew :console-server:test` | Wave 0 |
| VER-13 / SC5 | no reference to the suite remains; replaced duties run | static | `rg -n 'tests/e2e\|:tests:e2e\|gate.fish --e2e\|thin-path-e2e' README.md docs scripts services .github settings.gradle.kts` returns only historical records | verification step |
| D-06 | pipeline imports no adapter | static | `lint-imports`, run on a violation too | Wave 0 |
| D-06 | broadcaster behaviour unchanged; new direction rules | unit + ArchUnit | `./gradlew :console-server:check` | existing + new |

For `scripts/feed` tests: the root `testpaths` is `scripts/checks/tests` only, so the plan must choose where the publisher's tests live and add the gate step.

### Sampling rate
- Per task: the named test file, plus the flip-red-green step.
- Per wave: the touched service's suite; `gate.fish` (fast) for manifest or script changes.
- Phase gate: `gate.fish --full`, one stack run, `/review-tests --depth full`, `/rushmore review`.

### Wave 0 gaps
- [ ] Human approval: hypothesis, import-linter, fast-check, jetCheck, Mosquitto image
- [ ] Spike: read the trails layer from the page; time one full-stack run; run the log commands in the pod
- [ ] `services/hfp-feed-ingest/conftest.py` (seed), `.hypothesis/` in `.gitignore`
- [ ] Gradle `property.seed` system property and its printed line
- [ ] Characterization tests for the broadcaster's untested branches (before the refactor)
- [ ] Baseline: several runs of `:console-server:test` to know the flake rate

## Security Domain

| ASVS category | Applies | Control |
|---------------|---------|---------|
| V2 Authentication | no change | anonymous Mosquitto, test overlay only, ClusterIP, reached by port-forward |
| V3 Session | no | |
| V4 Access control | yes | its own ServiceAccount with no token; exposed-services check on the test pair |
| V5 Input validation | yes | strict pydantic model for scenarios; range bounds in `FeedPayload` (Pitfall 9) |
| V6 Cryptography | no | |
| V14 Configuration | yes | flag off by default; check that real overlays never set it; digest pin; image scan |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Test mode left on in the deployment | Tampering | startup log, restore path, render check |
| Another in-cluster pod publishing to the test broker | Spoofing | exists only during test mode; accepted. No NetworkPolicy exists today |
| One crafted feed message stops the ingest | Denial of service | Pitfall 9 |
| Shell injection from generated values in the test harness | Tampering | `execFile` with argument arrays |
| Vulnerable broker image | Elevation | Open Question 1; `--read-only`, non-root, no capabilities |

## Sources

### Primary (HIGH)
- Repository files read this session: ingest sources and tests; `console-server` main and test sources; `tests/e2e`; `tests/browser`; `deploy/`; `scripts/checks`, `scripts/cluster`; Constitution; workflows; the two todos; the pipeline preset.
- Probes: kustomize renders, `check_workload_spec.py`, exposed-services query, Trivy config and image scans, hardened Mosquitto container, import-linter, mypy override, Hypothesis seed behaviour, jetCheck seed behaviour, ingest crash inputs, Kafka CLI help and heap default.
- Registries: PyPI JSON, `npm view`, fast-check 4.11.0 tarball, Maven Central metadata and POMs, Spring Boot 4.2.0 BOM, Docker Hub tags; GitHub API via `gh`.

### Secondary (MEDIUM)
- Context7 `/hypothesisworks/hypothesis`, `/dubzzz/fast-check`.
- Search highlights (exa): jqwik release notes, user guide, README, maintainer's post of 2026-06-09, Ars Technica 2026-05-28.

### Not verified
Anything against the running cluster; run times; memory of the integration test; the browser observation; import-linter 2.17; the Gradle build with the new libraries; the `console-server` suite.

## Metadata

**Confidence:** stack HIGH (jetCheck's long-term upkeep MEDIUM); overlay HIGH for rendering, MEDIUM for live behaviour; refactor HIGH for Python, MEDIUM for the Java cost estimate; browser testing LOW until the spike.
**Valid until:** about 2026-12-17 (image findings and package versions move quickly).
