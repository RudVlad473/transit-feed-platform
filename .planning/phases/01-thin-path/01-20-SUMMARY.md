---
phase: 01-thin-path
plan: 20
subsystem: console-client
tags: [maplibre, deck.gl, dead-reckoning, vitest, restyle, trails, gap-closure]
status: complete

requires:
  - phase: 01-thin-path
    provides: plans 01-11, 01-18 and 01-19 (the map, the trails view, the store and hook) and the user's second look at UAT items 1 and 8
provides:
  - "darkenBasemapStyle and parseBasemapStyle: the OpenFreeMap liberty style restyled to dark in the client, tested on a recording of the real style"
  - "useBasemapStyle: the page's own fetch of map_style_url, with a role=alert message when it fails"
  - "VehicleStore.evictSilent (120 s of Ingest time), trail runs broken at a gap or jump, VehicleFix and VehicleMotion, the stopped flag, the injectable clock"
  - "reckonedPosition, drawnPosition and drawnVehicles: dead reckoning bounded at 1.5 s and eased over 400 ms"
  - "an animation-frame loop in VehicleMap.tsx that calls MapLibreOverlay.setProps with no React state"
  - "BASEMAP, VEHICLE, STOPPED, MOTION groups and TRAIL.COLOUR, MAX_GAP_SECONDS, MAX_SPEED_MS in constants.ts"
affects: [phase 01 verification, 01-UAT.md items 1 and 8 (the user's second look), SERVE-07, SERVE-08]

actuals:
  tokens: 34122
  tasks: 12
  commits: 12

plan_head_before: 1475804a2ef6f4ce8d210ada8602e737409e46f4
plan_head_after: 6d7f5dc3b129c32fa7e38eee948f84d55edefce1

tech-stack:
  added: []
  patterns:
    - "pure restyle by an ordered rule list, tested by luminance bands"
    - "dead reckoning with error smoothing, recomputed per frame outside React"
    - "a store that keeps live per-vehicle motion beside the one-second snapshot"

key-files:
  created:
    - services/console-client/src/equirectangular.ts
    - services/console-client/src/equirectangular.test.ts
    - services/console-client/src/map/darkBasemap.ts
    - services/console-client/src/map/darkBasemap.test.ts
    - services/console-client/src/map/libertyStyle.fixture.json
    - services/console-client/src/map/useBasemapStyle.ts
    - services/console-client/src/map/deadReckoning.ts
    - services/console-client/src/map/deadReckoning.test.ts
    - services/console-client/src/map/drawnVehicles.ts
    - services/console-client/src/map/drawnVehicles.test.ts
  modified:
    - services/console-client/src/constants.ts
    - services/console-client/src/map/VehicleMap.tsx
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/stream/useVehicleStream.ts
    - services/console-client/src/stream/useVehicleStream.test.ts
    - docs/adr/tech/0010-console-frontend-and-map-stack.md
    - docs/adr/tech/0011-basemap-tiles-openfreemap.md
    - docs/engineering-practices/CONSTITUTION.md
    - .planning/phases/01-thin-path/01-UI-SPEC.md

key-decisions:
  - "The liberty style is fetched and darkened by the page and handed to MapLibre as an object; same provider, same map_style_url, same connect-src entry, no CSP change"
  - "Dots are extrapolated by dead reckoning (at most 1.5 s past the report, eased over 400 ms) from the store's live motion map by an animation-frame loop that calls setProps; no deck.gl transitions, no snapshot per message"
  - "A vehicle is evicted when its newest Ingest time is more than 120 s behind the newest Ingest time of any vehicle (stream-relative, so a dead stream evicts nothing)"
  - "A trail breaks at a gap over 10 s or a move implying over 60 m/s; the offending point is stored and starts the new trail (decision A)"
  - "Stopped is under 0.5 m/s for 10 s of Event time, kept in the store and cleared with the vehicle (decision B)"

requirements-completed: [SERVE-10, SERVE-02, SERVE-03, VER-04, VER-05]

coverage:
  - id: D1
    description: "The basemap MapLibre receives is the liberty style with every shape colour dark, labels light with a dark halo, buildings grey and lighter than the ground; sources, glyphs, sprite and layer ids, types and zoom limits unchanged"
    requirement: "SERVE-03"
    verification:
      - kind: unit
        ref: "services/console-client/src/map/darkBasemap.test.ts"
        status: pass
    human_judgment: true
    rationale: "How the dark look reads, the two sprite-pattern layers (drawn as bright hatching in the one screenshot) and the attribution box on the dark map were not judged by any test"
  - id: D2
    description: "The page fetches map_style_url itself and shows a role=alert message when the style cannot be read"
    requirement: "SERVE-03"
    verification:
      - kind: e2e
        ref: "playwright: @live the page contacts only console-server and the map origin; @live the trails run without a console error, page error or policy violation"
        status: pass
    human_judgment: false
  - id: D3
    description: "A dot moves along its vehicle's heading at its speed, bounded at 1.5 s, eased onto the next report over 400 ms, drawn every frame outside React"
    requirement: "SERVE-10"
    verification:
      - kind: unit
        ref: "services/console-client/src/map/deadReckoning.test.ts and drawnVehicles.test.ts"
        status: pass
    human_judgment: true
    rationale: "How smooth the motion feels was not asserted by any test; the frame loop is wired but no test renders it (jsdom has no WebGL)"
  - id: D4
    description: "A vehicle silent for more than 120 s of Ingest time leaves the store and the table"
    requirement: "SERVE-02"
    verification:
      - kind: unit
        ref: "vehicleStore.test.ts (VehicleStore eviction) and useVehicleStream.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "A trail breaks at a gap over 10 s or a move over 60 m/s; a report that broke a trail is held where reported"
    requirement: "SERVE-10"
    verification:
      - kind: unit
        ref: "vehicleStore.test.ts (VehicleStore trails, VehicleStore motion)"
        status: pass
    human_judgment: true
    rationale: "How a restarted trail looks was not asserted by any test"
  - id: D6
    description: "A vehicle is stopped after 10 s under 0.5 m/s and is drawn grey with a ring"
    requirement: "SERVE-10"
    verification:
      - kind: unit
        ref: "vehicleStore.test.ts (VehicleStore stopped)"
        status: pass
    human_judgment: true
    rationale: "How the grey ring reads against the dark basemap was not asserted by any test"

duration: 48min
completed: 2026-11-28
---

# Phase 1 Plan 20: Dark look, dot motion and storage bound Summary

The OpenFreeMap liberty style is restyled to dark in the client, dots flow by dead reckoning from a live per-vehicle motion map drawn every frame outside React, a vehicle silent for 120 s of Ingest time leaves the store, trails break at a gap or jump, and a stopped vehicle turns grey with a ring: console suite 63 to 121 cases, build green, 9 of 9 Playwright cases pass, fast gate 17 PASS exit 0, and the look and the motion stay open until the user's second look at UAT items 1 and 8.

## Performance

- **Duration:** 48 min (22:06:20Z to 22:54Z; the gate alone took 983 s)
- **Tasks:** 12 (tasks 8, 9 and 11 are proof tasks; task 9 committed one test fix, see deviations)
- **Files:** 10 created, 10 modified (plus this SUMMARY)

## Commits

| Task | Commit | Message |
|------|--------|---------|
| 1 | 22cbdbe | feat(01-20): restyle the OpenFreeMap liberty style to dark in the client |
| 2 | c6d9848 | feat(01-20): fetch the basemap style in the page, draw orange trails and light dots |
| 3 | 7614b3a | fix(01-20): evict a vehicle from the store after 120 s of silence |
| 4 | 3275288 | feat(01-20): break a trail at a gap or a jump instead of drawing a chord |
| 5 | 3fb6eb4 | feat(01-20): keep each vehicle's motion and mark a vehicle stopped |
| 6 | 3c42d87 | feat(01-20): dead reckoning of a dot from its last report, eased onto the next |
| 7 | 713938e | feat(01-20): draw the dots every frame outside React, grey with a ring when stopped |
| 9 | dd38fda | test(01-20): make two cases fail under the production flips they claim to cover |
| (X-04) | c25bcbb | refactor(01-20): name the style load statuses once, as ENGINEERING_PREFERENCES X-04 asks |
| 10 | 6d7f5dc | docs(01-20): record the dark restyle, the motion and the storage bound in the ADRs, the UI contract and the Constitution |
| 12 | (the commit of this file) | docs(01-20): complete the look, motion and storage fix-up plan |

`commits: 12` is `git rev-list --count 1475804..6d7f5dc` (the ledger base to the last plan commit before this SUMMARY). Two of the 12 are the user's own docs commits that landed on `main` while the plan ran (11eefd1 the follow-up todo, 2eb99f2 the X-04 preference); the plan's own commits are the 10 with `(01-20)` in the subject. A third user commit (2cf2874) landed after `plan_head_after`.

Decisions and the commit that closed each: look 22cbdbe and c6d9848; motion 3fb6eb4, 3c42d87 and 713938e; storage 7614b3a; decision A 3275288 (break) and 3fb6eb4 (no motion for a break report); decision B 3fb6eb4 (state) and 713938e (look).

## Red and green runs

The project's red check (CLAUDE.md, Test tasks) was read by hand from vitest output; the GSD `tdd-red-evidence` classifier was not run, because the plan is `type: execute` with `tdd` on tasks and fixes the red evidence as the vitest runs below.

| Task | Red, before production code | Green after |
|------|-----------------------------|-------------|
| 1 | `darkBasemap.test.ts`: "Failed to resolve import ./darkBasemap" (module absent), no tests ran | 12 passed (one floor of 20 labels was 20 not over 20; raised to "over 15" after the first green run; texts 20, halos 18, shape colours 85 in the recording); suite 75 |
| 3 | 5 failed: 4 store cases ("store.evictSilent is not a function"), 1 hook case (received `["01216","09999"]`, expected `["09999"]`) | 39 in the two files, suite 80 |
| 4 | 4 of the 6 new store cases failed: gap case received `[[0,1,12,13]]` for `[[0,1],[12,13]]`; speed case received `[[0,1,2,3]]`; 60.05 m/s case received one trail of `[0,1]` for `[]`; trimming case received `[[1,12,13]]` for `[[12,13]]`. The two "joins" cases (exact 10 s, 58.9 m/s) passed on the unchanged store because joining was the old behaviour; flips F4 and F6 show them red. `equirectangular.test.ts`: module absent | 42 in the two files, suite 91 |
| 5 | 13 failed, all 13 new cases (`motion` absent) | 58 in the two files, suite 104 |
| 6 | both files: module absent | 17 passed, suite 121 |

## Flips (CLAUDE.md, Test tasks): the production line flipped per test file

Each row: flip, run the one test file read red, reverse, `git diff --exit-code` on the production file exited 0, run the file green. After the last row the suite printed 121 passed and `git status --short -- services/console-client` was empty (after the commit dd38fda).

### Task 8: `vehicleStore.ts` and `useVehicleStream.ts`

| # | Line flipped (in words) | Cases that went red | Restore | Green |
|---|-------------------------|---------------------|---------|-------|
| F1 | eviction comparison "more than the window" from `>` to `>=` | "keeps a vehicle whose newest Ingest time is exactly the window behind the newest" | exit 0 | 49 passed |
| F2 | `points.delete(key)` removed from `forget` | "evicts a vehicle whose newest Ingest time is more than the window behind..." | exit 0 | 49 |
| F3 | the finite filter on the Ingest times removed | "evicts a silent vehicle although another vehicle's Ingest time does not parse" | exit 0 | 49 |
| F4 | joined test `<=` MAX_GAP_SECONDS to `<` | 6: "joins reports exactly the allowed gap apart" plus 5 trail cases that use a 10 s gap (measures event seconds from the first report of any vehicle, leaves an older report out, and the three window cases) | exit 0 | 49 |
| F5 | speed clause of the joined test replaced by `true` | 3: the speed-break case, "breaks at a move that implies 60.05 m/s", and the broke-the-trail motion case | exit 0 | 49 |
| F6 | `MAX_SPEED_MS * elapsed` doubled | 1: "breaks at a move that implies 60.05 m/s"; the 1112 m case stayed green, as planned | exit 0 | 49 |
| F7 | `joinedToPrevious.splice` removed | "drops the join flags with the points that maxPoints trims" | exit 0 | 49 |
| F8 | `receivedAtMs` set to 0 | "records the fix of a report with the time it was received", "keeps the previous fix beside the current one" | exit 0 | 49 |
| F9 | fix's `speedMs` no longer forced null on a break | "holds a report that broke the trail where it was reported, with no heading, speed or previous fix" | exit 0 | 49 |
| F10 | previous fix no longer dropped on a break | the same case | exit 0 | 49 |
| F11 | slow test `>=` limit changed to `>` | "does not count a speed of exactly the limit as slow" | exit 0 | 49 |
| F12 | stopped duration `>=` to `>` | 2: "marks a vehicle stopped once its speed has stayed below the limit for the whole spell", "counts a speed just under the limit as slow" | exit 0 | 49 |
| F13 | `slowSinceMs.delete` on a missing speed removed | "restarts the spell after a report with no speed" | exit 0 | 49 |
| F14 | `motions.delete` removed from `forget` | "starts a vehicle's motion afresh when it reports again after it was evicted" | exit 0 | 49 |
| F15 | `slowSinceMs.delete` removed from `forget` | the same case | exit 0 | 49 |
| F16 | `store.evictSilent()` call removed from the hook | "drops a vehicle from the table when the stream's newest Ingest time is more than the window past its own" | exit 0 | 9 passed |
| F17 | `motion` in the returned stream replaced by an empty map | "returns the motion of a vehicle as soon as its message arrives, before the one-second tick" | exit 0 | 9 passed |

No case stayed green through its own flip in this task.

### Task 9: `darkBasemap.ts`, `equirectangular.ts`, `deadReckoning.ts`, `drawnVehicles.ts`

| # | Line flipped (in words) | Cases that went red | Restore | Green |
|---|-------------------------|---------------------|---------|-------|
| G1 | background-colour rule returns `BASEMAP.TEXT` | 3: "turns the background colour dark", "leaves no fill, line, background or extrusion colour light", "draws buildings grey and lighter than the ground" | exit 0 | 12 |
| G2 | text-colour rule returns the ground colour | "makes the text of every label light and its halo dark" | exit 0 | 12 |
| G3 | extrusion-colour rule returns the ground colour | "draws buildings grey and lighter than the ground" | exit 0 | 12 |
| G4 | `raster-brightness-max` line removed | "dims the natural earth raster" | exit 0 | 12 |
| G5 | the result built without the spread of the input (no `sources`) | "keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers" | exit 0 | 12 |
| G6 | the layers-array check removed from `parseBasemapStyle` | "rejects an object that has no layers array" | exit 0 | 12 |
| G7 | the colour written into the input layer's paint as well as the copy | first try: none (the case STAYED GREEN); after the rewrite below: "does not change the style it is given", 3 of 3 shuffled runs | exit 0 | 12 |
| G8 | cosine removed from the east part of `metresBetween` | "measures 0.01 degree of longitude at latitude 60 as 555.975 m" | exit 0 | 5 |
| G9 | metres per degree 111195 changed to 111000 | north and east distance cases; after the tightening below also the two `moveByMetres` cases (4 red) | exit 0 | 5 |
| G10 | clamp to MAX_EXTRAPOLATION_MS removed | "stops moving 1500 ms after the report" | exit 0 | 13 |
| G11 | clamp to 0 or more removed | "does not move backwards when the clock reads before the report" | exit 0 | 13 |
| G12 | sine and cosine of the heading swapped | 6: north, east, the 1500 ms case, the speed-limit case and two `drawnPosition` cases | exit 0 | 13 |
| G13 | ease weight `(1 - x)` squared changed to `(1 - x)` | "is a quarter of the offset away halfway through the ease" | exit 0 | 13 |
| G14 | the implausible-speed condition removed | "holds a fix above the speed limit (61) still" | exit 0 | 13 |
| G15 | the offset weight replaced by 0 in `drawnPosition` | 2: "starts from where the previous track had drawn the dot...", "is a quarter of the offset away halfway through the ease" | exit 0 | 13 |
| G16 | fallback position of a vehicle with no motion entry changed to `[0, 0]` | 2: "draws a vehicle without a motion entry where its report put it and not stopped", "keeps the order it is given" | exit 0 | 4 |
| G17 | `stopped` made always false | "draws a vehicle at its drawn position with the stopped flag of its motion" | exit 0 | 4 |

Two cases did not hold at first and were rewritten (commit dd38fda):

- G7: the cases of `darkBasemap.test.ts` shared one imported fixture object, so a mutation made by an earlier case (in shuffled order) hid it from the no-mutation case, which stayed green. `recordedStyle()` now hands each case a `structuredClone`; the case is red under the flip in 3 of 3 runs.
- G9: at 6 decimals the `moveByMetres` cases stayed green when 111195 became 111000 (the move is 1.7e-7 degree off). They now assert 8 decimals and are red under the flip.

## What the plan did about the style fetch (D-04, D-06)

The page now fetches `map_style_url` itself, with `fetch(styleUrl)` and default options, darkens it and gives MapLibre the object. `SecurityHeadersFilter.java` lines 33 to 35 (read in this run): `img-src 'self' data: blob:` plus the extra origins, `font-src 'self'` plus the extras, `connect-src 'self'` plus the extras; line 37 `worker-src 'self' blob:`. The extra origin is `https://tiles.openfreemap.org` (`PLATFORM_CSP_EXTRA_ORIGINS`), which is the origin of `map_style_url`, so the page's fetch is covered by the same `connect-src` entry that covered MapLibre's own fetch of that URL. One style request per page load, no new origin, no change under `services/console-server`, `contracts/`, `deploy/` or `tests/browser` (`git diff --quiet 1475804 -- ...` exits 0). The `@live` request-origin case and the policy-violation case passed against the rebuilt console (below).

## How silent is measured, and the dead-stream consequence

`evictSilent()` removes a vehicle whose newest report's Ingest time is more than `TRAIL.SECONDS` (120 s) behind the newest Ingest time of any vehicle in the store, and the hook calls it before each published snapshot. Ingest time is the platform's clock (the glossary's Vehicle age); the comparison is against the stream's own newest Ingest time, not the browser's clock. So a dead stream, whose newest Ingest time stops advancing, evicts nothing and keeps showing its last picture; saying the feed is dead is SERVE-07 in Phase 2. A vehicle whose Ingest time does not parse is kept. This is a storage bound, not SERVE-08's 30 s display rule. The per-tick copying in `trails()` was left as it was; no memory or time figure was measured and none is claimed.

## Where the stopped state lives, and why

In `VehicleStore`, as `slowSinceMs` (vehicle key to the Event time of the first report of the current slow spell), beside the other per-vehicle maps, because only the store sees every report in order; `forget()` clears it with the vehicle (flips F14 and F15 show that without it an evicted vehicle that reports again would slide from its old fix or inherit its old spell). A vehicle that goes silent while slow is never marked later. The table got no new column.

## The motion: what was chosen and not

Chosen: the store keeps `VehicleMotion` (current fix, previous fix, stopped) per vehicle, stamped with the browser's clock at arrival; the hook returns the store's live map beside the one-second snapshot (`LiveStream`); `VehicleMap.tsx` runs one animation-frame loop, capped by `FRAME_MS`, that calls `overlay.setProps({ layers })` with the dots from `drawnVehicles(live.vehicles, live.motion, now)`. The dots are drawn for exactly the vehicles of the snapshot (D-05): a vehicle's first report appears with the next one-second tick, a listed vehicle's later fixes do not wait for it. Not taken: deck.gl `transitions` (the dot would trail its true position by the duration, the lag the user ruled out), a snapshot per message or every 100 ms (about 390 table re-renders a second), a store subscription. No test renders this wiring: jsdom has no WebGL and MapLibre does not load in it, and a test that rendered a stub of the map would test the stub. The wiring is type-checked by the build and was run once in a real browser (task 11).

## Fixture and licence

`libertyStyle.fixture.json` is a recording of `https://tiles.openfreemap.org/styles/liberty` taken on 2026-11-28: 200, 43,318 bytes, 111 layers (the count at planning time held). 111 is the recording's count, not a value from any spec. The licence of the style file was not read.

## Task 10: documentation

- ADR 0011 and ADR 0010 each got one dated bullet (UAT tests 1 and 8, decisions A and B). `markdownlint-cli2` errors before and after: ADR 0010 16 to 17, ADR 0011 15 to 16 (each new bullet is one long line, the kind of error the file already carries; the repository does not lint them).
- `01-UI-SPEC.md`: the blue data mark and its 6.90:1 figure (which was against white, not the map) are replaced by the three marks, the broken trails, the frame loop, the 120 s storage bound and an open row for the second look; the basemap-failure row now says only a style that cannot be fetched has a message.
- `CONSTITUTION.md` Section 2: 63 to 121 cases; whole suite 4.4 s to 9.3 s, one file 2.7 s to 2.5 s, each the second of two warm runs on 2026-11-28 (`/usr/bin/time` wall, including the pnpm start; the host had 94 to 464 MB free and was swapping, so the suite figure is a loaded-host figure). `markdownlint-cli2` on it: 0 issues. The Playwright figure (9 cases) is as plan 01-18 measured it; this run's 3.0 min agrees.
- `rushmore update` was not run: the plan changes no lint rule, test setup, CI step or deploy config.
- The user's commit 2cf2874 (after plan_head_after) adds dropping the Constitution's test-timing table to a follow-up todo; the figures above go with that table if it is dropped.

## Browser run (task 11)

- Precondition: readiness 200, 2028 MB available, no other Playwright, Gradle or Docker build (two `playwright-mcp` servers of the session were running; they are not a test run).
- `docker build -f services/console-client/Dockerfile -t console-client:dev .` exit 0, 85 s. `k3d image import console-client:dev -c hsl` exit 0. `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server` exit 0, `rollout status` exit 0. Readiness 200 again; the new pod's log (235 lines) holds 0 lines at level ERROR.
- `pnpm --dir tests/browser exec playwright test`: 9 passed (3.0 min, no retry used): attribution visible in full; map canvas and table appear; vehicles move; the page contacts only console-server and the map origin; response headers hold; first Tab reaches the skip link; opens tilted at the `building-3d` zoom; trips layer compiled; trails run without a console error, page error or policy violation.
- One screenshot (`map-after-30s.png`) was read for a blank map or an error page: a dark basemap is drawn with grey 3D buildings, dots, orange trails near the station and the OpenFreeMap attribution at the corner. The two sprite-pattern layers (`landcover_wetland`, `road_area_pattern`) read as bright white hatching on the dark ground, which the plan left unrestyled on purpose. This is software WebGL (SwiftShader) in headless Chromium, one frame; it is not a judgement of the look, and the smoothness of the motion cannot be read from a screenshot.

## Fast gate (task 12)

`fish scripts/checks/gate.fish --fast`, run once on the committed tree at 6d7f5dc in the background: wall 983 s, exit 0, 17 PASS and 0 FAIL: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config. About 9 of the 983 s were `gitleaks dir .` reading the two ignored 2.6 and 3.3 GB files under `data/`. The gate lints no TypeScript, fish or markdown; a PASS says these commits introduced no secret and broke no static rule, not that the console works. `--full` was not run.

## Deviations from Plan

### Auto-fixed issues

**1. [Rule 1 - Bug] Five existing trail cases had inputs that decision A now breaks**
- **Found during:** Task 4
- **Issue:** after the break rule, "leaves an older report out of the trail", "replaces the last point when a report has the same event time" (0.1 degree jumps) and the three window cases (60 s gaps) received no trail.
- **Fix:** inputs moved inside the new limits (nearby longitudes; the window cases use `trailSeconds` of 15 and 10 with reports at most 10 s apart); each keeps its expectation's shape. Note that the three window cases now pin the window at 10 and 15 s through the option, not at the shipped 120; the shipped 120 is pinned by the eviction cases.
- **Files:** `vehicleStore.test.ts`. **Commit:** 3275288.

**2. [Rule 1 - Bug] Two test cases stayed green under their own flip**
- **Found during:** Task 9 (G7, G9). **Fix and commit:** see above, dd38fda. The plan's own rule (a case that stays green is rewritten) required a commit in a task that planned none.

**3. [Rule 2 - CLAUDE.md-driven] X-04 added to the preferences while the plan ran**
- **Found during:** between tasks 9 and 10 (the user's commit 2eb99f2).
- **Issue:** the three statuses of the style load were string literals at four use sites.
- **Fix:** `STYLE_STATUS` in `useBasemapStyle.ts`, members used in `VehicleMap.tsx`. No behaviour change. **Commit:** c25bcbb. Other literals this plan wrote are library values (`layer.type === "raster"`) or a lone value.

**4. [Rule 3 - structure] `VehicleMap` split into `VehicleMap` and `DarkMap`**
- **Found during:** Task 2. `VehicleMap` must call `useBasemapStyle` and return early while loading or failed; the map component with its hooks needed its own function. `App.tsx` is unchanged. **Commit:** c6d9848.

**5. [Precondition wording] `git status --short` listed `.planning/STATE.md` as well as the two user files**, modified by the orchestrator before this run; it was not staged until the final metadata commit.

**Total deviations:** 5 (2 bug, 1 CLAUDE.md-driven, 1 structural, 1 wording). **Impact:** none on the plan's goal.

## Warnings for phase verification

Not run by this plan (the plan says verify-phase runs them): `/review-tests` over the 5 test files added or changed here (`darkBasemap`, `equirectangular`, `deadReckoning`, `drawnVehicles` and the new cases in `vehicleStore` and `useVehicleStream`), and `/rushmore review` over the diff. Known candidates for them: the new store cases use a local `stoppedAfter` helper in two cases, and several eviction and motion cases apply four to five messages in the arrange step.

## Known Stubs

None. No placeholder text, hard-coded empty value or unwired data source was added.

## Threat Flags

None beyond the plan's register: the one new network call is the style fetch (T-01-53, T-01-54), covered by the unchanged policy. Eviction (T-01-55) and the speed bound (T-01-56) are pinned by cases and flips F1 to F3 and G14.

## Left alone

`.planning/config.json` and `.planning/state.json` were never staged. `.planning/STATE.md` was modified by the orchestrator before this run and is committed with the metadata commit. `01-UAT.md` was not edited; no UAT item is claimed to pass.

## What the user's second look answers (UAT items 1 and 8)

Open after a rebuild (`docker build -f services/console-client/Dockerfile -t console-client:dev .`, the import and the restart of task 11, or a fresh `fish scripts/cluster/up_cluster.fish`) and a hard reload, in a normal browser with a real GPU:

1. Is the basemap dark with grey 3D buildings, orange trails and light dots, like the trips example?
2. Do the dots flow without jumping once a second, and does a dot ease, not snap, onto the next report?
3. Does a dot that has stopped turn grey with a ring after about 10 s, and turn light again when it moves?
4. Does a trail stop and restart at a gap or a glitch instead of drawing a straight line across buildings, and does the dot sit too far ahead of its trail's head?
5. Does a vehicle that stops reporting disappear from the map and the table after about 2 minutes?
6. Is the attribution box (MapLibre's light box) readable on the dark map, and how do the two sprite-pattern layers (white hatching in the one screenshot) read?
7. Does the page stay smooth with 300 to 650 vehicles (the frame rate on a real GPU is still unmeasured, ADR 0010's unwind trigger)?

Knobs to tune after the look, each a literal in `services/console-client/src/constants.ts`: the `BASEMAP` palette, `TRAIL.COLOUR`, `TRAIL.WIDTH_PIXELS` and `TRAIL.OPACITY`, `VEHICLE.COLOUR`, the `STOPPED` look (`COLOUR`, `RING_COLOUR`, `RING_WIDTH_PIXELS`) and its thresholds (`BELOW_SPEED_MS`, `FOR_SECONDS`), `MOTION.MAX_EXTRAPOLATION_MS` and `MOTION.EASE_MS`, `FRAME_MS`, `TRAIL.MAX_GAP_SECONDS` and `TRAIL.MAX_SPEED_MS`. The bound, the ease and the two trail thresholds are guesses from one sample each. A result of "not smooth enough" or "reads badly" returns to these first, then to a new plan.

## Not verified

The look, the smoothness, the ring, a restarted trail, the pattern layers, the attribution contrast on the dark map, the frame rate on a real GPU, the report cadence of one vehicle at the browser and the licence of the style file. Not run: the Java and Python suites, `gate.fish --full`, `rushmore update`, `/review-tests`, `/rushmore review`.

## Self-Check: PASSED

All ten created files exist; all ten commits above are ancestors of HEAD; the suite prints 121 passed; the guard `git diff --quiet 1475804 -- services/console-server contracts deploy tests/browser services/console-client/package.json services/console-client/pnpm-lock.yaml services/console-client/pnpm-workspace.yaml` exits 0; no suppression comment or `any` was added.
