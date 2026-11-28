# Use React with react-map-gl 8.1.3, MapLibre and @deck.gl/maplibre for the console

Status: accepted 2026-11-23. Source proposition: P-011 (C-011).

WCAG: 2.2, AA (carried from HIGH-LEVEL-ARCHITECTURE.md Interaction: a public-facing page with a broad, unknown audience).

## Decision Drivers

- The live map with about 320 moving vehicles and a health panel; later the Planner screens.
- The author chose MapLibre with deck.gl in React.
- Interleaved rendering is wanted so vehicles sit under labels and behind 3D buildings; it needs WebGL2.

## Considered Options

- **React with `react-map-gl` 8.1.3 (maplibre entry), `@deck.gl/maplibre` (deck.gl 9.4) and MapLibre GL JS 5 or 6 (chosen).**
  - Pros: react-map-gl 8.1.3 (2026-09-02) supports MapLibre v4, v5 and v6; `MapLibreOverlay` supports MapLibre v4.5.1, v5 and v6 in overlaid and interleaved modes; deck.gl 9.4 is the final v9 release.
  - Cons: with MapLibre v6 and a bundler the worker URL must be set explicitly; only one interleaved overlay per map; frame rate with moving vehicles is unmeasured; deck.gl v10 will be a larger upgrade.
- No other stack was researched: it is the author's choice.

## Consequences

- The old `@deck.gl/mapbox` package is not used with MapLibre.
- WCAG-compliance: partial. A WebGL map canvas has no accessible structure, so the same vehicles are also presented as a text table, colour is never the only carrier of Delay, and the Staleness state is visible as text; not verified against the AA criteria.
- Unwind trigger: measured frame rate with the live vehicles is too low in interleaved mode, or deck.gl v10 is wanted: reopen the rendering mode or the version.
- Exit cost: the layers are deck.gl specific and the React wrappers are thin; moving to another map renderer means rewriting the vehicle and segment layers. Estimated days to a couple of weeks.
- 2026-11-28, the user added the trips view: the console also draws a fading trail of the last 120 s behind each vehicle with `TripsLayer` from `@deck.gl/geo-layers` 9.4.2, pinned with the other deck.gl packages. The package brings 92 transitive packages, none of which the page uses beyond the layer, and two of them needed overrides past advisories that have a fix (`fflate` and `image-size`, see Constitution Section 4). loaders.gl, which it brings, can build worker URLs on a CDN, and the page's Content-Security-Policy refuses them; a browser test watches for a violation. The console opens at zoom 14, the `minzoom` the OpenFreeMap liberty style gives its `building-3d` layer (read from the style on 2026-11-28), because below it the style draws no 3D buildings. The map now redraws from an animation clock at about 30 frames a second, so the frame-rate unwind trigger above covers that clock too, and the frame rate on a real GPU is still unmeasured: headless software rendering is not that measurement.
- 2026-11-28, the user asked for near-real-time motion: each dot is drawn at a position extrapolated by dead reckoning from its vehicle's last report (heading and speed, at most 1.5 s past the report, eased onto the next report over 400 ms), recomputed every 33 ms by an animation-frame loop that calls `MapLibreOverlay.setProps` and sets no React state; the table and the trails still update once a second. The store drops a vehicle after 120 s of Ingest time without a report, breaks a trail at a gap over 10 s or a move implying over 60 m/s, and marks a vehicle stopped after 10 s under 0.5 m/s. The frame-rate unwind trigger above covers this loop and is still unmeasured. The bound, the ease and the two trail thresholds are guesses from one sample each, held in `constants.ts`.

Sources:
- https://deck.gl/docs/whats-new — fetched 2026-11-23 (primary-docs).
- https://deck.gl/docs/api-reference/maplibre/overview — fetched 2026-11-23 (primary-docs).
- https://www.npmjs.com/package/react-map-gl — fetched 2026-11-23 (primary-docs).
- https://visgl.github.io/react-map-gl/docs/whats-new — fetched 2026-11-23 (primary-docs).
- https://makewithmaplibre.com/sdks/react-map-gl/ — fetched 2026-11-23 (independent).
