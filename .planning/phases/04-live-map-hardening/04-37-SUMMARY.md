---
phase: 04-live-map-hardening
plan: 37
subsystem: testing
tags: [playwright, playwright-projects, browser-tests, timing, mise, nonprod]
status: complete
commits: 2
plan_head_before: 78d290f65b1d57498080255772438a5a4449c535
plan_head_after: 0a844e0aa78fffa20bd2266a28db760e9a9b53aa
actuals:
  tokens: 20000   # chars/4 over `git diff -M -U0` of the two commits (67,441 chars) and of the 04-18 plan edit (12,515)
  tasks: 2
  commits: 2
requires:
  - phase: 04-live-map-hardening (plan 32)
    provides: "tests/browser/specs/ and the first of the three timing runs"
provides:
  - "five Playwright projects, one folder each under tests/browser/specs/: page-load, scenario-map, scenario-log, property, building-tiles"
  - "one mise task per project, browser:<project>"
  - "plan 04-18's commands and test-file filter rewritten for the projects"
affects: [04-33, 04-34, 04-18]
tech-stack:
  added: []
  patterns:
    - "a browser spec belongs to a Playwright project by its folder; the project is the cause of its cases' duration"
key-files:
  created:
    - tests/browser/drivers/console-map.ts
    - tests/browser/dsl/accessibility.ts
    - tests/browser/specs/building-tiles/building-tiles.spec.ts
    - tests/browser/specs/page-load/cluster-smoke.spec.ts
    - tests/browser/specs/scenario-map/accessibility-banner-down.spec.ts
    - tests/browser/specs/scenario-map/boundary-frames.spec.ts
    - tests/browser/specs/scenario-map/trail-errors.spec.ts
  modified:
    - tests/browser/playwright.config.ts
    - scripts/checks/gate.fish
    - mise.toml
    - CLAUDE.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/PERFORMANCE.md
    - docs/engineering-practices/LESSONS_LEARNED.md
    - .planning/phases/04-live-map-hardening/04-18-PLAN.md
key-decisions:
  - "Five strata by cause of duration; publishing a scenario is two of them (waiting on the page, reading the Kafka topics), since as one it would have been near the 600 s limit"
  - "Project timeouts: page-load 20 s, scenario-map 80 s, scenario-log 180 s, property 180 s, building-tiles 120 s; cases with their own longer budget keep it"
  - "The boundary event-schemas failures are recorded, not fixed: this plan changes no case, assertion or memory limit"
requirements-completed: [VER-09, VER-10]
coverage:
  - id: D1
    description: "The browser suite is five Playwright projects, one folder each, holding the same 27 cases"
    verification:
      - kind: other
        ref: "playwright test --list, titles sorted and diffed with build/04-37/titles-before.txt: 27 lines, empty diff"
        status: pass
      - kind: other
        ref: "ast-grep extraction of every test(...) call, before and after: 27 each, byte-identical"
        status: pass
    human_judgment: false
  - id: D2
    description: "gate.fish --browser passes all seven named titles from the new paths (VER-09, VER-10)"
    requirement: "VER-09"
    verification:
      - kind: e2e
        ref: "fish scripts/checks/gate.fish --browser (build/04-37-gate-browser-1.log): 7 passed"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each project runs on nonprod as its own invocation in under 600 s"
    verification:
      - kind: e2e
        ref: "build/04-37/projects-1/status.txt: 57, 281, 362, 403 and 78 s; scenario-log had one failed case"
        status: fail
    human_judgment: true
    rationale: "All five finished well under 600 s, but scenario-log has not passed as a whole: its boundary event-schemas case failed when the Schema Registry was restarted under it"
  - id: D4
    description: "The Constitution, CLAUDE.md, plan 04-18 and mise name the projects"
    verification:
      - kind: other
        ref: "mise tasks ls: 5 browser: tasks; mise run browser:page-load: 9 passed; gate.fish --fast passed"
        status: pass
    human_judgment: false
duration: 76min
completed: 2026-12-10
---

# Phase 4 Plan 37: The browser suite as five timed Playwright projects Summary

**The browser suite is now five Playwright projects chosen from three timed runs, each its own folder and invocation (57 to 403 s), with the same 27 cases; `gate.fish --browser` passes 7 of 7, and the one unreliable case, `boundary` event-schemas, was traced to the containers it execs into being restarted.**

## Performance

- **Duration:** 76 min (this executor), most of it waiting on nonprod runs
- **Started:** 2026-12-10T12:30:48Z
- **Completed:** 2026-12-10T13:47Z
- **Tasks:** 2
- **Task commits:** 2

## Task Commits

1. **Task 1: timed runs, strata, projects** - `714f74a` (refactor)
2. **Task 2: docs and mise tasks name the projects** - `0a844e0` (docs)

The 04-18 plan edit is in the `.planning/` docs commit with this SUMMARY. `core.hooksPath` is `.githooks` in this checkout, so each commit also ran the fast gate.

## The timing runs

All from nonprod, one worker, the JSON reporter's per-case durations. The link was read with `ping -c 20 62.83.180.214` before and after each invocation of 2026-12-10: 0 percent loss every time (`loss.txt` in each run directory).

| Run | What it is | Records |
| --- | --- | --- |
| 1 | plan 04-32's run (its SUMMARY table) | `build/04-32/run-1/` |
| 2 | invocation a from the earlier attempt (19 of 19 passed; **no loss reading was recorded for it**); b and c redone | `build/04-37/run-2/a.*`, `run-2-redo/`, `run-2-redo-boundary-again/` |
| 3 | redone whole: 27 of 27 passed | `build/04-37/run-3-redo/` |
| P | one run of each new project, after the move | `build/04-37/projects-1/` |

**Not used: the earlier attempt's run 2 b and c, and its run 3** (kept in `run-2/` and `run-3/`). In b, 5 of 6 cases failed after `error: lost connection to pod`, with 60 s stream-response timeouts and connection reset or refused, and the one that passed took 380 s against 271 to 298 s in the clean runs. In c both cases timed out at 60 s, and in run 3 invocation a all 19 failed. Their `status.txt` says `exit 0` for each, which is wrong: the logs end `the command exited 1`. The timing script was saved after run 2 ended, so an earlier version of it probably recorded the wrong status; `cluster.fish run -- false` exits 1, and so does the same capture in fish.

### Per case

Seconds; F marks a failed attempt. Causes: **open** (opens the page only), **map** (publishes a scenario and waits for it on the page), **log** (publishes a scenario and reads it back from the Kafka topics), **property** (generated property scenarios), **tiles** (walks the map's zoom for building tiles).

| Case | Spec before this plan | Cause | Run 1 | Run 2 | Run 3 | P |
| --- | --- | --- | --- | --- | --- | --- |
| every tab stop shows a visible focus outline | accessibility | open | 8.3 | 5.7 | 4.6 | 4.3 |
| without WebGL 2 the page says the map is unavailable | accessibility | open | 3.6 | 8.0 | 2.3 | 2.5 |
| axe finds no violation with the Staleness banner up | accessibility | open (waits for 10 s of quiet) | 12.9 | 6.3 | 5.1 | 5.2 |
| attribution is visible in full | cluster-smoke | open | 7.0 | 5.8 | 3.9 | 3.5 |
| the map canvas appears | cluster-smoke | open | 8.2 | 7.2 | 5.3 | 6.0 |
| the map opens at the trips example's view | cluster-smoke | open | 8.1 | 5.9 | 4.4 | 3.8 |
| the attribution links are not covered by the map canvas | cluster-smoke | open | 6.3 | 5.9 | 4.7 | 4.8 |
| the trips layer is compiled in the page | cluster-smoke | open | 6.0 | 5.1 | 4.2 | 4.3 |
| ?debug=1 prints one frame line per window | debug-readout | open | 8.9 | 8.2 | 8.7 | 8.5 |
| axe finds no violation with the Staleness banner down | accessibility | map | 49.4 | 48.1 | 47.3 | 47.4 |
| the trails run without a console error, page error or policy violation | cluster-smoke | map | 31.2 | 27.2 | 26.6 | 26.9 |
| boundary: browser and console-server | boundary | map | 13.3 | 46.6 (10.6 on the rerun) | 11.6 | 10.6 |
| the meter shows both latencies | feed-latency | map | 22.8 | 21.9 | 21.2 | 21.3 |
| the banner goes up after more than 10 s without data | feed-quiet | map | 28.5 | 29.3 | 27.7 | 27.8 |
| a Vehicle repeating a frozen report leaves the map | feed-quiet | map | 50.9 | 50.8 | 50.6 | 50.4 |
| when the whole Feed stops the map keeps the last picture | feed-quiet | map | 46.7 | 45.4 | 46.2 | 46.2 |
| an arrival at a Stop shows a ring that the departure ends | feed-stop | map | 11.5 | 10.8 | 11.8 | 10.7 |
| a move of 25 m before any departure ends the ring | feed-stop | map | 12.2 | 10.7 | 10.8 | 10.8 |
| a reload keeps the ring of a Vehicle still halted | feed-stop | map | 16.7 | 14.0 | 14.7 | 13.9 |
| boundary: event schemas | boundary | log | 147.1 | **29.1 F, 184.9 F** | 165.0 | **240.3 F** |
| a burst with duplicates and an impossible jump | feed-burst | log | 63.4 | 57.9 | 60.2 | 62.8 |
| three malformed messages before a valid report | feed-malformed | log | 37.8 | 34.9 | 35.7 | 36.0 |
| generated scenarios keep every copy on the raw log | feed-properties | property | 271.2 | 282.1 | 298.1 | 294.5 |
| generated scenarios give one trail per identity | feed-properties | property | 48.8 | 46.0 | 44.9 | 46.3 |
| a generated movement gives the same trail with and without repeats | feed-properties | property | 49.7 | 49.3 | 49.7 | 49.0 |
| the building tiles are parsed by the bundled worker | cluster-smoke | tiles | 29.5 | 16.3 | 15.1 | 23.4 |
| a building tile already received is not requested again | cluster-smoke | tiles | 78.4 | 69.8 | 44.3 | 46.6 |

So **26 of the 27 cases have three passing durations; `boundary` event-schemas has two (runs 1 and 3)** and none from run 2, where it was tried twice. It also passed in the browser gate after the move (2.8 min).

## The strata

| Project | Cases | Timeout | From | Cases with their own longer budget | Wall time of its run |
| --- | --- | --- | --- | --- | --- |
| `page-load` | 9 | 20 s | 12.9 s x 1.5 | map canvas 120 s, view 90 s, trips layer 90 s, debug readout 110 s | 57 s, 9 passed |
| `scenario-map` | 10 | 80 s | 50.9 s x 1.5 | trail errors 120 s, boundary frames 240 s | 281 s, 10 passed |
| `scenario-log` | 3 | 180 s (cap) | 165 s x 1.5 | all three, 240 s | 362 s, **2 passed, 1 failed** |
| `property` | 3 | 180 s (cap) | 298 s x 1.5 | all three, 600 s | 403 s, 3 passed |
| `building-tiles` | 2 | 120 s | 78.4 s x 1.5 | both, 300 s | 78 s, 2 passed |

Every project has `retries: 0`. `globalTimeout` (900 s) and the browser arguments are unchanged.

Two things the numbers do not show:

- The `axe ... banner up` case now runs under 20 s while its own banner wait allows 90 s. It took 5 to 13 s, but it waits out 10 s of quiet, so a report published just before it leaves little room.
- The two building-tile cases keep their own 300 s, so a run at the old 300 s still fails; the project's 120 s applies to neither.

## Verification

| Check | Result |
| --- | --- |
| lint, `tsc --noEmit`, `format:check` of tests/browser | exit 0 |
| listing, titles diffed with the one saved before the move | 27, diff empty |
| every `test(...)` call compared with HEAD | 27, byte-identical |
| each project on nonprod | table above |
| `gate.fish --browser`, one attempt, after the move | 7 of 7 passed, report check passed |
| `mise tasks ls`, `browser:` | 5 |
| `mise run browser:page-load` | 9 passed |
| `gate.fish --fast` | passed |
| `grep -c testDir playwright.config.ts` | 5 |
| `grep -c "playwright test --project"` in the Constitution, in 04-18 | 8, 2 (lines) |
| `grep -c 'tests/browser/\*\*/\*.spec.ts'` in 04-18 | 1 |

Playwright's `projects` options (`testDir`, `timeout`, `retries` per project) were checked in Context7 (`/microsoft/playwright`).

## The `boundary` event-schemas case

It failed 3 of 5 attempts today, before and after the move, each time with `command terminated with exit code 137` from the `kubectl exec` it reads the topics with.

| Attempt | Outcome | What was observed |
| --- | --- | --- |
| run 2, c | failed, 29 s | exec into the Kafka broker: the server's kernel logged a memory cgroup kill (limit 1 GiB); broker `OOMKilled`, restarts 1 to 2 |
| run 2, c rerun | failed, 185 s | exec into the Schema Registry: liveness probe timed out, kubelet killed it; restarts 4 to 5 |
| run 3, c | passed, 165 s | no restart |
| `scenario-log` project | failed, 240 s | the registry's liveness probe again; restarts 5 to 6 |
| browser gate | passed, about 168 s | |

The broker kill is established. Why the registry stops answering is not; the second JVM the test starts inside its container is the likely suspect, untested. Recorded in `deferred-items.md`. The cluster now reads: registry 6 restarts, broker 2.

## Decisions Made

See `key-decisions`. The two projects that publish a scenario are split by where the case waits: on the page, or on the topics.

## Deviations from Plan

**1. [Rule 3 - Blocking] The split specs needed shared setup in two new files.** `drivers/console-map.ts` (opening the console and reading the map view, used by three of the new spec files) and `dsl/accessibility.ts` (the banner locator and the axe check, used by two). The `eslint-disable` for `playwright/no-raw-locators` went with `mapCanvas` into the driver, where that rule does not apply. File header comments were reworded to say what each part holds. Commit `714f74a`.

**2. [Rule 3 - Blocking] Two documents outside the plan's list named a moved path or the one-invocation command:** `PERFORMANCE.md` and `LESSONS_LEARNED.md`. Commit `0a844e0`.

**3. `tests/browser/eslint.config.mjs` is unchanged:** its glob `specs/**/*.spec.ts` already covers the subfolders.

**4. Invocation c of run 2 was run a second time** after its failure, into its own directory. Both attempts are in the table.

**Impact:** no assertion changed, no limit changed, no package added.

## Issues Encountered

- The `boundary` event-schemas case, above.
- The earlier attempt's `status.txt` files report success for runs that failed.

## Not done, or not verified

- `scenario-log` has not passed as a whole project run.
- A spec placed directly under `specs/`, outside the five folders, runs in no project, and nothing checks for it. The Constitution says so.
- `docs/rushmore/entity-router-polyglot.md` still holds old copies of the browser rows (left by 04-32 too; 04-18 Task 3 lists the file).
- `/review-tests`, `/rushmore review` and `/review-comments` over this diff were not run; they are plan 04-18's.

## Known Stubs

None.

## Threat Flags

None. T-04-57 (a spec lost in the regrouping): the title diff is empty at 27. T-04-58 (a timeout below a case's need): no case hit a project timeout in the project runs or the gate. T-04-SC: no package added.

## Next Phase Readiness

04-33 and 04-34 already expect `specs/<stratum>/`. 04-18 will meet the `boundary` event-schemas case in two places (the `scenario-log` invocation and the browser gate), where it passed once and failed once after the move, so it is worth deciding before then whether to give the test's console tools a pod of their own or raise the two limits.

## Self-Check: PASSED

The seven created files and the commits `714f74a` and `0a844e0` were found; `tests/browser/specs/` holds the five folders and no loose spec. Not covered by this check: the `scenario-log` project run, which had one failed case (above).
