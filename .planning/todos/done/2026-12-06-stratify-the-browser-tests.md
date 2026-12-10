---
created: 2026-12-06T00:00:00.000Z
title: Stratify tests/browser, and give the project's TypeScript one shared Prettier and ESLint base
area: tests
severity: maintainability
files:
  - services/console-client/eslint.config.mjs
  - services/console-client/.prettierrc.json
  - services/console-client/.prettierignore
  - services/console-client/package.json
  - tests/browser/eslint.config.mjs
  - tests/browser/package.json
  - scripts/checks/gate.fish
  - tests/browser/playwright.config.ts
  - tests/browser/cluster-smoke.spec.ts
  - tests/browser/debug-readout.spec.ts
  - tests/browser/feed-burst.spec.ts
  - tests/browser/feed-malformed.spec.ts
  - tests/browser/feed-properties.spec.ts
  - docs/engineering-practices/CONSTITUTION.md
  - CLAUDE.md
---

## Problem

The user (2026-12-06): stratify the tests in `tests/browser`, after plan 03-11's executor is done, as a
separate todo (not part of phase 3).

Today the strata are implicit. There is one Playwright project (`chromium`), one worker, a 900 s
`globalTimeout`, and two title tags: `@live` (needs the cluster and the live HSL feed) and `@emulator`
(needs test mode; excluded by `grepInvert` unless `FEED_TEST_MODE=1`). A third tag, `@deck`, appears on
two cases. Everything else is chosen by file name or a `--grep-invert` typed into a plan's command (plan
03-11 excludes "a building tile already received" that way).

Observed 2026-12-06 on a fresh cluster: `cluster-smoke.spec.ts` ran 12 cases in 15.0 min; one map
tile-cache case hit its 300 s timeout in that run and passed alone in 50.7 s. The first-run failure
and the pass are the same case under different load, so the suite cannot say whether a failure is the
code, the live tile origin or a slow host.

## Solution

Scheduled 2026-12-08: Phase 4 success criterion 9, planned when Phase 4 resumes after 04.1. Re-read the file
list and the strata against the tree first, since 04.1 changes these specs.

Not decided; this todo is the decision to make one. Questions for the design:

1. Which strata exist and what separates them: needs-the-live-feed vs deterministic (test-mode
   emulator), seconds vs minutes, needs a GPU-less WebGL map vs plain DOM, depends on the external tile
   origin vs self-contained.
2. How a stratum is selected: Playwright projects (own timeout, retries, workers, `grep`) rather than
   title tags plus `--grep-invert`, so a plan names a project, not a regex.
3. Per stratum: timeout, retries (today one retry for all, justified only for the live feed), and which
   stratum runs when (CLAUDE.md "Which tests to run when": browser specs at plan close only when the
   console or deploy changed).
4. The slow tile-cache case: its own stratum or a measured budget, so a 300 s timeout is a finding.
5. Record the strata and the selection rule where the Constitution keeps test setup, and update the
   commands in the phase plans that grep-invert by hand. Run `rushmore update` afterwards.

Evidence before design: time every case over a few runs (the list reporter already prints it), then
group by cause of slowness.

Added 2026-12-08 (user: "yeah let's add it"):

- A page object for the one page, handed to tests as a Playwright fixture: locators and actions, no assertions. At
  that date the `"Vehicle map"` region lookup was written out about nine times and the banner locator was defined in
  both `feed-quiet.spec.ts` and `accessibility.spec.ts`. The pipeline helpers (`publish-scenario.ts`,
  `event-log.ts`) are not part of it, and `map-trails.ts` already holds the canvas reads.
- The `tests/browser` type check fails with 10 missing Node type errors, also on a clean commit, and no gate step
  runs it. Fix it and add the step.

Decided 2026-12-08 (user: "yes let's do four layers"): Dave Farley's four layers (specs, domain language,
drivers, system under test), with specs calling downwards only, so no locator or Kafka command appears in a spec.
Start with `drivers/` (the page object, `map-trails.ts`, `publish-scenario.ts`, `event-log.ts`) and `specs/live` and
`specs/emulator`. `dsl/` gets a file only when a second spec needs the same step. Proposed with it, not decided:
`live` and `emulator` as Playwright projects, with no retry in `emulator` and one in `live`.
The preset is `custom-ai-skills/docs/reference/architecture-presets/four-layer-testing/typescript.md`; cite it and
record the departure (a spec may use a driver until a second spec needs the same step). Add the TypeScript row to the
Constitution's test naming formula (rushmore ADR 0021).

Added 2026-12-08 (user: "add it"): a TypeScript test title convention for the console client and the browser tests.
The title is a plain sentence naming the behaviour and then the outcome, with no leading "should", for example
`describe("halt ring")` with `it("ends when the vehicle moves more than 20 m")`. The Constitution's naming row covers
only Python and Java. Hold what a lint rule can hold (check the title rules of the Vitest and Playwright ESLint
plugins first), in the shared ESLint base of the second part, and do not restate a linted rule in the Constitution.
Check the existing titles against it.

Added 2026-12-08 (user: "add"), from an audit of nine sessions' throwaway scripts (12-06 to 12-08): a shared
browser look driver and one `look` command. About 16 scratch scripts each rebuilt the same setup: a visible GPU
window, page error collection and screenshots, and six also walked React's fiber for the deck instance, which
`map-trails.ts` already does. A probe should then hold only what differs.
Open, not decided: whether the `?debug=1` readout also shows playhead, camera and stop-ring positions, so that
probes and tests read page text. It puts debug code in production, which `map-trails.ts` avoids on purpose.
Candidates for permanent tests, existing coverage not yet checked: the playhead advancing behind the newest
report, and a halt ring's distance from its vehicle's trail head.

## Second part: one Prettier and ESLint base for the whole project

The user (2026-12-06): "figure out a way to make prettier and eslint shared / add base versions so
rules across the whole project are homogenous". Same todo, same timing: after phase 3.

Found 2026-12-06 (read off the files, not run):

- Two TypeScript packages, each its own pnpm workspace with its own `package.json`:
  `services/console-client` and `tests/browser`. No config is shared between them.
- ESLint: console-client's `eslint.config.mjs` is 213 lines on `strictTypeChecked` and
  `stylisticTypeChecked` plus about a dozen plugins; `tests/browser/eslint.config.mjs` is 21 lines on
  `tseslint.configs.recommended` plus the Playwright plugin. Both pin eslint 10.16.0 and
  typescript-eslint 8.74.0 separately.
- Prettier: only console-client has it (`.prettierrc.json`: 4 spaces, width 120, double quotes,
  trailing commas, Tailwind plugin) and a `format:check` step in `gate.fish`. `tests/browser` has no
  Prettier config and no format step, so its files follow whatever the author typed.

Questions for the design:

1. What is shared, and what stays per package: the base (strict type-checked TypeScript rules, the
   Prettier options without the Tailwind plugin) versus the React, Tailwind, FSD and Vitest rules that
   only the client needs, and the Playwright rules that only the browser tests need.
2. Where the base lives and how a package takes it: a workspace package or a plain file each config
   imports (ESLint flat config composes by spreading arrays; Prettier takes `"prettier": "<package>"` or
   a shared config module). Check against the tools' docs, not from memory.
3. Whether `tests/browser` gets Prettier and a `format:check` gate step, and what changes in its files
   when it takes the strict base (expect findings: it runs on `recommended` today).
4. One place for the pins (eslint, typescript-eslint, prettier, typescript), so the two packages cannot
   drift; the Constitution's Section 4 (same-artifact bumps) already governs the bumps.
5. A rule one of the tools enforces is not restated in the Constitution (project rule); record only the
   layout and the "extend the base" rule. Run `rushmore update`.

## Closed 2026-12-10 (plans 04-30, 04-31, 04-32, 04-37, 04-33 and 04-34)

Phase 4 success criterion 9. What each plan decided:

- **04-30:** both TypeScript packages format from one Prettier base, a plain module imported by relative path;
  the type check of `tests/browser` is fixed and is a gate step, and a gate step holds the shared pins.
- **04-31:** one ESLint base, with the browser tests on the client's strict standard, and one test title rule in
  both. The user moved the shared files to `shared/base/`, written in TypeScript.
- **04-32:** `tests/browser` takes the four layers' folders: `specs/`, `dsl/`, `drivers/`.
- **04-37:** the strata are five Playwright projects by cause of a case's duration (`page-load`, `scenario-map`,
  `scenario-log`, `property`, `building-tiles`), each with its own folder, timeout and no retry. The `@live` and
  `@emulator` split proposed here had gone with phase 04.1.
- **04-33:** a page object reaches every spec as a fixture, a spec calls nothing on `page` or `request`, and
  ESLint fails a layer crossing. The departure from the preset is recorded in the Constitution.
- **04-34:** the look driver is `tests/browser/drivers/visible-window.ts` and the command is
  `mise run look <probe>`; the two perf scripts moved into `drivers/perf/` (user: "move it") and are probes.
  The playhead candidate is covered by unit tests.

Still open, in `.planning/todos/pending/2026-12-10-decide-the-debug-readout-and-test-the-halt-ring-distance.md`:
whether the `?debug=1` readout shows more, and a test of a halt ring's distance from its vehicle's trail head.
