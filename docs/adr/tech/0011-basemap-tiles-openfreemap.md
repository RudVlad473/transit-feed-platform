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
- Exit cost: tiles and style are standard OpenMapTiles-schema vector tiles, so switching source changes a URL and possibly the style file. Estimated hours to days.

Sources:
- https://openfreemap.org/ — fetched 2026-11-23 (vendor, the service's own site).
- https://openfreemap.org/tos/ — fetched 2026-11-23 (primary-docs, terms).
- https://digitransit.fi/en/developers/apis/4-map-api/background-map/ — fetched 2026-11-23 (primary-docs).
- https://digitransit.fi/en/developers/api-registration/ — fetched 2026-11-23 (primary-docs).
