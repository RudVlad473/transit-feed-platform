---
phase: 01-thin-path
plan: 19
subsystem: console-client
tags: [react, deck.gl, vitest, trails, review-fixes]
status: complete

requires:
  - phase: 01-thin-path
    provides: plan 01-18's trails view, its review findings (Rushmore, review-tests, code-review)
provides:
  - "TRAIL group and FRAME_MS in services/console-client/src/constants.ts"
  - "VehicleTrail.eventSeconds (was timestamps), capped at Ingest time plus 5 s"
  - "the 120 s trail window pinned at its bound and one past"
  - "one act per case in vehicleStore.test.ts and useVehicleStream.test.ts"
  - "the recorded reason that the down_cluster.fish balancer fix has no test"
affects: [phase 01 verification, 01-REVIEW-DISPOSITION.md rows]

actuals:
  tokens: 7214
  tasks: 4
  commits: 4

plan_head_before: be52a0cf98c1a01625c1469613ebf27270718f88
plan_head_after: ca0f74a9f7f41cdc259afbf04d95891156cbf236

tech-stack:
  added: []
  patterns: ["constants module with an as-const group (EP-10, EP-13)", "Event time capped at Ingest time plus an allowance"]

key-files:
  created: [services/console-client/src/constants.ts]
  modified:
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/stream/useVehicleStream.test.ts
    - services/console-client/src/map/VehicleMap.tsx
    - scripts/cluster/down_cluster.fish
    - docs/engineering-practices/CONSTITUTION.md
    - .planning/phases/01-thin-path/01-UI-SPEC.md

key-decisions:
  - "A report's Event time is capped at its Ingest time plus 5 s (TRAIL.MAX_EVENT_AHEAD_SECONDS) before it enters a trail, the origin or the newest time; the allowance is a tunable sized from three 400-message windows"
  - "No test for the down_cluster.fish balancer fix; the reason is recorded in the script"
  - "VEHICLE_COLOUR, VEHICLE_RADIUS_PIXELS and TICK_MS stay where they are (plan 01-11 code, not findings)"

requirements-completed: [SERVE-10, SERVE-02, VER-04, VER-05]

duration: 27min
completed: 2026-11-28
---

# Phase 1 Plan 19: Fix what plan 01-18 introduced Summary

Trail field renamed to `eventSeconds`, trail tunables grouped in `constants.ts`, one vehicle's wrong clock capped at Ingest time plus 5 s, the 120 s window pinned at 120 and 121 s, every store and hook case reduced to one act (suite 53 to 63 cases), and the fast gate read: 17 PASS, exit 0.

## Commits

| Task | Commit | Message |
|------|--------|---------|
| 1 | f671e96 | refactor(01-19): name the trail's event seconds, group the trail tunables in one constants module, correct the zoom comment |
| 2 | 6bffe2b | fix(01-19): cap a report's Event time at its Ingest time plus the allowed lead |
| 3 | ce65857 | test(01-19): one act per case in the trail store and hook tests |
| 4 | ca0f74a | docs(01-19): record why the load balancer fix has no test, re-measure the console figures, correct the zoom check in the UI contract |

`commits: 4` is measured with `git rev-list --count be52a0c..HEAD` before this SUMMARY was committed. `.planning/config.json` and `.planning/state.json` were never staged; `git status --short` at the end lists only those two.

## Task 1: the rename, red then green

- Red: after changing the eight trail expectations in `vehicleStore.test.ts` and the one in `useVehicleStream.test.ts` to `eventSeconds`, before any production edit: 8 failed (7 store, 1 hook), 16 passed of 24.
- Green: after the rename, `pnpm --dir services/console-client run test` printed 53 passed; `run build` (tsc then vite build) exited 0.
- All task 1 grep gates and the `git diff --quiet 4d3b9de -- services/console-server contracts deploy services/console-client/package.json ...` guard exited 0. `rg -i timestamp` over `stream/` and `map/` finds only the `getTimestamps` accessor in `VehicleMap.tsx`. Measured count at HEAD before the edit: 23, as the plan recorded.
- The plan's recorded HEAD count of 23 for the timestamp gate matched what I measured.

## Task 2: the cap (WR-14) and the window bound (IN-14)

**Live re-sample** (cluster answered, readiness 200): n = 400, Event time after Ingest time in 328, largest lead 204 ms, largest lag 293 ms. Planning-time figures were 400, 343, 434 ms (and a second window of 270 and 154 ms). Three windows, one evening, not the population. Below the 5000 ms halt threshold, so no checkpoint.

**New cases on the unchanged store** (before the production change):

| Case | Result | Received |
|------|--------|----------|
| keeps a point exactly the trail window behind the newest report | green | [0, 120] |
| drops a point one second beyond the trail window behind the newest report | green | [1, 121] |
| caps the Event time of a report at its Ingest time plus the allowed lead | red | 600 (expected 12) |
| caps the Event time of a first report that is ahead of its Ingest time | red | [-598, -593] (expected [-4, 1]) |

After the production change: 24 passed in the file, 57 in the suite, build exit 0.

**Flips on the committed tree** (production line, cases red, restore confirmed with `git diff --exit-code`):

| Flip | Production line | Red | Restore |
|------|-----------------|-----|---------|
| A | the retention `<` against `cutoff` changed to `<=` | both boundary cases | exit 0 |
| B | `const cutoff = seconds - this.trailSeconds;` with `- 1` added | the one-past case only | exit 0 |
| C | `const placedMs = Math.min(eventMs, ingestMs + TRAIL.MAX_EVENT_AHEAD_SECONDS * 1000);` replaced by `const placedMs = eventMs;` | both WR-14 cases | exit 0 |

Green was read after A and C (24 passed). After B only the zero diff was read, and no green run sat between B's restore and C's red run.

Alternatives not taken for the cap: the 90th percentile of each vehicle's newest event time is at or near the maximum with the review's four-vehicle scenario, so it would not pass; the median passes but about half of the newest points would sit beyond the playhead, and how `TripsLayer` draws a point ahead of `currentTime` was not verified. A cap with no allowance rewrites most reports (328 of 400 in this sample) by up to a few hundred milliseconds.

The Ingest-time-does-not-parse path has no case of its own: the schema requires `format: date-time` for both fields, and the existing unparseable-Event-time cases flip the same finiteness guard (confirmed: flip 6 below reddens them).

**Observations read in the code and not fixed** (not run results):
(a) A first report far behind the others (a clock reset to an early date) still fixes an early origin, so every later report gets a large positive seconds value and the 32-bit float precision the doc comment mentions degrades; WR-14 names the far-ahead case only (residual of T-01-51).
(b) `apply()` ignores a report whose Event time is older than the one held, so a vehicle whose raw Event time jumped ahead keeps its held position until reload; the cap changes where its points sit in the timeline, not what `apply()` keeps.

## Task 3: one act per case, with flips

Cases: `vehicleStore.test.ts` 27 (24 after task 2, three added by the splits), `useVehicleStream.test.ts` 7 (4 before), suite 63 passed, build exit 0, `grep -c 'for (const'` prints 0.

Flips on the committed tree, each restored and confirmed with `git diff --exit-code -- <file>` (exit 0 every time); after the last restore of each file the file ran green (27 and 7), and the whole suite 63.

| # | File | Production line flipped | Red |
|---|------|-------------------------|-----|
| 1 | vehicleStore.ts | retention `<` to `>` | 12 cases, including the window case and both bound cases |
| 2 | vehicleStore.ts | `trail.eventSeconds.length - this.maxPoints` to `- (this.maxPoints + 1)` | the `maxPoints` case |
| 3 | vehicleStore.ts | the sort comparator in `trails()` reversed | the ordering case |
| 4 | vehicleStore.ts | `this.newestSeconds = Math.max(...)` to `= seconds` | "keeps the newest event time when an older report arrives afterwards" |
| 5 | vehicleStore.ts | `newestSeconds` initial `null` to `0` | "has no newest event time before any report" and the unparseable "still shows a vehicle" case |
| 6 | vehicleStore.ts | the finiteness guard removed | both unparseable-time cases, and the "still shows a vehicle" case |
| 7 | useVehicleStream.ts | `trails: store.trails(),` to `trails: [],` | the trail case |
| 8 | useVehicleStream.ts | `vehicles: store.snapshot(),` to `vehicles: [],` | the tick case and the follow-on case |
| 9 | useVehicleStream.ts | `STREAM_PATH` to `"/stream"` | the URL case |
| 10 | useVehicleStream.ts | `EMPTY`'s `newestEventSeconds: null` to `0` | the start case |
| 11 | useVehicleStream.ts | `message is not valid JSON` to `message is malformed` | the warning case |
| 12 | useVehicleStream.ts | `error instanceof SyntaxError` to `TypeError` | the warning case and the follow-on case (the hook rethrows) |

Flip 2 was written as `(this.maxPoints + 1)` with parentheses, which is the same expression as the plan's `this.maxPoints + 1`. Every restructured case went red under at least one flip; none stayed green.

## Task 4: the recorded reason, the figures, the gate

**Three facts, re-measured before the comment was edited** (the comment itself now contains the cluster name):
- `grep -c hsl scripts/cluster/down_cluster.fish` printed 8.
- `mise exec -- k3d cluster create --help` lists `--no-lb` (line 34: "Disable the creation of a LoadBalancer in front of the server nodes"); only the help flag was run, nothing was created.
- `fish -c 'test (echo -n) != running'` printed `test: Missing argument at index 3`.

The recorded reason rests on those three results and on reading the script. Nothing was run against a cluster without a balancer, and `down_cluster.fish` itself was never run. `fish -n` on it exits 0; `grep -c 'plan 01-19'` prints 1. The diff is comment text only: the second line of the existing comment gained a sentence and four lines were added; no command line changed.

**Constitution figures** (Section 2, `pnpm --dir services/console-client run test` and `exec vitest run src/stream/vehicleStore.test.ts`, two warm runs each, second kept):

| Figure | Before | After |
|--------|--------|-------|
| Console suite wall time | 4.5 s (53 cases) | 4.4 s (63 cases); first run 5.53 s |
| One file (store) | 2.1 s | 2.7 s (27 cases); first run 2.32 s |
| Case count in the paragraph | 53 | 63; the Playwright figure (9 cases) kept as plan 01-18 measured it |

`markdownlint-cli2` on the Constitution: 0 issues. `grep -c '53 cases'` prints 0.

Each documentation edit follows from a listed finding and none is a finding of its own: the UI-SPEC zoom sentence from Rushmore EP-03 and code-review IN-15 (the same claim as the map comment); the Constitution count and times from the cases that WR-14, IN-14 and X-03 added. `grep -c 'a check reads it from the source'` on the UI-SPEC prints 0. `rushmore update` was not run: this plan changes no lint rule, test setup, CI step or deploy config.

**Gate run:** `fish scripts/checks/gate.fish --fast`, on the committed tree (HEAD ca0f74a), in the background, wall time 953 s (15.9 min, longer than the 11 minutes the plan expected, inside its 15-minute allowance plus a minute), exit status 0. Every line read: PASS ruff, mypy, gitleaks (164 commits scanned, no leaks), uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config; no FAIL line. As the plan says, none of these steps lint TypeScript, fish or markdown: the PASS says no secret and no static rule was broken, and the console proof is Vitest and the build.

## Findings closed

| Finding | Status | Commit |
|---------|--------|--------|
| 01-18 Rushmore EP-13, EP-10 | closed | f671e96 |
| 01-18 Rushmore X-01 | closed | f671e96 |
| 01-18 Rushmore EP-03; code-review IN-15 | closed (map comment f671e96, UI-SPEC row ca0f74a) | f671e96, ca0f74a |
| code-review WR-14 | closed | 6bffe2b |
| code-review IN-14; review-tests rule 3 and rule 4's `<` to `<=` lead | closed | 6bffe2b |
| Rushmore X-03 (store and hook files); review-tests X-03 breaks 1 to 5; code-review WR-16 for these two files | closed | ce65857 |
| Rushmore EP-02 (`down_cluster.fish`) | answered with a recorded reason, no test | ca0f74a |
| code-review WR-15 | closed in part: the four 01-18 trail constants and `FRAME_MS` moved; `VEHICLE_COLOUR`, `VEHICLE_RADIUS_PIXELS`, `TICK_MS` stay (plan 01-11, `a1ab8a0`) | f671e96 |
| code-review WR-16 | closed in part: `ThinPathEndToEndIT.java` untouched | ce65857 |
| code-review IN-17, WR-17, WR-18, IN-13, IN-16, rules 1, 2, 5, 6, 7 of review-tests, parsimony offenders, X-03 break 6, EP-12 INFO | left, not on the user's list | none |

`01-REVIEW-DISPOSITION.md` was not edited.

## Deviations from Plan

### Auto-fixed Issues

**1. [Plan gate defect] Task 2's third automated gate counts a literal the plan's own test needs**
- **Found during:** Task 2 verify
- **Issue:** `grep -c 'ingest_time: "2026-11-25T10:00:01Z"' vehicleStore.test.ts` is required to print 0, but the plan's WR-14 origin case ("a first report stamped 10:10:00 but received at 10:00:01") must contain exactly that line (line 247). The gate prints 1 and exits non-zero.
- **Fix:** none to the code. The gate's purpose is that the helper's default no longer caps older cases; verified directly: the helper default (line 13) is `2026-11-25T11:00:00Z`, and the only remaining hit is the intended WR-14 case. The other two task 2 gates and the MAX_EVENT_AHEAD_SECONDS counts passed (1 definition, 2 uses).
- **Files modified:** none
- **Commit:** n/a

**2. [Wording] Flip 2 written with parentheses** (see Task 3), equivalent to the plan's expression.

No other deviation. The task 1 rename was committed together with the constants module and the comment fix, as the plan prescribed.

## Not run, and said so

The Playwright suite, the Java and Python suites, `gate.fish --full`, any test of `down_cluster.fish` against a cluster without a balancer, `rushmore update`. Item 1 of `01-UAT.md` (the live look at the page) stays the human's. `/review-tests` and `/rushmore review` are run by verify-phase, not by this plan.

## Known Stubs

None.

## Threat Flags

None. T-01-51 is mitigated (cap, two cases red without it, flip C); the residual in observation (a) above is recorded. T-01-52 accepted as planned. T-01-SC: `git diff --quiet 4d3b9de -- services/console-client/package.json services/console-client/pnpm-lock.yaml services/console-client/pnpm-workspace.yaml` exits 0, no package changed.

## Stale names left in verify-phase records (not edited)

`01-SECURITY.md` (T-01-49 row, line 84) and `01-VERIFICATION.md` (lines 117 and 163) still name `TRAIL_SECONDS` and `TRAIL_MAX_POINTS`, which are now `TRAIL.SECONDS` and `TRAIL.MAX_POINTS`. Also, the Constitution's "Constants module" row (EP-10) names only Python and Java conventions, so the new `src/constants.ts` follows EP-10 but has no row of its own; not changed here because the plan did not list it.

## Left alone

`.planning/config.json` (modified) and `.planning/state.json` (untracked) belong to the user and were never staged. `ROADMAP.md` and `STATE.md` were not edited (the orchestrator owns them).

## Self-Check: PASSED

- FOUND: services/console-client/src/constants.ts (tracked)
- FOUND commits f671e96, 6bffe2b, ce65857, ca0f74a, all ancestors of HEAD
- Suite 63 passed, build exit 0 on the committed tree; fast gate exit 0
