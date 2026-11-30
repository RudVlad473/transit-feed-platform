# Lessons Learned

A lesson is a mistake made and fixed, a tool behaviour that surprised, or a workaround found where a tool existed, written so the next session does not repeat it. It is recorded here when it is true of this repository, and in the artifact a reader would open anyway (an ADR, `docs/stack/CONVENTIONS.md`, `CONSTITUTION.md`) when it belongs there. A lesson that only restates a fix already recorded in an ADR is not added.

## Protocol

1. After a failure, whether caught by a check, by review or by the user, ask whether a pattern can be named. If it can, add an entry below the same day.
2. One entry per lesson: a dated heading, then what happened, what would have caught it, and where the fix lives (a file path or a commit).
3. An entry that a check can hold becomes a check, and the entry points at it. A rule that only a reviewer can hold goes to `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
4. A claim about how a tool behaves carries the version and the date it was observed.
5. Before shipping a phase, read the entries added since the last phase and remove any that a check now holds.

## Entries

### 2026-11-27: the console rendered a blank page under its own Content-Security-Policy, and every unit test was green

What happened: the first Playwright run of plan 01-17 (Chromium 159, `@playwright/test` 1.65.1) showed an empty page. Three defects stacked, found one after another. Ajv compiled the schema with `new Function`, and `script-src 'self'` forbids that, so React never mounted. With that gone, the basemap stayed blank: MapLibre 6 derives its worker URL as `maplibre-gl-worker.mjs` beside its own chunk, which Vite never saw, so the build shipped no worker and the URL answered 404; and `worker-src blob:` would have refused it anyway. Vitest runs in jsdom, which enforces no Content-Security-Policy and has no workers, so 33 unit tests and the Java header test passed throughout.

What would have caught it: a real browser against the real response headers. `tests/browser/cluster-smoke.spec.ts` now does (page renders, a vector tile `<z>/<x>/<y>.pbf` arrives, headers hold), but it needs the cluster and the live feed, so it runs by hand and not in `gate.fish`. A change to the console's dependencies or to `SecurityHeadersFilter` is therefore checked only if someone runs it.

Where the fix lives: `faea83c` (no client-side Ajv), `61a413e` (`worker-src 'self' blob:`, pinned by `SecurityHeadersFilterTest`, which failed before the change and passes after), `7750ecc` (`setWorkerUrl` with the worker Vite builds). Run `pnpm --dir tests/browser exec playwright test` after any change to `services/console-client` dependencies or to the Content-Security-Policy.

### 2026-11-27: `playwright install --with-deps` cannot use the passwordless apt grant

What happened: it printed `sudo: A terminal is required to authenticate` and exited 1, although `sudo -n apt-get` is passwordless on this host. Playwright 1.65.1 runs its package install through `sudo sh -c`, and the grant covers `apt` and `apt-get` only.

What would have caught it: running the two halves apart. `playwright install chromium` downloads the browser with no sudo, `playwright install-deps --dry-run chromium` names the missing packages (here `xvfb` and `xserver-common`), and `sudo -n apt-get install -y <packages>` installs them.

Where the fix lives: this entry; `tests/browser` has no setup script, since a developer's host differs.

### 2026-11-27: the pre-commit hook was not active in the checkout where phase 1 was built

What happened: `git config core.hooksPath` printed nothing on 2026-11-27, so no commit of plan 01-17 ran `gate.fish --fast`; the hook activates only after `git config core.hooksPath .githooks`, once per clone. The gate was run by hand before the plan closed.

What would have caught it: a check that fails when the setting is unset, for instance in the preflight of `scripts/cluster/up_cluster.fish` or in the first line of `gate.fish`. None exists; the activation is written in `.githooks/pre-commit` and in Constitution Section 5.

Where the fix lives: not fixed. Whether to enforce it, or to set it in this checkout, is the user's decision.

### 2026-11-30: console performance was judged on a software-rendered browser, so jerky motion and zoom lag went unseen

What happened: sessions of 2026-11-28 and 2026-11-29 called smoothness and zoom "unverified" but still closed the work, and no frame time was ever measured. The browser they drove (headless Chromium, Chrome for Testing 159.0.8154.6 from Playwright's `chromium-1255`, and the `chrome-devtools-local` MCP in `~/.claude.json`) renders WebGL in SwiftShader, which is software: its frame times say nothing about a GPU page, and a correct picture on screen does not show which backend drew it. The user then reported jerky vehicle motion and zoom lag on the real page.

What would have caught it: reading `UNMASKED_RENDERER_WEBGL` before any timing. `SwiftShader` or `llvmpipe` means the number is void; `NVIDIA` is the GPU. On this WSL2 host Chromium reaches the GPU only when Mesa's d3d12 driver is forced (`GALLIUM_DRIVER=d3d12`, `LD_LIBRARY_PATH=/usr/lib/wsl/lib`) with `--use-gl=angle --use-angle=gl --enable-gpu`; headless then works too (2026-11-30, GTX 1660 Ti, `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce GTX 1660 Ti), OpenGL ES 3.1)`). Headless understates the lag against headed (opening view: 23 of 279 frames over 33 ms against 79 of 157), so compare headed with headed.

Where the fix lives: `tests/browser/perf/frame-baseline.mjs` (refuses to measure unless the renderer names NVIDIA) and `tests/browser/perf/trace-zoom.mjs`, commits `0d94a38` and `6c0ad9b`; the procedure and its variants are in Constitution Section 2, "Frame-time measurement". The `chrome-devtools-local` MCP still passes the SwiftShader flags and is not changed.

### 2026-11-30: a React state update on every animation frame held the map at 30 frames a second

What happened: the opening view ran at a 33.3 ms median frame (about 30 fps, 79 of 157 frames over 33 ms headed) although deck.gl's own `?metrics` readout showed only 2 to 3 ms of CPU and 5 to 7 ms of GPU per frame. The trail playhead was React state set by `setTime` in a `requestAnimationFrame` loop, so the whole map component re-rendered 60 times a second, and with it `react-map-gl` and MapLibre's symbol placement.

How it was found, in order (each step is a command in Constitution Section 2): a blank page with only `requestAnimationFrame` holds 16.7 ms on this host, so the browser was not the cause; `STYLE_EXPERIMENT=bare-map` (the style cut to its background layer, deck.gl's trails and buildings untouched) gave 4 of 349 frames over 33 ms, so deck.gl was not the cause; `drop-symbol` gave 4 of 343 and `drop-line` and `drop-fill` changed nothing, which put the cost in MapLibre's symbol layers; dropping the places or the roads and water alone did not help, which meant the cost was the presence of any text symbols and not one layer, that is, work done per render, not per layer; that pointed at how often the map was rendered, and the per-frame `setState` was the cause. Tried and no effect: MapLibre's `fadeDuration: 0`.

What would have caught it: a frame-time number on the real GPU before the playhead was moved into React state (plan 01-24), and a rule of thumb: when deck.gl's per-frame CPU and GPU are small and frames are still long, look for who re-renders the map, not at deck.gl.

Where the fix lives: `4477c31`. DeckGL is built once per style (`useMemo`), starts with no layers, and the frame loop hands it layers through `deck.setProps` from refs for the snapshot and the trail length. Over 6 s of the opening view, headed: about 70 frames over 33 ms before; 0, 13 and 6 in three runs after. No unit test holds it, since no unit layer reproduces a render-rate defect; the guard is the frame-time script.

### 2026-11-30: two frame-time runs disagreed because something else was running

What happened: one configuration gave 56 and then 10 frames over 33 ms in 6 s, and a zoom run beside a running ESLint gave 837 frames in one run and 252 in the next. A lint, a Docker build or a gate scan on a 4-core host with about 3 GB free changes the numbers more than most changes under test.

What would have caught it: running each configuration at least twice, keeping both numbers, and starting nothing else while a measurement runs. A result from a run that overlapped other work is discarded, not averaged.

Where the fix lives: Constitution Section 2, "Frame-time measurement" (the bullet "Run each variant at least twice").

### 2026-11-30: zoom lag is spread across the whole basemap style, with no single expensive layer (open)

What happened: a six-notch zoom out and six back in, headed on the GTX 1660 Ti, left 122 and 136 of about 200 frames over 33 ms (p95 117 to 133 ms) on the full OpenFreeMap dark style (47 layers: 1 background, 9 fill, 22 line, 15 symbol), against 0 and 6 of about 570 frames with only the background layer and deck.gl's trails and buildings running. Layers removed from the style in flight (`STYLE_EXPERIMENT`, two runs each, nothing else running; frames over 33 ms): the 22 line layers 87 and 101; the 9 fill layers 66 and 59; symbols and lines 41 and 51; symbols, lines and fills 0 and 6; the style's flat `building` fill alone 114 and 106; the `building`, `landuse_residential`, `landcover_wood` and `landuse_park` fills 62 and 78. Each group takes off part of the cost, so it is the number of layers drawn per tile per frame while the view changes, not one layer.

What the Chromium trace showed (`trace-zoom.mjs`, 14 s zoom window): the page's WebGL work on the GPU thread was 4.0 s headed and 4.0 s headless with single tasks up to 99.7 and 56.4 ms, the tile-parsing worker 3.4 and 2.5 s in tasks up to 95 and 114 ms, and main-thread function calls 3.1 and 3.0 s. The trace does not say which layers the long GPU tasks belong to.

Tried and no effect on the opening view: MapLibre's `fadeDuration: 0`. Not tried: a custom, shorter style; fewer simultaneous tiles; a lower pixel ratio during a zoom; MapLibre's own render events per layer. This is a host measurement: the WSL path is Mesa OpenGL over Direct3D 12, the user's Windows browser draws through ANGLE on Direct3D directly, so the layer costs here may weigh differently there.

Correction, same day, from the user: that zoom cycle went out and back to the opening view and never went in past it, so it never drew the 3D buildings (six wheel notches of 240 are about five zoom levels, so it spent its time far out). The layer numbers above describe the zoomed-out case only. The deep cycle (`DEEP_ONLY=1`, and `DEEP=1` for the trace) zooms in four notches to about zoom 16.5, where the buildings stand out (a screenshot at the deepest point, `SHOT_DIR`, shows them), then out six and in two. Headed, two runs each: the full style 66 and 69 frames over 33 ms of about 500, 5 and 6 frames over 100 ms, a longest frame of 534 and 650 ms; a bare map (background layer only, deck.gl's buildings still drawn) 11 and 9 frames over 33 ms, 2 and 2 over 100 ms, and still one stall of 434 and 450 ms. So there are two costs: the basemap layers, as above, and a single long stall on the way in.

What the stall is (`DEEP=1 node tests/browser/perf/trace-zoom.mjs`, with V8's sampling profile): one `_animationFrame` call of 547 to 722 ms on the main thread, of which about 310 ms is `getProgramParameter`, the synchronous wait for a WebGL shader program to finish linking, about 145 to 160 ms more is the GPU command buffer being waited on (`GetProgramiv`, `WaitForGetOffset`), and `getActiveUniform`, `getUniformBlockIndex` and `bindBuffer` add under 50 ms. It happens once in the cycle, which fits a program compiled the first time a layer or view needs it, but that is not proven: a second deep cycle in the same session was not traced. On this host the GLSL goes through ANGLE and Mesa's d3d12 driver, which may compile slowly; the user's Windows browser may not, so this stall is a host measurement until it is seen there. Checked later the same day with `DEEP_REPEAT=3` (the deep cycle three times in one page, two runs, headed): the first pass had 6 and 9 frames over 100 ms and a longest frame of 517 and 584 ms; passes 2 and 3 had 1 to 2 and 200 to 334 ms, while frames over 33 ms stayed at 50 to 85 per pass. So a first-use cost explains the largest stall, about 250 ms of it, and it is the ceiling of what compiling the programs at load could win; the other 200 to 330 ms frames and the 50 to 85 slow ones are not first-use. Not tried: compiling the programs at load, in parallel (`KHR_parallel_shader_compile`), or before the first zoom-in.

Where the fix lives: partly fixed on 2026-11-30 by the user's choice ("let's do v4"): the page removes the 15 `symbol` layers, so the map has no labels (`BASEMAP.DROPPED_LAYER_TYPES`, deep cycle 66 and 69 frames over 33 ms before, 45 and 45 after, deployed). The first-use stall and the later hitches remain. The layer mapping, every number of this entry in one place and the open questions are in `docs/engineering-practices/PERFORMANCE.md`, which is where this thread continues.

### 2026-11-30: deck.gl destroys a tile layer's sub-layers below its `minZoom`, so every zoom in across it lagged

What happened: the user reported that zooming from the flat map into the 3D buildings lagged every time. The first guess, a one-time shader compile, did not fit "every time". Reading the installed source (`@deck.gl/geo-layers` 9.4.2, `tile-layer.js`, `renderLayers`) showed the cause: when the viewport zoom is below the layer's `minZoom` and the layer has no `extent`, it sets every tile's `layers` to null and returns `[]`, which destroys the GPU state, so the way back creates every cached tile's layer in one frame. `CROSS_ONLY=1` measured it: 250 to 550 ms frames on each zoom in, 50 ms on each zoom out.

What would have caught it: reading the library's source for what a "hidden" layer does before treating the first symptom as a compile cost. A comment in `config/map.ts` already said `MIN_ZOOM` "keeps it from asking for the zoom 13 tile"; it did not say it also hides the layer.

Where the fix lives: `BUILDINGS.VISIBLE_FROM_ZOOM` and `BUILDINGS.EXTENT` (`config/map.ts`) with `visible` and `extent` on the building layer (`vehicle-map.tsx`); repeat crossings fell from 250 to 317 ms to 50 to 117 ms. No unit test holds it, since no unit layer runs deck.gl's layer lifecycle; the guard is `CROSS_ONLY=1` in `tests/browser/perf/frame-baseline.mjs`. Numbers and the unsolved first crossing are in `docs/engineering-practices/PERFORMANCE.md`.

### 2026-11-30: a playhead delay was added to smooth vehicle motion and never checked against the data

What happened: plan 01-24 put the trails' playhead 3 s behind the newest report so each vehicle would have a point to move towards, to make motion smooth. Nobody checked that the stagger was a lateness problem. The user later recorded the page and said it still looked staggered. The captured stream showed the delay worked (98% of vehicles had a report ahead of the playhead) and the stagger was in the data: 79% of metro reports and 83% of tram reports repeat the previous position (a metro moves about 50 m every 2 s), so an interpolated head stood still until the next report moved it. Simulated at 60 frames a second, a metro head sat in a pause of 0.1 to 2.5 s for 32% of its frames. A screen recording alone could not separate this from the page missing frames.

What would have caught it: looking at the reports of the vehicles that stagger before choosing a fix, per mode: the repeat share and the gaps are one pass over a capture of the stream (`scripts/feed/analyse_report_capture.py`). A setting chosen from a guess ("so there is a point ahead") is a claim; its premise could have been read off the data.

Where the fix lives: `trail.max_repeat_seconds` in `project.toml` and `withPoint` in `vehicle-state.ts` (a repeated position within 3 s of the last point adds no point; a longer one holds), with four tests, each shown red by flipping one line. In the simulation the metro's pauses fell from 32% to 1% of frames. Not yet watched on screen (PERFORMANCE.md, PQ-13). The same capture showed reports arriving about 11 s after their own timestamp, growing 4.3 s a minute: PQ-12, not investigated.

### 2026-11-30: where the console's earlier performance work lives

Not a mistake: an index, so a similar problem starts from what was already tried. Each line is a change, its commit and the number that justified it, as recorded when it was made (the handoff of 2026-11-29 and the commit messages).

- The live snapshot is a zustand store over pure functions, and the hook applies a second of reports as one batch: 811 to 894 ms per 11,700 reports one at a time against 30 to 37 ms batched (`ee8cff7`, `6c62996`).
- No allocation of a pair per trail point on publish, and the playhead eased toward each snapshot's target instead of jumping (`e83e908`); the playhead stands 3 s behind the newest report (`project.toml`, `[playhead]`).
- History on load is one compact `vehicle-backlog` frame with points kept 3 s apart and a server-wide budget of 1,000,000 held points: an unthinned frame measured 2.85 MB, and at 2 s spacing it exceeds what a 1 Mbit/s client takes in the 10 s send timeout (`98264b5` to `7df69a6`).
- Building tiles are parsed in a bundled worker, since the default asked a CDN for the worker and failed, and the tile cache holds 200 tiles, 1.5 times the 133 tiles of the lowest zoom with tiles (`e43baf3`, `42e5469`). No frame time was measured for these two.
- The playhead moved out of React state into `deck.setProps` (`4477c31`, the entry above).
- The trail length is a slider from 10 s to the store's 180 s retention, which also bounds how much trail the page draws (`8e30a4e`).
- The basemap's symbol layers are removed (labels gone), by the user's choice of 2026-11-30: deep zoom 66 and 69 frames over 33 ms to 45 and 45. Open: the first-use stall and the later hitches, tracked in `docs/engineering-practices/PERFORMANCE.md`.
