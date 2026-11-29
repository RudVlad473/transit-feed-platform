---
phase: 261129-vc8
plan: 01
subsystem: console-client
tags: [deck.gl, MVTLayer, loaders.gl, web-worker, tile-cache, playwright]
status: complete
requires: []
provides:
  - building tiles parsed in a bundled same-origin worker
  - building tile cache capped at 200 tiles
affects: [services/console-client, tests/browser]
key-files:
  modified:
    - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
    - services/console-client/src/pages/live-vehicles/config/map.ts
    - tests/browser/cluster-smoke.spec.ts
    - docs/adr/tech/0010-console-frontend-and-map-stack.md
    - .planning/phases/01-thin-path/01-UI-SPEC.md
    - .planning/phases/01-thin-path/01-VERIFICATION.md
decisions:
  - "The MVT worker script shipped in @loaders.gl/mvt 4.5.5 is bundled by Vite and passed as mvt.workerUrl; no server, CSP, manifest or lockfile change."
  - "maxCacheSize 200 added because the refetch case was red against the default cache (1 tile URL requested again, one run)."
metrics:
  duration: not recorded (start time was not captured)
  completed: 2026-11-29
actuals:
  tokens: 5800
  tasks: 3
  commits: 3
plan_head_before: 7df69a6164f1b2f644818347b9872ef955431164
plan_head_after: 2f41fcc7715e7e7e5763564b414a65f140f72261
---

# Phase 261129-vc8 Plan 01: Reduce map lag when zooming across level 14 Summary

The building tiles are now parsed in loaders.gl's MVT worker script, bundled by Vite and served from the page's own origin, and the tile cache holds up to 200 tiles; nothing here measures a frame time, and the lag is not shown to be fixed.

`actuals.tokens` is chars/4 over `git diff 7df69a6 HEAD` (23,165 characters, which includes the docs commit).

## 1. What was done

| Commit | Subject |
|--------|---------|
| e43baf3 | perf(console-client): parse the building tiles in a bundled worker |
| 42e5469 | perf(console-client): keep up to 200 building tiles cached |
| 2f41fcc | docs(console-client): record that the building tiles are parsed in a worker |

`git log --oneline 7df69a6..HEAD` lists only these three. `.planning/config.json` and `.planning/state.json` were not touched, staged or committed.

## 2. Findings from reading (task 1)

Each item was read in the installed code under `services/console-client/node_modules`.

- **Tiles start at viewport zoom 12.5, not 14.** `@deck.gl/geo-layers` `dist/tileset-2d/utils.js` lines 205-218: tile zoom is `round(viewport.zoom + log2(512 / tileSize) + zoomOffset)`, returns no tile when below `minZoom`, clamped to `maxZoom`. With tileSize 512, zoomOffset 1 and minZoom 14 the layer selects tiles from zoom 12.5. This agrees with the plan and with `config/map.ts`.
- **Tile counts, reproduced with `_Tileset2D` and `WebMercatorViewport`** (one-off command, not committed; centre 24.9384 / 60.1699, bearing 0). Zoom 12.4 selects 0 in every row.

  | Pitch | Viewport | 12.5 | 13 | 14 | 15 |
  |-------|----------|------|----|----|----|
  | 45 | 1280x720 | 64 | 36 | 17 | 6 |
  | 45 | 1920x1080 | 133 | 81 | 22 | 8 |
  | 45 | 2560x1440 | 246 | 125 | 36 | 17 |
  | 60 | 1280x720 | 162 | 90 | 23 | 10 |
  | 60 | 1920x1080 | 328 | 176 | 52 | 22 |
  | 60 | 2560x1440 | 566 | 280 | 90 | 23 |

  The planner's values (64, 36, 17, 6; 133, 81, 22, 8; 328, 176, 52, 22) all reproduced. Going from zoom 14 out to 12.5 raises the selection from 22 to 133 tiles at 1920x1080 (17 to 64 at 1280x720). This task did not reduce that cost.
- **Worker mechanism.** `@loaders.gl/mvt/dist/mvt-worker.js` is a classic, self-contained script (97,628 bytes; it starts `"use strict";(function(){`). `mvt-loader.js` line 18 sets `worker: true`. `@deck.gl/geo-layers` `dist/mvt-layer/mvt-layer.js` lines 109-128 spread `loadOptions.mvt` into the load options, so `mvt.workerUrl` reaches loaders.gl. `@loaders.gl/worker-utils` `get-worker-url.js` takes `options[worker.id].workerUrl`, otherwise builds `https://unpkg.com/@loaders.gl/<module>@<version>/dist/<id>-worker.js`; it does not read `core.CDN`, so `CDN: null` is not a lever. `get-loadable-worker-url.js` passes a URL that does not start with `http` straight to the Worker constructor. **Caveat:** `ls -d ... | head -1` picked the worker-utils 4.4.5 copy under `.pnpm`; the 4.5.5 copy that mvt 4.5.5 resolves was not read. The behaviour that matters was observed instead: with `workerUrl` set, a worker at `/assets/mvt-worker-CCaCDmLS.js` started (section 3).
- **The shipped worker, grepped:** `importScripts` 0, `eval(` 0, `new Function` 0, `fetch(` 0 occurrences.
- **Cache rule.** `tileset-2d.js` line 47 (`maxCacheSize: null` default), `_resizeCache` lines 430-455 (cap is `maxCacheSize ?? 5 * selected tiles`), `update()` lines 182-196 (runs `_resizeCache` when `_dirty`), `_dirty` set when a tile is created. So eviction needs a new tile while the selection is small.
- **Trails and accessors on zoom.** `@deck.gl/core` `dist/lifecycle/prop-types.js` lines 31-40: for an accessor prop, `equal` returns true whenever the new value is a function, so the inline `getPath` and `getTimestamps` arrows rebuilt every animation frame do not make deck.gl re-upload attributes. `live.trails` changes identity once per store tick (`use-vehicle-stream.ts` `setInterval(..., TICK_MS)` publishes only when messages are pending), about once a second, so a zoom itself changes only the view uniforms; the 1 Hz snapshot re-tessellation is a separate cost this task did not touch.

Not in scope and unchanged: raising `MIN_ZOOM`, lowering the tile load at zoom 12.5, the 1 Hz trail re-tessellation, `services/console-server`.

## 3. What was run and read

Gates, as printed (exit codes read from the commands):

| Gate | Result |
|------|--------|
| `tsc --noEmit` (task 1 and task 2 trees) | exit 0 |
| `run lint` | exit 0 |
| `run format:check` | exit 0 |
| `steiger ./src --fail-on-warnings` | exit 0 |
| `run test` (task 2 tree) | `Test Files 10 passed (10)`, `Tests 116 passed (116)` |
| `run build` | exit 0; `dist/assets` holds exactly one `mvt-worker-CCaCDmLS.js`, classic script |
| `pnpm --dir tests/browser run lint` | exit 0 (after each spec edit and in task 3) |
| `rg -c 'workerUrl: buildingTileWorkerUrl'` | 1 |
| `rg -c 'worker: false'` | no output (0) |
| `rg -c 'maxCacheSize: BUILDINGS.MAX_CACHED_TILES'` / `MAX_CACHED_TILES` in map.ts | 1 / 1 |
| `rg -c maxCacheByteSize src` | no output (0) |
| invariant `git diff --quiet 7df69a6 -- package.json pnpm-lock.yaml pnpm-workspace.yaml services/console-server` (and ADR 0011) | exit 0 |
| `fish scripts/cluster/check_console_assets.fish` (precondition, task 2, task 3) | exit 0; final: `match: the cluster serves index-BeNXU6Dl.css index-KPR1Ql_v.js` |
| `fish scripts/checks/gate.fish --fast` | `gate: fast passed`, exit 0, 3 m 11 s; PASS lines: ruff, mypy, tsc, steiger, eslint, prettier, eslint-browser, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config |

The Constitution says `gate.fish --fast` takes about 13 minutes; it took 3 m 11 s here. CONSTITUTION.md was not edited. As the Constitution says, `--fast` holds no test suite, so its pass says nothing about the console code under test.

Redeploy procedure R was run three times (flipped build, restored task 1 build, task 2 build). Each time `k3d image import` and the rollout succeeded, and the served `index-*.js` name was compared with `dist/index.html`: flipped `index-DKQ_Dfw-.js`, task 1 `index-B7Bk5Dle.js`, task 2 `index-KPR1Ql_v.js`, equal each time. (On the third rollout the first `curl` came back empty because the pod was not answering yet; it matched on retry.)

Live cases:

| Run | Result |
|-----|--------|
| Worker case against the unchanged image (HEAD 7df69a6) | red, 35.5 s: `a worker from the page's own origin at /assets/mvt-worker-*.js; workers seen: http://127.0.0.1:18473/assets/maplibre-gl-worker-B3hwrOjv.js` (`expect(received).not.toEqual(expected)`, `Expected: not []`); the other three assertions held |
| Worker case under the unpkg flip | red, 33.2 s, three assertions: no same-origin mvt worker (workers seen: the MapLibre worker and three `blob:` workers); page errors `Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'https://unpkg.com/@loaders.gl/mvt@4.5.5/dist/mvt-worker.js' failed to load.` (3 of them); console messages (26 lines, page and worker: `NetworkError: Failed to execute 'importScripts'...`, `Failed to load worker mvt (#1 of 3)`...). The `securitypolicyviolation` assertion passed (empty): this run saw page errors and console messages, not a document violation event, as in plan 01-23 |
| Four cases on the restored task 1 build (`bundled worker`, `deck.gl draws the buildings from the tile origin`, `the page contacts only console-server and the map origin`, `the trails run without a console error`) | 4 passed (2.1 m) |
| Refetch case, first run, 400 px x 8 drags | red, but not the intended red: `no new tile URL was requested in 8 drags of 400 px` (the helper threw before the assertion). Not counted as evidence |
| Refetch case, 1000 px x 24 drags, against the task 1 image (no `maxCacheSize`) | red, 4.2 m, at the intended assertion: `1 tile URLs requested again after their response`, received `https://tiles.openfreemap.org/planet/20261122_124456_pt/14/9328/4740.pbf` |
| Refetch, worker and buildings cases on the task 2 image | 3 passed (4.7 m) |
| Whole live spec on the final image | 12 passed (8.1 m), `--retries=0`; includes both new cases |

## 4. Line flipped per test file

`tests/browser/cluster-smoke.spec.ts` holds both new cases.

- Worker case: the value of `workerUrl` in `BUILDING_LOAD_OPTIONS` replaced by the literal `https://unpkg.com/@loaders.gl/mvt@4.5.5/dist/mvt-worker.js` (the address loaders.gl builds without the option). Red, three assertions as listed above. Also red against the unchanged image (no bundled worker). Restored with `Edit`; `rg -c` reads 1.
- Refetch case: the line `maxCacheSize: BUILDINGS.MAX_CACHED_TILES` absent (the task 1 image, which differs from the task 2 image by exactly that line plus the constant). Red with 1 refetched URL; green with the line. The worker case does not depend on this line. Each direction was run once; a repeat for flakiness was not run.

## 5. Not verified

- No frame time and no GPU: the browser is headless Chromium with software WebGL (SwiftShader). Neither change is shown to make the map faster.
- The share of a tile's cost that is parsing, against polygon tessellation and attribute building on the main thread: not measured. The worker takes only the parse.
- That unpkg.com is refused by the Content-Security-Policy: inferred (the page's header holds `script-src 'self'` and `worker-src 'self' blob:`); the CSP report itself was not observed, as in 01-23. The flipped run shows the `importScripts` failure, not its cause.
- Memory of 200 cached tiles in a real browser: not measured. Only the typed arrays were summed, on 36 tiles of the opening view (1280x720, pitch 45, zoom 13): 137 KB input and 111 KB decoded on average (348 KB at most), so 22 MB on average and 70 MB at most for 200 tiles, under the plan's 200 MB stop. GPU buffers and polygon indices were not counted. The 200 is not enough at pitch 60 (328 tiles at 1920x1080 and zoom 12.5) or at 2560x1440 (246 at pitch 45).
- The refetch evidence is thin: one URL, one run per direction. The case also takes about 3.7 to 3.8 minutes, which is slow for a spec.
- The `index-*.css` name changed between the HEAD build (`BiYfT_mA`) and later builds (`BeNXU6Dl`) with no CSS source edit; I did not investigate (a guess: Tailwind scanning the new comment text for class names).
- `/review-tests` at Full depth and `/rushmore review` belong to phase verification and were not run by this quick task: SKIPPED. The test file this task added or changed is `tests/browser/cluster-smoke.spec.ts`.
- `rushmore update` was not run: no tool, hook, workflow or gate changed. `docs/adr/tech/0011-basemap-tiles-openfreemap.md` was not edited: its statements (policy unchanged, no new origin) remain true.

## 6. How to judge it with `?metrics`

Open the deployed console at `http://127.0.0.1:18473/?metrics`. A line appears at the top left of the page and in the browser console. It is deck.gl's `_onMetrics` callback (`@deck.gl/core` `lib/deck.js` lines 1266-1275 and 1320-1340): it fires every 60th rendered frame, so about once a second at 60 fps and less often at lower rates, and the stats reset after each report. Zoom out below 12.5 and back in past 14, and read the line during the walk.

| Field | What it measures (from `deck.js` and `attribute-manager.js`) |
|-------|--------------------------------------------------------------|
| `fps` | the rate of deck.gl's render-frame callback, the `frameRate` stat's Hz |
| `cpu ... ms/frame` | luma.gl's average CPU time of the animation loop's frame since the last report |
| `gpu ... /frame` | luma.gl's average GPU time per frame; `n/a` when no timer query resolved (the page asks for `debugGPUTime`); software WebGL may give none |
| `attributes N in X ms` | how many attribute updates ran in the last interval, and the total time in `AttributeManager.update` |

The tile parse now runs in a worker, outside deck.gl's frame, so none of these fields show it. What stays on the main thread and can show up is the attribute update (polygon tessellation of new tiles lands in `attributes ... in ... ms`) and anything else the frame does, through `cpu ms/frame` and `fps`. The direct main-thread signal is the browser's Performance panel long tasks (not part of the repository).

The before reading is a recipe, not a number: on a scratch branch revert commits 42e5469 and e43baf3, rebuild and redeploy with procedure R (client image only), read the same line over the same zoom walk, then restore. No before or after reading was taken here.

## 7. Conclusion

Nothing here shows the lag is fixed. What changed is where the tile parse runs and how many tiles are kept; what remains unmeasured is listed in section 5.

## Deviations from Plan

1. **[Rule 1 - test helper] The first refetch run was a helper failure, not a red.** `panUntilNewTile` found no never-requested tile URL in 8 drags of 400 px (the wide view at zoom 12.5 had already requested every tile near the centre). Changed to 24 drags of 1000 px, and the case timeout raised to `FIRST_LOAD_TIMEOUT_MS + 840_000`. Commit 42e5469.
2. **[Rule 3 - refactor] `wheelUntilZoom`'s two-animation-frame wait moved to a helper** (`afterTwoAnimationFrames`) so the pan helper shares it. Commit 42e5469.
3. Task 1's `1.5 * 133 = 200` constant needed no recomputation: the measured count was 133 at 1920x1080, pitch 45, zoom 12.5.

## Known Stubs

None.

## Threat Flags

None. No new endpoint, auth path or file access. T-261129-vc8-01 to -04 and -SC mitigations as planned: same-origin worker (asserted by the new case), no `eval`, `Function`, `importScripts` or `fetch` in the shipped worker, 22 to 70 MB typed-array product under 200 MB, no package or lockfile change.

## Self-Check: PASSED

- Files: `vehicle-map.tsx`, `map.ts`, `cluster-smoke.spec.ts`, the ADR, the UI-SPEC and the VERIFICATION record exist and are modified as described.
- Commits e43baf3, 42e5469 and 2f41fcc are on `main` (`git log --oneline 7df69a6..HEAD`); `git rev-list --count` from the ledger base gives 3.
