---
phase: 01-thin-path
plan: 24
subsystem: console-client
tags: [deck.gl, tripslayer, playhead, trail-colour, vitest, mutation-flip]

requires:
  - phase: 01-thin-path
    provides: plan 01-22's page (DeckGL root, TripsLayer) and plan 01-23's restored cluster build and green gate
provides:
  - a trails playhead 3 s behind the newest report, nothing extrapolated (G-01-8)
  - 180 s of trail kept by the store with a 300-point memory bound
  - VehicleTrail.mode, taken from the vehicle's first report
  - trailColour, the trail colour by mode, used by the page (Q1)
affects: [01-25, 01-26, 01-27]

plan_head_before: 9f5d9fb4fa68a39b98cde7e70d8b7bd2539073e3
plan_head_after: fa7e92075b6bdab10ad7900e1772963114c0c4da

actuals:
  tokens: 4480   # chars/4 over the realized diff 9f5d9fb..fa7e920 in services/console-client (17,926 chars)
  tasks: 3
  commits: 3     # MEASURED: git rev-list --count 9f5d9fb..HEAD at SUMMARY write; the docs commit of this plan follows

tech-stack:
  added: []
  patterns: ["a pure function per decision (trailPlayhead, trailColour) with literal expectations from the user's decisions; the layer's accessor is a module-level function so its identity is stable"]

key-files:
  created:
    - services/console-client/src/map/trailColour.ts
    - services/console-client/src/map/trailColour.test.ts
  modified:
    - services/console-client/src/constants.ts
    - services/console-client/src/map/trailPlayhead.ts
    - services/console-client/src/map/trailPlayhead.test.ts
    - services/console-client/src/map/VehicleMap.tsx
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/stream/useVehicleStream.test.ts

key-decisions:
  - "The trails' playhead is the newest report time minus 3 s (PLAYHEAD.DELAY_SECONDS), re-anchored at every snapshot and not smoothed (Q2)"
  - "TRAIL.SECONDS is 180 and TRAIL.MAX_POINTS 300: 180 s is the user's real-time decision, 300 is a memory bound sized from 1.39 reports per vehicle per second"
  - "A trail is coloured by mode: bus [23,184,190], every other mode including one not seen yet [253,128,93] (Q1)"

requirements-completed: [SERVE-10]
# VER-04 and VER-05 are cited by this plan but left unmarked in REQUIREMENTS.md: they are phase-wide rules over every layer, and this plan covers only the console client's new cases.

duration: 24min
completed: 2026-11-29
status: complete
---

# Phase 01 Plan 24: Playhead delay, 180 s trails and trail colour by mode Summary

**The trails' playhead now runs 3 s behind the newest report, the store keeps 180 s of trail (300 points at most), each trail carries its vehicle's mode, and the page colours a trail by it (bus teal, every other mode orange). The suite prints 145 passed, the build exits 0, the three live tests are green on a rebuilt cluster, and `gate.fish --fast` passed 17 of 17.**

## Performance

- **Duration:** 24 min (14:57:36Z to about 15:21Z), of which the fast gate was about 14 min
- **Tasks:** 3 of 3
- **Files modified:** 9 (2 created)

## Commits

| Task | Commit | What it did |
| ---- | ------ | ----------- |
| 1 | `1017dea` | `PLAYHEAD.DELAY_SECONDS` 3 subtracted in `trailPlayhead`; `TRAIL.SECONDS` 180, `TRAIL.MAX_POINTS` 300 |
| 2 | `be744f3` | `VehicleTrail.mode` and `Points.mode`, set from the vehicle's first report |
| 3 | `fa7e920` | `trailColour`, `TRAIL.COLOUR_BUS` and `COLOUR_OTHER` in place of `TRAIL.COLOUR`, the page's accessor |

Each commit was made with `git commit -- <paths>`; none holds a package file, `.planning/config.json` or `.planning/state.json` (checked with the plan's `git show --name-only` guard, 0 hits). The unit suite went 137, 138, 139, 145 passed at the three commits; the build exited 0 at each.

## Red runs (before production code)

**Task 1** (three files, 73 cases): 4 red, 69 green.

| Case | Received |
| ---- | -------- |
| playhead "3 seconds behind ... plus the seconds since" | 9.5, expected 6.5 |
| playhead "3 seconds behind ... at the moment the snapshot is taken" | 7, expected 4 |
| playhead "does not run backwards ..." | 7, expected 4 |
| store "keeps 180 seconds of a trail reported once a second" | 120 points, first event second 61, expected 181 points |

**Task 2** (two files, 70 cases): 4 red. The three whole-trail literals each received a trail with no `mode`; "carries the mode of its vehicle on each trail" received `undefined` for both vehicles.

**Task 3** (`trailColour.test.ts`): suite failed to load, `Failed to resolve import "./trailColour" ... Does the file exist?`

## Flips

The restore check is `git diff --exit-code` against the index. The production edits are not in the index when first written, so the production files were staged (`git add`) after each task's green run and before its flips, which makes the check mean "the file equals what was green". For A1 this was done by reading `git diff` against HEAD (only the intended change) and rerunning the playhead file green, because A1 was made before the staging.

| Flip | File, line in words | Cases red | Restore diff exit | Green |
| ---- | ------------------- | --------- | ----------------- | ----- |
| A1 | `trailPlayhead.ts`: the `- PLAYHEAD.DELAY_SECONDS` term removed | the three changed playhead cases | read from `git diff` (see above); later `git diff --exit-code` over both production files exited 0 | 73 passed |
| A2 | `constants.ts`: `TRAIL.SECONDS` 180 to 120 | the 1 Hz case, received 121 points from second 60 (as predicted) | 0 | 73 passed |
| A3 | `constants.ts`: `TRAIL.MAX_POINTS` 300 to 120 | the 1 Hz case, received 120 points from second 61 (as predicted) | 0 (checked once over both files after A3) | 73 passed |
| mode | `vehicleStore.ts`: `mode: trail.mode` in `trails()` changed to `"tram"` | only "carries the mode of its vehicle on each trail" (bus received as tram); the three literal cases stayed green, as predicted | 0 | 70 passed |
| B1 | `trailColour.ts`: `mode === "bus"` to `mode !== "bus"` | all six | 0 | 6 passed |
| B2 | `trailColour.ts`: every mode returns the other colour | only "colours a bus trail [23,184,190]" | 0 | 6 passed |

**Line flipped for each test file (CLAUDE.md, Test tasks):**

- `trailPlayhead.test.ts`: A1, the delay subtraction.
- `vehicleStore.test.ts`: A2 and A3 for the 1 Hz case, the mode flip for the mode case. The eviction cases I pinned to `trailSeconds: 120` were not flipped: they were green before and after, and the plan names no flip for them.
- `trailColour.test.ts`: B1 and B2.
- `useVehicleStream.test.ts`: **no flip was made.** Its whole-trail literal gained `mode: "tram"` and, as the mode flip shows, a tram-for-everything flip leaves it green, so it does not cover the mode line. Its eviction case moved from `10:02:02Z` to `10:03:02Z` (181 s past the first vehicle's Ingest time); I did not flip `evictSilent` or `TRAIL.SECONDS` against it. It is a changed existing case, not a new one, and the plan lists no flip for it.

## Live check (task 3, step 5)

Rebuilt with `docker build -f services/console-client/Dockerfile -t console-client:dev .`, `mise exec -- k3d image import console-client:dev -c hsl`, `rollout restart deploy/console-server` and `rollout status` (rolled out; new pod `console-server-fb68d5cf6-vc7wt`, 16 s old at the rollout, 2 m 11 s old when read after the tests). The served bundle name (`index-6CfZjirs.js`) equals the one the local build wrote. Command: `pnpm --dir tests/browser exec playwright test --grep "vehicles move|trips layer is compiled|trails run without"`: **3 passed (1.7 min)**, no retries (`vehicles move` 52.7 s, `the trips layer is compiled in the page` 11.5 s, `the trails run without a console error, page error or policy violation` 30.0 s). This shows the page raises no error with the new accessor and the delayed playhead; it does not show that the colours or the delay look right.

**Agent's reading of the screenshot (an agent's, not the user's look).** The plan names the screenshot of "the map canvas and the vehicle table appear", but that test is not in the plan's `--grep`, so it did not run. I read `map-after-30s.png`, which "vehicles move" wrote in this run. It shows orange trails and teal trails drawn along streets on the dark basemap, so both colours are present, and the table lists the mode `bus` in its rows. I cannot tell from one still which trails are which mode, nor how the delay reads in motion. A sanity check, not UAT.

## Gate

`fish scripts/checks/gate.fish --fast`, once, in the background, nothing else running beside it: **exit 0, about 14 min (15:06:54Z to 15:20:50Z)**, 17 of 17 PASS: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config. The gate does not lint TypeScript; the type check is the build's `tsc` (exit 0).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A fifth case depended on the 120 s default and broke**
- **Found during:** Task 1, first green run (72 of 73 passed)
- **Issue:** `vehicleStore.test.ts` "starts a vehicle's motion afresh when it reports again after it was evicted" (in `describe("VehicleStore stopped")`) places a vehicle 150 s behind the newest, which a 180 s window no longer evicts. The plan listed four eviction cases and the hook case, not this one.
- **Fix:** built its store with `trailSeconds: 120`, as Design decision 4 does for the four eviction cases.
- **Files modified:** `services/console-client/src/stream/vehicleStore.test.ts`
- **Commit:** `1017dea`

**2. [Process] Production files staged before the flips**
- The plan's restore check, `git diff --exit-code`, compares to the index, so the production files were staged with `git add` once green; `git diff --cached --name-only` was empty before that and the commits still name their paths.

**3. [Plan step not run as written] Screenshot of a different test** (see the live check). No effect on the checks.

## Known stubs

None.

## Threat Flags

None beyond the plan's register. T-01-65: `trailColour` compares the pushed mode to one literal with `===` and never interprets it; the unknown-mode case pins the default. T-01-SC: no package or lockfile change.

## Risk left open: the playhead step at each snapshot is unmeasured

The playhead re-anchors to the newest event second at every one-second snapshot and is not smoothed. If the newest event second advances by other than the wall-clock second between two snapshots, the playhead steps by the difference and every vehicle steps with it. I did not compare the newest event second at consecutive snapshots with the wall clock, so I cannot say whether the step exists or how large it is. If the user's second look sees a step once a second, the next change is a monotonic clamp or a smoothed offset on the playhead, each a tunable that needs a measurement first. Not fixed here, as the plan prohibits.

## Not run, not shown

- Not run: `gate.fish --scan` (01-23 left one out-of-scope HIGH finding in the hfp-feed-ingest base image; untouched), `gate.fish --full`, `gate.fish --e2e`, the full live spec (only the three named tests), `/review-tests`, `/rushmore review` (verify-phase runs the last two), the frame rate.
- Not shown: that the colours or the delay look right, that the playhead is smooth, and what each colour is on screen by mode.
- The dots, dead reckoning, the motion map and the stopped state remain until plan 01-26.
- **UAT items 1 and 8 are not claimed**; they stay open for the user's second look.

## Self-Check: PASSED

Checked after writing: `trailColour.ts`, `trailColour.test.ts` and this SUMMARY exist; commits `1017dea`, `be744f3` and `fa7e920` are ancestors of HEAD; `git rev-list --count 9f5d9fb..HEAD` is 3, matching `commits: 3` at write time (a docs commit follows); `git status --short` shows only the user's `.planning/config.json` and `.planning/state.json`.
