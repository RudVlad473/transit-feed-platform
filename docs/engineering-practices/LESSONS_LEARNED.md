# Lessons Learned

A lesson is a mistake made and fixed, a tool behaviour that surprised, or a workaround found where a tool existed, written so the next session does not repeat it. It is recorded here when it is true of this repository, and in the artifact a reader would open anyway (an ADR, `docs/stack/CONVENTIONS.md`, `CONSTITUTION.md`) when it belongs there. A lesson that only restates a fix already recorded in an ADR is not added.

## Protocol

1. After a failure, whether caught by a check, by review or by the user, ask whether a pattern can be named. If it can, add an entry below the same day.
2. One entry per lesson: a dated heading, then what happened, what would have caught it, and where the fix lives (a file path or a commit).
3. An entry that a check can hold becomes a check, and the entry points at it. A rule that only a reviewer can hold goes to `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
4. A claim about how a tool behaves carries the version and the date it was observed.
5. Before shipping a phase, read the entries added since the last phase and remove any that a check now holds.
6. Measurements, findings and open questions about the console's rendering performance go to `docs/engineering-practices/PERFORMANCE.md`, once; a lesson about them names the mistake and points there, and does not repeat the numbers.

## Entries

### 2026-11-27: the console rendered a blank page under its own Content-Security-Policy, and every unit test was green

What happened: the first Playwright run of plan 01-17 (Chromium 159, `@playwright/test` 1.65.1) showed an empty page. Three defects stacked, found one after another. Ajv compiled the schema with `new Function`, and `script-src 'self'` forbids that, so React never mounted. With that gone, the basemap stayed blank: MapLibre 6 derives its worker URL as `maplibre-gl-worker.mjs` beside its own chunk, which Vite never saw, so the build shipped no worker and the URL answered 404; and `worker-src blob:` would have refused it anyway. Vitest runs in jsdom, which enforces no Content-Security-Policy and has no workers, so 33 unit tests and the Java header test passed throughout.

What would have caught it: a real browser against the real response headers. `tests/browser/specs/page-load/cluster-smoke.spec.ts` now does (page renders, a vector tile `<z>/<x>/<y>.pbf` arrives, headers hold), but it needs the cluster and the live feed, so it runs by hand and not in `gate.fish`. A change to the console's dependencies or to the page's policy is therefore checked only if someone runs it.

Where the fix lives: `faea83c` (no client-side Ajv), `61a413e` (`worker-src 'self' blob:`, pinned then by `SecurityHeadersFilterTest`, which failed before the change and passed after, and since Phase 06.2 by `services/console-client/vercel.test.ts`), `7750ecc` (`setWorkerUrl` with the worker Vite builds). Run the browser projects (Constitution Section 2, one invocation each) after any change to `services/console-client` dependencies or to the Content-Security-Policy.

Since Phase 06.2 the page's policy is the `headers` of `services/console-client/vercel.json`, which the browser tests serve their page with; `SecurityHeadersFilter` sends the API's, which admits nothing. Two entries there look loose and are needed: `worker-src 'self' blob:`, because MapLibre 6 starts its tile worker from a same-origin script and not from a blob, and `style-src 'unsafe-inline'`, because MapLibre and React write inline styles. `vercel.json` is JSON and can hold no comment. `vercel.test.ts` beside it holds these entries and the origins of `connect-src` in the gate; it does not show that a browser accepts the policy.

### 2026-11-27: `playwright install --with-deps` cannot use the passwordless apt grant

What happened: it printed `sudo: A terminal is required to authenticate` and exited 1, although `sudo -n apt-get` is passwordless on this host. Playwright 1.65.1 runs its package install through `sudo sh -c`, and the grant covers `apt` and `apt-get` only.

What would have caught it: running the two halves apart. `playwright install chromium` downloads the browser with no sudo, `playwright install-deps --dry-run chromium` names the missing packages (here `xvfb` and `xserver-common`), and `sudo -n apt-get install -y <packages>` installs them.

Where the fix lives: this entry; `tests/browser` has no setup script, since a developer's host differs.

### 2026-11-27: the pre-commit hook was not active in the checkout where phase 1 was built

What happened: `git config core.hooksPath` printed nothing on 2026-11-27, so no commit of plan 01-17 ran `gate.fish --fast`; the hook activates only after `git config core.hooksPath .githooks`, once per clone. The gate was run by hand before the plan closed.

What would have caught it: a check that fails when the setting is unset, for instance in the preflight of `scripts/cluster/cluster.fish up` or in the first line of `gate.fish`. None exists; the activation is written in `.githooks/pre-commit` and in Constitution Section 5.

Where the fix lives: not fixed. Whether to enforce it, or to set it in this checkout, is the user's decision.

### 2026-11-30: console performance was judged on a software-rendered browser, so jerky motion and zoom lag went unseen

What happened: earlier sessions called smoothness and zoom "unverified" but still closed the work, and no frame time was ever measured. The browser they drove (headless Chromium from Playwright, and the `chrome-devtools-local` MCP in `~/.claude.json`) renders WebGL in software (SwiftShader): its frame times say nothing about a GPU page, and a correct picture on screen does not show which backend drew it. The user then reported jerky motion and zoom lag on the real page.

What would have caught it: reading `UNMASKED_RENDERER_WEBGL` before any timing. `SwiftShader` or `llvmpipe` voids the number.

Where the fix lives: `tests/browser/perf/frame-baseline.mjs` refuses to measure unless the renderer names NVIDIA (`0d94a38`); how to reach the GPU on this host, and why headed and headless differ, are in `PERFORMANCE.md`, "How to measure". The `chrome-devtools-local` MCP still passes the SwiftShader flags and was not changed.

### 2026-11-30: a React state update on every animation frame held the map at 30 frames a second

What happened: the opening view held a 33 ms median frame although deck.gl's own readout showed only a few milliseconds of CPU and GPU per frame. The trail playhead was React state set once per animation frame, so the whole map component, and MapLibre's symbol placement with it, re-rendered 60 times a second.

What would have caught it: a frame-time number on the real GPU before the playhead moved into React state (plan 01-24), and a rule of thumb: when deck.gl's per-frame CPU and GPU are small and frames are still long, look for who re-renders the map, not at deck.gl. The steps that found it are in `PERFORMANCE.md`.

Where the fix lives: `4477c31` (DeckGL built once, layers handed over by `deck.setProps` from refs). No unit test holds it, since no unit layer reproduces a render-rate defect; the guard is the frame-time script.

### 2026-11-30: two frame-time runs disagreed because something else was running

What happened: the same configuration gave very different numbers in two runs, and a run beside a lint or a Docker build was worse still. On a 4-core host with about 3 GB free, other work changes a frame time more than most changes under test.

What would have caught it: running each configuration at least twice, keeping both numbers, and starting nothing else while a measurement runs. A run that overlapped other work is discarded, not averaged.

Where the fix lives: `PERFORMANCE.md`, "How to measure".

### 2026-11-30: a zoom measurement never reached the thing it was meant to measure

What happened: the zoom cycle went out and back to the opening view and never in past it, so it never drew the 3D buildings, and its conclusions held for the zoomed-out case only until the user pointed it out.

What would have caught it: a screenshot at the cycle's deepest point, looked at before the numbers were read.

Where the fix lives: `SHOTS=1` with `DEEP_ONLY=1` and `CROSS_ONLY=1` in `frame-baseline.mjs`; the numbers are in `PERFORMANCE.md`.

### 2026-11-30: deck.gl destroys a tile layer's sub-layers below its `minZoom`, so every zoom in across it lagged

What happened: zooming from the flat map into the 3D buildings lagged every time. The first guess, a one-time shader compile, did not fit "every time". Reading the installed source (`@deck.gl/geo-layers` 9.4.2, `tile-layer.js`, `renderLayers`) showed that when the viewport zoom is below the layer's `minZoom` and the layer has no `extent`, it sets every tile's `layers` to null and returns `[]`, which destroys their GPU state; the way back then creates every cached tile's layer in one frame.

What would have caught it: reading the library's source for what a "hidden" layer does before treating the first symptom as a compile cost. A comment, now in `map/buildings.ts`, said `MIN_ZOOM` "keeps it from asking for the zoom 13 tile"; it did not say it also hides the layer.

Where the fix lives: `BUILDINGS.VISIBLE_FROM_ZOOM` and `BUILDINGS.EXTENT` with `visible` and `extent` on the building layer (`fb110cf`). No unit test holds it, since no unit layer runs deck.gl's layer lifecycle; the guard is `CROSS_ONLY=1`.

### 2026-11-30: a playhead delay was added to smooth vehicle motion and never checked against the data

What happened: plan 01-24 put the trails' playhead 3 s behind the newest report so each vehicle would have a point to move towards. Nobody checked that the stagger was a lateness problem. The user later recorded the page and said it still looked staggered. The captured stream showed the delay worked, and the stagger was in the data: metro and tram reports often repeat the previous position, so an interpolated head stood still until the next report moved it.

What would have caught it: looking at the reports of the vehicles that stagger, per mode, before choosing a fix. A setting chosen from a guess ("so there is a point ahead") is a claim, and its premise could have been read off the data in one pass (`scripts/feed/analyse_report_capture.py`, deleted since; it exists at commit `2005162`).

Where the fix lives: `trail.max_repeat_seconds` in `project.toml` and `withPoint` in `vehicle-state.ts` (`5dc266d`), with four tests, each shown red by flipping one line. The numbers, and the two questions it raised (PQ-12, PQ-13), are in `PERFORMANCE.md`.

### 2026-12-21: the processor got slower the longer it ran, and every short measurement said it was fast enough

What happened: prod's live map fell about 11 minutes behind. PySpark 4.1.3's `transformWithState` state server never closes the socket it accepts (SPARK-58932, observed 2026-12-21), so the processor's JVM gained 2 open sockets per batch. Hadoop's local file system starts `chmod` and `readlink` processes for checkpoint files, and each start costs more the more files the JVM holds open, so a batch grew from about 1.5 s after half an hour to 8 to 10 s after 14 hours. Every restart, deploy and short trial reset it, so a fresh processor always measured well above the feed. A first guess, more task slots, was tried and gained nothing.

What would have caught it: reading batch time against the process's age, not against the feed rate, and counting the JVM's open files and `CLOSE_WAIT` sockets twice, minutes apart. A trial that restarts the process cannot show a fault that grows with uptime. Nothing alerted: prod was stale for hours and was found by reading a metric by hand.

Where the fix lives: PySpark 4.1.4 (`0c73d981`), with an integration test that counts the sockets and fails on 4.1.3. The processor now logs `query_progress` once a minute and each garbage collection, so a growth with uptime shows in the stored logs. The measurements are in `.planning/debug/processor-falls-behind-feed.md`. No alert on freshness exists yet.
