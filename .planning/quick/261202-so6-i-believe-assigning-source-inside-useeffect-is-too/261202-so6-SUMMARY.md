---
phase: 261202-so6
plan: 01
subsystem: console-client
tags: [refactor, react, zustand, sse]
requires: ["261202-so5"]
provides:
  - "createVehicleStream(store): opens console-server's stream into the store and returns the function that closes it"
affects: ["261202-so7", "261202-so8", "261202-so9"]
key-files:
  created:
    - services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts
  modified:
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
key-decisions:
  - "The stream setup is a React-free createVehicleStream(store); the hook's effect returns its close function"
  - "The effect stays, because the stream has a lifetime to open and close"
commits: 1
plan_head_before: 0c7bdc4401f99749efaea38bb1655ac13bab3924
plan_head_after: 2ef2e581fd59302b25feeee6e2f0348f6e156109
completed: 2026-12-02
status: complete
---

# Quick item 261202-so6: stream setup out of the hook's effect

The vehicle stream is now opened by `createVehicleStream(store)`, a function with no React import, and the hook's effect is the single line `useEffect(() => createVehicleStream(vehicleStore), []);`.

## Task

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Move the stream setup into createVehicleStream and return its close function from the effect | 2ef2e58 | `create-vehicle-stream.ts` (new), `use-vehicle-stream.ts` |

Both files are in `services/console-client/src/entities/vehicle/api/`. The commit lists these two files and no other.

A whitespace-insensitive diff of the old hook file against the new file shows these differences only: the imports, the doc comment, the function signature, `vehicleStore` read as the `store` parameter (four lines), and the hook's own lines gone.

## Lines flipped

No test file was added or changed. Two production lines were flipped to see what the existing tests hold, and both were restored before the gates ran.

**1. `use-vehicle-stream.ts`, the effect's return (Step C).** The effect was given a braced body that calls `createVehicleStream(vehicleStore)` and returns nothing. Seed 1, red:

```
× closes the stream when the component unmounts 11ms
AssertionError: expected false to be true // Object.is equality
Tests  1 failed | 15 passed (16)
```

With the one-line form restored, seed 1 gave `Tests  16 passed (16)`.

**2. `create-vehicle-stream.ts`, `clearInterval(tick);` removed.** The whole suite stayed green: `Test Files  12 passed (12)`, `Tests  167 passed (167)`.

## Gap that predates this item

It still holds: **no test fails when the 1 s interval is never cleared.** The only guard on that line is the plan's count gate, which runs once and is not part of the repository's gate. No test was added, since the plan rules it out.

## Gates, on the committed code

| Gate | Printed |
| ---- | ------- |
| `run test` | `Test Files  12 passed (12)`, `Tests  167 passed (167)` (same as the baseline taken before the edit) |
| `run build` | `tsc --noEmit && vite build`, `✓ 1873 modules transformed.`, `✓ built in 1.30s` |
| `run lint` | `eslint --max-warnings 0 .`, no findings |
| `run format:check` | `All matched files use Prettier code style!` |
| `steiger ./src --fail-on-warnings` | `✔ No problems found!` |
| hook cases, seeds 1, 2, 3 | `Tests  16 passed (16)` each |

`vite build` also printed its warning that some chunks are larger than 500 kB. I did not build the commit before this one to compare.

Count gates: `new EventSource` in the hook file 0; the one-line effect 1; `new EventSource(STREAM_PATH)` in the new file 1; `clearInterval(tick);` in the new file 1.

## Not exercised

The running app was not run in a browser or in the cluster. The plan asks for neither, because no dependency and no Content-Security-Policy changed.

## For the user

React's own docs assign a connection inside an effect (react.dev/reference/react/useEffect, "Connecting to an external system"), so assigning the event source there was not something React calls a bad pattern. What changed is where the stream setup lives. The effect remains as the stream's open and close. The documentation claims here and in the list below come from the plan's research; I did not look them up again.

Ways to remove the effect, none taken:

1. An event source at module level: importing the module would open a connection that nothing can close, and tests would have to install their stand-in before the import.
2. `useSyncExternalStore` with a `subscribe` that opens the stream: still an effect underneath, one stream per subscriber, and a connection hidden inside a subscription.
3. A connect action on the store: still needs the same effect to call it, and puts transport into the `model` segment.
4. One call from `app/main.tsx`: the one real alternative, described in the open question.

## Open question

Should the stream instead be started once from `app/main.tsx`? That removes the effect and the rule that the hook has one caller. It gives up the close on unmount (only closing the tab would end the stream), makes the `app` layer wire an entity's transport, and means every hook case must open the stream itself while the unmount case goes. With one page and no router, a user would see no difference today. **Default: no.**

## For the sibling items

The two listeners, the event name constants (261202-so9), the apply and publish calls (261202-so8) and the backlog kind comparison (261202-so7) now live in `create-vehicle-stream.ts`, not in `use-vehicle-stream.ts`. The apply and publish calls read the `store` parameter, not `vehicleStore`.

## Deviations from Plan

None in the code. Two checks were added: a baseline test run before the edit, and the second flip above, to confirm the timer gap on the real file.

## Self-Check: PASSED

- FOUND: `services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts`
- FOUND: `services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts`
- FOUND: commit 2ef2e58 at HEAD of `main`
- The working tree holds no source change beyond the commit. `BATCH.json` (modified) and the untracked todo file were there before this item and were left alone.
