---
phase: 01-thin-path
plan: 26
subsystem: console-client
tags: [deletion, migration-cleanup, vitest, playwright, gap-closure]

requires:
  - phase: 01-thin-path
    provides: plans 01-22 to 01-25, the example's map (TripsLayer trails, MVT buildings, lights, ground), which made the old dots and darkening unreferenced
provides:
  - the old home of the dots, dead reckoning, the client-side darkening and the motion map is gone from services/console-client/src
  - a store and a hook that hold only what the table and the trails read
affects: [01-27]

plan_head_before: 64418b243243693d96608500c1166b63b2a09d65
plan_head_after: 8df665f76bc35220ad5b0207704432d5673cd23d

actuals:
  tokens: 26390   # chars/4 over the realized diff 64418b2..8df665f in services/console-client (105,562 chars; 1,745 of them added lines, the rest removed)
  tasks: 3
  commits: 3      # MEASURED: git rev-list --count 64418b2..HEAD at SUMMARY write; the docs commit of this plan follows

tech-stack:
  added: []
  patterns: ["a removal task names every deleted case with what it covered, so deleting a test is a recorded decision"]

key-files:
  created: []
  modified:
    - services/console-client/src/constants.ts
    - services/console-client/src/equirectangular.ts
    - services/console-client/src/equirectangular.test.ts
    - services/console-client/src/config/loadClientConfig.test.ts
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/stream/useVehicleStream.ts
    - services/console-client/src/stream/useVehicleStream.test.ts
    - services/console-client/src/map/VehicleMap.tsx
  deleted:
    - services/console-client/src/map/deadReckoning.ts
    - services/console-client/src/map/deadReckoning.test.ts
    - services/console-client/src/map/drawnVehicles.ts
    - services/console-client/src/map/drawnVehicles.test.ts
    - services/console-client/src/map/darkBasemap.ts
    - services/console-client/src/map/darkBasemap.test.ts
    - services/console-client/src/map/useBasemapStyle.ts
    - services/console-client/src/map/useBasemapStyle.test.ts
    - services/console-client/src/map/libertyStyle.fixture.json

key-decisions:
  - "The alert for a style the page could not read is deleted with its loader (Design decision 1); the alert for a failed /config.json in App.tsx is untouched"
  - "extendTrail returns nothing; joinsPrevious stays because the join flags decide where a trail breaks"
  - "The arrival clock (now option, receivedAtMs) goes with the fix; trails use the vehicle's Event time"
  - "LiveStream is removed and useVehicleStream returns the LiveSnapshot as it is"

requirements-completed: [SERVE-02, SERVE-10]
# SERVE-02 and SERVE-10 were already checked in REQUIREMENTS.md when `requirements.mark-complete` ran.
# VER-04 is cited by this plan but left unmarked, as plans 01-24 and 01-25 did: it is a phase-wide rule over every layer's tests, and this plan only removes cases. `mark-complete` did tick it; I reverted the two lines by hand.
# `state advance-plan` and `state update-progress` declined (01-27 has no SUMMARY; STATE.md names milestone "v1.0" but ROADMAP.md has no milestone headings), so STATE.md's plan counter and progress bar are unchanged; the metric, decision and session lines were recorded, and ROADMAP.md reads 26/27.

duration: about 30 min (16:00:57Z to about 16:30Z), of which the fast gate was 12 min 56 s and the cluster rebuild plus two smoke runs about 11 min
completed: 2026-11-29
status: complete
---

# Phase 01 Plan 26: Delete what the new path replaced Summary

**The dots, dead reckoning, the client-side darkening, the style loader, the recorded liberty style, the motion map and the stopped state are gone from `services/console-client/src`, with 53 cases listed below. The suite prints 98 passed, the build exits 0, the three live smoke tests pass against a cluster rebuilt from this tree (after one cluster fault, below), and `gate.fish --fast` passed 17 of 17.**

## Commits

| Task | Commit | What it did |
| ---- | ------ | ----------- |
| 1 | `77ebe2e` | Deleted `deadReckoning`, `drawnVehicles` and their tests, `moveByMetres` and its 2 cases, the `MOTION` and `VEHICLE` constants; corrected the comment of `TRAIL.MAX_SPEED_MS` |
| 2 | `56c2ca7` | Deleted `darkBasemap`, `useBasemapStyle`, their tests, `libertyStyle.fixture.json`, `BASEMAP` and `FRAME_MS`; the four sample URLs of `loadClientConfig.test.ts` now name the dark style |
| 3 | `8df665f` | Removed `VehicleFix`, `VehicleMotion`, `motion()`, the `now` option, the stopped state, `LiveStream` and `STOPPED` from the store, the hook and the constants, with their cases; `VehicleMap`'s `live` prop is a `LiveSnapshot` |

Each commit was made with `git commit -- <paths>` (deletions staged with `git rm`). None holds a package file, `.planning/config.json` or `.planning/state.json` (the plan's `git show --name-only` guard printed 0 for each). The branch was `main`.

## Reader confirmations (the searches before each deletion)

- **Task 1:** `rg -n 'deadReckoning|drawnVehicles|moveByMetres|\bMOTION\b|\bVEHICLE\b' services/console-client/src` listed only the four files deleted, `equirectangular.ts` and its test, and `constants.ts`. `VehicleMap.tsx` imported none of them (0 hits, also checked in the precondition).
- **Task 2:** `rg -n 'darkBasemap|useBasemapStyle|libertyStyle|\bBASEMAP\b|\bFRAME_MS\b'` listed only the five deleted files and the two definitions in `constants.ts`. The `liberty` search listed only the four sample URLs of `loadClientConfig.test.ts` and one comment of the deleted `BASEMAP`. At HEAD `FRAME_MS` had no reader at all (the plan expected the old map to read it).
- **Task 3:** the readers of `VehicleMotion|VehicleFix|receivedAtMs|slowSinceMs|updateStopped|LiveStream|motion()|.motion|STOPPED` were the store, the hook, their two test files, `constants.ts`, and `VehicleMap.tsx`, which named `LiveStream` in three places (an import, `frameLayers` and the `live` prop) and used no field of the motion map. `VehicleMap.tsx` is in the plan's set. No reader outside it.

After the three commits the three searches of the plan's verify blocks print 0, `git ls-files services/console-client/src/map` lists 7 files (`VehicleMap.tsx`, `trailPlayhead` x2, `trailColour` x2, `buildingFeature` x2), and a search for `dot`, `extrapolat`, `dead reckon` and `stopped` in `src` finds only two comments about the trails ("nothing is extrapolated").

## Suite and build after each task

| After | Predicted | Observed | Build |
| ----- | --------- | -------- | ----- |
| start (plan 01-25) | 151 | 151 | |
| task 1 | 130 | 130 | exit 0 |
| task 2 | 114 | 114 (`loadClientConfig.test.ts` 16) | exit 0 |
| task 3 | 98 | 98 | exit 0 |

No count differed from the plan. No test was kept or bent to hit a number.

## Deleted cases (53: 21, 16, 16)

**Task 1, 21 cases**

`deadReckoning.test.ts` (15)
- moves a fix north along a heading of 0 (extrapolation north)
- moves a fix east along a heading of 90 at latitude 60 (extrapolation east, longitude scaled by latitude)
- stops moving 1500 ms after the report (the extrapolation cap)
- holds a fix with no speed still
- holds a fix with no heading still
- holds a fix with a speed of 0 still
- holds a fix with a negative speed still
- moves a fix at the speed limit (60)
- holds a fix above the speed limit (61) still (the guard on speed)
- does not move backwards when the clock reads before the report
- draws a first fix where it was reported (no earlier track to ease from)
- starts from where the previous track had drawn the dot when the next report arrives (ease between tracks)
- is a quarter of the offset away halfway through the ease (the squared weight)
- blends the longitude of the previous track as well as its latitude
- settles on the new fix's own track once the ease has passed

`drawnVehicles.test.ts` (4)
- draws a vehicle at its drawn position with the stopped flag of its motion
- draws a vehicle without a motion entry where its report put it and not stopped
- draws only the vehicles it is given
- keeps the order it is given

`equirectangular.test.ts` (2)
- moves 11.1195 m north by 0.0001 degree of latitude
- moves 5.55975 m east at latitude 60 by 0.0001 degree of longitude

**Task 2, 16 cases**

`darkBasemap.test.ts` (14)
- rejects a value that is not an object, for null, an empty array and a string (3 cases of one `it.each`)
- rejects an object that has no layers array
- rejects an object whose layers array is empty
- accepts the recorded liberty style
- turns the background colour dark
- leaves no fill, line, background or extrusion colour light
- makes the text of every label light and its halo dark
- draws buildings grey and lighter than the ground
- dims the natural earth raster
- dims a raster layer that has no paint
- keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers
- does not change the style it is given

`useBasemapStyle.test.ts` (2)
- ends in a reason, not a rejection, when a layer of the style is null
- ends in the failed state with the reason when the style has no layers

**Task 3, 16 cases**

`vehicleStore.test.ts`, `describe("VehicleStore motion")` (7)
- records the fix of a report with the time it was received
- keeps the previous fix beside the current one
- holds a report that broke the trail where it was reported, with no heading, speed or previous fix
- holds a same-time replacement that broke the trail where it was reported, with no heading, speed or previous fix
- keeps the heading and speed of a same-time replacement that stays within the allowed speed
- keeps the heading and speed of a report whose event time does not parse
- gives a missing heading and speed no value

`vehicleStore.test.ts`, `describe("VehicleStore stopped")` (8, with the helper `stoppedAfter`)
- marks a vehicle stopped once its speed has stayed below the limit for the whole spell
- does not mark a vehicle stopped 9 s into a slow spell
- does not count a speed of exactly the limit as slow
- counts a speed just under the limit as slow
- unmarks a vehicle when it speeds up
- never marks a vehicle whose speed is missing
- restarts the spell after a report with no speed
- starts a vehicle's motion afresh when it reports again after it was evicted

`useVehicleStream.test.ts` (1)
- returns the motion of a vehicle as soon as its message arrives, before the one-second tick. Its second assertion (the table is still empty before the tick) is also made by the remaining case "publishes a received vehicle at the one-second tick", so that behaviour stays covered.

**The same-time replacement's join and break remain covered** by the cases of `describe("VehicleStore trails")` in `vehicleStore.test.ts` (plan 01-21, WR-03), which read `trails()`. I did not change them. Two of the deleted motion cases ("holds a same-time replacement that broke the trail...", "keeps the heading and speed of a same-time replacement...") named the same event, but read the motion map, which no longer exists.

## The alerts

The `role=alert` message for a style the page could not read is deleted with the loader that produced it (Design decision 1): the page no longer reads the style. The alert for a failed `/config.json` in `App.tsx` was not opened for edit and is untouched (`git show --stat` of the three commits lists no `App.tsx`).

## The live smoke

Cluster rebuilt from this plan's tree (the three tasks' edits, before the task 3 commit, which holds the same content): `docker build -f services/console-client/Dockerfile -t console-client:dev .`, `mise exec -- k3d image import console-client:dev -c hsl`, `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server`, `rollout status` (rolled out). The new console-server pod was 20 s old when the check began; only `console-client:dev` was rebuilt and only console-server was rolled.

**First run: 3 failed, and the cause was the cluster, not the client.** All three stopped at the same line, waiting 60 s for the first table row. The failure screenshot's page snapshot shows the map region, the attribution and the table with its empty row "No vehicles received yet": the page rendered with no crash. The SSE endpoint (`curl -sN .../api/v1/vehicle-positions/stream`) delivered heartbeats only. Every one of the last 400 lines of `hfp-feed-ingest`'s log was `delivery_failed ... _MSG_TIMED_OUT`; the Kafka pod `hsl-dual-0` had restarted 21 minutes before (restart count 1, strimzi operator at 22 restarts) and the ingest's producer never recovered.

**Deviation (Rule 3, environment).** I ran `kubectl rollout restart deploy/hfp-feed-ingest`, which the orchestrator's note ("roll only console-server") did not name. It replaces one pod with one, so it adds no memory pressure; its log then read `mqtt_connected` and the SSE stream delivered `vehicle-position` events. I did not try other fixes, and I did not look into why the producer stays broken after a broker restart (not in this plan).

**Second run, 3 passed (1.6 min)**, ingest pod 2 min 34 s old and console-server pod 10 min old at the end:

```
pnpm --dir tests/browser exec playwright test --grep "vehicles move|trips layer is compiled|trails run without"
  ✓ @live vehicles move (51.1s)
  ✓ @live the trips layer is compiled in the page (10.3s)
  ✓ @live the trails run without a console error, page error or policy violation (30.1s)
```

This shows the store and the hook still feed the table and the trails with live data, and the page raises no console error, page error or policy violation. It does not show the look. The first run is not a flip of anything: it failed for a cause outside the client, so it says nothing about what the three tests would catch.

## The gate

`fish scripts/checks/gate.fish --fast`, once, in the background after the task 3 commit, nothing else running beside it: **exit 0, 12 min 56 s (16:16:19Z to 16:29:15Z)**, 17 of 17 PASS: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config. As in plan 01-25 it does not lint TypeScript; the type check is the build's `tsc` (exit 0).

## `forget()` and WR-02

`forget()` lost two lines (the deletes of the removed `motions` and `slowSinceMs` maps) beside `evictSilent`; its other lines stay. The lines of `evictSilent` were not touched and **WR-02 (far-future Ingest time) was not touched**. WR-02 and WR-03 are still open, as the plan says. WR-01, IN-03 and IN-04 close by deletion of `darkBasemap.ts` and the style fetch.

## Test tasks rule (CLAUDE.md)

This plan adds no test, so there is nothing to flip. It removes cases only.

## Deviations from Plan

**1. [Rule 3 - Blocking] The ingest producer was stuck, so no vehicle reached the page**
- **Found during:** Task 3, step 6 (the live smoke)
- **Issue:** `hfp-feed-ingest` could not deliver to Kafka after the broker restarted (see above); the stream carried heartbeats only and all three tests failed waiting for a row.
- **Fix:** `kubectl rollout restart deploy/hfp-feed-ingest`, then the same three tests passed.
- **Files modified:** none (cluster state only)
- **Commit:** none

**2. [Process] Pre-existing facts the plan expected differently**
- `FRAME_MS` had no reader at HEAD (the plan listed the old map as one); `VehicleMap.tsx` still named `LiveStream` in three places, which task 3 expected and handled.
- `git diff --cached --name-only` printed the staged `git rm` paths before each commit rather than nothing; the plan's wording assumed nothing staged, and the paths were exactly the files named in the commit.

**3. [Process] Two shell slips, no effect**
- A `cd` into `services/console-client/src/stream` in one read-only call (the shell returned to the project root afterwards), and a `rm -f` that the machine's hook blocked before it ran (it targeted only my own log file). Nothing was deleted by either.

**Total deviations:** 1 auto-fixed (Rule 3, environment), 2 process notes. **Impact:** none on the plan's goal.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-01-67 (a style or tile that fails in MapLibre no longer replaces the map with an alert) is accepted as planned. T-01-SC: no package file is in any of the three commits.

## What no test shows

A deleted `LightingEffect`, ground layer or `DataFilterExtension` still leaves the suite green (from plan 01-25). New here: the page's behaviour on a MapLibre style or tile error is not covered by any test, because the alert and its test are deleted.

## Not run, not shown

- Not run: `gate.fish --scan`, `--full`, `--e2e`; `/review-tests` and `/rushmore review` (verify-phase runs both); the rest of the `@live` spec (only the three tests the plan names).
- Not shown: the look, the frame rate, whether the buildings read at the first view (the observation from plan 01-25 goes to the user's look and the building layer was not changed here), that nothing else reads a removed field at runtime beyond what `tsc`, the suite and the three live tests cover.
- Why the ingest producer does not recover after a broker restart is not investigated.
- The documents that still name the old home (ADRs, UI-SPEC, README, REQUIREMENTS.md) are plan 01-27.
- **UAT items 1 and 8 are not claimed**; they stay open for the user's second look.
- Out of scope and not touched: the HIGH CVE in the hfp-feed-ingest base image.

## Self-Check: PASSED

Checked after writing: the four edited source files and this SUMMARY exist; commits `77ebe2e`, `56c2ca7` and `8df665f` are ancestors of HEAD; none of the nine deleted files is tracked; `git rev-list --count 64418b2..HEAD` is 3, matching `commits: 3` at write time (a docs commit follows); `git status --short` shows only the user's `.planning/config.json` and `.planning/state.json` besides this SUMMARY.
