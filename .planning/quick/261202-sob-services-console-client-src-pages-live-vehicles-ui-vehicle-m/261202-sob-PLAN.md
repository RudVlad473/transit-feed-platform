---
phase: 261202-sob
plan: 01
type: execute
wave: 2
depends_on: ["261202-soa"]
files_modified:
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - services/console-client/src/pages/live-vehicles/ui/debug-readout.tsx
  - services/console-client/src/pages/live-vehicles/ui/attribution.tsx
  - services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts
  - services/console-client/src/pages/live-vehicles/lib/create-frame-layers.test.ts
  - services/console-client/src/pages/live-vehicles/lib/create-ground-layer.ts
  - services/console-client/src/pages/live-vehicles/lib/create-trails-layer.ts
  - services/console-client/src/pages/live-vehicles/lib/create-buildings-layer.ts
  - services/console-client/src/pages/live-vehicles/lib/lighting-effects.ts
  - services/console-client/src/pages/live-vehicles/lib/debug-flag.ts
  - services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts
  - services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts
  - services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts
  - services/console-client/src/pages/live-vehicles/api/use-basemap-style.test.ts
  - docs/engineering-practices/PERFORMANCE.md
  - .planning/todos/pending/2026-11-30-keep-the-3d-buildings-visible-at-every-zoom.md
  - .planning/todos/pending/2026-11-29-show-a-stop-indication-on-the-map.md
autonomous: true
requirements: []

must_haves:
  truths:
    - "vehicle-map.tsx holds only the composition of the map; each layer, the lighting, the frame loop, the basemap style, the deck metrics, the debug readout and the attribution have their own file."
    - "No file added or changed here declares two React components."
    - "The basemap style is read with React's use: no effect, no flag and no state for it, and no Suspense boundary is added."
    - "The first render of the style hook returns null without suspending; it then returns the style without its label layers, or the URL when the answer is not a style."
    - "The Map element stays a direct child of DeckGL, and the DeckGL element keeps its memo and dependencies."
    - "VehicleMap keeps its props styleUrl and live."
    - "The frame's layers are the ground, the trails at the playhead time and trail length, and the buildings shown from zoom 14."
    - "No claim about frame time or smoothness is made without a real-GPU measurement."
  artifacts:
    - path: "services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx"
      provides: "the deck canvas over the basemap and the controls on it"
      exports: ["VehicleMap"]
    - path: "services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts"
      provides: "the per-frame drawing and the debug frame line"
      exports: ["useFrameLoop"]
    - path: "services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts"
      provides: "one style request per URL, read with use in a deferred render"
      exports: ["useBasemapStyle"]
    - path: "services/console-client/src/pages/live-vehicles/api/use-basemap-style.test.ts"
      provides: "the hook's timing, trimming and fallback, over the real fetch with data URLs"
    - path: "services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts"
      provides: "the ground, trails and buildings layers of one frame, in that order"
      exports: ["createFrameLayers"]
    - path: "services/console-client/src/pages/live-vehicles/lib/create-frame-layers.test.ts"
      provides: "order, argument mapping and the building zoom, on real deck.gl layers"
  key_links:
    - from: "services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx"
      to: "services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts"
      via: "useFrameLoop receives the deck ref and the zoom ref that the DeckGL element writes"
    - from: "services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx"
      to: "services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts"
      via: "useBasemapStyle gives the mapStyle of the Map element"
    - from: "services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts"
      to: "services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts"
      via: "createFrameLayers handed to deck.setProps on each animation frame"
---

<objective>
Split `pages/live-vehicles/ui/vehicle-map.tsx` (345 lines, three components) into one file per concept, and replace its hand-written basemap fetch (effect, flag, state) with React's `use`.

Purpose: the user said the file holds too much. The split is a move: rendering behaviour and per-frame cost stay. The one deliberate change is how the basemap style is read.

Output: ten new source files, two new test files, `vehicle-map.tsx` cut to under 100 lines, two doc rows and two todo pointers updated.

The split, all inside `services/console-client/src/pages/live-vehicles/`:

| File | Holds | Takes from vehicle-map.tsx |
|---|---|---|
| `ui/vehicle-map.tsx` | `VehicleMap`: trail length state, DeckGL element, controls | what is left, plus the MapLibre worker setup |
| `ui/debug-readout.tsx` | `DebugReadout` | the component |
| `ui/attribution.tsx` | `Attribution` | the component, its link class and its lint exception |
| `lib/create-frame-layers.ts` | `createFrameLayers` | the composition of one frame |
| `lib/create-ground-layer.ts` | `createGroundLayer` | ground polygon, fill, accessor |
| `lib/create-trails-layer.ts` | `createTrailsLayer` | shadow flag, colour accessor |
| `lib/create-buildings-layer.ts` | `createBuildingsLayer` | loaders, worker URL, material, filter, accessors |
| `lib/lighting-effects.ts` | `LIGHTING_EFFECTS` | the lights |
| `lib/debug-flag.ts` (existing) | adds `DEBUG_REQUESTED` | the once-per-load read of the page address |
| `api/use-frame-loop.ts` | `useFrameLoop` | playhead, frame window, refs, both effects |
| `api/use-deck-metrics.ts` | `useDeckMetrics` | metrics line and props |
| `api/use-basemap-style.ts` | `useBasemapStyle` | the basemap block |

Placement: hooks go in `api` because the Constitution's React hook row says so (two of them talk to no backend). Layer factories go in `lib`, beside the accessors they already use (`building-feature.ts`, `trail-colour.ts`), so a hook in `api` does not import from `ui`.

Config imports, which 261202-soe repoints later (it splits `config/map.ts`): trails factory `TRAIL_STYLE`; buildings factory `BUILDINGS`; ground factory `GROUND` and `VIEW`; lighting `LIGHTING` and `VIEW`; basemap hook `BASEMAP`; `vehicle-map.tsx` `VIEW`.

Basemap, and how far soa's approach fits. soa now makes the style URL a build-time setting (`PROJECT_SETTINGS.map.style_url`) and drops its fetch. That covers the URL, not the style document: the document is OpenFreeMap's, can change without notice (PERFORMANCE.md, "The basemap layer mapping"), and the page removes its label layers from the live copy. So one runtime read stays, and soa's approach does not fit it.

| Option | Result |
|---|---|
| One request per URL cached at module level, `useDeferredValue(request, null)`, `use` when not null | Chosen. No effect, flag or state; no boundary. The first render draws without a basemap, as today, and React's background render waits without replacing anything on screen. |
| Keep the effect, drop only the flag | Smallest. With a constant URL the flag guards nothing, but it stays a hand-written fetch in an effect, which the user objected to. |
| MapLibre's `transformStyle` | It exists on `setStyle` only, not on the map's constructor (maplibre-gl 6.4.1 typings), and react-map-gl passes none; the map would need an imperative call after it loads. |
| Embed the trimmed style at build time | Freezes a third-party document and changes what ADR 0011 describes. |

The user's decision for soa replaced a `use` approach for the config by removing the fetch. Here the fetch cannot be removed. If the user does not want `use` here either, the second row is the fallback.

The Map element must stay a direct child of DeckGL: @deck.gl/react 9.4.2 (`src/utils/evaluate-children.ts`) gives the camera and the under-canvas style only to a direct child that has a `mapStyle` prop. A boundary or wrapper around `MapView` would receive them instead.

Testing, and a limit set by the preset. EP-01 (no mocking; a double added by a diff is a BLOCKER) rules out standing in DeckGL, so no test renders `VehicleMap`. The new tests run real code: real deck.gl layer objects, and the real `fetch` over `data:` URLs.

Tried during planning on scratch copies at 909174b (since trashed). The first three ran against soa's earlier design, which had a Suspense boundary above the map; the split's files do not depend on it:
- The split: console tests, type check, lint, Prettier, Steiger and `vite build` clean.
- In headless Chromium (software GL) on that build, the MapLibre map mounted at pitch 45 and zoom 13 and followed the wheel to zoom 16.7, with no page error.
- A throwaway test with DeckGL stood in (not kept, EP-01) passed on both the unsplit and the split component: basemap timing, trimming and fallback, same canvas, a new snapshot, slider and zoom reaching the next frame, and no DeckGL re-render on a new snapshot.

Run again for soa's current design (no boundary anywhere), with only the basemap block of the unsplit component replaced by the hook:
- Dev server with StrictMode, style answer delayed 6 s: while it was pending the canvas was there with no map and the slider took 60; after the answer the map mounted on the same canvas at pitch 45 and zoom 13 and the slider kept 60. No React warning or error. The console did show GL driver warnings and failures of the building-tile worker under the dev server; that worker's import was not changed, and it was not compared with an unchanged tree.
- The Task 3 test passed 5 of 5 runs and went red when the hook's null initial value was dropped.

The Task 1 test file was not run as written. None of these is a frame-time measurement.

Differences from today, to repeat in the SUMMARY:
- The style request starts during the first render, not in an effect after it, and is made once per URL per page load.
- The basemap is committed by a low-priority render after the answer arrives.
- The frame loop effect lists the deck ref and the zoom ref as dependencies (they are now arguments); both are stable, so it still starts once.
- `EFFECTS` is exported as `LIGHTING_EFFECTS`.

Not in this plan: removing any `useMemo` (261202-soc); the lint rule and `vehicle-legend.tsx`, which declares two components (261202-sod); the two `useState(factory)` calls, which move with their behaviour unchanged.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
@services/console-client/src/pages/live-vehicles/api/fetch-basemap-style.ts
@services/console-client/src/pages/live-vehicles/lib/debug-flag.ts
@services/console-client/src/pages/live-vehicles/config/map.ts

The reviewer's preset, with EP-01, is `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`.

If `services/console-client/node_modules` is absent in this checkout, run `pnpm --dir services/console-client install --frozen-lockfile` first.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Move the layers, lights, debug flag and the two small components to their own files</name>
  <files>services/console-client/src/pages/live-vehicles/lib/create-frame-layers.ts, services/console-client/src/pages/live-vehicles/lib/create-frame-layers.test.ts, services/console-client/src/pages/live-vehicles/lib/create-ground-layer.ts, services/console-client/src/pages/live-vehicles/lib/create-trails-layer.ts, services/console-client/src/pages/live-vehicles/lib/create-buildings-layer.ts, services/console-client/src/pages/live-vehicles/lib/lighting-effects.ts, services/console-client/src/pages/live-vehicles/lib/debug-flag.ts, services/console-client/src/pages/live-vehicles/ui/debug-readout.tsx, services/console-client/src/pages/live-vehicles/ui/attribution.tsx, services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx</files>
  <precondition>261202-soa has landed: `ui/live-vehicles-page.tsx` renders `VehicleMap` from `./vehicle-map` with `styleUrl={PROJECT_SETTINGS.map.style_url}` and `live` (`rg -q 'PROJECT_SETTINGS\.map\.style_url' services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx` exits 0).</precondition>
  <read_first>services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts (house style)</read_first>
  <action>
A pure move: constants, accessors, layer props, class names and markup go over verbatim, each with the comment that explains it. Everything that is module-level today stays module-level in its new file, because deck.gl compares those by reference. Do not touch the `useMemo` calls (261202-soc).

1. `create-ground-layer.ts`: the ground polygon type, polygons, fill and accessor, and an exported arrow function `createGroundLayer()` returning the same `PolygonLayer`.
2. `create-trails-layer.ts`: the shadow flag object, the colour accessor, and `createTrailsLayer(trails, time, trailSeconds)` returning the same `TripsLayer`, with `trails` as its data.
3. `create-buildings-layer.ts`: the loader list, load options with the `?worker&url` import of the MVT worker, fill, material, feature type, both feature accessors, filter range and extensions, and `createBuildingsLayer(zoom)` returning the same `MVTLayer`.
4. `create-frame-layers.ts`: `createFrameLayers(live, time, trailSeconds, zoom)`, same signature and doc comment, returning the three factories' results in the order ground, trails, buildings.
5. `lighting-effects.ts`: the lighting effect, module-private, and the exported array `LIGHTING_EFFECTS` (today's `EFFECTS`).
6. `debug-flag.ts`: add the exported constant `DEBUG_REQUESTED`, computed as today from `window.location.search`, with its comment. `isDebugRequested` and its test stay.
7. `ui/debug-readout.tsx` and `ui/attribution.tsx`: export `DebugReadout` and `Attribution`, one component each. The attribution file takes the link class constant, both comment blocks and the paired disable and enable of `react/jsx-newline` with its reason; keep the `{" "}` spaces, which are the text the browser test reads.
8. `vehicle-map.tsx` imports from these files and loses what moved. Nothing is added to the slice's `index.ts`, and its props and `live-vehicles-page.tsx` are not touched. Each file imports from `../config/map` only the objects listed under "Config imports" in the objective.
9. `create-frame-layers.test.ts`, no doubles of any kind (EP-01): call `createFrameLayers` and read each returned layer's `id` and `props` with `toMatchObject`. Use a snapshot with one trail (key `a`, mode `bus`, empty path and times), `newestEventSeconds` 100, empty vehicles and arrivals. Four cases, one act each, expected values as literals written out in the case (X-02, X-03): the ids are ground, trails, buildings in that order; with time 97 and trail length 60 the trails layer holds that trail list as `data`, `currentTime` 97 and `trailLength` 60; at zoom 13.9 the buildings have `visible` false; at zoom 14 they have `visible` true (the decision recorded in PERFORMANCE.md).
10. Show each case failing (project CLAUDE.md, "Test tasks"), one flip at a time, restoring after each: swap the ground and trails entries; swap `time` and `trailSeconds` in the trails factory call; make `visible` always true; change the zoom comparison from at-least to above. Read green again. Run Prettier with `--write` on the touched files.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client run test && pnpm --dir services/console-client run build && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
  </verify>
  <acceptance_criteria>
    - `rg -o 'new (PolygonLayer|TripsLayer|MVTLayer|LightingEffect)' services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx | wc -l` [HEAD=4 EXPECT==0]
    - `pnpm --dir services/console-client exec eslint --rule 'react/no-multi-comp: error' src 2>&1 | rg -c 'react/no-multi-comp'` prints 1, and the file reported is `ui/vehicle-legend.tsx` [HEAD=3 EXPECT==1]
    - 4 of 4 new cases pass, and each was read red under its flip.
  </acceptance_criteria>
  <done>Layers, lights, debug flag, debug readout and attribution live in their own files; the new test, the full suite, build, Steiger, lint and format pass.</done>
</task>

<task type="auto">
  <name>Task 2: Move the frame loop and the deck metrics into hooks</name>
  <files>services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts, services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts, services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx</files>
  <read_first>services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts (hook naming)</read_first>
  <action>
A pure move; no test is added, because only a stand-in for DeckGL could drive the loop (EP-01).

1. `use-frame-loop.ts`: exported `useFrameLoop`, taking one readonly object with `deckRef` (a ref object of `DeckGLRef` or null), `zoomRef` (a ref object of number), `live` and `trailSeconds`, returning the debug frame line. Move over unchanged and in the same order: the playhead and frame window state, the live, trail-length and drawn-snapshot refs, the frame line state, the effect that syncs the refs and anchors the playhead, then the frame loop effect, with their comments. Add the two ref arguments to the loop effect's dependency list, with one comment line saying they are the caller's stable objects. Like `useVehicleStream`, the hook is named for what it runs.
2. `use-deck-metrics.ts`: exported `useDeckMetrics` returning an object with `metricsLine` and `metricsProps`; the state and the memo move unchanged. The memo must stay: a fresh props object on each render would rebuild the DeckGL element once a second.
3. `vehicle-map.tsx` keeps the deck ref, trail length state and zoom ref with their comments, calls `useFrameLoop` before anything else that has an effect (so the effect order stays), then `useDeckMetrics`. The memoized DeckGL element keeps its dependencies; reword only the part of its comment that points at the frame loop "above". The fragment keeps its order: deck, slider, legend, readout, attribution.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client run test && pnpm --dir services/console-client run build && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
  </verify>
  <acceptance_criteria>
    - `rg -o 'requestAnimationFrame\(tick\)' services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx | wc -l` [HEAD=2 EXPECT==0]
    - `rg -c 'useMemo\(' services/console-client/src/pages/live-vehicles/api/use-deck-metrics.ts` [HEAD=0 EXPECT==1] (the file does not exist at HEAD)
  </acceptance_criteria>
  <done>The frame loop and the metrics live in `api` hooks with their bodies unchanged, and the suite, build, Steiger, lint and format pass.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Read the basemap style with use, and point the docs at the new files</name>
  <files>services/console-client/src/pages/live-vehicles/api/use-basemap-style.ts, services/console-client/src/pages/live-vehicles/api/use-basemap-style.test.ts, services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, docs/engineering-practices/PERFORMANCE.md, .planning/todos/pending/2026-11-30-keep-the-3d-buildings-visible-at-every-zoom.md, .planning/todos/pending/2026-11-29-show-a-stop-indication-on-the-map.md</files>
  <read_first>services/console-client/src/pages/live-vehicles/api/fetch-basemap-style.ts, services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx, the "Decisions in force" table of docs/engineering-practices/PERFORMANCE.md</read_first>
  <behavior>
    - Case 1: the first value the hook returns is null; it then returns the style without the layers of type symbol.
    - Case 2: an answer that is not a style makes the hook return the style URL.
  </behavior>
  <action>
1. `use-basemap-style.test.ts` first, with no doubles: the style URL is a `data:application/json,` URL (percent-encoded body), which the real `fetch` answers. Use `renderHook` with no wrapper (the page has no Suspense boundary), and record every returned value by pushing it inside the hook callback. Mount inside a helper that runs its argument within an awaited async `act` followed by one awaited resolved promise (a render suspended in `use` is only retried that way under jsdom). Then `waitFor` the last recorded value. Case 1 "returns null on the first render, then the style without its label layers": body is a version 8 style with empty sources and the layers `water` (type fill) and `water_name` (type symbol); the last value equals the style holding `water` alone, and the first recorded value is null (had the first render suspended, the first value would be the style). Case 2 "returns the style URL when the answer is not a style": body is an empty JSON object. Expected values are literals. Call `cleanup` after each case, with `eslint-disable-next-line testing-library/no-manual-cleanup` and its reason above the testing-library import (Vitest runs without globals here). Run it and read it red: the hook does not exist.
2. `use-basemap-style.ts`: a module-private type for "style specification or URL string"; a module-level `Map` from style URL to promise; a module-private getter that returns the held promise or creates, stores and returns `fetchBasemapStyle(styleUrl, BASEMAP.DROPPED_LAYER_TYPES)` chained to fall back to `styleUrl` on null; and the exported `useBasemapStyle(styleUrl)`: pass the getter's result to `useDeferredValue` with an initial value of null, return null while it is null, otherwise `use` it. The doc comment says in its first line what is returned, then why no Suspense boundary is needed: the deferred value starts as null, and a background render that suspends keeps what is on screen until the request answers. The cache stays keyed by URL although today's only URL is a build-time setting, because the URL is a parameter. The promise never rejects, so add no boundary of any kind and no try block. `fetch-basemap-style.ts` is not edited: the Constitution names it as its example file after soa.
3. `vehicle-map.tsx`: replace the basemap block with a call to `useBasemapStyle`, placed between `useFrameLoop` and `useDeckMetrics`. The Map element stays the direct child of DeckGL with the same props; do not wrap it. Delete the imports that are now unused.
4. Show the test bites, one flip at a time, restoring after each: drop the null initial value of the deferred value (case 1 red); pass an empty list instead of the dropped layer types (case 1 red); drop the URL fallback (case 2 red). Read green again. The SUMMARY names the lines flipped in Tasks 1 and 3.
5. PERFORMANCE.md, "Decisions in force": in the playhead row, point "Where" at `api/use-frame-loop.ts` (the loop) and `ui/vehicle-map.tsx` (DeckGL built once); in the buildings row, point the layer's `visible` and `extent` at `lib/create-buildings-layer.ts`, the zoom still coming from `onViewStateChange` in `ui/vehicle-map.tsx`. Change no number or finding, and neither add nor remove a mention of the config file there (261202-soe counts them).
6. In the two todos, add to the `files:` list `lib/create-buildings-layer.ts` (buildings todo) and `lib/create-frame-layers.ts` (stop indication todo), as full repository paths.
7. Run the line comparison (second verify command). It prints each line of the base component that no new file holds, ignoring indentation, imports and the `export` keyword. Expected only: the removed basemap block; the `EFFECTS` array and its use; the trails layer's data line; the loop effect's dependency list; signature lines Prettier re-wrapped; comment lines reworded because what they point at moved. Any other line is a change to a value, a layer property, an effect body or markup: undo it. Put the output in the SUMMARY with a reason per line.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client run test && pnpm --dir services/console-client run build && pnpm --dir services/console-client exec steiger ./src --fail-on-warnings && pnpm --dir services/console-client run lint && pnpm --dir services/console-client run format:check</automated>
    <automated>bash -c 'd=services/console-client/src/pages/live-vehicles; base="$(git show 909174b:$d/ui/vehicle-map.tsx)" || exit 1; norm() { sed -e "s/^[[:space:]]*//" -e "s/^export //" | grep -v -e "^$" -e "^import " | LC_ALL=C sort -u; }; LC_ALL=C comm -23 <(printf "%s\n" "$base" | norm) <(cat $d/ui/vehicle-map.tsx $d/ui/debug-readout.tsx $d/ui/attribution.tsx $d/lib/create-frame-layers.ts $d/lib/create-ground-layer.ts $d/lib/create-trails-layer.ts $d/lib/create-buildings-layer.ts $d/lib/lighting-effects.ts $d/lib/debug-flag.ts $d/api/use-frame-loop.ts $d/api/use-deck-metrics.ts $d/api/use-basemap-style.ts | norm)'</automated>
  </verify>
  <acceptance_criteria>
    - `rg -o 'let current' services/console-client/src | wc -l` [HEAD=2 EXPECT==0] (soa removes one of the two before this plan)
    - `rg -c 'useEffect' services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` [HEAD=4 EXPECT==0] (no output counts as 0)
    - `wc -l < services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx` [HEAD=345 EXPECT<=100]
    - `rg -o 'use-frame-loop|create-buildings-layer' docs/engineering-practices/PERFORMANCE.md | wc -l` [HEAD=0 EXPECT>=2]
    - The Task 1 one-component command still prints 1.
  </acceptance_criteria>
  <done>`vehicle-map.tsx` composes three hooks and the controls, the basemap is read with `use` with no effect or flag, both new test files pass, every line the comparison prints has a listed reason, and the doc pointers match the new files.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| map origin to browser | the style JSON crosses here and is handed to MapLibre; building tiles cross here and are parsed in a worker |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261202-sob-01 | Tampering | style JSON in `use-basemap-style.ts` | medium | mitigate | the shape check stays in the unedited `fetch-basemap-style.ts`; the cache adds no other parse path; the URL is the build-time setting and the Content-Security-Policy limits the origins, both unchanged by this plan |
| T-261202-sob-02 | Information disclosure | worker URLs moved to new files | medium | mitigate | both workers stay `?worker&url` imports from the page's own origin; the browser suite's CSP-violation cases check it after merge |
| T-261202-sob-03 | Denial of service | style request never answers | low | accept | the map draws trails without a basemap, as today |
| T-261202-sob-SC | Tampering | package installs | high | mitigate | no package is added; only a frozen-lockfile install if the checkout has none |
</threat_model>

<verification>
Guarding tests and their limits:

| Test | Holds | Does not hold |
|---|---|---|
| `lib/create-frame-layers.test.ts` (new) | layer order, trail data, time and length mapping, building zoom threshold | colours, widths, extrusion, ground, drawing itself |
| `api/use-basemap-style.test.ts` (new) | null first with no suspension, label layers removed, URL fallback | the canvas, the Map element's place, a real map server, StrictMode |
| `lib/*.test.ts` (existing) | the pure functions the layers and hooks call | how they are wired |
| `tests/browser` (cluster only) | attribution visible and uncovered; vector tile loaded; map at pitch 45 and zoom 13 and following the wheel; building tiles and bundled worker; trips shader; no console or CSP error; debug readout | the slider, the removed labels, buildings hidden below zoom 14, what the trails look like, smoothness |

Held by no committed test, the silent-failure risk of this plan: a new snapshot, the slider and the view's zoom reaching the next frame (the ref copies in `use-frame-loop.ts`), and DeckGL not re-rendering on a new snapshot. Moving the code verbatim (line comparison) is the evidence for them.

After the batch is merged, with nothing else running on the machine (not while sibling items execute):
1. `fish scripts/cluster/up_cluster.fish` if the cluster is down.
2. The Constitution asks for a new measurement when the trail or playhead code changes. First deploy a build of the commit before this plan and run `HEADED=1 node tests/browser/perf/frame-baseline.mjs` twice and `HEADED=1 DEEP_ONLY=1 DEEP_REPEAT=3 node tests/browser/perf/frame-baseline.mjs` twice; then deploy the merged build (docs/engineering-practices/PERFORMANCE.md, "Rebuild and deploy a console change before measuring it") and repeat. Record the numbers in PERFORMANCE.md.
3. `pnpm --dir tests/browser exec playwright test`.
4. By hand on the page: no street names on the basemap, the slider shortens the trails, buildings appear from zoom 14.

If these are not run, the SUMMARY says so plainly, lists them as outstanding, and states that the frame time of the split was not measured.
</verification>

<success_criteria>
- One concept per file; `vehicle-map.tsx` under 100 lines; no added or changed file declares two components.
- The basemap style is read with `use`, with no Suspense boundary added anywhere.
- No test double added.
- Steiger, lint, format, type check, build and the full console suite pass; no new dependency.
</success_criteria>

<output>
Create `.planning/quick/261202-sob-services-console-client-src-pages-live-vehicles-ui-vehicle-m/261202-sob-SUMMARY.md` when done. For the siblings, state: the two `useMemo` calls are now in `ui/vehicle-map.tsx` (DeckGL element) and `api/use-deck-metrics.ts` (metrics props), and `ui/vehicle-legend.tsx` is the one file left with two components.
</output>
