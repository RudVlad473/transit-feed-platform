# Engineering Preferences

Rules for this project that a linter cannot fully enforce, read by a reviewer that did not write the code. The reviewer reads the preset first, then this file, and applies both.

Preset: `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`, rules `EP-01` to `EP-17`. All seventeen apply, with the overrides below (`EP-16`, end-to-end tests stay outside the system, added on the user's request of 2026-12-10; `EP-17`, no speculative generality, on that of 2026-12-14). The preset's per-rule detail files are in its `references/` folder.

The mechanical half of a rule lives in the tool's config and is not restated here or in `docs/engineering-practices/CONSTITUTION.md`.

## Overrides

- `EP-07` (tests leave no artifact): the preset's check `gate-git-status` is a gate that does not exist yet. Until the gate of Constitution Section 5 is written, treat the rule as `review-only`. Scope: this repository, until pipeline step 12.
- `EP-08` (an exception names its reason) and `EP-09` (durable values are never renamed): the examples use Python. The rules apply to Java in the same way: a `@SuppressWarnings` or a NullAway exclusion names its reason on the line, and a stored enum value is never changed to tidy a name. Scope: `live-processor`, `console-server`.
- `EP-01` (no mocking): the in-process property tests may use the Schema Registry client's in-memory `mock://` registry and a stub producer. Reason: they check the ingest's own logic over many generated inputs, not the Kafka or registry hop, and `tests/test_service_integration.py` runs the real path (real broker, Kafka and Schema Registry). Scope: `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py` only. User decision 2026-12-05.
- `EP-01` (no mocking): the stream hook's tests may spy on `performance.now`. Reason: the clock is the input under test, since the hook stamps each live message with it, and the real clock gives values no literal can expect (`X-02`). Scope: `services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts` only. User decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the server-time tests may spy on `Date.now`. Reason: the clock is the input under test, since the offset and the round trip are computed from two readings of it, and the real clock gives values no literal can expect (`X-02`). Scope: `services/console-client/src/pages/live-vehicles/latency/fetch-server-time.test.ts` only. User decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the server-time tests may replace `fetch` with a function that gives a real `Response` or a rejection. Reason: the code asks a relative URL, which the `fetch` of the test environment (Node's) refuses even though the jsdom page has an origin, so asking a test server would need the code to take a base URL, a production change Phase 4.2 does not make. Scope: `services/console-client/src/pages/live-vehicles/latency/fetch-server-time.test.ts` only. User decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the WebGL 2 check may be given a hand-written canvas whose `getContext` answers or refuses. Reason: jsdom has no WebGL; the browser case "without WebGL 2 the page says the map is unavailable" covers the real path. Scope: `services/console-client/src/pages/live-vehicles/map/is-webgl2-supported.test.ts` only. User decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): tests of a rejected message may spy on `console.warn` and silence it. Reason: the warning is the one report a rejected message makes, and the console is the platform's sink, which a case cannot read back any other way. Scope: `services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts` and `services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts`. User decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the processor's health tests may give `HealthState` a clock of their own, stepped by the case or fixed. Reason: the clock is the input under test, since liveness is the time since the query was last heard from, and with the real clock a case would have to wait out the 120 s timeout. Scope: `services/refinement-processor/src/refinement_processor/tests/test_health.py` and `services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_query_health.py` only. User decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the ingest's health tests may give `HealthState` a clock of their own, stepped by the case. Reason: the clock is the input under test, since liveness is the time since the newest event, and with the real clock a case would have to wait out the 120 s timeout. Scope: `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py` only. Under user decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the ingest's tests may pass `fixed_clock` where the code takes a clock. Reason: the clock is the input under test, since a record's Ingest time is read from it, and the real clock gives values no literal can expect (`X-02`). Scope: `fixed_clock` in `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/hsl_example.py` and the cases that pass it. Under user decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the use case's tests may pass a recorder where `ingest_message` takes an outbound port (`OutboundRecorder`, and the recording functions of the property tests). Reason: the ports are plain callables and the case's question is which one was handed what; `tests/test_service_integration.py` runs the real adapters behind them. Scope: `services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_ingest_message.py` and `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_ingest_properties.py`. Under user decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): an ingest adapter's tests may pass a function of their own where the adapter takes a callback (`on_produced`, `on_delivered`, the feed's three callbacks, the health server's `respond_health`). Reason: the callback is the adapter's edge toward the rest of the service, and what it was called with is the behaviour under test; `tests/test_service_integration.py` runs the real wiring. Scope: `test_event_log.py`, `test_mqtt_feed.py` and `test_health_server.py` under `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/`. Under user decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the console server's consumer tests may pass a function of their own where `VehicleReportConsumer` takes an inbound port (`HandlePositionReportPort`, `HandleStopEventPort`), a recorder or an empty one for a port the case does not ask about. Reason: the consumer's edge toward the application is the behaviour under test, since the cases ask which port was handed which report with which origin, and the cases of a failing observation make it fail with an Ingest time whose epoch milliseconds overflow, which the real buffers refuse as well, so the position port there must be a recorder; `VehicleReportConsumerIT` and the stream cases of `VehicleReportConsumerDispatchTest` run the real chain. The observer port is the real `ObserveStageAgeService` and `StageAgeMetrics` on a `SimpleMeterRegistry` in every case. Scope: `VehicleReportConsumerTest.java`, `VehicleReportConsumerDispatchTest.java` and `VehicleReportConsumerIT.java` under `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/`. Under user decision D-02 of Phase 4.2, 2026-12-11.
- `EP-01` (no mocking): the console server's service tests may pass a collecting function where a service takes an outbound publish port (`PublishPositionPort`, `PublishHaltPort`). Reason: the port is a bare interface and the cases ask what was published, in what order and how often; the real implementation is the stream broadcaster, which `VehicleStreamBroadcasterTest`, `VehicleReportConsumerDispatchTest` and `VehicleReportConsumerIT` run with a real client. Scope: `HandlePositionReportServiceTest.java` and `HandleStopEventServiceTest.java` under `services/console-server/src/test/java/dev/transitfeed/console/application/service/`. Under user decision D-02 of Phase 4.2, 2026-12-11.
- `EP-16` (end-to-end tests stay outside the system): one browser case may assert the compiled trails shader's uniform. Reason: it is the one check that the shipped bundle compiles that shader. Scope: "the trips layer is compiled in the page" in `tests/browser/specs/page-load/cluster-smoke.spec.ts` only. User decision 2026-12-10.

## Rules

### X-01 glossary-terms-in-identifiers

- **Rule:** An identifier uses its `CONTEXT.md` term, never one on an `_Avoid_` line; a wire field name survives only as a parsing alias.
- **Why:** The glossary is the contract for names, and an avoided word such as `lag` or `age` already means a different thing in this domain.
- **Accomplishes:** A name in code matches the term in the glossary, so a reader never guesses which sense a word carries.
- **Bad:** `lag_seconds` for the time since the newest accepted message, which `CONTEXT.md` calls Staleness; there `lag` means consumer lag.
- **Good:** `staleness_seconds` for the Feed and `vehicle_age_seconds` for one Vehicle; the unnormalized value is `raw_delay_seconds` until `normalize_delay` produces `delay_seconds`. (illustrative)
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check reads the `_Avoid_` lines; a grep over them would miss a synonym the glossary does not list, and a name in a comment or string is unseen
- **Source:** CONTEXT.md, Staleness: "_Avoid_: lag (that means consumer lag), age"

### X-02 test-oracle-is-not-the-harness

- **Rule:** An expected value in a test is a literal written in the test or a value from the spec. It is never read from the fixture that fed the input, from harness configuration, or from a value the harness produced; and a test asserts on the system's observable surface, never on how the harness set the system up.
- **Why:** An expectation derived from the input passes through any mapping bug (a sign flip, a swapped field), and an assertion on harness setup cannot fail unless the harness is broken, so both stay green through the regression the test exists to catch.
- **Accomplishes:** Each assertion can go red for a defect in the system, so a green run says something about the system.
- **Bad:** `assertEquals(example.field("dl").intValue(), data.get("delay_seconds").intValue())` with `dl` 600 in the fixture, where the service flips the sign; or `assertTrue(containerEnvironment.contains("MQTT_HOST=mosquitto"))` on a container the test itself configured.
- **Good:** `assertEquals(-600, data.get("delay_seconds").intValue())`, the figure taken from the HSL documentation's sign rule; no assertion about the container's environment.
- **Severity:** ERROR
- **Mechanical:** `review-only`, run by `review-tests` as a phase gate (project `CLAUDE.md`, "Test tasks")
- **Gap:** No script can tell an expected value derived from the input from one that merely equals it; a grep for `field(` in assertions would miss the next spelling of the same mistake
- **Source:** `docs/stack/CONVENTIONS.md` Test rigor, oracle provenance and black-box; plan 01-12 review, 2026-11-26

### X-03 test-is-arrange-act-assert

- **Rule:** A test case has three phases in this order, each set apart by a blank line and none labelled by a comment: arrange (build the input and the system under test), act (one call or one event that is the behaviour under test), assert (every expectation, written after the act). A case has one act. An assertion before the act is allowed only as a precondition that the arranged state holds, and a case that needs a second act is split into two cases. The case name states the behaviour in the form "<subject> <does what> <under which condition>".
- **Why:** With one act per case, a red test names one behaviour, and the arrange phase is the only place that can explain why the act produced that result. Acts and assertions interleaved in one case hide which step broke, and a later assertion can pass only because an earlier act left state behind.
- **Accomplishes:** A reader finds the behaviour under test on one line, and a failure points at one act and its assertions.
- **Bad:** `store.getState().receiveReports([first], 0); expect(heldVehicles(store.getState())).toHaveLength(1); store.getState().receiveReports([second], 0); expect(heldVehicles(store.getState())).toHaveLength(2);` in one case: two acts, and the second assertion depends on the first act.
- **Good:** `const store = createVehicleStore(); store.getState().receiveReports([position({ latitude: 60.1 })], 0);` then a blank line, `store.getState().receiveReports([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })], 0);` then a blank line, `expect(heldVehicles(store.getState())).toEqual([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })]);` (`vehicle-store.test.ts`, "replaces the entry of a vehicle when a newer message arrives").
- **Severity:** WARNING
- **Mechanical:** `review-only`, read by `review-tests` over the test files a phase adds (project `CLAUDE.md`, "Test tasks")
- **Gap:** No check counts acts per case: telling an act from an arrange step needs the meaning of the call, and a grep for two `expect` blocks separated by a call would flag a case that only reads state twice. Test files written before this rule are not retrofitted; a case is brought into the form when its file is next changed for another reason
- **Source:** user decision 2026-11-28

### X-04 closed-sets-are-enums-not-strings

- **Rule:** A value that comes from a closed set of strings is named once as an enum and compared by member, never by a string literal written at the use site. This extends `EP-09`, which names the set only when it is written to durable storage, to every closed set: a status, a kind, a mode, a reason code, a message type. In TypeScript the enum is an `as const` object with a type derived from it (`const KIND = { MOVING: "moving" } as const;` and `type Kind = (typeof KIND)[keyof typeof KIND]`), where one object holds the members of one concept (`EP-13`), with one such object per file (X-05 `one-as-const-object-per-file`); the `enum` keyword is not used because it emits runtime code, which erasable-syntax setups (`erasableSyntaxOnly`) reject, and because it does not fit a type derived from an existing string union: an enum declares its own type instead of following the union, and the lint rule `@typescript-eslint/no-unsafe-enum-comparison` rejects comparing a union value with a member. In Java it is an `enum`, in Python an `Enum`. A value that crosses a boundary (a wire field, a stored row) is parsed into the enum once at the edge, and the member's string is the exact wire or stored string, which `EP-09` keeps unchanged. A lone value or free text is not a closed set and stays a string.
- **Why:** A literal repeated at each use site can drift by one character with no error from the compiler or the linter, and a rename means finding every copy by text search. A named member is one definition the type checker follows, so a typo fails the build and a rename is one edit.
- **Accomplishes:** Every comparison against a closed set is checked by the compiler, and the full list of values is readable in one place.
- **Bad:** `if (event.kind === "position")` and `case "position":` in three files, where one of them later reads `"postion"` and never matches.
- **Good:** `if (event.kind === MESSAGE_KIND.POSITION)` with `MESSAGE_KIND` defined once; the wire string stays `"position"`. (illustrative)
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check tells a closed set from free text: a lint rule on string-literal comparisons would flag a comparison against a user-entered string, and would miss a set held in a `switch`. In TypeScript a literal union can carry the same guarantee, so a union written once and used by member name passes. Existing code is not retrofitted; a comparison is brought into the form when its file is next changed for another reason
- **Source:** user decision 2026-11-28, extending `EP-09`

### X-05 one-as-const-object-per-file

- **Rule:** An `as const` object, an enum (X-04) or a group of configuration values (`EP-13`), lives in a file named for it, with its derived type or `satisfies` check beside it. Readers import it from that file, and no module gathers several, except a slice's public `index.ts` where Feature-Sliced Design requires it for a reader outside the slice. The same holds for enum-like sets and constant groups the lint does not see. (One `as const` object per file is enforced by the lint and is not judged here.)
- **Why:** A file of several objects is named for none of them, and a change to one lands in a file every reader of the others imports.
- **Accomplishes:** An object is found by its file name, and that file's history is the object's history.
- **Bad:** Six configuration objects of one page's map in one module (the layout split on 2026-12-02).
- **Good:** `map/view.ts` holds `VIEW`; `map/trail-style.ts` holds `TRAIL_STYLE`.
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** The lint does not see an object without `as const`, an `as const` array, an `as const` object that holds a function, a re-export that gathers objects, test files or `tests/browser`, and it does not compare the file's name with the object's
- **Source:** user decision 2026-12-02

### X-06 tests-are-grouped-by-what-changes-together

- **Rule:** Cases that differ only in their data become one parametrised case. A test file with two or more groups of two or more cases then groups them one level deep: `describe` in TypeScript, `@Nested` in Java, a `Test…` class in Python. The principle is the first that applies of setup condition, behaviour, entry point, outcome, and sibling groups follow one principle. The questions that pick it, and an example per language, are in [`references/X-06-detail.md`](references/X-06-detail.md). The group title and the case name together satisfy X-03's form.
- **Why:** Cases that hold one promise are read and changed together, so side by side a duplicate or a missing boundary shows. A group with no principle (`edge cases`, `misc`) tells a reader nothing and collects whatever comes next.
- **Accomplishes:** A reader finds every case for one behaviour in one place, and knows where a new case goes.
- **Bad:** `describe("edge cases", ...)` holding an eviction case, a trail case and a rejected message; or `class TestMisc`.
- **Good:** `describe("VehicleStore eviction", ...)` beside `describe("VehicleStore trails", ...)` (`vehicle-store.test.ts`).
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check tells which principle fits or whether a title names it. Test files written before this rule are not retrofitted; a file is brought into the form when it is next changed for another reason
- **Source:** user, 2026-12-13: "add that as an ngineering preference and also add an example for ts jhava and python on how to do it, also provide a heuristic for agent to understand what principle to use to actually group elements"

### X-07 shared-test-setup-lives-once

- **Rule:** A fixture, creation helper or container setup that a second test module or service needs lives once, in a unit named for the one concept it holds (`EP-12`), and a test requests what it needs by parameter or extension. For each one a diff adds, search the test folders of every service for the same body or the same job. A match that differs only in its data is parametrised; any other match moves to the shared unit and both users import it. A copy stays only when its domain differs, and says why in one line. The unit is a pytest fixture in a shared `conftest.py` or plugin, a JUnit 5 `Extension`, or a TypeScript module; an abstract base class only for a lifecycle every class in its folder needs, and never one that builds data a test did not ask for. Search commands and an example per language: [`references/X-07-detail.md`](references/X-07-detail.md).
- **Why:** A setup written twice drifts: the second copy gets the fix the first never receives, and a version pin or an image digest has to be bumped in two places. A base class that builds a whole world before every test makes each case pay for data it does not read and hides what the case depends on.
- **Accomplishes:** A change to shared setup is made once, and a test shows what it depends on in its own parameter list.
- **Bad:** `kafka_bootstrap`, `reaper` and `container_network` written out in both `hfp-feed-ingest` and `refinement-processor`, so the pinned `apache/kafka` digest sits in two conftests; or an abstract base whose `@BeforeEach` creates three users, boards, columns and tasks that most cases never touch.
- **Good:** One shared package holds the fixtures and each service's `conftest.py` imports them; a case that needs a second user asks for a `second_user` fixture. (illustrative)
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check tells a copy that must stay from one that should merge: a copy-paste detector over the test folders finds the byte-identical blocks and misses a renamed variable, and cannot read the domain. Duplicates that exist when the rule is written are listed under Phase 05.1 in the roadmap and moved there, not by the next diff that touches them.
- **Source:** user, 2026-12-15: "i want to add that into engineering preferences, but not sure how to formulate it in a way where AI actually tracks that"
