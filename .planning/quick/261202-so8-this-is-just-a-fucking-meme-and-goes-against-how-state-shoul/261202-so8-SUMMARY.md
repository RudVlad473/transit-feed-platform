---
phase: 261202-so8
plan: 01
status: complete
subsystem: console-client
tags: [zustand, vehicle-store, refactor, tell-dont-ask]
requires: ["261202-so5", "261202-so6"]
provides:
  - "vehicleStore.applyBatch(reports, nowMs, arrivalsMs), the store's one write action"
affects: [services/console-client, docs/engineering-practices]
tech-stack:
  added: []
  patterns: ["a store action owns the rule about when a write happens; the caller states what arrived"]
key-files:
  created: []
  modified:
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts
    - services/console-client/src/entities/vehicle/model/vehicle-store.test.ts
    - docs/engineering-practices/ENGINEERING_PREFERENCES.md
key-decisions:
  - "apply, applyAll and publish are removed, not kept beside applyBatch"
  - "The live-report buffer and the one-second timer stay in the stream, outside the store"
requirements-completed: []
completed: 2026-12-02
actuals:
  tokens: 13550
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 7acc167826c3c43d4e5e342facae971c0b4462e2
plan_head_after: 6c12a132b5423748388e2c3c8849399606027ec0
---

# Quick 261202-so8: One write action on the vehicle store Summary

The vehicle store now has one write action, `applyBatch`, which holds the empty-batch rule; the stream calls it once per batch with no condition of its own.

## Commits

| Task | Commit    | What |
| ---- | --------- | ---- |
| 1    | `37f8da2` | `applyBatch` replaces `apply`, `applyAll` and `publish`; stream and store tests follow |
| 2    | `6c12a13` | X-03 Bad and Good examples use the current store API and test file name |

## What the one-second tick does

Live reports wait in a buffer outside the store. Every 1000 ms the callback takes the buffer and its arrival times and hands both to `applyBatch`. If there are reports, they are applied with one copy of the state, vehicles silent by Ingest time are evicted, and `live` is replaced with a new snapshot, so React renders at most once a second. If there are none, nothing happens: no eviction, no new snapshot, no render. The backlog does the same on arrival, with no arrival times.

This is unchanged apart from one `set` per batch where there were up to two. The first of the two never changed `live`.

## For you

- The three old actions are gone. Keeping them would have left three actions with no production caller and the old way of driving the store still open.
- The store tests were rewritten for it (mechanical rewrite plus the hand edits below).
- The buffer and the timer stay in the stream. In the store they would mean a `set` per message (hundreds to over a thousand a second, per the plan's reading of `project.toml`; not measured here) or state mutated in place.

## Test rewrite check

Mechanical part: two `ast-grep` runs, 141 and 2 changes.

How it was checked:

1. The HEAD copy of `vehicle-store.test.ts` got the same two `ast-grep` runs and the project's Prettier config, then was diffed against the final file. The diff holds only the plan's hand edits: three eviction cases now pass one batch (same reports, same order), three publishing lines folded into the single call, one case replaced, one case added.
2. Case names (`rg` over the `it(` lines): 55 before, 56 after. 54 are identical, the all-stale case is renamed, and "changes nothing when the batch is empty" is new. So the count is not literally unchanged: the plan adds one case.
3. Every `expect(...)` statement (`ast-grep`, whitespace and trailing commas normalized): 65 before, 68 after. All 65 old ones are present with the same literals; the 3 added ones are in the all-stale case (`latest` same object, `points` same object, `takenAtMs` 1000). The old `expect(store.getState()).toBe(before)` now belongs to the empty-batch case.

## Red before green

With the tests rewritten and the store unchanged: 53 failed, 3 passed of 56, `applyBatch is not a function`. Red and green are in one commit, as the plan directed.

Flips in `vehicle-store.ts`, covering `vehicle-store.test.ts`, each run with `vitest run src/entities/vehicle --sequence.seed=1`. None is in a commit.

| Flip | Line as flipped | Result |
| ---- | --------------- | ------ |
| 1 | `if (reports.length === 0)` to `if (reports.length < 0)` | 1 failed, 97 passed: "changes nothing when the batch is empty" |
| 2 | the same line to `if (reports.length === 0 \|\| applyReports(get(), reports, limits) === get())` | 1 failed, 97 passed: "replaces the snapshot but not the vehicles or trails when every report of a batch is older than the one held" (`expected +0 to be 1000`) |
| 3 | `removeSilentVehicles(applyReports(get(), reports, limits), ...)` to `applyReports(removeSilentVehicles(get(), ...), reports, limits)` | 3 failed, 95 passed: "evicts a vehicle whose newest Ingest time is more than the window behind the newest of any vehicle", "evicts a silent vehicle although another vehicle's Ingest time does not parse", and the hook case "drops a vehicle from the table when the stream's newest Ingest time is more than the window past its own" |

Green again (98 passed) after the restores following flips 1 and 2 and after flip 3. The hook test file was not edited.

## Gates

Run after Step C, then again in one chain on the committed HEAD (`6c12a13`), chain exit 0:

- `run test`: `Test Files 12 passed (12)`, `Tests 168 passed (168)` (167 before the task).
- `run build` (`tsc --noEmit && vite build`): `1874 modules transformed`, `built`. Vite printed its chunk-over-500-kB warning.
- `run lint`: `eslint --max-warnings 0 .`, exit 0.
- `run format:check`: `All matched files use Prettier code style!`
- `steiger ./src --fail-on-warnings`: `No problems found!`

Acceptance counts, in the plan's order: 0, 0, 0, 1, 0, 2. Task 2: no match for the stale names, and `git show --numstat` gives 2 added, 2 removed in the one file.

## Not verified

- The running app was not exercised: no browser or cluster run. The plan requires none (no dependency or Content-Security-Policy change).
- `core.hooksPath` is unset in this checkout, so the commits ran no pre-commit hook, and `gate.fish` was not run.

## Deviations from Plan

None - plan executed as written.

## Known Stubs

None.

## Self-Check: PASSED

- The four modified files are in commits `37f8da2` (three files under `services/`) and `6c12a13` (the doc).
- Both commits are ancestors of HEAD (`git log`), and `rev-list --count` from the base gives 2.
- Left untouched and uncommitted: `.planning/quick-batches/261202-so4/BATCH.json` (modified before this item) and the untracked todo under `.planning/todos/pending/`. PLAN and SUMMARY are not committed; STATE.md and ROADMAP.md were not written.
