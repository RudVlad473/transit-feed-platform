---
phase: 261202-so7
plan: 01
subsystem: ui
tags: [typescript, enum, as-const, satisfies, console-client]
requires:
  - phase: 261202-so6
    provides: create-vehicle-stream.ts, which holds the one comparison of the backlog result's kind
provides:
  - BACKLOG_KIND, checked against BacklogResult["kind"] at compile time
  - a corrected reason in X-04 for not using the enum keyword
affects: [261202-so9, 261202-soe]
actuals:
  tokens: 1587
  tasks: 1
  commits: 2
commits: 2
plan_head_before: 498d11572110055b821f105649765b76c0dae4e5
plan_head_after: 254c609bfbeb679ca45fde39d409b761ce8ee2b8
tech-stack:
  added: []
  patterns:
    - "as const object tied to an existing string union by `satisfies` over a mapped type"
key-files:
  created:
    - services/console-client/src/entities/vehicle/model/backlog-kind.ts
  modified:
    - services/console-client/src/entities/vehicle/model/vehicle-backlog.ts
    - services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts
    - docs/engineering-practices/ENGINEERING_PREFERENCES.md
key-decisions:
  - "An enum here is an as const object (X-04), confirmed by the user; never the enum keyword"
  - "BacklogResult stays the source; BACKLOG_KIND is checked against it and adds no type alias"
requirements-completed: []
completed: 2026-12-02
status: complete
---

# Quick item 261202-so7: BACKLOG_KIND Summary

The backlog result's kinds are now named once as `BACKLOG_KIND`, an `as const` object that tsc checks against `BacklogResult["kind"]`, and the parser and the stream use its members.

## Commits

- `1031e68` refactor(261202-so7): name the backlog result kinds as BACKLOG_KIND (the three task files)
- `254c609` docs(261202-so7): correct X-04's reason for not using the enum keyword

The count of 2 is measured with `git rev-list --count 498d115..HEAD`. The base is the HEAD read before the first edit.

## Step D: the check follows the type in both directions

Both temporary edits turned `tsc --noEmit` red (exit 1). Both were undone, tsc then exited 0, and neither is in a commit.

1. Third variant `{ readonly kind: "empty" }` added to the union:
   `src/entities/vehicle/model/backlog-kind.ts(7,12): error TS2741: Property 'EMPTY' is missing in type '{ readonly REPORTS: "reports"; readonly REJECTED: "rejected"; }' but required in type '{ readonly EMPTY: "empty"; readonly REJECTED: "rejected"; readonly REPORTS: "reports"; }'.`
   Two TS2339 errors in `create-vehicle-stream.ts` came with it.
2. `REJECTED` value misspelled as `"rejectd"`:
   `src/entities/vehicle/model/backlog-kind.ts(6,5): error TS2322: Type '"rejectd"' is not assignable to type '"rejected"'.`
   Errors in `create-vehicle-stream.ts` and `vehicle-backlog.ts` came with it.

No test file was added or edited, so no per-test-file line flip applies.

## Gates

| Gate | Result as printed |
|---|---|
| vitest, parser and hook files | `Test Files 2 passed (2)`, `Tests 42 passed (42)` |
| `run test` | `Test Files 12 passed (12)`, `Tests 167 passed (167)` |
| `run build` | `✓ 1874 modules transformed.`, `✓ built in 1.36s`, with Vite's warning that some chunks exceed 500 kB |
| `run lint` | `eslint --max-warnings 0 .`, no findings |
| `run format:check` | `All matched files use Prettier code style!` |
| steiger | `✔ No problems found!` |

Acceptance counts: `1`, `1`, `3`, `1`, and the literal search prints only the union's two lines in `vehicle-backlog.ts`.

The running app was not exercised: no browser or cluster run was made.

## For the user

This is the project's enum form (X-04), not the `enum` keyword, although tsc and ESLint allow declaring one. Checked here on a throwaway probe directory in the client, since trashed (tsc 7.0.2):

- The tooling does not forbid the keyword. A string enum type checked under the project's tsconfig (`isolatedModules` on, `erasableSyntaxOnly` not set), and ESLint reported nothing on the declaration. With `--erasableSyntaxOnly` it failed with TS1294. It emits a runtime function in the JavaScript output.
- The project's own rule does forbid it. X-04's stated reason was partly wrong and is corrected in `254c609`; the rule is unchanged.
- The keyword does not fit the existing union, but tsc is not what objects: it accepted both building a `BacklogResult` with an enum member and comparing its kind with one. `@typescript-eslint/no-unsafe-enum-comparison` rejected the comparison. The corrected X-04 text names the lint rule for that reason.

Not re-checked here, carried from the plan: typing the union by enum members would make the same lint rule reject comparisons with string literals. `vehicle-backlog.test.ts` has 8 `===` comparison lines with a kind literal (counted here).

The plan's open question (was the literal `enum` keyword meant?) is closed: the item's brief states that the user confirmed an "enum" is an `as const` object (X-04), never the keyword. 261202-so9 and 261202-soe fall under the same answer.

For 261202-soe: the CONSTITUTION naming tables have no row for an enum file; this item did not add one.

## Deviations from Plan

- Added by the user's decision, outside the plan's `files_modified`: the X-04 reason correction, in its own commit (`254c609`).
- The wording of that correction says the lint rule rejects the comparison, not the compiler, because the probe showed tsc accepting it.

No auto-fixed issues. No package was installed or changed. No stubs, and no new security surface.

## Left alone

`.planning/quick-batches/261202-so4/BATCH.json` (modified before this item started) and the untracked todo under `.planning/todos/pending/` were not touched. This SUMMARY and the PLAN are not committed, and STATE.md, ROADMAP.md and BATCH.json were not written.

## Self-Check: PASSED

- `backlog-kind.ts` exists and is in `1031e68`; `git show --name-only` for that commit lists the three task files only.
- `1031e68` and `254c609` are the two commits above `498d115` on `main`.
