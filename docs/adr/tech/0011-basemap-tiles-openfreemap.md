# Use the OpenFreeMap public instance for basemap tiles

Status: accepted 2026-11-23. Source proposition: P-012 (C-012).

## Decision Drivers

- The live map needs a basemap with 3D buildings; no key or sign-up keeps one operator's setup simple.
- The terms must allow the use; some availability risk is acceptable on a local cluster.

## Considered Options

- **OpenFreeMap public instance (chosen).**
  - Pros: no limits on views, no registration, no key, commercial use allowed, MIT code; a "3D" style is listed.
  - Cons: no SLA and the operator may discontinue it without notice (terms updated 2026-10-14); attribution "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" is required; the 3D style was not opened or measured.
- **OpenFreeMap self-hosted from the weekly planet files.** Pros: no dependency on the public instance; open-source production setup. Cons: needs disk and an nginx; file sizes were not fetched.
- **HSL Digitransit tiles (`hsl-vector-map`).** Pros: HSL's own style. Cons: requires registration and a subscription key; CC BY attribution; 3D support unverified. MapTiler was not researched.

## Consequences

- The map shows the required attribution; the style URL is configuration, so switching source needs no code change.
- Unwind trigger: the public instance is discontinued, or its terms stop allowing the use: self-host the same style from the planet files.
- Exit cost: tiles and style are standard OpenMapTiles-schema vector tiles, so switching source changes the style value, the buildings' TileJSON address held in code (`BUILDINGS.TILEJSON_URL` in `constants.ts`), the attribution text held in code, and possibly the field names the building layer reads (the OpenMapTiles schema). Estimated hours to days.
- 2026-11-29, the user decided that the console is a copy of deck.gl's trips example (see ADR-tech-0010, amended the same day), which replaces the client-side restyle of 2026-11-28. The style is the example's, OpenFreeMap's `styles/dark`: it is the value of `map_style_url` and is handed to the map by URL, so the page no longer fetches, parses or repaints it. The provider and the configuration mechanism are unchanged. The attribution is no longer drawn by MapLibre's attribution control, which deck.gl's root places under its canvas where the links cannot be clicked; it is an element above the canvas (`.map-attribution`) whose text, "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", and three links are a constant in the component, so it no longer follows the style's own source attribution. The buildings are drawn by deck.gl's `MVTLayer` from OpenFreeMap's own TileJSON (`https://tiles.openfreemap.org/planet`), a second address that is held in code and not in configuration. The TileJSON's `building` layer lists the fields `render_height`, `render_min_height` and `hide_3d`. In real tiles read on 2026-11-29, the zoom 14 tile of central Helsinki holds 198 buildings with heights from 0 to 70 m (median 22), 23 of them shells that carry `hide_3d`, and the zoom 13 tile holds one merged polygon with no properties; so the buildings are read from zoom 14 tiles, even at the opening zoom 13, and the shells are dropped by a data filter. The page's Content-Security-Policy is unchanged: the same `connect-src` entry covers the TileJSON and the tiles, and no new origin appears. Not verified: at the opening view (zoom 13) grey buildings could not be made out in a headless screenshot, while zoomed in they are extruded and shaded; the look is the user's second look at `01-UAT.md` items 1 and 8.
- 2026-12-02, the user decided that the style URL is a build-time setting: `[map] style_url` in `project.toml`, which Vite puts into the console-client bundle. `config.json`, its `map_style_url` key, its ConfigMap, the `client-config` init container and the page's loading and failure states are removed. This replaces "the style URL is configuration, so switching source needs no code change" and the statement above that the configuration mechanism is unchanged: switching source now means editing `project.toml` and `PLATFORM_CSP_EXTRA_ORIGINS` and building the console-client image, so one image no longer serves every environment. For this value the image carries its own configuration, an exception to PLAT-07. The page no longer checks that the URL is https; the Content-Security-Policy still limits the origins. Provider, style and attribution are unchanged.
- 2026-12-26, plan 06.1-07 (an unattended run, choices in `06.1-DECISIONS.md`): the map fills the window and the attribution lies over its bottom right corner, one line on the desktop and two on the phone (ADR-tech-0028). It now reads "Vehicle data © HSL 2026, CC BY 4.0 · OpenFreeMap © OpenMapTiles Data from OpenStreetMap": the approved mock's wording, which names and links HSL's licence as CC BY 4.0 asks, where the earlier line said "Vehicles © HSL 2026". The licence is one more link, and HSL's address is `https://www.hsl.fi/en/opendata`, opened in a browser that day: status 200, no redirect, a page headed "Open data" that names CC BY 4.0, as the earlier `/en/hsl/open-data` also did. The class `.map-attribution` named above no longer exists, and the constant is the markup of `attribution.tsx`. The year in it is written by hand.
- 2026-12-27: there is no console-client image and no `PLATFORM_CSP_EXTRA_ORIGINS` any more (ADR-tech-0030), so the entry of 2026-12-02 reads now: switching the source means editing `project.toml` and the policy in `services/console-client/vercel.json`, and Vercel builds the page.

Sources:
- https://openfreemap.org/ — fetched 2026-11-23 (vendor, the service's own site).
- https://openfreemap.org/tos/ — fetched 2026-11-23 (primary-docs, terms).
- https://digitransit.fi/en/developers/apis/4-map-api/background-map/ — fetched 2026-11-23 (primary-docs).
- https://digitransit.fi/en/developers/api-registration/ — fetched 2026-11-23 (primary-docs).
