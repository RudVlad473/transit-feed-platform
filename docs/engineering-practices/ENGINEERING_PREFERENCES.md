# Engineering Preferences

Rules for this project that a linter cannot fully enforce, read by a reviewer that did not write the code. The reviewer reads the preset first, then this file, and applies both.

Preset: `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`, rules `EP-01` to `EP-13`. All thirteen apply, with the overrides below. The preset's per-rule detail files are in its `references/` folder.

The mechanical half of a rule lives in the tool's config and is not restated here or in `docs/engineering-practices/CONSTITUTION.md`.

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
- **Bad:** `store.getState().applyBatch([first], 0); expect(selectSnapshot(store.getState())).toHaveLength(1); store.getState().applyBatch([second], 0); expect(selectSnapshot(store.getState())).toHaveLength(2);` in one case: two acts, and the second assertion depends on the first act.
- **Good:** `const store = createVehicleStore(); store.getState().applyBatch([position({ latitude: 60.1 })], 0);` then a blank line, `store.getState().applyBatch([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })], 0);` then a blank line, `expect(selectSnapshot(store.getState())).toEqual([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })]);` (`vehicle-store.test.ts`, "replaces the entry of a vehicle when a newer message arrives").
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
- **Good:** `config/view.ts` holds `VIEW`; `config/trail-style.ts` holds `TRAIL_STYLE`.
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** The lint does not see an object without `as const`, an `as const` array, an `as const` object that holds a function, a re-export that gathers objects, test files or `tests/browser`, and it does not compare the file's name with the object's
- **Source:** user decision 2026-12-02

### X-06 slow-test-is-a-defect

- **Rule:** A test case that takes more than 3 minutes is profiled, and then made faster, moved to a rarer run or deleted. It is not left in place and rerun.
- **Why:** A slow case is paid for on every run and again on every retry, and its cost hides inside the suite's total.
- **Accomplishes:** A run stays short enough to be repeated when a change calls for it.
- **Bad:** The building-tile browser spec at about 10 minutes per attempt, retried once: about 20 of a 28.4 minute run.
- **Good:** The same check profiled and cut under 3 minutes, or moved out of the run that every phase repeats. (illustrative)
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check reads case durations; the 3 minutes are judged from a run's report, and a loaded machine stretches them
- **Source:** user decision 2026-12-04

### X-07 raised-test-timeout-states-its-measurement

- **Rule:** A test that gives itself a longer time limit than its runner's default states on the spot the duration that was measured and why the case needs it.
- **Why:** A limit raised without a figure absorbs any later slowdown, and nobody can tell a generous limit from a needed one.
- **Accomplishes:** A reader sees how far the case is from its limit, and a slowdown shows as a failure.
- **Bad:** `test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 840_000);` with no measured duration.
- **Good:** `// Measured 96 s on a loaded host: the page zooms across level 14 and waits for tiles twice.` above `test.setTimeout(180_000);` (illustrative)
- **Severity:** WARNING
- **Mechanical:** `review-only`
- **Gap:** No check ties a timeout to a measurement, and a stated figure can be stale. Existing limits are not retrofitted; one is brought into the form when its case is next changed
- **Source:** user decision 2026-12-04
