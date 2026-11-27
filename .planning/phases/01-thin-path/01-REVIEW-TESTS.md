# Test review, phase 01 (thin path)

Depth: Light (evidence capped at the test files plus same-directory config and manifests; no mutation tool, no suite run).
Mode: Tagged. `docs/stack/CONVENTIONS.md` carries the `TEST-RIGOR:` constraints (lines 40 to 47, including the X-02 self-referential-oracle constraint at line 47). Rules 4 and 6 name tools there (`pitest`/`mutmut`, `MethodOrderer.Random`/`pytest-randomly`); the rest are `Enforcement: review`.
Calibration read: `references/test-rigor-rulebook.md`, `references/parsimony-rulebook.md` (Calibration examples), `golden/fixtures/violations-suite/IDEAL_VERDICT.md`. Judged also against `CLAUDE.md`, `docs/engineering-practices/CONSTITUTION.md` (not re-read in full; only the lines the CONVENTIONS tags cite) and `docs/engineering-practices/ENGINEERING_PREFERENCES.md` (X-02).

Reviewed by reading. Nothing was run: the copy-and-baseline steps of "Running things" (steps 1 to 4: disposable copy, baseline run, randomized rerun, mutation run) did not run, by instruction. No mutation tool ran, so rule 4 stays PARTIAL and every class below is `judged`.

## Scope

276 test cases in 29 files (declarations, not runtime cases), all read in full.

| Area | Files |
| --- | --- |
| `services/console-client/src` | `config/loadClientConfig.test.ts`, `stream/vehicleStore.test.ts`, `table/VehicleTable.test.tsx` |
| `services/console-server/src/test` | `ArchitectureTest`, `ConsoleServerApplicationTest`, `JunitRandomOrderConfigTest`, `NullMarkedPackagesTest`, `kafka/VehiclePositionDeserializationTest`, `kafka/VehiclePositionMapperTest`, `stream/VehicleStreamBroadcasterTest`, `web/SecurityHeadersFilterTest`, `web/VehicleStreamControllerTest` |
| `services/hfp-feed-ingest` | `parsing/tests/test_feed_payload.py`, `parsing/tests/test_topic.py`, `tests/test_accept.py`, `test_health.py`, `test_log.py`, `test_normalize.py`, `test_record.py`, `test_settings.py`, `test_tracer_one_report.py` |
| `scripts/checks/tests` | `test_check_event_log_registry.py`, `test_check_image_digests.py`, `test_check_python_pins.py`, `test_check_test_map.py`, `test_check_workload_spec.py` |
| `tests/browser` | `cluster-smoke.spec.ts` (six `@live` tests) |
| `tests/e2e/src/test/java/dev/transitfeed/e2e` | `ThinPathEndToEndIT`, `ThinPathNegativeEndToEndIT` |

Read as helpers, no cases of their own, so no ledger rows: `scripts/checks/tests/conftest.py`, `check_harness.py`, `hfp_feed_ingest/tests/hsl_example.py`, console-server `testsupport/{SamplePositions,PushContract,SseTestClient}`, e2e `{ThinPathStack,HslExample,SseClient,TopicReader,PushContract}`, both `junit-platform.properties`, the `pytest-randomly` pins in the root and `services/hfp-feed-ingest` `pyproject.toml`.

Left out, with the reason:

- `services/console-client/src/stream/parseVehiclePositionEvent.test.ts`: deleted on purpose (client-side Ajv validation removed); not reported.
- `scripts/tests/{conftest,check_harness,test_check_image_digests,test_check_python_pins,test_check_test_map,test_check_workload_spec}.py`, named in the SUMMARYs: the directory does not exist; the files live in `scripts/checks/tests/` and are reviewed there.
- `tests/test_log.py`, named in a SUMMARY: not a path in the repository; the real file is `hfp_feed_ingest/tests/test_log.py`, reviewed.
- `tests/browser/playwright.config.ts`: a config, not a test; not read.
- Untracked or unstaged test files: none found; the list came from `git ls-files`.

## Rigor pass

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | PARTIAL | No violation heuristically detected in the behaviour tests, which go through HTTP, the DOM, exit codes and records. Leads: `ArchitectureTest.java` and `NullMarkedPackagesTest.java` audit class structure, not an observable surface (CONVENTIONS line 40 says "never a private method or internal class"); `test_record.py:136`, `:145` and `:215` to `:216` spy on how `Recorder` calls the producer's `poll` and `flush`; `VehicleStreamBroadcasterTest.java:49`, `:77`, `:98` use `broadcaster.subscriberCount()`, an internal registry, as the oracle; `VehiclePositionDeserializationTest.java:47` calls the internal static `consumerProperties`. |
| 2. 3:1 negative-to-positive ratio | PARTIAL | No state-machine map at Light, so no verdict beyond counting. The ingest parsing, settings and check-script suites are negative-heavy (well above 3:1 by count). `loadClientConfig.test.ts` is about 3.5:1. `vehicleStore.test.ts`, `VehicleTable.test.tsx` and `VehiclePositionMapperTest.java` are mostly positive (mapper 2 negative of 5). e2e has three negative or boundary tests to one positive. Not found in the reviewed files: an undeserializable Kafka record (poison pill) in the console consumer, a non-GET or unknown path on the stream endpoint, and any client-side stream error or reconnect case. Each needs the implementation to say whether it is a real transition. |
| 3. Boundary value analysis | PARTIAL | Strong in ingest: payload 8192 and 8193 bytes (`test_feed_payload.py:121`, `:128`), ports 0, 1, 65535, 65536 (`test_settings.py:76`, `:87`), liveness exactly at the timeout and one microsecond past (`test_health.py:80`, `:86`), empty, truncated and non-UTF-8 payloads, topic with exactly the required levels (`test_topic.py:128`). Also strong: equal event time in `vehicleStore.test.ts:42`, delay 0 in `VehicleTable.test.tsx:84`. Gaps Light cannot settle: mapper latitude or longitude of 0 and a negative delay (`VehiclePositionMapperTest.java` uses 57, 0 and null only); `parseClientConfig` with a bare `https://`, an upper-case scheme or a URL with credentials. |
| 4. Mental mutation testing | PARTIAL | Capped at PARTIAL: no mutation tool ran (CONVENTIONS line 43 names `pitest` for `live-processor` and `mutmut` for ingest as scheduled CI jobs; not run here). Mental leads, not findings: a mapper that treats latitude 0.0 as absent survives (the ingest side keeps 0, `test_normalize.py:71`, but the mapper has no such case); an ingest that auto-registers the same schema survives `ThinPathEndToEndIT.java:47` to `:49` (same schema, same id); dropping any one of the four `assertSecurityHeaders` headers is caught; deleting the 503 cap is caught (`VehicleStreamBroadcasterTest.java:185`); a `<=` flipped in the store's event-time comparison is caught (`vehicleStore.test.ts:42`, `:51`). |
| 5. Assertion depth | FAIL | `VehicleStreamBroadcasterTest.java:99` (FAIL-3 below). Otherwise assertions name specific values. Weak ones, accept or fix: `VehicleStreamControllerTest.java:73` (`hasSizeGreaterThanOrEqualTo(2)`, no violation named), `test_record.py:207` (`reason != ""`), `test_record.py:145` and `:216` (`> 0`), `test_check_workload_spec.py:87` and `:160` (`"resources" in stdout`), `loadClientConfig.test.ts:32` (`toContain("https")`). |
| 6. Test independence and determinism | PARTIAL | Random order is configured and not run: JUnit `MethodOrderer$Random` and `ClassOrderer$Random` in both `junit-platform.properties`, `pytest-randomly==5.1.0` pinned in the root and ingest `pyproject.toml`. `test_health.py` injects its clock. Ingest tests read no live network. Sources of non-determinism found by reading, each a flake lead, none shown failing: `VehicleStreamBroadcasterTest.java:67` (real wall-clock window of 150 to 900 ms), `:91` to `:93` (marker within 2 s after 20,000 publishes), `:145` (outcome depends on socket buffer sizes), `:49` (shared Spring context, cleared by a 30 s wait); `ThinPathNegativeEndToEndIT.java:72` (a fixed 2 s sleep to prove a negative); `cluster-smoke.spec.ts:77`, `:101` (`waitForTimeout`) and `:71` to `:90` (needs live vehicles to move). All six `@live` tests need the live HSL feed, against CONVENTIONS line 45 ("no live network"); the tag keeps them out of the default gate (VER-06). |
| 7. Oracle provenance | FAIL | `JunitRandomOrderConfigTest.java:21` to `:24` (FAIL-1) and `ThinPathEndToEndIT.java:47` to `:49` (FAIL-2). Borderline, accept or fix: see "Warnings". |

## FAIL findings (3)

Per CLAUDE.md the phase closes only when each is fixed or accepted by the user.

- FAIL-1, rule 7 (X-02, ERROR severity), `services/console-server/src/test/java/dev/transitfeed/console/JunitRandomOrderConfigTest.java:21-24`. The case reads `junit-platform.properties`, a file the project itself wrote, and compares two property strings. That is an assertion on how the harness is set up (X-02, second half) and it cannot fail by any defect in the system. It is also the parsimony class M row below. Fix: delete it and let the randomized run itself (the `MethodOrderer.Random` config plus CI) be the check, or assert the order actually varied.
- FAIL-2, rule 7 (X-02, ERROR severity), `tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java:47-49`. The expected schema id is `stack.registeredSchemaId()`, the id the harness's own `register-all` command printed (`ThinPathStack.java:129`): a value the harness produced. It also survives the regression it appears to guard: an ingest that registered the same schema itself would get the same id. Fix: assert the Confluent framing against a literal or spec value (magic byte 0 and a registry lookup of the id by subject `hfp.vehicle-position.v1-value`), or drop the assertion and keep the key check at `:46`.
- FAIL-3, rule 5, `services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java:99`. `assertThat(stalled.isClosed()).isFalse()` asserts on the test's own `Socket`. `Socket.isClosed()` reports only a local `close()`, so a server-side close never changes it and the assertion cannot fail by the server's fault. The case claims "and is closed" (name at `:72`); the real evidence is the `subscriberCount` waits at `:98` and `:101`. Fix: delete the line, or read from the socket and assert end-of-stream.

## Warnings (not FAIL, accept or fix)

- `VehiclePositionDeserializationTest.java:58`: `isEqualTo(record)` where `record` is the input, a round trip; the `isInstanceOf(VehiclePosition)` half is the real claim. Low risk, since the serde is the library's.
- `test_tracer_one_report.py:79` and `ThinPathNegativeEndToEndIT.java:90`: the variable that fed `oper` is also the expected `operating_contractor_id`. A literal written in the test is permitted by X-02, so this is borderline; write the literal in the assertion.
- `cluster-smoke.spec.ts:19-25`, `:55`, `:103`: the allowed map origin is read from the system's own `/config.json`, so a wrongly configured origin is blessed. The comment says this is deliberate; X-02 would prefer the ADR 0011 origin as a literal.
- `vehicleStore.test.ts:28`: expected is `position()`, the factory that built the input. Identity store, no mapping, low risk.
- `ThinPathStack.java:132-140`: assertions (idempotent registration, `check-compat`) run at startup outside any test case, so a failure reads as a setup error of the first IT class.
- `VehicleStreamControllerTest.java:65` tests `PushContract` and the schema file, not the console server. It is kept as a non-vacuity guard (class B).

## Parsimony pass

Case pattern: `^\s*(def test_|@Test\b|it(\.each\(.*)?\(|test\("@live)`. Matches pytest `def test_`, JUnit `@Test`, vitest `it(` and `it.each(...)(`, and the Playwright `test("@live` declarations. Parametrised, `it.each` and looped cases are one declaration and one row. The pattern was listed with `rg -c` per file and the ledger scaffolded from it, so every match is a real case (276 rows, 0 comment or string hits).

Classes were judged by reading; no mutation tool ran (0 of 276 verified). The script's output follows verbatim, paths relative to the repository root.

```text
counts scripts/checks/tests/test_check_event_log_registry.py B=25 S=0 M=0 D=0 total=25 smd=0%
counts scripts/checks/tests/test_check_image_digests.py B=17 S=0 M=0 D=0 total=17 smd=0%
counts scripts/checks/tests/test_check_python_pins.py B=20 S=0 M=0 D=0 total=20 smd=0%
counts scripts/checks/tests/test_check_test_map.py B=16 S=0 M=0 D=0 total=16 smd=0%
counts scripts/checks/tests/test_check_workload_spec.py B=25 S=0 M=0 D=0 total=25 smd=0%
counts services/console-client/src/config/loadClientConfig.test.ts B=9 S=0 M=0 D=0 total=9 smd=0%
counts services/console-client/src/stream/vehicleStore.test.ts B=8 S=0 M=0 D=0 total=8 smd=0%
counts services/console-client/src/table/VehicleTable.test.tsx B=8 S=1 M=0 D=0 total=9 smd=11%
counts services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java B=0 S=4 M=0 D=0 total=4 smd=100%
counts services/console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java B=1 S=0 M=0 D=0 total=1 smd=0%
counts services/console-server/src/test/java/dev/transitfeed/console/JunitRandomOrderConfigTest.java B=0 S=0 M=1 D=0 total=1 smd=100%
counts services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java B=0 S=1 M=0 D=0 total=1 smd=100%
counts services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDeserializationTest.java B=1 S=0 M=0 D=0 total=1 smd=0%
counts services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionMapperTest.java B=5 S=0 M=0 D=0 total=5 smd=0%
counts services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java B=6 S=0 M=0 D=0 total=6 smd=0%
counts services/console-server/src/test/java/dev/transitfeed/console/web/SecurityHeadersFilterTest.java B=5 S=0 M=0 D=0 total=5 smd=0%
counts services/console-server/src/test/java/dev/transitfeed/console/web/VehicleStreamControllerTest.java B=3 S=0 M=0 D=0 total=3 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_feed_payload.py B=26 S=0 M=0 D=0 total=26 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py B=12 S=1 M=0 D=0 total=13 smd=8%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_accept.py B=9 S=0 M=0 D=0 total=9 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_health.py B=18 S=0 M=0 D=0 total=18 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_log.py B=2 S=0 M=0 D=0 total=2 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py B=15 S=0 M=0 D=1 total=16 smd=6%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_record.py B=13 S=0 M=0 D=0 total=13 smd=0%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py B=7 S=1 M=0 D=0 total=8 smd=12%
counts services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py B=2 S=1 M=0 D=1 total=4 smd=50%
counts tests/browser/cluster-smoke.spec.ts B=6 S=0 M=0 D=0 total=6 smd=0%
counts tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathEndToEndIT.java B=1 S=0 M=0 D=0 total=1 smd=0%
counts tests/e2e/src/test/java/dev/transitfeed/e2e/ThinPathNegativeEndToEndIT.java B=4 S=0 M=0 D=0 total=4 smd=0%
counts TOTAL B=264 S=9 M=1 D=2 total=276 smd=4%
offenders, worst first:
services/console-server/src/test/java/dev/transitfeed/console/JunitRandomOrderConfigTest.java:12 M @Test
    reason: It reads the junit-platform.properties the harness itself wrote and compares two strings, so it cannot fail by the system's fault (X-02); it never runs a test in random order.
    breaks_on: JUnit ignores the property (misspelt key or shadowing file) while the file text stays as asserted
services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py:37 D def test_normalize_delay_keeps_zero_as_zero_not_absence() -> None:
    reason: normalize_delay(0) is not None is implied by the (0, 0) row of the parametrised sign case at line 33.
    breaks_on: normalize_delay(0) returns a non-None value other than 0 (such as 5): this case still passes, the kept case fails
    duplicates: services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py:33
services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py:68 D def test_record_key_is_operator_id_and_vehicle_number_from_the_topic() -> None:
    reason: The default example payload is byte-identical to example_payload(oper=12), the first loop value of the case at line 74, which asserts the same key and more.
    breaks_on: a change in record_key for operator_id and vehicle_number from the topic: both cases fail together
    duplicates: services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py:74
services/console-client/src/table/VehicleTable.test.tsx:117 S it("carries the id vehicle-table so the skip link can target it", () => {
    reason: Pins the literal id vehicle-table; the name claims the skip link can target it, but no assertion reads the skip link, so a rename that keeps the link working breaks it and a broken link does not.
    breaks_on: Renaming the id with the skip link target updated in step
services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:21 S @Test
    reason: Structural audit of one class dependency; allowEmptyShould(true) lets it pass over zero matching classes, and Light cannot tell whether any class matches.
    breaks_on: Package or class moved or renamed with no behaviour change
services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:35 S @Test
    reason: Structural audit of package dependencies; allowEmptyShould(true) lets it pass over zero classes.
    breaks_on: Package rename of domain, kafka or web with no behaviour change
services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:49 S @Test
    reason: Structural audit that no RequestParam lacks a constraint; allowEmptyShould(true) and no violating fixture, so it may be vacuous and Light cannot see whether any RequestParam exists.
    breaks_on: Renaming the RequestParam annotation package or the constraint package with no behaviour change
services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java:59 S @Test
    reason: Naming-suffix audit of controllers and filters; a convention pin, not a behaviour a caller depends on.
    breaks_on: Renaming a controller or filter class with no behaviour change
services/console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java:15 S @Test
    reason: Audit that every package carries package-info with NullMarked; the build's NullAway check already enforces null-marking, and no caller depends on the annotation.
    breaks_on: Moving a package or its package-info with no behaviour change
services/hfp-feed-ingest/hfp_feed_ingest/parsing/tests/test_topic.py:43 S def test_parse_topic_reads_the_documented_example() -> None:
    reason: Whole-structure equality on TopicDescriptors, so an added field breaks it; it is the one deliberate shape pin for the topic document, recommended to keep.
    breaks_on: Adding a field to TopicDescriptors
services/hfp-feed-ingest/hfp_feed_ingest/tests/test_settings.py:29 S def test_defaults_apply_when_only_the_required_values_are_set() -> None:
    reason: Pins six literal defaults copied from the Settings class (host, port, topic filter, topic, path, health port); the one deliberate shape pin for Settings, recommended to keep.
    breaks_on: Changing a default value or constant with no test of what the default drives
services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py:43 S def test_documented_report_round_trips_through_avro_with_documented_values() -> None:
    reason: Whole-dict equality on the decoded Avro record; the one deliberate shape pin for the record document, recommended to keep (expected values are the HSL page figures).
    breaks_on: Adding a field to the Avro record schema
evidence: 276 judged by reading, 0 verified by a mutation tool
```

### D and M worksheets

```text
D  services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py:37  duplicates services/hfp-feed-ingest/hfp_feed_ingest/tests/test_normalize.py:33
  case:         input: raw delay 0; entry point: normalize_delay; state checkpoint: return value of the call; assertion: result is not None
  kept case:    input: raw delay 0 (the (0, 0) row); entry point: normalize_delay; state checkpoint: return value of the call; assertion: result == 0
  countercheck: none. A return of 5, 0.0 or False keeps this case passing, and the kept case fails on 5 and passes on 0.0 and False as this case does; a return of None fails both. No change breaks line 37 and spares line 33.

D  services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py:68  duplicates services/hfp-feed-ingest/hfp_feed_ingest/tests/test_tracer_one_report.py:74
  case:         input: example_payload() on example_topic(); entry point: normalize(accept(...)) then record_key(operator_id, vehicle_number); state checkpoint: the returned key; assertion: key == "0055/01216"
  kept case:    input: example_payload(oper=o) for o in (12, 55, 6, 195), same topic; entry point: the same chain; state checkpoint: the returned key and operating_contractor_id; assertion: key == "0055/01216" for every o
  countercheck: none found. The fixture's oper is 12 (asserted at test_feed_payload.py:38), so example_payload() and example_payload(oper=12) are the same bytes and the first iteration of line 74 is line 68's case with a stronger assertion. Caveat: the fixture was not opened at Light; the 12 is read from that other test file.

M  services/console-server/src/test/java/dev/transitfeed/console/JunitRandomOrderConfigTest.java:12
  survives:     the property key is misspelt in a way JUnit ignores, or another junit-platform.properties earlier on the classpath shadows it, while this file keeps the asserted text
  why it holds: the case reads the file's text by getResourceAsStream and compares it to two literals; it never observes a test running in random order
  guard:        no
```

### How the classes were reached

Judged by reading all 276 declarations, 0 verified by a mutation tool. Steps 2 to 4 of "Running things" (baseline, randomized rerun, mutation run) did not run: the brief forbade running suites and Light never runs a mutation tool. The Java mutation row for this stack is `pitest` and the Python row `mutmut`, both from `router.jsonl`; neither was installed or run, so there is no `mutation:` evidence. Zero D and one M is a Light-depth floor, not a rate: a D or M needing the implementation was left as B.

### Suite-level check: code or simulation

`not applicable` to every suite, judged by reading. The console-server and e2e suites run against real HTTP, a Spring context and real containers (no fakes). The check-script suites run the real scripts on a tmp tree. The one stub, `StubProducer` in `test_record.py:63-90` (about 28 lines against about 60 lines of assertions), stands in for a Kafka producer to reach the retry and drop branches a healthy broker never reaches; a dropped record is a silent data loss, so the rule says keep it. The e2e suite is the real-resource run the rule asks for.

### Suite-level check: parametrisable groups

Each member stays class B. Mechanism: `pytest.mark.parametrize` for Python, `it.each` for vitest, `@ParameterizedTest` for JUnit. Read at Light from the test files alone.

| Group | Members (file:line) | Varies | Declarations removed |
| --- | --- | --- | --- |
| A | `test_feed_payload.py:86`, `:91`, `:96`, `:108`, `:113`, `:117`, `:173` | field name and bad value in `failure_reason(example_payload(...)) is INVALID_PAYLOAD` | 6 |
| B | `test_topic.py:76`, `:95`, `:102`, `:107`, `:134` | the topic level and its bad value in `failure_reason(topic(...)) is INVALID_TOPIC` | 4 |
| C | `test_settings.py:65`, `:76`, `:104` | variable name and value in `setenv` then `pytest.raises(ValidationError)` | 2 |
| D | `test_accept.py:26`, `:33` | event type in `/vp/` replaced, expects `UNSUPPORTED_EVENT_TYPE` | 1 |
| E | `loadClientConfig.test.ts:35`, `:56`, `:60` | `map_style_url` string (`javascript:` URL, not a URL, empty), expects `ok` false | 2 |
| F | `VehicleTable.test.tsx:65`, `:74` | Delay null versus omitted, expects "unknown" and no "0" (the omitted case builds its input by destructuring) | 1 |
| G | `VehiclePositionMapperTest.java:42`, `:46` | which coordinate is null, expects empty | 1 |
| H | `test_check_event_log_registry.py:115`, `:125` | partition counts 2 against 1 and 3 against 4 (the second also passes a log override) | 1 |

A merge removes 18 declarations. Not grouped on purpose: `vehicleStore.test.ts:31`, `:42`, `:51` (newer, equal, older event time) share one shape but each names a distinct ordering rule a reader depends on, so only an optional table of three (2 fewer).

### Overlap noted, not duplicate

Cases at two layers that assert the same rule on different entry points are not D: `test_accept.py:50`, `:54`, `:60`, `:66` repeat failure reasons that `test_feed_payload.py` asserts through `parse_feed_payload` (accept is the entry point here, and `:40` and `:46` pin the check order); `cluster-smoke.spec.ts:119` repeats the headers of `SecurityHeadersFilterTest.java:37` through the cluster and a real browser. Each stays B.

## Corrective rule

one behaviour test per case, shape pinned once per document

Depth that produced both passes: Light.
