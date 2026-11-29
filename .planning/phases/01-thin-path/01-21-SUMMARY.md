---
phase: 01-thin-path
plan: 21
subsystem: console-client
tags: [vitest, mutation-flips, trails, basemap, gap-closure]
status: complete

requires:
  - phase: 01-thin-path
    provides: plan 01-20 (the dark restyle, the store, dead reckoning) and its four review reports
provides:
  - "parseBasemapStyle rejects layers: [] with its own reason; loadBasemapStyle guards the darkening and reports a TypeError as 'could not be darkened'; useBasemapStyle turns any rejection into the failed state and rethrows it"
  - "VehicleStore.joinsPrevious: the one join test that the push path and the same-time replacement path both call"
  - "16 new cases, each shown red under a one-line flip of the production line it covers"
affects: [phase 01 verification, 01-UAT.md items 1 and 8 (not claimed)]

actuals:
  tokens: 6373
  tasks: 5
  commits: 4

plan_head_before: 96430b4af33704ce15266fbe0bf9bb929d62910c
plan_head_after: fdaebb4aa604b872471946f693b4f6eef7b6d238

tech-stack:
  added: []
  patterns:
    - "a private method holds the one join test and both paths of extendTrail call it"
    - "load-path cases run on the real fetch over data: URLs, no stub"

key-files:
  created:
    - services/console-client/src/map/useBasemapStyle.test.ts
  modified:
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/map/darkBasemap.ts
    - services/console-client/src/map/darkBasemap.test.ts
    - services/console-client/src/map/useBasemapStyle.ts
    - services/console-client/src/map/deadReckoning.test.ts

key-decisions:
  - "01-21: a same-time replacement is joined or broken by the same joinsPrevious test as every report (WR-03, decision A of plan 01-20)"
  - "01-21: the darkening failure has its own reason ('could not be darkened') in a second guard; 'could not be read' stays for read failures; the hook's catch shows any rejection and rethrows it"

requirements-completed: [SERVE-03, SERVE-10, VER-04, VER-05]

coverage:
  - id: D1
    description: "A style with no layers ends in the failed state of the hook (the role=alert message in VehicleMap.tsx), and a style with a null layer ends in a reason, not a rejection"
    requirement: "SERVE-03"
    verification:
      - kind: unit
        ref: "services/console-client/src/map/darkBasemap.test.ts#rejects an object whose layers array is empty; services/console-client/src/map/useBasemapStyle.test.ts"
        status: pass
    human_judgment: true
    rationale: "The alert as rendered in a browser was not run (MapLibre does not load in jsdom); the hook's own catch has no test"
  - id: D2
    description: "A same-time replacement breaks or joins a trail by the same 60 m/s test as any report; the exact 60 m/s bound joins"
    requirement: "SERVE-10"
    verification:
      - kind: unit
        ref: "services/console-client/src/stream/vehicleStore.test.ts (trails and motion)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The Full review's load-bearing survivors have cases that fail under a one-line flip; the layer-id check compares to a literal list"
    requirement: "VER-04"
    verification:
      - kind: unit
        ref: "vehicleStore.test.ts, deadReckoning.test.ts, darkBasemap.test.ts (18 flips below)"
        status: pass
    human_judgment: false

duration: 29min
completed: 2026-11-29
---

# Phase 1 Plan 21: Fix-up for the review findings of plan 01-20 Summary

An empty style and a style with a null layer now end in a reason (and so in the alert), a same-second repeat report is joined or broken by the same 60 m/s test as any report, and the Full review's load-bearing survivors each have a case shown red under a one-line flip: console suite 121 to 137 cases, build exit 0, fast gate 17 PASS exit 0. The hook's own `.catch` has no test, and UAT items 1 and 8 stay open.

## Performance

- **Duration:** 29 min (00:46:19Z to about 01:15Z; the gate alone took about 875 s)
- **Tasks:** 5 (task 5 is the proof task)
- **Files:** 1 created, 6 modified under `services/` (plus this SUMMARY)

## Commits

| Task | Commit | Message |
|------|--------|---------|
| 1 | 187faa3 | fix(01-21): join or break a same-time replacement like any other report |
| 2 | 44cae9f | test(01-21): pin the 60 m/s bound and the load-bearing store survivors of the Full review |
| 3 | 6ff5809 | fix(01-21): send an empty style and a style that cannot be darkened to the alert |
| 4 | fdaebb4 | test(01-21): pin the negative-speed guard, the longitude blend and a paint-less raster layer, and write the layer list as a literal |
| 5 | (the commit of this file) | docs(01-21): complete the fix-up for the review findings of plan 01-20 |

`commits: 4` is `git rev-list --count 96430b4..HEAD` measured before this SUMMARY (the ledger base to the last task commit); all four are this plan's own. `actuals.tokens` is chars/4 over the realized diff of the seven files (25,491 characters).

## Red and green runs

### Task 1 (three cases, written first, run on the unchanged store: 3 failed, 49 passed)

| Case | Received on the unchanged store | Green after the production change |
|------|---------------------------------|-----------------------------------|
| starts a new trail at a same-time replacement whose move implies more than the allowed speed | one trail with `eventSeconds` [0, 1] where `[]` was expected | 52 passed |
| joins a trail again when a same-time replacement comes back within the allowed speed | `[]` where `[[0, 1]]` was expected | 52 passed |
| holds a same-time replacement that broke the trail where it was reported, with no heading, speed or previous fix | `headingDegrees` 90 where null was expected | 52 passed |

### Task 3 (three cases, written first, run on the unchanged code: 3 failed, 12 passed)

| Case | What it did on the unchanged code | Green after |
|------|-----------------------------------|-------------|
| rejects an object whose layers array is empty (`darkBasemap.test.ts`) | received `ok` true where false was expected | 15 passed in the two files |
| ends in a reason, not a rejection, when a layer of the style is null | the loader rejected with `TypeError: Cannot read properties of null (reading 'paint')` | |
| ends in the failed state with the reason when the style has no layers | `waitFor` timed out after about 1 s with the status `ready` | |

### Tasks 2 and 4 (first run of every new case was green on the unflipped code, as planned)

Task 2: 59 passed in `vehicleStore.test.ts` (52 plus 7), suite 131. Task 4: 29 passed in the two files, suite 137. No case in either task was red on the unflipped code.

## Flips (CLAUDE.md, Test tasks): the production line flipped per test file

Each row: one edit made with the Edit tool, the named file run and read red, the exact reverse edit, restore check, the file run green. For tasks 2 and 4 the restore check is `git diff --exit-code -- <production file>`, exit 0 each time. For tasks 1 and 3 see Deviation 1: the restore check is a `sha256sum -c` against a checksum taken before the flips (OK each time) because the production change was not yet committed.

### Task 1: `vehicleStore.test.ts`, production `vehicleStore.ts`

| # | Line flipped (in words) | Cases that went red | Restore | Green |
|---|-------------------------|---------------------|---------|-------|
| A1 | the line that stores the recomputed join flag for the replaced point, removed | "starts a new trail at a same-time replacement whose move implies more than the allowed speed", "joins a trail again when a same-time replacement comes back within the allowed speed" | sha OK | 52 |
| A2 | the replacement path returns false instead of its break result | "holds a same-time replacement that broke the trail where it was reported, with no heading, speed or previous fix" | sha OK | 52 |

The plan predicted the first and third case red under A1; the cases that went red were the two trail cases (the motion case reads the break result, not the flag, and stayed green, which is right).

### Task 2: `vehicleStore.test.ts`, production `vehicleStore.ts`

| # | Line flipped (in words) | Case that went red | Restore | Green |
|---|-------------------------|--------------------|---------|-------|
| B1 | in `joinsPrevious`, the speed comparison "at most" changed to "below" | "joins a move that implies exactly 60 m/s" | exit 0 | 59 |
| B2 | the line that splices the dropped points out of `path` removed | "keeps only the path points inside the trail window" | exit 0 | 59 |
| B3 | the slice of `path` by the run's start and end removed (the whole `path` mapped) | "gives each run of a broken trail its own path points" | exit 0 | 59 |
| B4 | the `at(-1)` of the equal-time test changed to `at(1)` | "replaces the last point of a three-point trail when a report repeats its event time" | exit 0 | 59 |
| B5 | the replacement path's break result forced to true | "keeps the heading and speed of a same-time replacement that stays within the allowed speed" | exit 0 | 59 |
| B6 | the `return false` of the skip for a time that does not parse changed to `return true` | "keeps the heading and speed of a report whose event time does not parse" | exit 0 | 59 |
| B7 | in the comparator inside `trails()` (not the one in `snapshot()`), "a below b" replaced by `true` | "orders the trails of three vehicles by key whatever their arrival order" | exit 0 | 59 |

The "unparseable time" case pins what the code does today (a report whose time cannot be placed is not a break, `extendTrail` skips it and `apply` keeps its heading), not a stated requirement; the Full review says none covers it.

### Task 3: `darkBasemap.test.ts` and `useBasemapStyle.test.ts`, production `darkBasemap.ts` and `useBasemapStyle.ts`

| # | Line flipped (in words) | Cases that went red | Restore | Green |
|---|-------------------------|---------------------|---------|-------|
| C1 | the empty-array check removed from `parseBasemapStyle` | "rejects an object whose layers array is empty", "ends in the failed state with the reason when the style has no layers" | sha OK | 15 |
| C2 | in the darkening's catch, `error instanceof TypeError` replaced by `false` | "ends in a reason, not a rejection, when a layer of the style is null" (it rejects with the TypeError) | sha OK | 2 in `useBasemapStyle.test.ts` |
| C3 | the darkening reason worded " could not be read: " | the same case, on its assertion that the reason contains "could not be darkened" | sha OK | 15 |

No flip exists for the hook's `.catch`.

### Task 4: `deadReckoning.test.ts` and `darkBasemap.test.ts`, production `deadReckoning.ts` and `darkBasemap.ts`

| # | Line flipped (in words) | Case that went red | Restore | Green |
|---|-------------------------|--------------------|---------|-------|
| D1 | in `reckonedPosition`, the guard `speedMs <= 0` replaced by `false` | "holds a fix with a negative speed still" | exit 0 | 15 |
| D2a | in `drawnPosition`, the `+` before the longitude offset changed to `-` | "blends the longitude of the previous track as well as its latitude" | exit 0 | 15 |
| D2b | the `*` before the weight on that line changed to `/` | the same case | exit 0 | 15 |
| D2c | the `-` between the previous and the current longitude changed to `+` | the same case | exit 0 | 15 |
| E1 | in `darkenLayer`, the "layer is not a raster" condition of the early return replaced by `true` | "dims a raster layer that has no paint" | exit 0 | 14 |
| R7 | the mapped layers of `darkenBasemapStyle` returned in reverse order | "keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers" (against the literal list) | exit 0 | 14 |

18 flips in all (A1, A2; B1 to B7; C1 to C3; D1, D2a to D2c, E1, R7). No case stayed green through its flip, so none was rewritten or deleted.

### The line flipped, per test file (the project's "Test tasks" rule)

| Test file | Production line flipped |
|-----------|-------------------------|
| `vehicleStore.test.ts` | A1, A2 (replacement path), B1 (speed comparison), B2 (trim), B3 (per-run slice), B4 (`at(-1)`), B5 (replacement break result), B6 (unparseable skip), B7 (`trails()` comparator) |
| `useBasemapStyle.test.ts` | C2 (darkening catch condition), C3 (darkening reason wording) |
| `darkBasemap.test.ts` | C1 (empty-array check), E1 (raster early return), R7 (layer order) |
| `deadReckoning.test.ts` | D1 (speed guard), D2a, D2b, D2c (longitude term of the blend) |

## Rule 7: the literal list

The expectation of "keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers" is now `RECORDED_LAYERS`, a constant of 111 `["id", "type"]` pairs in the recording's order, two per line. It was produced once with `jq -r '.layers[] | "[\"\(.id)\", \"\(.type)\"],"' libertyStyle.fixture.json` and pasted with the Edit tool; a `diff` of the pairs `rg` finds in the test against the recording rendered by `jq` printed nothing, and the pair pattern counts 111. The case reads nothing from the fixture for it. `style.layers.map(` no longer appears in the file. Retaking the recording breaks the list on purpose, as it already breaks the 111 and the two URLs.

## The hook's `.catch` has no test

The hook's effect now ends in `.catch((error: unknown) => ...)`, which shows the error's message as the failed state and rethrows. No test covers it, and it is not called covered. Every failure a real input can produce is a `TypeError` or a `SyntaxError` (measured while planning with the real fetch: unparseable URLs, unsupported schemes, bad base64 and an invalid JSON body), and the loader turns both into a reason, so no real input reaches the catch. A test would need a stub of `fetch` or of the loader, or production code added only for the test; all three are ruled out. It is read and type-checked by the build. What would pin it: a real rejection of a kind the loader rethrows, for example the abort timeout of the deferred IN-04.

Also not pinned, unchanged by this plan: the HTTP-error, non-JSON-body and fetch-`TypeError` branches of `loadBasemapStyle` (reason "could not be read"). The null-layer case runs the new darkening guard and is not claimed as a test of those.

## Proof of the whole

On the committed tree at fdaebb4: `pnpm --dir services/console-client run test` printed 10 files, 137 passed (121 at HEAD 96430b4 plus 3, 7, 3 and 3); no unhandled error was printed. `pnpm --dir services/console-client run build` exit 0 (tsc, then `vite build`; the existing chunk-size warning only). Guards: the plan changed exactly the seven files of `files_modified` under `services/` (`git diff --name-only 96430b4 HEAD -- services`); `git diff --quiet 96430b4 -- services/console-server contracts deploy tests/browser services/console-client/package.json services/console-client/pnpm-lock.yaml services/console-client/pnpm-workspace.yaml` exits 0; no suppression comment and no `any` type in `services/console-client/src` outside the generated contract. The plan's code-shape gates (`this.joinsPrevious(` 2, `private joinsPrevious(` 1, the typed `.catch` 1, the empty-array reason 1, `instanceof TypeError` 2, the darkened and read reasons 1 and 1, the no-`vi` gate on the new test file 0) all passed at their tasks.

## Fast gate (task 5)

`fish scripts/checks/gate.fish --fast`, run once on the committed tree at fdaebb4 in the background: started 01:00:11Z, ended about 01:14:45Z, wall about 875 s, exit 0, 17 PASS and 0 FAIL: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config. The gate lints no TypeScript, fish or markdown; a PASS says these commits introduced no secret and broke no static rule, not that the console works: the console proof is Vitest and the build. `core.hooksPath` is unset, so no commit ran the hook.

## Deviations from Plan

### Auto-fixed issues

**1. [Rule 3 - Blocking] The restore check `git diff --exit-code` cannot exit 0 in tasks 1 and 3**
- **Found during:** Task 1, flip A1.
- **Issue:** the plan's restore check compares the production file to the index, but in tasks 1 and 3 the production change is written and flipped before the task's single commit, so the file always differs from the index.
- **Fix:** after the first restore (and the green run) a checksum of the production file(s) was recorded; every later restore was checked with `sha256sum -c` against it (OK each time). For tasks 2 and 4 the production code was committed, so the plan's `git diff --exit-code` was used and exited 0 each time. In task 1 the first restore (A1) was confirmed by the diff still holding the stored-flag line and the green run before the checksum was taken.
- **Files modified:** none. **Commit:** none.

**2. [Plan conflict] STATE.md, ROADMAP.md and REQUIREMENTS.md were not written by this executor**
- **Found during:** Task 5.
- **Issue:** the plan's prohibitions say no edit to `STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md`, `.planning/config.json` or `.planning/state.json`, and none of them is staged by this plan; the dispatch asked the executor to run the STATE and ROADMAP progress queries and commit them.
- **Fix:** the plan's explicit prohibition was followed and the queries (`state.advance-plan`, `state.update-progress`, `state.record-metric`, `state.add-decision`, `state.record-session`, `roadmap.update-plan-progress`, `requirements.mark-complete`) were not run. They are left to the orchestrator in one place. The two decisions to record are in the frontmatter `key-decisions`; the requirement ids are `[SERVE-03, SERVE-10, VER-04, VER-05]`.
- **Files modified:** none.

**Total deviations:** 2 (1 blocking-procedure, 1 plan conflict). **Impact:** none on the code or the tests.

## Deferred review findings (accepted, not fixed)

CLAUDE.md says a Rushmore WARNING is listed in the SUMMARY of the plan that caused it; the rest of the deferrals sit beside it. None was fixed: the user scoped this plan to WR-01 to WR-03, Rule 3, the named Rule 4 survivors and Rule 7.

| Item | Why it is not fixed |
|------|---------------------|
| WR-04: one report with an Ingest time far ahead empties the store | not on the user's list; the review judged the trigger unlikely (a platform bug or a bad record) |
| IN-01: a negative `speed_ms` counts as slow in the store | not on the user's list; this plan pins the dead-reckoning side of the same bad value (task 4) and leaves the store's |
| IN-02: the stopped spell survives a silence or a trail break | not on the user's list; no stated requirement contradicts the code |
| IN-03: the restyle rewrites every `-color` property, which some properties may not accept | not on the user's list; nothing is wrong for the recorded style |
| IN-04: the style fetch has no timeout or abort | not on the user's list; it is also what would give the hook's `.catch` a real test |
| IN-05: a stale `FRAME_MS` comment and one colour written twice | not on the user's list; `constants.ts` is not edited |
| IN-06: `MOVING_NORTH` in `drawnVehicles.test.ts` is marked stopped | not on the user's list |
| Rushmore EP-03 WARNING: the figures in the `MOTION` and `MAX_GAP_SECONDS` comments contradict their own counts | not on the user's list |
| Rushmore X-01 WARNING: `receivedAtMs` against the glossary's "receive time" | not on the user's list; glossary work, not a rename here |
| Rushmore X-03 WARNING: the `stoppedAfter` helper, an act in an arrange step | not on the user's list; the new cases of this plan are written in the form |
| Rushmore four INFO: EP-10 (`STYLE_STATUS` placement), EP-12 (`VehicleStore` and `parseBasemapStyle` placement), EP-13 (`TRAIL.MAX_SPEED_MS` and `STOPPED` group boundaries), EP-03 (the `deadReckoning.ts` comment) | not on the user's list |
| the five shape-pin S cases of the Light review (`darkBasemap.test.ts:148`, `drawnVehicles.test.ts:43`, `useVehicleStream.test.ts:72`, `vehicleStore.test.ts:328` and `:502`) and the Full review's sixth reading call (`vehicleStore.test.ts:139`) | not on the user's list; task 4 changes only the oracle of the `darkBasemap.test.ts` case, not its shape (line numbers are those of HEAD 8436529 and have moved) |
| the parametrisable groups the two reports name | not on the user's list |
| the Full review's equivalent survivors (35), the palette-routing survivors (47) and `vehicleStore.ts:73` (the default clock, caught by `useVehicleStream.test.ts`) | equivalent or in-band by the report's reading, or killed elsewhere; the user named six store survivors and not `:73` |
| the Full review's rules 2 and 5 PARTIAL items and the Light review's untested-branch notes (the HTTP-error, `SyntaxError` and rethrow branches of `loadBasemapStyle`, a NaN speed) | not on the user's list; the null-layer case incidentally runs the `TypeError` branch and is not claimed as that branch's test |

## Known Stubs

None. No placeholder text, hard-coded empty value or unwired data source was added.

## Threat Flags

None beyond the plan's register. T-01-58 (empty style, malformed layer, unexpected error) is mitigated and pinned by C1 to C3 except the hook's `.catch`, stated above; T-01-59 (same-time replacement) by A1, A2 and B1; T-01-60 (the alert shows an unexpected error's message) accepted as the plan decided.

## Left alone

`.planning/config.json` and `.planning/state.json` (the user's pending files) and `.planning/STATE.md` (modified by the orchestrator's phase-start write) were never edited or staged by this executor; the four untracked 01-20 review reports were not staged. `01-UAT.md` and `01-20-SUMMARY.md` were not edited.

## Not run, and not claimed

- The Playwright suite, the Java and Python suites, `gate.fish --full`, `rushmore update`, `/review-tests` and `/rushmore review` were not run (the phase verification step runs the last two over this plan's diff).
- The alert as rendered in a browser, the look and the motion were not run or judged. UAT items 1 and 8 are not claimed and stay open for the user's second look.
- The Stryker mutation run of the Full review was not re-run; the 18 flips are by hand, one line each.

## Self-Check: PASSED

The created file `services/console-client/src/map/useBasemapStyle.test.ts` exists; the four commits 187faa3, 44cae9f, 6ff5809 and fdaebb4 are ancestors of HEAD (checked below at the commit); the suite printed 137 passed and the build exit 0 on the committed tree; the forbidden-path guard exits 0; no suppression comment or `any` was added.
