---
phase: 261202-so5
plan: 01
subsystem: ui
tags: [zustand, react, vitest, console-client]

requires: []
provides:
  - "vehicleStore, the console's one module-level vehicle store, fed and read by useVehicleStream"
affects: [261202-so6, 261202-so7, 261202-so8, 261202-so9]

actuals:
  tasks: 1
  commits: 1
commits: 1
plan_head_before: 760691b547c608070562fb6f624faa909d34f458
plan_head_after: d5a12735a8c9fcb2c8d22a817cef5adfef435abc

tech-stack:
  added: []
  patterns:
    - "One global zustand store: module-level vanilla createStore instance read with useStore(store, selector)"

key-files:
  created: []
  modified:
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts

key-decisions:
  - "Kept the createVehicleStore factory and exported one instance of it, as the plan chose; the store tests still build their own"
  - "useVehicleStream has one caller, the live page: a second caller would open a second stream into the same store"

requirements-completed: []

coverage:
  - id: D1
    description: "The vehicle store is created once at module level and the hook feeds and reads it; the 16 hook cases pass with bodies and expected values untouched"
    verification:
      - kind: unit
        ref: "pnpm --dir services/console-client run test (167 passed in 12 files)"
        status: pass
    human_judgment: false

completed: 2026-12-02
status: complete
---

# Quick 261202-so5: Module-level vehicle store Summary

**`useVehicleStream` now feeds and reads one module-level `vehicleStore` instead of creating a store in React state; the hook cases reset that store after each case.**

## Task Commits

1. **Task 1: Make the vehicle store a module-level instance and reset it between hook cases** - `d5a1273` (refactor)

The commit lists the three files above and no other file. Nothing was pushed.

## Proof that the tests can fail

Both runs were on `src/entities/vehicle/api/use-vehicle-stream.test.ts` with `--sequence.seed=1`.

**Step C, production changed and the test file untouched: 5 failed, 11 passed.** The failing cases:

- "starts with no vehicles, no trails and no newest event time"
- "publishes a received vehicle at the one-second tick"
- "publishes the message that follows one that is not valid JSON"
- "shows the trail of a backlog event at once, with no timer advanced"
- "warns once and applies nothing when a backlog event carries no text data"

This shows the reset added to the test file carries weight. Seeds 2 and 3 were not run in this red state.

**Flip, with the reset in place: 1 failed, 15 passed.** Line flipped for `use-vehicle-stream.test.ts`: `vehicleStore.getState().publish(Date.now());` in the backlog listener of `use-vehicle-stream.ts`, removed. "shows the trail of a backlog event at once, with no timer advanced" went red. The line was restored before the gates below.

## Gates, as printed

Run on the restored code, chained with `&&`; the chain reached its final `echo`.

| Gate | Output |
| --- | --- |
| `run test` | `Test Files 12 passed (12)`, `Tests 167 passed (167)`, seed `1796246202740` |
| `run build` | `tsc --noEmit && vite build`, `✓ 1872 modules transformed`, `✓ built in 1.55s`, with vite's warning that some chunks are larger than 500 kB |
| `run lint` | `eslint --max-warnings 0 .`, no findings printed |
| `run format:check` | `All matched files use Prettier code style!` |
| `steiger ./src --fail-on-warnings` | `✔ No problems found!` |
| hook file, seeds 1, 2, 3 | `Tests 16 passed (16)` each |

Acceptance searches: the `export const vehicleStore = createVehicleStore();` line counts 1, `createVehicleStore(` in the hook counts 0, and `import { useEffect } from "react";` counts 1. The test count is 167, as the plan recorded at 909174b.

## Not verified

- The running app was not exercised: no browser run and no cluster run. The plan requires neither, since no dependency or Content-Security-Policy changed.
- `scripts/checks/gate.fish` was not run. The checkout has `core.hooksPath` unset, so the commit ran no hook.

## New constraint

The hook has one caller (`pages/live-vehicles/ui/live-vehicles-page.tsx`, confirmed by search), because a second one would open a second stream into the same store. The store also now outlives an unmount: a remounted page would start from the last snapshot, not an empty one. The app has no such remount: `app.tsx` renders `LiveVehiclesPage` unconditionally. `main.tsx` wraps it in `StrictMode`, whose development-only effect replay closes the first stream before the second opens; that was read from the code, not run.

## Deviations from Plan

No change to the code the plan described. One step was added: the flip run above, which `CLAUDE.md` ("Test tasks") and the dispatch brief ask for.

## Notes

A comment-length advisory hook flagged the hook's doc comment (now 7 lines with the sentence the plan asked for) and the untouched `LiveSnapshot` comment in `vehicle-store.ts`. It is advisory and neither was reworked.

## Open question for the user

`vehicle-map.tsx` lines 164 and 173 use the same component-state "create once" form for `createPlayhead` and `createFrameWindow`. They are not stores and the item names only the vehicle store, so this plan did not touch them. Should they change too?

## Self-Check: PASSED

The SUMMARY file exists, `d5a1273` is an ancestor of HEAD, and `git rev-list --count 760691b..HEAD` is 1. The three modified source files are the ones that commit lists.
