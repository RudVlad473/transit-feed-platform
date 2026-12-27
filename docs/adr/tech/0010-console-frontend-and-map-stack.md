# Use React with a DeckGL root (@deck.gl/react) over a non-interleaved react-map-gl 8.1.3 and MapLibre map for the console

Status: accepted 2026-11-23, amended 2026-11-29 and 2026-12-10 (accessibility status). Source proposition: P-011 (C-011).

WCAG: 2.2, AA (carried from HIGH-LEVEL-ARCHITECTURE.md Interaction: a public-facing page with a broad, unknown audience).

## Decision Drivers

- The live map with about 320 moving vehicles and a health panel; later the Planner screens.
- The author chose MapLibre with deck.gl in React.
- Interleaved rendering was wanted so vehicles sit under labels and behind 3D buildings; it needs WebGL2. It was used from 2026-11-23 to 2026-11-29 and then replaced; see Consequences.

## Considered Options

- **React with `@deck.gl/react` 9.4.2 as the root, `react-map-gl` 8.1.3 (maplibre entry) and MapLibre GL JS 6 as its non-interleaved child (chosen, 2026-11-29).**
  - Pros: react-map-gl 8.1.3 (2026-09-02) supports MapLibre v4, v5 and v6; a `DeckGL` root with the map as its child is the documented "reverse controlled" use of deck.gl with MapLibre and is the pattern of deck.gl's own trips example; the basemap repaints only when the view changes, not on every deck.gl frame; deck.gl 9.4 is the final v9 release.
  - Cons: deck.gl layers draw over the basemap and cannot sit under its labels; WebGL2 is still needed, which was not re-checked after the change; with MapLibre v6 and a bundler the worker URL must be set explicitly; frame rate with moving vehicles is unmeasured; deck.gl v10 will be a larger upgrade.
- **React with `react-map-gl` 8.1.3, `MapLibreOverlay` from `@deck.gl/maplibre` in interleaved mode (the first choice, 2026-11-23 to 2026-11-29, replaced).**
  - Pros and cons as recorded on 2026-11-23: `MapLibreOverlay` supports MapLibre v4.5.1, v5 and v6 in overlaid and interleaved modes; only one interleaved overlay per map.
  - Replaced because its own unwind trigger fired; see the 2026-11-29 consequence.
- No other stack was researched: it is the author's choice.

## Consequences

- The old `@deck.gl/mapbox` package is not used with MapLibre.
- WCAG-compliance: partial (as of 2026-12-10). A WebGL map canvas has no accessible structure. The text table that listed the same vehicles was removed on 2026-11-29, so the vehicles and the halt rings have no text equivalent; the Staleness state and the latency figures are text. axe, run through Playwright against the nonprod cluster, reports no violation with the Staleness banner up and with it down (runs of 2026-12-10). A browser test holds a visible focus outline on every tab stop. A keyboard pass was made on 2026-12-08 in a visible Chromium window inside WSL with keys sent by the driver; a person's pass in their own browser has not been made. Open gap, for the user to decide: WCAG 2.2.2 (Pause, Stop, Hide), since the trails move continuously and the page has no control that stops them. Not verified against the other AA criteria.
- Unwind trigger: measured frame rate with the live vehicles is too low in this mode, or deck.gl v10 is wanted: reopen the rendering mode or the version. The trigger of 2026-11-23 (too low in interleaved mode) fired on 2026-11-29; see below.
- Exit cost: the layers are deck.gl specific and the React wrappers are thin; moving to another map renderer means rewriting the trail and building layers. Estimated days to a couple of weeks.
- The trail layer is `TripsLayer` from `@deck.gl/geo-layers` 9.4.2, pinned with the other deck.gl packages (added 2026-11-28 at the user's request). The package brings 92 transitive packages, none of which the page uses beyond the layer, and two of them needed overrides past advisories that have a fix (`fflate` and `image-size`, see Constitution Section 4). loaders.gl, which it brings, can build worker URLs on a CDN, and the page's Content-Security-Policy refuses them; a browser test watches for a violation. The store keeps at most 300 points and 180 s per vehicle. A trail is filled at load from the backlog frame (ADR-tech-0009), so it is visible on the first render; a backlog point carries time and position only.
- The trails set `shadowEnabled: false`, as the example does. deck.gl 9.4.2 reads that prop in its shadow pass but does not declare it in `TripsLayer`'s props, so a literal would not type-check; `create-trails-layer.ts` spreads an object to keep the value without a cast.
- 2026-11-29, the user's look at the page (`01-UAT.md` items 1 and 8) reported a lag when zooming out, trails that did not follow the vehicles and dots that jumped. Read against the source of deck.gl's trips example, the causes were the interleaved overlay repainting the whole basemap on every frame, dots extrapolated from each vehicle's last report and corrected at each new one, and a hand-made restyle of the basemap. The user's decision is that the console is a copy of https://deck.gl/examples/trips-layer over Helsinki. So `DeckGL` is the root and `Map` its child, and the basemap repaints only when the view changes. `@deck.gl/maplibre` is removed. `@deck.gl/react` 9.4.2 (with its peer `@deck.gl/widgets` 9.4.2, `preact` 10.29.8 and `@floating-ui/dom` 1.8.0, with `@floating-ui/core` and `@floating-ui/utils`), `@loaders.gl/mvt` 4.5.5 and `@deck.gl/extensions` 9.4.2 are direct dependencies. No dot is drawn at a trail's head and nothing is extrapolated: the trails' playhead runs 3 s behind the newest report, so the layer only interpolates between reports that have arrived, and the map runs 3 s behind the table. The trail is 180 s in real time; the example's 180 is in its own playback units, about 11 s of viewing. The opening view is the example's (pitch 45, zoom 13). loaders.gl's own worker address (unpkg.com) is not used because the page's policy refuses it. The buildings' tiles are parsed in the MVT worker script that ships in `@loaders.gl/mvt` 4.5.5, bundled by Vite and handed over as `mvt.workerUrl`, so it is served from the page's own origin under the unchanged `worker-src 'self' blob:`. The live spec asserts that worker's address and watches for a refusal, and it asserts that a tile already received is not requested again after a zoom in, a pan and a zoom out. The layer keeps up to 200 tiles cached (`MAX_CACHED_TILES` in `map/buildings.ts`, with its measured source) where deck.gl's default is 5 times the tiles selected when a tile is created. Unproven: the frame rate is still not measured, and headless rendering is not that measurement, so neither change to the tile handling is shown to make the map faster; the user's second look at `01-UAT.md` items 1 and 8 is open. The unwind trigger after this change reads: measured frame rate with the live vehicles is too low in this mode, or deck.gl v10 is wanted.
- 2026-12-27: the page is served by Vercel and not by `console-server` (ADR-tech-0030). The libraries and the rendering are unchanged. "The page's own origin" above is now Vercel's, and the policy named is in `services/console-client/vercel.json`.

Sources:
- https://deck.gl/docs/whats-new — fetched 2026-11-23 (primary-docs).
- https://deck.gl/docs/api-reference/maplibre/overview — fetched 2026-11-23 (primary-docs).
- https://www.npmjs.com/package/react-map-gl — fetched 2026-11-23 (primary-docs).
- https://visgl.github.io/react-map-gl/docs/whats-new — fetched 2026-11-23 (primary-docs).
- https://makewithmaplibre.com/sdks/react-map-gl/ — fetched 2026-11-23 (independent).
- https://github.com/visgl/deck.gl/blob/master/examples/website/trips/app.tsx — fetched 2026-11-29 (primary-docs), the source of the trips example.
- deck.gl's documentation of using deck.gl with MapLibre — read through Context7 on 2026-11-29 (primary-docs).
