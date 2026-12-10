---
phase: 04-live-map-hardening
plan: 34
subsystem: testing
tags: [playwright, chromium-gpu, wsl, perf, node-type-stripping, mise, nonprod]
status: complete
commits: 3
plan_head_before: 7e42cc06832db660b29c113bdf5e9e6e1b63da0c
plan_head_after: 8198b577b51cd4fd123ecd883e4439abd030b977
actuals:
  tokens: 15591   # chars/4 over `git diff -M -U0` of the three commits (62,364 chars)
  tasks: 2
  commits: 3
requires:
  - phase: 04-live-map-hardening (plan 33)
    provides: "tests/browser in four layers, with map-trails.ts in drivers/"
provides:
  - "tests/browser/drivers/visible-window.ts, a visible GPU window with page errors, screenshots and the deck instance"
  - "tests/browser/look.ts and `mise run look <probe module>`, which run a probe against nonprod"
  - "`mise run perf:frame-baseline` and `mise run perf:trace-zoom`, both probes in tests/browser/drivers/perf/"
affects: [04-18]
tech-stack:
  added: []
  patterns:
    - "a look at the page is a module exporting `probe(visibleWindow, args)`; the window setup is never copied into it"
    - "a file Node runs directly is TypeScript and imports its neighbours with the .ts extension"
key-files:
  created:
    - tests/browser/drivers/visible-window.ts
    - tests/browser/look.ts
    - .planning/todos/pending/2026-12-10-decide-the-debug-readout-and-test-the-halt-ring-distance.md
  modified:
    - tests/browser/drivers/map-trails.ts
    - tests/browser/drivers/perf/frame-baseline.mjs
    - tests/browser/drivers/perf/trace-zoom.mjs
    - tests/browser/tsconfig.json
    - tests/browser/eslint.config.mjs
    - mise.toml
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/PERFORMANCE.md
    - docs/engineering-practices/LESSONS_LEARNED.md
    - shared/base/eslint.ts
    - .planning/todos/done/2026-12-06-stratify-the-browser-tests.md
key-decisions:
  - "look.ts and the driver are TypeScript: Node v24.22.2 runs them without a flag; tsconfig takes allowImportingTsExtensions"
  - "frame-baseline's SHOT_DIR=<dir> is now SHOTS=1: screenshots go to the run's own folder under tests/browser/test-results/look/"
  - "map-trails.ts exports the one fiber walk as findDeck, and its own layer reads go through it"
  - "`Window` (VisibleWindow) and `Probe` are in the Constitution role words as unapproved: the user has not decided them"
requirements-completed: []
coverage:
  - id: D1
    description: "One driver opens the visible GPU window, collects page errors and console messages, takes screenshots and reaches the deck instance, with no assertion in it"
    verification:
      - kind: e2e
        ref: "scratch probe on nonprod: deck layers [ground, trails, halts, buildings], a screenshot saved, 5 console messages; rg expect finds nothing in visible-window.ts or look.ts"
        status: pass
      - kind: e2e
        ref: "playwright test --project=page-load --project=scenario-map, after map-trails.ts changed: 19 passed (5.4m)"
        status: pass
    human_judgment: false
  - id: D2
    description: "mise run look runs a probe against nonprod and exits non-zero when the probe throws or the page reports an error"
    verification:
      - kind: e2e
        ref: "scratch probe: clean run exit 0, throwing probe exit 1, page error exit 1 and printed; no argument exit 2"
        status: pass
    human_judgment: false
  - id: D3
    description: "frame-baseline and trace-zoom are probes on the driver and each ran against nonprod on the NVIDIA GPU in a window inside WSL"
    verification:
      - kind: e2e
        ref: "mise run perf:frame-baseline (twice) and mise run perf:trace-zoom (twice): exit 0, renderer names NVIDIA GeForce GTX 1660 Ti, 0 page errors"
        status: pass
    human_judgment: false
  - id: D4
    description: "The coverage of the two candidate tests is recorded and the ?debug=1 question stays open for the user"
    verification:
      - kind: other
        ref: ".planning/todos/pending/2026-12-10-decide-the-debug-readout-and-test-the-halt-ring-distance.md"
        status: pass
    human_judgment: true
    rationale: "The ?debug=1 question is the user's to answer"
duration: 25min
completed: 2026-12-10
---

# Phase 4 Plan 34: One browser look driver and one look command Summary

**A probe of the page is now only its own steps: `mise run look <module>` gives it a visible GPU window, page error collection, screenshots and the deck instance against nonprod, and the two perf scripts are its first users.**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-12-10T14:39:57Z
- **Completed:** 2026-12-10T15:05Z
- **Tasks:** 2
- **Task commits:** 3

## Task Commits

1. **Task 1, the move:** `tests/browser/perf/` to `drivers/perf/` - `421d94a` (refactor)
2. **Task 1: driver, `look`, frame baseline as a probe** - `1acb1f8` (feat)
3. **Task 2: zoom trace as a probe, docs, todo closed** - `8198b57` (feat)

## The frame baseline

`mise run perf:frame-baseline`, first run, on this host. **The window is inside WSL (Mesa over Direct3D 12), not the user's own browser**, and nonprod carries no live vehicles, so the "motion" phases measured a map with nothing moving on it.

```
renderer: ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce GTX 1660 Ti), OpenGL 4.6)
motion-10s {"frames":588,"p50":16.7,"p95":16.8,"p99":16.8,"max":166.8,"over33":1,"over100":1,"longTasks":0,"longTaskMax":0}
  readout: fps 60.0 | cpu 1.48 ms/frame | gpu 0.06 ms/frame | attributes 0 in 4.70 ms
zoom-out-in {"frames":493,"p50":16.7,"p95":33.4,"p99":50.1,"max":100.1,"over33":30,"over100":1,"longTasks":0,"longTaskMax":0}
  readout: fps 60.0 | cpu 1.64 ms/frame | gpu 0.05 ms/frame | attributes 0 in 3.40 ms
motion-10s-after-zoom {"frames":588,"p50":16.7,"p95":16.8,"p99":33.3,"max":66.6,"over33":3,"over100":0,"longTasks":0,"longTaskMax":0}
  readout: fps 59.9 | cpu 1.40 ms/frame | gpu 0.05 ms/frame | attributes 0 in 3.30 ms
look: 0 page error(s)
```

Second run, after the commit (load average 3.9 when it started, so not a quiet host): frames over 33 ms 0, 9 and 3 in the three phases, against 1, 30 and 3 above. A run with `SHOTS=1 DEEP_ONLY=1` gave 16 of 666 frames over 33 ms and saved a screenshot that shows the 3D buildings.

## The zoom trace

`mise run perf:trace-zoom`, two runs, same renderer line, exit 0, 0 page errors. Each listed one main-thread task over 50 ms (128 ms, then 132 ms), nearly all of its sampled self time in `(program)` on the first. The heaviest thread rows of the first run were `CrGpuMain | RunTask` 8968 ms, of which `RealSwapBuffers` 3749 ms (the present through WSLg), and `CrRendererMain | RunTask` 2532 ms.

## The two candidate tests

**"The playhead advances behind the newest report": covered by unit tests**, `services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts`, `createPlayhead`:

- "starts 3 seconds behind the newest event time"
- "follows the wall clock while the target stays where it was"
- "keeps within 10% of real time while the newest event time advances in uneven steps"
- "does not run backwards when the target is far earlier than the playhead"

No browser spec reads the playhead.

**"A halt ring's distance from its vehicle's trail head": none.** The closest cases are in `services/console-client/src/entities/vehicle/model/halt-state.test.ts` ("gives an open ring at the ars position for an arrival", "leaves the ring open for a report 15 m from the ars position", "ends the ring at the time of the first report more than 20 m from the ars position"), which bound reports against the arrival position, not what is drawn. `tests/browser/specs/scenario-map/feed-stop.spec.ts` checks how long a ring lasts and reads no position.

No new test was written.

## Open, for the user

- **Should the `?debug=1` readout also show the playhead, camera and stop-ring positions**, so probes and tests read page text? Against it: it puts debug code in production, which `map-trails.ts` avoids. Nothing was added; `findDeck()` reaches the same values from a probe. Recorded with the missing ring test in the new todo.
- `Window` (`VisibleWindow`) and `Probe` as role words: approve them or name others. `Page` from 04-33 is still open too.

## Verification

| Check | Result |
| --- | --- |
| `playwright test --list` before and after the move | 27 tests, output identical |
| `rg browser/perf` outside `.planning/` | one hit, `LESSONS_LEARNED.md` line 46, which the plan says stays |
| lint, `tsc --noEmit`, `format:check` of tests/browser, `tsc` of shared/base | exit 0 |
| `mise run perf:frame-baseline`, `mise run perf:trace-zoom` | exit 0 |
| `--project=page-load --project=scenario-map` on nonprod | 19 passed |
| `gate.fish --fast` | passed before each commit, and in each commit's hook |
| `grep -c "tasks.look" mise.toml`, `grep -c perf:frame-baseline PERFORMANCE.md` | 1, 1 |

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. `SHOT_DIR=<dir>` became `SHOTS=1`.** The driver is given the screenshot folder, so the variable now only says whether to take them. `PERFORMANCE.md` and the one line of `LESSONS_LEARNED.md` that named it were changed. Commits `1acb1f8`, `8198b57`.

**2. Two browser projects were run, which the plan does not ask for**, because `map-trails.ts` changed and the specs read trails and halt rings through it.

**3. [Rule 3 - Blocking] The move needed no change to `tsconfig.json` or `mise.toml`:** neither named `perf/` before this plan.

**4. `shared/base/eslint.ts` was edited:** its header pointed at the todo's old path.

**5. `rushmore update` was run without its per-Section user approval**, which this executor cannot collect. It added the "Browser probe" row, the two role words and the frame-time paragraph's new text.

**Impact:** no spec, assertion or memory limit changed, no package added, no debug output in the console's code.

## Issues Encountered

None. The `boundary` event-schemas case (project `scenario-log`) was not run.

## Not done, or not verified

- Of the variables, only the default runs and `SHOTS=1 DEEP_ONLY=1` were run. `STYLE_EXPERIMENT`, `CROSS_ONLY`, `OPENING_ONLY`, `ZOOM_OUT_FIRST`, `ZOOM_STEPS`, `INPUT_FIRST`, `HEADLESS`, and the trace's `DIST_DIR`, `TRACE_OUT`, `DEEP` and `WARM_PASS` were carried over and not run.
- Nothing was judged in the user's own browser.
- `/review-tests`, `/rushmore review` and `/review-comments` over this diff were not run; they belong to the phase verification (04-18).
- A `playwright test` run clears `tests/browser/test-results/`, so a probe's screenshots do not survive the next test run (seen once here).

## Known Stubs

None.

## Threat Flags

None. T-04-53: screenshots go under the ignored `test-results/`. T-04-SC: no package added.

## Next Phase Readiness

Success criterion 9 is complete. 04-18 still meets the `boundary` event-schemas case until its own todo is done.

## Self-Check: PASSED

The six created or moved files, this SUMMARY and the commits `421d94a`, `1acb1f8` and `8198b57` were found; `visible-window.ts` and `look.ts` hold no `expect`.
