# Engineering Preferences

Rules for this project that a linter cannot fully enforce, read by a reviewer that did not write the code. The reviewer reads the preset first, then this file, and applies both.

Preset: `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`, rules `EP-01` to `EP-12`. All twelve apply, with the overrides below. The preset's per-rule detail files are in its `references/` folder.

The mechanical half of any rule is in the Constitution Section its Gap names: `docs/engineering-practices/CONSTITUTION.md`.

## Overrides

- `EP-07` (tests leave no artifact): the preset's check `gate-git-status` is a gate that does not exist yet. Until the gate of Constitution Section 5 is written, treat the rule as `review-only`. Scope: this repository, until pipeline step 12.
- `EP-08` (an exception names its reason) and `EP-09` (durable values are never renamed): the examples use Python. The rules apply to Java in the same way: a `@SuppressWarnings` or a NullAway exclusion names its reason on the line, and a stored enum value is never changed to tidy a name. Scope: `live-processor`, `console-server`.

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
- **Bad:** `store.apply(first); expect(store.snapshot()).toHaveLength(1); store.apply(second); expect(store.snapshot()).toHaveLength(2);` in one case: two acts, and the second assertion depends on the first act.
- **Good:** `const store = new VehicleStore(); store.apply(position({ latitude: 60.1 }));` then a blank line, `store.apply(position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }));` then a blank line, `expect(store.snapshot()).toEqual([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })]);` (`vehicleStore.test.ts`, "replaces the entry of a vehicle when a newer message arrives").
- **Severity:** WARNING
- **Mechanical:** `review-only`, read by `review-tests` over the test files a phase adds (project `CLAUDE.md`, "Test tasks")
- **Gap:** No check counts acts per case: telling an act from an arrange step needs the meaning of the call, and a grep for two `expect` blocks separated by a call would flag a case that only reads state twice. Test files written before this rule are not retrofitted; a case is brought into the form when its file is next changed for another reason
- **Source:** user decision 2026-11-28

### X-04 related-constants-are-one-named-group

- **Rule:** Two or more constants that belong to one concept are declared as one named group, not as separate top-level constants. In TypeScript the group is an `as const` object with upper-case keys, `const MAP_VIEW = { ZOOM: 14, PITCH: 45 } as const;`, and a type derived from it, `type MapView = (typeof MAP_VIEW)[keyof typeof MAP_VIEW];`, where the values themselves are a closed set that is passed around. In Java it is an `enum`, and in Python an `Enum` subclass (`StrEnum` or `IntEnum` where every member is a string or an integer). The TypeScript `enum` keyword is not used. A constant that has no sibling stays a single constant.
- **Why:** Constants declared apart drift: a name prefix is the only thing that ties them, a new sibling is added in another place, and a reader cannot see the whole set at one glance. A group gives the set a name, one place to add a member, and one import.
- **Accomplishes:** A reader finds every value of a concept under one name, and an added or removed value changes one declaration.
- **Bad:** `const TRAIL_SECONDS = 120; const TRAIL_MAX_POINTS = 120; const TRAIL_WIDTH_PIXELS = 2; const TRAIL_OPACITY = 0.3;`, four constants tied only by the prefix `TRAIL_`.
- **Good:** `const TRAIL = { SECONDS: 120, MAX_POINTS: 120, WIDTH_PIXELS: 2, OPACITY: 0.3 } as const;`, read as `TRAIL.SECONDS`. (illustrative)
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check can tell which constants belong to one concept: a lint for a shared name prefix would flag `MAX_RETRIES` and `MAX_POINTS` as one group and would miss siblings with different prefixes. Constants written before this rule are not retrofitted; a group is made when its file is next changed for another reason. Where the members of a Python or Java concept have different types (a width, an opacity, a label), the rule asks for the grouping and not a particular keyword: use the nearest form the language has for a named set of values, for example a frozen dataclass or a record, and name the reason on the line
- **Source:** user decision 2026-11-28
