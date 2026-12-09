---
phase: 04-live-map-hardening
plan: 31
subsystem: tooling
tags: [eslint, shared-base, typescript, playwright, vitest, test-titles]
status: complete
# Measured from the ledger: six commits in the range, four of them this plan's (943db42, e1c6817, 092ebf9, bda904f). The other two, b69219d and ae6d366, are the user's todo and state-index docs commits made during the plan. The docs commit that holds this SUMMARY follows plan_head_after.
commits: 6
plan_head_before: 5952ac27b5e6681c9723760567e81fbdfec70bcd
plan_head_after: bda904f
actuals:
  tokens: 31000   # chars/4 over the four task commits' diffs, the tests/browser lockfile excluded
  tasks: 3
  commits: 6
requires:
  - phase: 04-live-map-hardening (plan 30)
    provides: "the Prettier base, @types/node in tests/browser, the typescript-pins gate step"
provides:
  - "shared/base/eslint.ts, the one ESLint base of both TypeScript packages, with TEST_TITLE_OPTIONS"
  - "tests/browser linting on the client's strict standard with 0 findings"
  - "one test title convention, linted by vitest/valid-title and playwright/valid-title"
affects: [04-32, 04-37, 04-33]
key-decisions:
  - "User, 2026-12-09: the shared folder is shared/base/, not code-style/typescript/"
  - "User, 2026-12-09: the files there are TypeScript and follow Prettier's and ESLint's documented practices for shared configs"
  - "The title rule is one mustNotMatch value, not disallowedWords, which matches a whole word anywhere in a title"
---

# Phase 4 Plan 31: One ESLint base, the browser tests on the strict standard, one title convention Summary

The client and `tests/browser` now lint from one base (`shared/base/eslint.ts`), the browser suite passes it with no finding (189 before, 0 after), and both packages hold the same title rule from one exported value.

## Deviations from Plan

### User-directed (2026-12-09)

1. **The shared folder is `shared/base/`, not `code-style/typescript/`.** The user said: "code-style is bullshit, we should have a shared folder and in there a folder like base whatever". The plan's `code-style/typescript/eslint-base.mjs` is `shared/base/eslint.ts`; `code-style/` is gone (commit `943db42`).
2. **The files there are TypeScript and follow Prettier's and ESLint's documented best practices for shared configs.** `shared/base/prettier.ts` is typed with Prettier's `Config`; `eslint.ts` returns `Linter.Config[]` with named config objects; both packages import them by relative path with the `.ts` extension (Node 24 strips the types), and `shared/base/tsconfig.json` type-checks the folder under the new gate step `tsc-shared-base`.

Read the plan with those two substitutions.

### Auto-fixed and judgement calls

**1. [Rule 3 - Blocking] `get-tsconfig` pinned to 4.14.3 in `tests/browser/pnpm-workspace.yaml`.**
- **Found during:** Task 2 (previous executor, kept here).
- **Issue:** a fresh resolution picked `get-tsconfig` 4.14.7, a version no lockfile of the repository holds.
- **Fix:** an `overrides` entry to 4.14.3, the version `services/console-client` locks, with a comment saying why.
- **Files modified:** `tests/browser/pnpm-workspace.yaml`. **Commit:** `092ebf9`.

**2. [Rule 1 - Comment placement] `frame-contracts.ts`.** Sorting the imports left the comment about the `.js` extension above `node:fs`; it now sits above the `ajv/dist/2020.js` import it explains. **Commit:** `092ebf9`.

**3. Three casts in the helpers became guards** (`feed-properties.spec.ts`, `scenario-arbitrary.ts` twice: `x as Vehicle` / `as Send[]` to an `isNil` check that throws a named error). On a defined value nothing differs; on an undefined one the helper now throws where it used to fail later. No assertion is involved.

## Task 1: the client lints from the shared base with an unchanged effective configuration (done)

Commits `943db42` (the move to `shared/base/`, Prettier base converted) and `e1c6817` (`shared/base/eslint.ts`, the client's config calls it).

- Before any edit the client's effective `rules` and `settings` for three files (a page component, a `.test.ts`, `vite.config.ts`) were saved sorted under `build/04-31/before/`, and again under `build/04-31/after/` after the move. **`diff -r build/04-31/before build/04-31/after` is empty** (re-run in this session: still empty). `build/` is gitignored, so the files stay local.
- `pnpm --dir services/console-client run lint`, `tsc --noEmit` and `run test` pass (re-run after Task 3: lint 0, tsc 0, vitest 0).
- The base imports no package at run time; the caller hands in the plugin modules.

## Task 2: the browser tests extend the base and pass it (done)

Commit `092ebf9`.

**Packages.** Five ESLint plugins added to `tests/browser` at the exact versions the client pins: `@stylistic/eslint-plugin` 6.0.1, `eslint-import-resolver-typescript` 4.4.5, `eslint-plugin-check-file` 3.3.2, `eslint-plugin-import-x` 4.18.1, `eslint-plugin-prefer-arrow-functions` 3.10.2. Checked in this session: every package name and version the lockfile gained (48 entries, counting peer-suffix variants as one), with its resolution integrity, equals an entry in `services/console-client/pnpm-lock.yaml` or the previous `tests/browser` lockfile. **No package outside an existing lockfile was added.** The gate's `typescript-pins` step passes.

**Findings by rule.** The new config run over HEAD's sources (before the fixes), in a throwaway worktree: **189 findings in 18 files**, **0 after** (`eslint --max-warnings 0 .`).

| Count | Rule |
| ---: | --- |
| 48 | `@stylistic/multiline-comment-style` |
| 41 | `func-style` |
| 41 | `prefer-arrow-functions/prefer-arrow-functions` |
| 24 | `@typescript-eslint/restrict-template-expressions` |
| 11 | `@typescript-eslint/dot-notation` |
| 7 | `@typescript-eslint/non-nullable-type-assertion-style` |
| 7 | `import-x/order` |
| 3 | `@typescript-eslint/consistent-type-definitions` |
| 2 each | `no-confusing-void-expression`, `prefer-optional-chain`, `unbound-method` |
| 1 | `@typescript-eslint/no-invalid-void-type` |

(The plan's 106 counted only the strict and stylistic tiers, before the arrow-function, import and comment rules.)

**No rule was switched off, no suppression added.** `rg` over `tests/browser` finds one `eslint-disable` comment, `cluster-smoke.spec.ts:30`, which is at HEAD already.

**Assertions unchanged (T-04-48).** I read the full diff of every spec and helper. The assertion-line diff (`build/04-31/assertion-lines-diff.txt`, 14 lines) is: `value["x"]` to `value.x`, `${n}` to `${String(n)}` in a message, and a re-wrap of one `expect` call. No expected value (`"9000"`, `["1040129", "1040129"]`, `20_000`, `[45, null, null]`, `"json_decode_error"`, the `>= 1`) changed. The sorted listing of test titles from `playwright test --list` before (HEAD worktree) and after is identical, 27 titles in 10 files (`build/04-31/titles-before.txt`, `titles-after.txt`; `diff` empty).

Other runtime-affecting edits, none of which changes what a case asserts: `window.fetch.bind(window)` for the unbound `fetch` call; the `shaderSource` wrapper reads the original through `Reflect.get` and no longer returns its (void) result; `internetIsolation: void` became `undefined` with `use(undefined)`; `trails && trails.map(...)` became `trails?.map(...) ?? null`; `function` declarations became `const` arrows (no use before definition; lint and tsc pass).

**Checks.** `pnpm --dir tests/browser run lint`, `exec tsc --noEmit`, `run format:check` and `gate.fish --fast` all exit 0.

**Specs run on nonprod.** `build/04-31/specs-to-run.txt` lists all 10 spec files, because each imports `map-origin.ts` or `publish-scenario.ts`, both with changed runtime code. Further helpers with changed runtime code: `scenario-arbitrary.ts` (imported by `feed-properties`), `event-log.ts` (`boundary`, `feed-burst`, `feed-malformed`, `feed-properties`), `frame-contracts.ts` (`boundary`) and `map-trails.ts` (all but `debug-readout`). Each ran in its own `cluster.fish run --` (the 900 s global timeout is per invocation), `--retries=0`, 27 cases:

| Spec file | Cases | Result |
| --- | ---: | --- |
| accessibility | 4 | 4 passed |
| boundary | 2 | 1 passed, **1 failed** (event schemas, test timeout) |
| cluster-smoke | 8 | 8 passed |
| debug-readout | 1 | 1 passed |
| feed-burst | 1 | 1 passed |
| feed-latency | 1 | **1 failed** |
| feed-malformed | 1 | 1 passed |
| feed-properties | 3 | 3 passed |
| feed-quiet | 3 | 3 passed |
| feed-stop | 3 | 3 passed |

**25 of 27 passed in the full run. Two cases failed; neither is shown to come from this plan's edits, and I did not make either pass.**

- `feed-latency.spec.ts` ("the meter shows both latencies..."): `Received to screen, at least the playback delay`, expected >= 3, received 1.8. The same assertion fails the same way on the unmodified `e1c6817` tree (previous executor's baseline run, `build/04-31/specs-baseline.log`, received 1.8; the previous executor's run on the edited tree also 1.8; this session's run on the edited tree, 2.5: the value varies, the failure does not). It is a failure of the product or the nonprod cluster that exists before this plan. The case's only runtime edit is `String(second)` in a template literal, and the failure is at an assertion line that passed the `toHaveText` wait before it. Not fixed; see Deferred Issues.
- `boundary.spec.ts` event-schemas case failed in all three full-sequence runs on the edited code (the previous executor's two runs and mine: one `kubectl exec ... kafka-get-offsets.sh` command failure, two 240 s test timeouts at 4.1 min), and passed in three later runs: edited tree alone (2.7 min), edited tree after `accessibility.spec.ts` (2.8 min), and, for comparison, the unmodified baseline copy alone (2.7 min) and after `accessibility.spec.ts` (2.8 min); the baseline also passed once earlier (3.1 min). So the case sits near its 240 s limit and its time varies by about 1.5 min between runs. **The edits are not shown to be the cause, but I could not reproduce the failure on either tree, so I cannot say what made the three failures.** It is a candidate for the "shorten the slowest browser tests" todo the user filed during this plan (`b69219d`).

## Task 3: one title convention (done)

Commit `bda904f`.

- Options read from the installed plugins' schemas and the docs (Context7): both `vitest/valid-title` and `playwright/valid-title` take `mustNotMatch` as a string or a `[pattern, message]` tuple, so one value serves both; `disallowedWords` matches a whole word anywhere in a title, which would also ban "that everything is as it should be", so it is not used. An empty title already fails by each rule's default.
- `shared/base/eslint.ts` exports `TEST_TITLE_OPTIONS = { mustNotMatch: ["^[Ss]hould\\b", "A test title names the behaviour and then the outcome; it does not open with \"should\"."] }`. The client applies it in its own `project/client/test-titles` block (`vitest/valid-title`), the browser in its Playwright spec block (`playwright/valid-title`).
- **Both lints pass with no title reworded** (27 browser titles; none of the client's cases began with "should", as the plan's `rg` found).
- **The rule fires.** A throwaway probe file in each package (a `should` title, a `Should` title, an empty title, a plain title) gave, in the client, three `vitest/valid-title` errors (two with the custom message, one empty title) and, in the browser, three `playwright/valid-title` errors; the plain title passed in both. The probes are deleted.
- Client `--print-config` for the test file differs from `before/` by exactly that one `mustNotMatch` option on `vitest/valid-title`; component and config-file output are identical.
- **Constitution, Test case name row**, now reads in its convention cell: "Python `test_<behavior>_<outcome>`; Java `<behavior>_<outcome>`; TypeScript a plain sentence naming the behaviour and then the outcome: `describe("halt ring")` with `it("ends when the vehicle moves more than 20 m")`", and in its Enforcement cell: "TypeScript: `vitest/valid-title` and `playwright/valid-title` hold the part a lint can, the sentence is review-only; Python and Java: none — no naming rule wired". The Test names family row's Enforcement cell now says "see the test case name row". The rule's content is not restated in the Constitution (CLAUDE.md: the tool's config is its definition).
- **`rushmore update`:** run as the skill's Update mode; the Constitution was already updated for `shared/base/` and the Command lines in `943db42` and `e1c6817`, `rg` finds no `code-style`, `eslint-base` or `prettier-base` anywhere in docs, scripts, CLAUDE.md or the packages, so the only section touched is the Test case name rows.
- `gate.fish --fast`, both lints, client `tsc --noEmit` and `vitest` pass after the commit.

## Deferred Issues

- `feed-latency.spec.ts` fails on nonprod with the ingest-to-screen latency at 1.8 s against the 3 s playback delay it asserts, before and after this plan. Not investigated here (outside this plan's files).
- `boundary.spec.ts` event-schemas case is flaky near its 240 s limit; see Task 2. A rerun or the shortening todo decides it.

## Review items

`/review-tests` (Full depth), `/rushmore review` and `/review-comments` over this plan's diff are the phase verification step's work per CLAUDE.md, not this plan's; none was run here, so no WARNING list is recorded.

## Known Stubs

None.

## Threat Flags

None. No new network endpoint, auth path or file-access pattern; the only new packages are the five approved ones and their locked dependencies. T-04-47 (a client rule lost in the move): mitigated, the print-config diff is empty. T-04-48 (a fix that weakens an assertion): mitigated, see "Assertions unchanged". T-04-SC: mitigated, see Packages.

## Cleanup and state of the tree

The previous executor's `build/04-31/baseline` git worktree and my scratch worktree are removed (`git worktree list` shows only the main checkout and one `/tmp` worktree that is not this plan's). `build/04-31/` (gitignored) keeps the before/after rules, the finding counts, the title lists, the spec logs and the run scripts. Working tree clean apart from this SUMMARY and the planning files.

## Self-Check: PASSED

Files found: `shared/base/eslint.ts`, `shared/base/prettier.ts`, `shared/base/tsconfig.json`, `tests/browser/eslint.config.mjs`; `code-style/` is gone. Commits `943db42`, `e1c6817`, `092ebf9`, `bda904f` are ancestors of HEAD. The Constitution's Test case name row (line 151) and Test names row (line 178) carry the text quoted above. Not self-checked as passing: the two failing nonprod cases listed under Deferred Issues.
