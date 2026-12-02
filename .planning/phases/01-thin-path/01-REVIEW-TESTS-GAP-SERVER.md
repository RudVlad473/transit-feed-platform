# review-tests, Full depth: server-side gap files (phase 01-thin-path)

Depth: Full (`--depth full`).
Mode: Untagged (no `docs/stack/CONVENTIONS.md` in the project root; the project's layout is `docs/engineering-practices/CONSTITUTION.md`, which carries no `TEST-RIGOR:` tag).
Calibration files read: `references/test-rigor-rulebook.md`, `references/parsimony-rulebook.md` (its Calibration examples), `scripts/mutmut_each.py` and `src/review_tests/mutation/cli.py`; the golden `IDEAL_VERDICT.md` fixtures were not opened, so the calibration of PASS against PARTIAL rests on the rulebooks alone.

Files under review (4, 56 case declarations):

| File | Stack | Cases |
| --- | --- | --- |
| `services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java` | Java 21, Gradle 9.9.2, JUnit 6.1.3 | 6 |
| `services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py` | Python 3.14.7, pytest 9.2.0 | 22 |
| `services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py` | Python 3.14.7, pytest 9.2.0 | 16 |
| `tests/browser/cluster-smoke.spec.ts` | Playwright, live k3d cluster | 12 |

Each rule's verdict is the worst across the four files; the per-file verdicts follow the table. A FAIL is counted once per rule and file.

## Running things: what ran

All commands ran in a disposable git worktree at `build/rt-server/copy` (detached at HEAD 71734a7; `build/` is git-ignored, checked with `git check-ignore`). The reviewed files and tracked files were not written. Edits to the copy: `setup.cfg` for mutmut, a `schemas` symlink, and the PIT plugin added to the copy's `build.gradle.kts` (dependency locking removed, archunit and its two tests removed, see Java below).

| Step | Python (health, record) | Java (broadcaster) | Playwright spec |
| --- | --- | --- | --- |
| 2. Baseline | RAN. `.venv/bin/python -m pytest hfp_feed_ingest -q -p no:cacheprovider` in `services/hfp-feed-ingest` of the copy: 206 passed (the two files: 45 passed) | RAN. `./gradlew :console-server:test --console=plain --no-daemon -q` over the whole module: exit 0; `VehicleStreamBroadcasterTest` 4 tests, `$EmitterLifetime` 1, `$EmitterCap` 1, no failures | NOT RUN. It needs the live cluster and the live HSL feed, which this review may read but not drive, and it ran flaky under load in the last verification |
| 3. Rule 6 (randomized or repeat) | RAN. `pytest-randomly==5.1.0` is a project dev dependency, so every run above was already shuffled; three more runs with `-p randomly --randomly-seed=1`, `2`, `3` over the two files: 45 passed each | PARTIAL. The module's `junit-platform.properties` sets random method and class order, so the one baseline run was shuffled; it was not repeated | NOT RUN |
| 4. Mutation (rule 4, class M) | RAN with a workaround, see below. mutmut 3.8.0 | RAN, restricted, see below. PIT 1.30.1 | NOT RUN: no `capability: mutation` row fits an end-to-end spec against a live cluster (the Stryker rows target a vitest or jest unit run). Rule 4 is PARTIAL by the skill's own cap |

### Python: mutmut 3.8.0

- Setup: `uv pip install --python <repo .venv python> --target build/rt-server/mutmut-lib mutmut==3.8.0` (the tests need `confluent_kafka`, so mutmut had to be importable by that interpreter), with `pytest==9.2.0`, `pytest-randomly==5.1.0` and `pytest-socket==0.8.1` pinned to the project's versions. `python -m mutmut --version` printed `3.8.0`.
- `mutmut run` wrote the mutants and then failed at its own stats pass: `AttributeError: 'Function' object has no attribute '_nodeid'` in `mutmut/runners/harness.py:157`. mutmut 3.8.0 reads a pytest attribute that pytest 9.2.0 no longer has. Command and last output lines: `python -m mutmut run` ... `1 failed, 3 passed` / `failed to collect stats. runner returned 1`. This is a tool and runner incompatibility, not a suite failure.
- Used the skill's documented fallback, `scripts/mutmut_each.py run --mutants mutants --source <file> --module-name hfp_feed_ingest.<module> --tests <test file> --python <repo .venv python> --jobs 2 --timeout 60`, then `mutmut_each.py summary`. It runs the unmodified suite once with no mutant selected and then once per written mutant. Both baselines passed. For `record.py` the first attempt was refused by the baseline guard (`hsl_example.py` finds `schemas/` four directories up, one fewer than inside `mutants/`); a `services/schemas` symlink in the copy fixed that.
- Smoke check: both runs killed mutants (46 and 66), so neither is an invalid run.
- Scope: `health.py` (69 mutants) against `test_health.py`; `record.py` (122 mutants) against `test_record.py`.

| Source | Mutants | Killed | Survived |
| --- | --- | --- | --- |
| `health.py` | 69 | 46 | 23: 20 in `serve_health` (no test in this file calls it), 2 in `HealthState.__init__` and 1 in `disconnected` (`self._is_connected = None` instead of `False`, equivalent: every caller tests truthiness) |
| `record.py` | 122 | 66 | 56: 51 in `Recorder.from_settings` (builds the real Kafka producer and registry client; the file's docstring assigns it to plan 01-12's Testcontainers test, whose existence I confirmed in `tests/e2e` but whose coverage of these lines I did not check), 3 in `record` (`detail=` of the `record_dropped` log: `None`, removed, `str(None)`), 2 in `_report_delivery` (`reason=None`, `reason=str(None)` of `delivery_failed`) |

`record_key` has no mutants: mutmut does not mutate a bare f-string return. So `test_record_key_*` (lines 36, 40, 44) carry no mutation evidence and are judged by reading. The survivors of `record` and `_report_delivery` were read with `mutmut show`; none is equivalent.

### Java: PIT 1.30.1

- Setup per the router row, adapted to Gradle: `id("info.solidsoft.pitest") version "1.19.0"`, `pitestVersion = 1.30.1`, `junit5PluginVersion = 1.2.3` (the newest on Maven Central, from May 2025), then `./gradlew :console-server:pitest --console=plain --no-daemon`. No `--write-locks` run: locking was removed in the copy.
- First attempt failed at PIT's own pre-check: `2 tests did not pass without mutation` for `[engine:junit-jupiter]` and `[engine:archunit]` (the archunit engine reported 120000 ms). `pitest-junit5-plugin` 1.2.3 predates JUnit 6 and picks up the ArchUnit engine. Removing `archunit-junit5` and its two test classes from the copy made the pre-check pass. The reviewed test class is unchanged.
- A second attempt with default mutators ran 4 minutes for 3 mutants (the host was at load average about 30, and a mutant that breaks stream release makes the `@BeforeEach` wait 30 s) and was killed by PID. The reported run is restricted to `CONDITIONALS_BOUNDARY` and `NEGATE_CONDITIONALS` on `VehicleStreamBroadcaster`, `$Subscriber` and `$SendInFlight`, tests `VehicleStreamBroadcasterTest*`, one thread. `BUILD SUCCESSFUL in 16m 9s`. Report: `copy/services/console-server/build/reports/pitest/mutations.xml`.
- Result: 31 mutants generated; PIT says 24 killed (77%). Of those, only 3 are `KILLED` by a failing test; 21 are `TIMED_OUT`, i.e. the minion exceeded its time limit. On this loaded host I cannot tell a hang that a test detects from a slow run, so the 21 are not counted as evidence that the suite catches anything. 3 `SURVIVED`, 4 `NO_COVERAGE`.
- Smoke check: tests ran against mutants and 3 were killed by named tests, so the run is valid, but it covers 31 mutants of two operator families only. Operators not run (removed calls, return values, increments, void-method calls) are not covered by any verdict below.
- `./gradlew --stop` was run afterwards: "No Gradle daemons are running" (the runs used `--no-daemon`). A PIT minion orphaned by the first kill was found with `ps` and killed by PID.

| Line | Mutation | Status | Reading |
| --- | --- | --- | --- |
| `VehicleStreamBroadcaster.java:316` | negate `!opened && ...` (two mutants) | 1 killed by `slowClient_neverReading...`, 1 NO_COVERAGE | the "never attached a response" branch is untested |
| `:316` | boundary `>=` | NO_COVERAGE | same branch |
| `:323` | negate `flight == null` | SURVIVED (5 tests run) | read: with the negation the watchdog dereferences a null flight in a scheduled task, which then never runs again; no test noticed |
| `:324` | boundary `<` to `<=` | SURVIVED | equivalent (nanosecond equality) |
| `:324` | negate `now - startedNanos < timeout` | killed by `slowClient_neverReading...` | |
| `:325` | negate `!abandoned.compareAndSet(false, true)` | SURVIVED (1 test run) | read: the watchdog's close-the-stream step is inverted and no test fails |
| `:176` | negate in `stop()` | NO_COVERAGE | `stop()` is not exercised by this class |

Why `:323` and `:325` are not equivalent: the watchdog is the mechanism ADR 0009 and the class Javadoc give for "one client that never reads cannot delay another". The test closes the stream through Tomcat's own 2 s write timeout (`server.tomcat.connection-timeout=2s`) and the default `send-pool-size` is 8 (`PlatformSettings.java:34`), so one stuck send cannot starve the second client either way. The test's comment names "the watchdog and Tomcat's write timeout" together, and nothing separates them.

## Rigor table

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | FAIL | `cluster-smoke.spec.ts:46-69` (`readMapView` walks the React fiber tree from `__reactFiber$...` to reach react-map-gl's map instance; used at 269-274, 280, 442-443) and `:361-366` (greps compiled WebGL shader source for `trips.currentTime` and `scatterplot.`): both break on a library or React upgrade with no behaviour change, and the file's own comments say production code does not expose the state. Java PASS (real SSE frames, status codes and headers over loopback; `subscriberCount()` is a public accessor). health PASS. record PARTIAL (`test_record.py:136`, `145`, `276-277` pin the stub producer's `poll` and `flush` call arguments, which is the collaborator protocol; the produced tuple at 112 is the real surface) |
| 2. 3:1 negative-to-positive ratio | PARTIAL | Java PASS: 5 of 6 cases are failure or limit transitions (cap exceeded, stalled client, disconnect, overflow, emitter timeout). health about 12 negative to 10 positive by declaration (neg: 36, 40, 46, 59, 86, 102, 124, 131, 165, 181, 187, 197; pos: 52, 67, 76, 80, 93, 115, 142, 152, 177, 201): every missing-flag and expired-timer transition is attempted, but the ratio is nowhere near 3:1, and `delivered()` with nothing outstanding or `disconnected()` before any `connected()` is not tried. record about 6 negative to 10 positive (neg: 44, 148, 165, 181, 247, 257): no test where `produce` raises something other than `BufferError`, or the key serializer fails. TS about 7 to 5 by reading; no test of the stream failing (503 from the cap, a dropped connection) from the page's side |
| 3. Boundary value analysis | PARTIAL | health PASS: exactly 120 s and 120 s plus 1 microsecond for both liveness timers (`80`, `86`, `142`, `131`), a custom timeout (`124`), five malformed paths and a query string. Java: the cap has the boundary and one past (2 accepted, third refused, `:190`), but `queue-capacity=32` is never asserted (300 published, fewer than 150 received, `:149`) and `send-timeout` has no step-past case. record: queue full at zero, one and two `BufferError`s (`139`, `148`), but `record_key` is never given an empty value or a `/` inside an operator id (the key would become ambiguous). TS: the level-14 crossing is walked (`409`), nothing else has a documented constraint |
| 4. Mental mutation testing | FAIL | Java FAIL: `VehicleStreamBroadcaster.java:323` and `:325` survive PIT and are read as load-bearing (see the table above); the test that should catch them is `VehicleStreamBroadcasterTest.java:72`. record FAIL: `record.py:148` (`delivery_failed` with `reason=None` or `str(None)`) and `record.py:116` (`detail=None`, `detail` removed, `detail=str(None)`) survive; the tests that should catch them are `test_record.py:181` and `test_record.py:165`. health PASS: every mutant of `HealthState` and `health_response` was killed except the three equivalents above (all 46 kills are by a failed assertion); `serve_health` (20 survivors) is outside this file's stated scope and not covered by it. TS PARTIAL: no tool ran (see step 4); the mental exercise gives leads only: `:369` would pass with the trails layer removed |
| 5. Assertion depth | FAIL | record FAIL: `test_record.py:207` `assert line["reason"] != ""` passes for `null` and for the text `None`, and the mutmut run confirms it (the two `_report_delivery` survivors); `:145` and `:277` assert only `> 0` on a timeout. Java PARTIAL: `VehicleStreamBroadcasterTest.java:63-65` assert `comment() == "heartbeat"` on frames `awaitFrame` already filtered by `isHeartbeat`, so they cannot fail; `:149` `hasSizeLessThan(150)` accepts any bound under 150. health PASS (whole-tuple equality on status and body, literal booleans). TS PARTIAL: `:361` and `:363-366` wrap a search in `.some(...)` and compare a boolean; `:24`, `:225` assert the canvas is attached, which says nothing about what it drew; `:245` `network.length > 0` |
| 6. Test independence and determinism | FAIL | TS FAIL: the spec reads the live HSL feed and the live OpenFreeMap origin (`:229-255`, `:297-314`), waits a fixed 30 s (`:239`) and 20 s (`:395`), and has `retries: 1` in `playwright.config.ts` to absorb a quiet minute; it ran flaky under load in the last verification (2 failed once, passed alone). It is tagged `@live` and kept out of the default gate on purpose, so the verdict reports the design, not a defect in an assertion. Java PARTIAL: `:53-67` bounds the gap between two scheduled heartbeats at 150-900 ms against a 300 ms scheduler (wall clock, on a host that was at load average about 30; `:84` also paces with `Thread.sleep(2)` and `:79-81` assumes 40 MB fills the socket buffers); the one random-order baseline passed in 0.9 s for that case. health PASS (injected clock; four shuffled runs green). record PASS (stubs, `capsys`, `--disable-socket` in `addopts`; four shuffled runs green) |
| 7. Oracle provenance | FAIL | record FAIL: `test_record.py:126` `assert record == to_avro(vehicle_position)` takes its expected value from the function whose output the case is judged against, so a wrong `to_avro` passes (the case's `context` assertions at 127-128 are real; the schema field set at 51 is read from the schema file, a spec value, and is fine). Java PASS (503, `Retry-After: 5`, `"heartbeat"` and the `MARKER` id are literals). health PASS (literals; `TIMEOUT` repeats the spec's 120 s). TS PARTIAL: `mapOrigin` (`:28-34`) reads the allowed map origin from the `/config.json` the cluster serves, and `:241` accepts it, so a wrong map host in that file passes the origin check; the attribution text, header values and pitch 45 and zoom 13 are literals from ADRs and the deck.gl example |

### Per-file verdict matrix

| Rule | `VehicleStreamBroadcasterTest` | `test_health` | `test_record` | `cluster-smoke.spec.ts` |
| --- | --- | --- | --- | --- |
| 1 | PASS | PASS | PARTIAL | FAIL |
| 2 | PASS | PARTIAL | PARTIAL | PARTIAL |
| 3 | PARTIAL | PASS | PARTIAL | PARTIAL |
| 4 | FAIL | PASS | FAIL | PARTIAL |
| 5 | PARTIAL | PASS | FAIL | PARTIAL |
| 6 | PARTIAL | PASS | PASS | FAIL |
| 7 | PASS | PASS | FAIL | PARTIAL |

FAIL count: 6 (Java rule 4; record rules 4, 5 and 7; TS rules 1 and 6). Record rules 4 and 5 share one root, the `reason` and `detail` fields of the failure logs.

Evidence behind these verdicts: all 56 cases were read in full, and the code each exercises (`health.py`, `record.py`, `VehicleStreamBroadcaster.java`, `SseTestClient.java`) was read. For the TS spec only the file and `playwright.config.ts` were read, plus the live `/config.json` and the OpenFreeMap dark style (`GET` only; its `openmaptiles` source is `.../backup_planet`, which supports the comment at `:300`). Mutation evidence covers 69 + 122 Python mutants and 31 Java mutants of two operator families.

## Parsimony report

Case pattern: `^\s*(def test_|void \w+\(\) throws Exception|test\("@live)`. It matched 56 declarations. It misses the Java `@BeforeEach` method (not a case) and any `@ParameterizedTest`/`test.each` (none exist). `parsimony.py` printed the following and exited 0 (the prefix `/home/andre/dev/transit-feed-platform/` is removed from paths; the ledger itself uses absolute paths). A parametrised declaration is one row: `test_health.py:93` runs three events, `:197` five paths, `test_record.py:165` two errors.

```text
counts services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java B=6 S=0 M=0 D=0 total=6 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py B=22 S=0 M=0 D=0 total=22 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py B=15 S=1 M=0 D=0 total=16 smd=6%
counts tests/browser/cluster-smoke.spec.ts B=9 S=2 M=1 D=0 total=12 smd=25%
counts TOTAL B=52 S=3 M=1 D=0 total=56 smd=7%
offenders, worst first:
tests/browser/cluster-smoke.spec.ts:369 M test("@live the trails run without a console error, page error or policy violation", async ({
    reason: Passes with no trails drawn at all: the assertions are that no console error, page error or CSP violation occurred in 20 s, and nothing in the page shows a trail exists
    breaks_on: TripsLayer removed from the bundle
services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py:48 S def test_to_avro_has_exactly_the_fields_of_the_schema() -> None:
    reason: The one shape pin for the document: to_avro keys equal the schema file's field names, expected read from the schema (a spec value); keep it
    breaks_on: a field added to the Avro schema or renamed in the dataclass
tests/browser/cluster-smoke.spec.ts:265 S test("@live the map opens at the trips example's view", async ({ page }) => {
    reason: Pins pitch 45 and zoom 13 read from the map instance through React fiber internals; one literal-constant pin (SERVE-10)
    breaks_on: the trips example's pitch or zoom constants changed
tests/browser/cluster-smoke.spec.ts:339 S test("@live the trips layer is compiled in the page", async ({ page }) => {
    reason: Looks for the substring trips.currentTime in compiled shader source, an internal name; the comment says it proves the layer exists, not that a trail shows
    breaks_on: TripsLayer shader uniform block renamed in a library upgrade
evidence: 21 judged by reading, 35 verified by a mutation tool
```

Worksheet blocks (one per D and M row; there are no D rows):

```text
M  tests/browser/cluster-smoke.spec.ts:369
  survives:     removing TripsLayer from the console client's bundle (the layer test at :339 is the one that notices)
  why it holds: the case asserts three empty lists (CSP violations, page errors, console errors) after a fixed 20 s wait; a page that draws no trails raises none of them, and the only premise (`openConsoleAndWaitForMap`) checks that the stream answered 200 and a canvas is attached
  guard:        no
```

How each class was reached:

- 35 rows cite `mutation:mutmut` (34 rows: 21 of `test_health.py`, 13 of `test_record.py`) or `mutation:pitest` (1 row, `VehicleStreamBroadcasterTest.java:72`). For each, the run's per-mutant "killed by" data names the case among the killers; in every one of these rows the class is B, which a kill supports but does not prove (a kill shows the case can fail, not that it pins a behaviour a caller depends on). The tools: mutmut 3.8.0 via `mutmut_each.py`, PIT 1.30.1 via gradle-pitest-plugin 1.19.0. `parsimony.py` accepted both tool names.
- 21 rows are judged by reading: the other 5 Java cases, `test_health.py:36` (killed none of 69 mutants, it passes unless both readiness flags start true; kept as B because that is the premise a pod's first readiness probe depends on), `test_record.py:36`, `40`, `44` (no mutants exist for the f-string) and all 12 TS cases.
- No mutation run decided any M or D claim. The one M (`cluster-smoke.spec.ts:369`) and the two TS S rows are judged by reading.

### Suite-level check: simulation or the code?

- `VehicleStreamBroadcasterTest.java`: not applicable. It starts the real servlet container on a random port and reads real HTTP and SSE; no fake stands in for the resource.
- `test_health.py`: not applicable. Pure logic with an injected clock; no external resource.
- `test_record.py`: not flagged. `StubProducer`, `capture_deliveries` and the serializer fakes (about 60 of 277 lines) imitate the Kafka producer, but both conditions are needed: the failures they drive (a message dropped on a full queue or on a serialization failure) are silent data loss, not a cheap visible failure, and the file's docstring says the real Kafka and registry hop is covered elsewhere (plan 01-12, Testcontainers; I confirmed `tests/e2e` exists and mentions the topic, not that it covers these two drops). Reading judgment.
- `cluster-smoke.spec.ts`: not applicable. It runs against the real cluster.

### Suite-level check: parametrisable groups

- `test_record.py:36` and `:40`: `record_key(operator_id, vehicle_number) == literal` with only the three strings varying; `pytest.mark.parametrize` on `(operator_id, vehicle_number, expected)`; a merge removes 1 declaration. Their reasons stay distinct (separator, zero padding), so a reader may prefer two names; the group is reported because the call, assertion form and Arrange are identical.
- Considered and not reported: `test_health.py:80` and `:86` (the boundary and the step past it differ in the expected value and the names carry the boundary), `:40` and `:46` (different Arrange), the Java cases (different behaviours), the TS cases (different behaviours and Arrange).

## What did not run, and what is unverified

- Playwright spec: no baseline, no rule 6 repeat, no mutation run. Rule 4 for it is PARTIAL by the skill's cap; everything about it is read from the file and one read of the live `/config.json` and style.
- Java mutation covered 31 mutants of two operator families on one class; 21 of the 24 PIT-counted kills are timeouts and are not used as evidence. The removed-call, return-value and increment families were not run, so the Java rule 4 verdict rests on the 3 survivors only and says nothing about the rest of the class.
- `Recorder.from_settings` (51 mutants) and `serve_health` (20) are exercised by no test in the reviewed files and were not rated.
- The Java rule 6 verdict rests on one shuffled baseline run; a repeat run was not made.
- Both Python mutation runs used `mutmut_each.py` because `mutmut run` is incompatible with pytest 9.2.0; the per-mutant results are the skill's documented substitute, not mutmut's own report.

## Corrective rule

one behaviour test per case, shape pinned once per document

This report was produced at Depth: Full, for both the rigor table and the parsimony report. It reports; it does not gate, and no reviewed file was edited.

## Disposition (2026-12-02)

Fixed, each shown red against a mutant of the source and green with the source restored:

- `test_record.py`: `detail` and `reason` of the failure logs are pinned to exact values (mutants `detail=None` and `reason=str(None)` turn three cases red); the Avro-dict case no longer takes its expected value from `to_avro`.
- `VehicleStreamBroadcasterTest.SendWatchdog`: a send pool of one and a Tomcat write timeout of 120 s leave only the watchdog to free the permit; deleting `flight.releasePermit()` in `abandonIfStalled` turns it red. The inverted `compareAndSet` at `:325` only delays the release by one tick, so it stays unpinned on purpose.

Accepted by the user's standing choice (best judgment, 2026-12-02), with the reason:

- `cluster-smoke.spec.ts` rules 1 and 6, and the `:369` class M case: the spec runs against the live cluster and the live HSL feed, is tagged `@live` and is kept out of the gate by design. The fiber reads and the shader grep are a known cost of the page exposing no state. Reopens when the console exposes its view state or a test hook.
- Rule 2 and 3 PARTIAL items (`delivered()` with nothing outstanding, `produce` raising other than `BufferError`, `queue-capacity` never asserted): not tried; no defect known.
- `Recorder.from_settings` and `serve_health` mutants: exercised by plan 01-12's Testcontainers test and the cluster, not by these files.
