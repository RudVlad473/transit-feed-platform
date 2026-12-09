# Saved map files

`../map-origin.ts` answers the browser tests' requests to `https://tiles.openfreemap.org` from these files.

| File | Source URL | Fetched | Bytes |
|------|------------|---------|-------|
| `style-dark.json` | `https://tiles.openfreemap.org/styles/dark` | 2026-12-08 | 20,960 |
| `planet-tilejson.json` | `https://tiles.openfreemap.org/planet` | 2026-12-08 | 19,254 |
| `sprite.json` | `https://tiles.openfreemap.org/sprites/ofm_f384/ofm.json` | 2026-12-08 | 27,737 |
| `sprite.png` | `https://tiles.openfreemap.org/sprites/ofm_f384/ofm.png` | 2026-12-08 | 49,454 |
| `helsinki-14-9326-4742.pbf` | `https://tiles.openfreemap.org/planet/20261122_124456_pt/14/9326/4742.pbf` | 2026-12-08 | 414,838 |

Total: 532,243 bytes.

The tile is the zoom 14 tile under the centre of the console's first view. The tests get it for every zoom and
position, so the map they draw repeats central Helsinki and is not a map of anywhere else.

The style names no glyph file here, because the console drops its symbol layers, the only ones that need fonts.

## How they were recorded

The console on nonprod was opened in headless Chromium with software WebGL, with the context's requests to the map
origin written to a HAR (`routeFromHAR` with `update: true` and `updateContent: "attach"`). The map was left to
load, zoomed out and in with the wheel and panned. The bodies above were copied from the HAR's attachments, which
hold them decompressed. The HAR also listed 171 vector tiles; only the one above was kept.

To record again, repeat this, then change the tile path in `../map-origin.ts` to the one in the new TileJSON.

## Licence and attribution

Map data © OpenStreetMap contributors, under the Open Database License (ODbL) 1.0:
<https://www.openstreetmap.org/copyright>. The tile schema is OpenMapTiles. The files are served by OpenFreeMap.

openfreemap.org, read on 2026-12-08, states:

> Attribution is required. [...] OpenFreeMap © OpenMapTiles Data from OpenStreetMap

> The license of this project is MIT. Map data is from OpenStreetMap. The licenses for included projects are listed
> in LICENSE.md.

> The styles are forked and heavily modified. The map schema is unmodified OpenMapTiles.

The `LICENSE.md` of `hyperknot/openfreemap-styles`, which holds the styles and sprites, read the same day, states:

> The license of this project is MIT. (Copyright (c) 2023 Zsolt Ero)

> OpenMapTiles code is released under the BSD 3-Clause License, design under CC BY 4.0.

> The Maki POI icon set is licensed under CC0 1.0 Universal.

Neither page names the dark style or the `ofm_f384` sprite by itself.
