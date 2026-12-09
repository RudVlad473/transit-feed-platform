---
phase: 04-live-map-hardening
plan: 32
subsystem: testing
tags: [playwright, four-layer-testing, browser-tests, layout, gate]
status: complete
# Measured from the ledger: three commits, all this plan's task commits (ba75edf, e6de2a9, fd57d16). The docs commit that holds this SUMMARY follows plan_head_after.
commits: 3
plan_head_before: 32af407eb180cc4e8e1074d3e9b95bcb12c4ae15
plan_head_after: fd57d1663535f0f24e370a54d016f01caf6ed7c1
actuals:
  tokens: 4600   # chars/4 over `git diff -M -U0` of the three commits (18,337 chars; the files themselves moved unchanged)
  tasks: 2
  commits: 3
requires:
  - phase: 04-live-map-hardening (plan 31)
    provides: "the shared ESLint base the browser lint config extends, and the title rule"
provides:
  - "tests/browser in the four layers' folders: specs/, dsl/, drivers/ (with drivers/map-origin/ holding the saved map files)"
  - "testDir, tsconfig include, the Playwright lint glob and gate.fish's browser_spec_files on the new paths"
  - "the first of plan 04-37's three timing runs (table below)"
affects: [04-33, 04-37]
key-decisions:
  - "scenario-arbitrary.ts is in dsl/ (test data in the problem's words); the five protocol files are in drivers/ (as the plan says; user 2026-12-08: four layers)"
---

# Phase 4 Plan 32: The browser tests in the four layers' folders Summary

`tests/browser` now holds `specs/` (the ten spec files), `drivers/` (map-origin with its saved files, map-trails, publish-scenario, event-log, frame-contracts) and `dsl/` (scenario-arbitrary); the listing shows the same 27 titles before and after, all 27 cases pass on nonprod from the new folders, and `gate.fish --browser` passes on its second run (its first run failed on the known flaky `boundary` event-schemas case).

## What was done

- **Task 1** (`ba75edf`, `e6de2a9`): the moves with `git mv`; every relative import in the specs and `scenario-arbitrary.ts`, plus the two file URLs that climb out of the folder (`frame-contracts.ts` to `contracts/`, `publish-scenario.ts` to `scripts/feed/publish_scenario.py`) re-pointed; `testDir: "specs"`; `tsconfig.json` `include` widened to the three folders; the Playwright lint block on `specs/**/*.spec.ts`; `gate.fish` `browser_spec_files` now `specs/boundary.spec.ts specs/accessibility.spec.ts specs/cluster-smoke.spec.ts`. `map-origin.ts` needed no change: its saved files moved with it, so `./map-origin/<file>` still resolves. The perf scripts import nothing from the helpers and hold no path to them (only `@playwright/test` and `node:fs`), so they are unchanged.
- **Task 2** (`fd57d16`): the Constitution's two Section 1 browser rows, the two Section 2 command lines, and the stack-test replay line give the new paths.

## Verification

| Check | Result |
| --- | --- |
| `pnpm --dir tests/browser run lint` | exit 0 |
| `pnpm --dir tests/browser exec tsc --noEmit` | exit 0 |
| `pnpm --dir tests/browser run format:check` | exit 0 |
| `playwright test --list`, titles sorted, diffed with the listing saved before the first move | 27 lines each, diff empty |
| Constitution Section 2 invocation 1 (7 spec files) on nonprod, list reporter | 19 passed (7.1 min), exit 0 |
| Constitution Section 2 invocation 2 (`feed-properties`, `feed-quiet`) on nonprod | 6 passed (8.3 min), exit 0 |
| `boundary.spec.ts` alone on nonprod | 2 passed (2.8 min) |
| `gate.fish --browser`, run 1 | 6 of 7 passed, exit 1: the `boundary` event-schemas case failed (see Deferred Issues) |
| `gate.fish --browser`, run 2 | 7 of 7 passed, `check_browser_report.fish` passed, exit 0 |
| `gate.fish --fast` (the pre-commit hook of each commit and the run at Task 2) | passed |
| `grep -c "tests/browser/specs" CONSTITUTION.md` | 2 (was 0) |

The two Constitution Section 2 lines name nine of the ten spec files: `boundary.spec.ts` is in neither, so the two invocations cover 25 of the 27 cases. The two `boundary` cases run in `gate.fish --browser` (and alone, above). I did not add `boundary.spec.ts` to the Constitution lines, since the plan says to rewrite paths only; see Open items.

Saved under `build/04-32/` (gitignored): `list-before.txt`, `list-after.txt`, `titles-before.txt`, `titles-after.txt`, and `run-1/` (`a.log`, `a.json`, `b.log`, `b.json`, `boundary-alone.log`, `gate-1.log`, `gate-1-report.json`, `gate-2.log`).

## Timing run 1 (plan 04-37's first of three)

Nonprod, one worker, the cases' own durations from the JSON reporter (seconds, rounded to 0.1). Sequence: invocation 1, invocation 2, then the gate (which deploys first, then runs its seven titles); the two `boundary` rows are from the gate's second run, the one that passed. Sorted by duration.

| Case | Spec | Seconds |
| --- | --- | --- |
| generated scenarios keep every copy on the raw log and one record per report on the Clean log | feed-properties | 271.2 |
| boundary: event schemas (gate run 2; gate run 1: 213.9 and failed; alone: about 150) | boundary | 147.1 |
| a building tile already received is not requested again after zooming in, panning and zooming out | cluster-smoke | 78.4 |
| a burst with duplicates and an impossible jump keeps every message on the raw log, gives the Clean log one copy and no jump, and one trail per identity | feed-burst | 63.4 |
| a Vehicle repeating a frozen report leaves the map while another keeps reporting | feed-quiet | 50.9 |
| a generated movement gives the same trail with and without repeats | feed-properties | 49.7 |
| axe finds no violation with the Staleness banner down | accessibility | 49.4 |
| generated scenarios give one trail per identity on the map | feed-properties | 48.8 |
| when the whole Feed stops the map keeps the last picture | feed-quiet | 46.7 |
| three malformed messages before a valid report leave one record of the vehicle on the event log | feed-malformed | 37.8 |
| the trails run without a console error, page error or policy violation | cluster-smoke | 31.2 |
| the building tiles are parsed by the bundled worker while the page zooms across level 14 | cluster-smoke | 29.5 |
| the banner goes up after more than 10 s without data and the label counts the seconds | feed-quiet | 28.5 |
| the meter shows both latencies with the playback delay inside them | feed-latency | 22.8 |
| a reload keeps the ring of a Vehicle still halted | feed-stop | 16.7 |
| boundary: browser and console-server: every frame the page receives matches its contract | boundary | 13.3 |
| axe finds no violation with the Staleness banner up | accessibility | 12.9 |
| a move of 25 m before any departure ends the ring | feed-stop | 12.2 |
| an arrival at a Stop shows a ring that the departure ends | feed-stop | 11.5 |
| ?debug=1 prints one frame line per window to the console and shows it on the map | debug-readout | 8.9 |
| every tab stop shows a visible focus outline | accessibility | 8.3 |
| the map canvas appears | cluster-smoke | 8.2 |
| the map opens at the trips example's view | cluster-smoke | 8.1 |
| attribution is visible in full | cluster-smoke | 7.0 |
| the attribution links are not covered by the map canvas | cluster-smoke | 6.3 |
| the trips layer is compiled in the page | cluster-smoke | 6.0 |
| without WebGL 2 the page says the map is unavailable | accessibility | 3.6 |

The five accessibility and attribution cases ran in the gate too (gate run 2: 7.0, 2.9, 8.1, 53.3, 6.0 s); the table keeps the invocation values. The two invocations took 7.1 and 8.3 minutes of wall time.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two files outside the plan's list named a moved path.**
- **Found during:** Task 2 (a search for each moved file's name).
- **Issue:** `docs/engineering-practices/PERFORMANCE.md` line 479 named `tests/browser/debug-readout.spec.ts`; `scripts/cluster/lifecycle/state.fish` line 14 (a comment) named `tests/browser/event-log.ts`.
- **Fix:** each now names the new path. Prose and a comment only.
- **Files modified:** the two files above. **Commits:** `fd57d16` (PERFORMANCE.md), `ba75edf` (state.fish).

**2. [Rule 1 - Process error] Task 1 became two commits.**
- **Found during:** the post-commit check.
- **Issue:** `git commit -- <new paths>` takes only the named paths, so `ba75edf` added the files at the new paths but left the staged deletions of the old ones out; at `ba75edf` alone, both locations hold the files.
- **Fix:** a second commit, `e6de2a9`, with the 22 deletions (no amend, per the standing rule). From `e6de2a9` on, the tree is the move.
- **Commits:** `ba75edf`, `e6de2a9`.

**3. The runs added `--reporter=list,json`** to the Section 2 invocations, with `PLAYWRIGHT_JSON_OUTPUT_NAME` under `build/04-32/run-1/`, so the table holds exact durations (the list reporter rounds to a tenth of a minute above 60 s). The cases and their selection are the Constitution's.

### Not done as the plan words it

- The plan's truth "`gate.fish --browser` still runs and passes all seven named titles" held on the second run only. The first run failed on the `boundary` event-schemas case, a known one (below); I reran the gate once and did not edit the case.

No assertion was changed; the diff of the spec files is the import lines.

## Deferred Issues

- **`boundary` event-schemas case failed once in the gate (run 1), 213.9 s.** The `kubectl exec ... kafka-avro-console-consumer --partition 0 --offset 2283` into `deploy/schema-registry` ended with `command terminated with exit code 137` (a kill of the process in the container, most likely memory; the run's pod logs under `build/stack-test-logs/` were not read). The same case passed alone from the new folders (2 passed) and in the second gate run (147.1 s). This is the case plan 04-31 recorded as failing in three full-sequence runs near its limit, so I count it as pre-existing and not caused by the move: the failing step is a `kubectl` call after the publisher script and the event-log driver had already run from their new paths, and the sibling `boundary` case, which reads `contracts/` through the moved `frame-contracts.ts`, passed in every run. Cause not established. Left open for the shortening todo or the user.
- **`feed-latency` passed this time** (22.8 s, all 19 of invocation 1 passed), where plan 04-31 saw it fail at 1.8 s against the asserted 3 s, on the baseline and on the edited tree. I did not investigate and do not claim it fixed: one pass after earlier failures says the assertion depends on something nonprod's state changed (not looked at here).

## Open items for the user

- **The Constitution's Section 2 invocation lines leave out `boundary.spec.ts`**, so "run the suite as the two invocations" covers 25 of the 27 cases; the boundary cases run only through `gate.fish --browser` or by hand. Adding it to one of the lines is a one-word edit but changes what the lines mean (and adds about 2.5 minutes to a 7 to 8 minute invocation); I left it.
- **`docs/rushmore/entity-router-polyglot.md`** holds a copy of the two old Constitution rows (lines 137 and 141) with the old paths. It reads as a worked example, not a live document, so I left it; say so if it should follow.
- **`rushmore update`** was not run: this plan changed paths in existing rows, not a layer or a rule. The four layers' rules and the departure are plan 04-33's to record.

## Review items

`/review-tests` (Full depth), `/rushmore review` and `/review-comments` over this plan's diff are the phase verification step's work per CLAUDE.md; none was run here, so no WARNING list is recorded. No test body changed, so `/review-tests` rule 4 (mutation) is not applicable to this plan's diff.

## Known Stubs

None.

## Threat Flags

None. No new endpoint, auth path or file access; the move changes where files are, not what they reach. T-04-49 (a spec lost in the move): mitigated, the sorted title diff is empty at 27. T-04-50 (the named VER-09 and VER-10 tests lost from the gate): mitigated, `gate.fish --browser` ran after the move and its report check named all seven titles as passed on run 2. T-04-SC: no package added.

## Cleanup and state of the tree

Working tree clean apart from this SUMMARY and the planning files. `build/04-32/` is gitignored and keeps the logs; no scratch worktree, branch or untracked file was left. The nonprod cluster was left deployed by the gate (its normal state).

## Self-Check: PASSED

Files found: `specs/boundary.spec.ts`, `drivers/map-origin.ts`, `drivers/map-origin/sprite.png`, `drivers/frame-contracts.ts`, `dsl/scenario-arbitrary.ts`; the old paths (`tests/browser/accessibility.spec.ts`, `map-origin.ts`, `map-origin/`) are gone. Commits `ba75edf`, `e6de2a9`, `fd57d16` are ancestors of HEAD. Not self-checked as passing: the `boundary` event-schemas case in gate run 1 (Deferred Issues).
