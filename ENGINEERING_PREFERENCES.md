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
