# Performance of the console's 3D map

The one home of everything about the console's rendering and motion performance: what was decided, what was
measured, the open questions, the changes made so far, and how to measure again. Elsewhere there is only a
pointer: Constitution Section 2 names the command that runs the measurement, and `LESSONS_LEARNED.md` records
the mistakes made on the way, without their numbers. A number here names its date and its conditions, because a
frame time means little without them. A new finding, number or question is added here and nowhere else.

Conditions of every number below unless stated: Chrome for Testing 159.0.8154.6 (Playwright's `chromium-1255`),
headed, WSL2 on Windows, GTX 1660 Ti through Mesa's d3d12 driver (renderer string
`ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce GTX 1660 Ti), OpenGL 4.6)`), 1280 x 800, the console served
by the local k3d cluster with the live HSL feed. This is not the user's Windows browser (open question PQ-3).

Those conditions describe every number dated before 2026-12-09. The local cluster no longer exists: since phase 04.1 the
cluster is the nonprod one on the rented server netcup-hsl, which reads the test broker unless the flag `live-feed` is on
and then HSL's feed (phase 5). A number recorded here keeps the environment it ran on, and "Where the live measurements can run"
says where a new one can.

## Decisions in force

| Date | Decision | Where | How to undo it |
| --- | --- | --- | --- |
| 2026-11-30 | The page removes the basemap style's 15 `symbol` layers (every label and one-way arrow) before MapLibre draws it. The user chose this ("let's do v4") to cut frames dropped while zooming, and asked that the mapping be kept so it can be reconsidered | `BASEMAP.DROPPED_LAYER_TYPES` in `services/console-client/src/pages/live-vehicles/map/basemap.ts`; `removeStyleLayers` in `map/remove-style-layers.ts`; fetched in `map/fetch-basemap-style.ts` | set `DROPPED_LAYER_TYPES` to `[]`: the page then draws the full 47-layer style. If the style cannot be fetched the page hands MapLibre the URL and draws it in full |
| 2026-11-30 | The trail playhead moves through `deck.setProps`, not React state, and DeckGL is built once per style (commit `4477c31`) | the loop in `map/use-frame-loop.ts`; DeckGL built once in `map/vehicle-map.tsx` | not meant to be undone: the React version held the opening view at about 30 frames a second |
| 2026-11-30 | The 3D buildings are hidden below map zoom 14 with `visible: false`, not left out, and the layer has a world `extent` so deck.gl does not destroy its tiles' sub-layers. The user asked for exactly this ("instead of buildings unrendering they get hidden") because zooming in across zoom 14 lagged every time | `BUILDINGS.VISIBLE_FROM_ZOOM` and `BUILDINGS.EXTENT` in `map/buildings.ts`; `visible` and `extent` on the `MVTLayer` in `map/create-buildings-layer.ts`; the zoom comes from `onViewStateChange` in `map/vehicle-map.tsx` | remove `extent` and `visible` from the layer: deck.gl then destroys the layers below zoom 14 and creates them all in one frame on the way back |
| 2026-11-30 | A report whose position repeats the trail's last point, within `trail.max_repeat_seconds` (3 s, `project.toml`) of it, adds no point; a repeat after that holds the vehicle in place and each later repeat moves the hold's end. The user reported vehicles still looking staggered after the 3 s playhead delay; the data showed why | `withPoint` in `services/console-client/src/entities/vehicle/model/vehicle-state.ts`; four cases in `vehicle-store.test.ts` | set `max_repeat_seconds` to `-1`: no repeat is within it, so each repeat starts a hold and the metro's pauses return |
| 2026-11-30 | The trail length is a slider from 10 s to 180 s, the store's retention (commit `8e30a4e`) | `trail-control.tsx` | remove the control; the length is then `trail.seconds` in `project.toml` |

## The basemap layer mapping

The 47 layers of `https://tiles.openfreemap.org/styles/dark` as fetched on 2026-11-30, in drawing order. A
layer is drawn at the zooms from `minzoom` up to below `maxzoom`. "Dropped" is what decision 1 above removes
today. OpenFreeMap can change this style without notice, so re-fetch it before relying on an id here.

| # | Type | Id | Source layer | Min zoom | Max zoom | Now |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | background | `background` | - | - | - | kept |
| 2 | fill | `water` | water | - | - | kept |
| 3 | fill | `landcover_ice_shelf` | landcover | - | 8 | kept |
| 4 | fill | `landcover_glacier` | landcover | - | 8 | kept |
| 5 | fill | `landuse_residential` | landuse | - | 9 | kept |
| 6 | fill | `landcover_wood` | landcover | 10 | - | kept |
| 7 | fill | `landuse_park` | landuse | - | - | kept |
| 8 | line | `waterway` | waterway | - | - | kept |
| 9 | symbol | `water_name` | water_name | - | - | dropped |
| 10 | fill | `building` | building | 12 | - | kept |
| 11 | line | `aeroway-taxiway` | aeroway | 12 | - | kept |
| 12 | line | `aeroway-runway-casing` | aeroway | 11 | - | kept |
| 13 | fill | `aeroway-area` | aeroway | 4 | - | kept |
| 14 | line | `aeroway-runway` | aeroway | 11 | - | kept |
| 15 | fill | `road_area_pier` | transportation | - | - | kept |
| 16 | line | `road_pier` | transportation | - | - | kept |
| 17 | line | `highway_path` | transportation | - | - | kept |
| 18 | line | `highway_minor` | transportation | 8 | - | kept |
| 19 | line | `highway_major_casing` | transportation | 11 | - | kept |
| 20 | line | `highway_major_inner` | transportation | 11 | - | kept |
| 21 | line | `highway_major_subtle` | transportation | 6 | 11 | kept |
| 22 | line | `highway_motorway_casing` | transportation | 6 | - | kept |
| 23 | line | `highway_motorway_inner` | transportation | 6 | - | kept |
| 24 | symbol | `road_oneway` | transportation | 15 | - | dropped |
| 25 | symbol | `road_oneway_opposite` | transportation | 15 | - | dropped |
| 26 | line | `highway_motorway_subtle` | transportation | - | 6 | kept |
| 27 | line | `railway_transit` | transportation | 16 | - | kept |
| 28 | line | `railway_transit_dashline` | transportation | 16 | - | kept |
| 29 | line | `railway_minor` | transportation | 16 | - | kept |
| 30 | line | `railway_minor_dashline` | transportation | 16 | - | kept |
| 31 | line | `railway` | transportation | 13 | - | kept |
| 32 | line | `railway_dashline` | transportation | 13 | - | kept |
| 33 | symbol | `highway_name_other` | transportation_name | - | - | dropped |
| 34 | symbol | `highway_name_motorway` | transportation_name | - | - | dropped |
| 35 | line | `boundary_state` | boundary | - | - | kept |
| 36 | line | `boundary_country_z0-4` | boundary | - | 5 | kept |
| 37 | line | `boundary_country_z5-` | boundary | 5 | - | kept |
| 38 | symbol | `place_other` | place | - | 14 | dropped |
| 39 | symbol | `place_suburb` | place | - | 15 | dropped |
| 40 | symbol | `place_village` | place | - | 14 | dropped |
| 41 | symbol | `place_town` | place | - | 15 | dropped |
| 42 | symbol | `place_city` | place | - | 14 | dropped |
| 43 | symbol | `place_city_large` | place | - | 12 | dropped |
| 44 | symbol | `place_state` | place | - | 12 | dropped |
| 45 | symbol | `place_country_other` | place | - | 8 | dropped |
| 46 | symbol | `place_country_minor` | place | - | 8 | dropped |
| 47 | symbol | `place_country_major` | place | - | 6 | dropped |

By type: 1 background, 9 fill, 22 line, 15 symbol. Layer 10, `building`, draws flat building footprints from zoom
12; deck.gl draws the 3D buildings itself from the same tiles (`BUILDINGS` in `map/buildings.ts`), so the page draws
buildings twice.

What each removal measured is in the next section; the experiments were run by rewriting the style in flight
(`STYLE_EXPERIMENT` in `tests/browser/drivers/perf/frame-baseline.mjs`: `drop-<type>`, `drop-types:<a>,<b>`,
`drop-ids:<id prefixes>`, `bare-map`), so any other grouping can be tried without a code change.

## What was measured, 2026-11-30

Frames over 33 ms are frames that took two display refreshes or more; the headed run counts about 500 to 620
frames per deep cycle. "Run 1, run 2" are two separate runs; a single run varied by a factor of two on one
configuration (56 and then 10 frames over 33 ms in 6 s), so no single run is a result.

### The host and the browser

| Question | Answer | Evidence |
| --- | --- | --- |
| Does Chromium use the GPU by default on this host? | No: SwiftShader (software) | `UNMASKED_RENDERER_WEBGL` read `SwiftShader Device (Subzero)` |
| How does it reach the GPU? | `GALLIUM_DRIVER=d3d12`, `LD_LIBRARY_PATH=/usr/lib/wsl/lib`, `--use-gl=angle --use-angle=gl --enable-gpu`; headless works too | renderer string above |
| What is the floor? | An empty page with only `requestAnimationFrame` holds 16.7 ms frames | p95 16.8 ms over 599 frames |
| Does headless match headed? | No, it understates the lag | opening view: 23 of 279 frames over 33 ms headless, 79 of 157 headed |
| Does presenting through WSLg cost anything? | About 3 s of a 14 s window headed (`RealSwapBuffers`), none headless | trace of the zoom cycle |

### The opening view: fixed

At zoom 13, pitch 45, the opening view held a 33.3 ms median frame (79 of 157 frames over 33 ms). deck.gl's own
readout showed 2 to 3 ms CPU and 5 to 7 ms GPU per frame, so the time was elsewhere. A style with only its
background layer, with all of deck.gl's layers running, gave 4 of 349 frames over 33 ms; dropping the symbol
layers gave 4 of 343; dropping the line or the fill layers changed nothing. The cause was a React state update on
every animation frame re-rendering the map component and with it MapLibre's symbol placement. Fixed in
`4477c31`: about 70 frames over 33 ms before (6 s, headed), then 0, 13 and 6 in three runs after.

### Zooming out and back (zoomed-out case only)

The first zoom cycle went six wheel notches out (about five zoom levels) and six back, never past the opening
view, so it never drew the 3D buildings. It still measured the basemap's cost while far out. Frames over 33 ms in
that cycle, run 1 and run 2, nothing else running:

| Style | Frames over 33 ms |
| --- | --- |
| full, 47 layers | 122, 136 |
| the 22 line layers dropped | 87, 101 |
| the 9 fill layers dropped | 66, 59 |
| the flat `building` fill dropped | 114, 106 |
| `building` and the three land fills dropped | 62, 78 |
| symbols and lines dropped | 41, 51 |
| symbols, lines and fills dropped (background only) | 0, 6 |

### The deep zoom cycle (the 3D buildings on screen)

Four wheel notches in (about 3.5 zoom levels, to about zoom 16.5, where the 3D buildings stand out; a screenshot
at the deepest point shows them), then six out and two in. Frames over 33 ms, over 100 ms and the longest frame:

| Style | Layers | Over 33 ms (run 1, run 2) | Over 100 ms | Longest frame (ms) |
| --- | --- | --- | --- | --- |
| full | 47 | 66, 69 | 6, 5 | 534, 650 |
| V1: no `building`, `aeroway*`, ice and glacier, `boundary*`, piers, one-way arrows, country and state labels, subtle and minor rail | 32 | 62, 89 | 6, 4 | 517, 834 |
| V2: V1 and the three land fills | 29 | 54, 87 | 4, 2 | 517, 584 |
| V4 as an experiment: no `symbol` layers | 32 | 42, 72 (the second run held one 13 s frame, a host hiccup) | 2, 11 | 500, 13307 |
| V4 in the page, deployed (decision 1) | 32 | 45, 45 | 5, 5 | 467, 484 |
| V5: background, water, roads and rails only (no labels, no land fills) | 17 | 35, 39 | 2, 2 | 450, 450 |
| bare map: background only, deck.gl's trails and buildings still drawn | 1 | 11, 9 | 2, 2 | 434, 450 |

Reading: layers that are rarely drawn (V1, V2) do not help; removing the 15 symbol layers (V4) cuts the slow
frames by about a third; V5 by about half; what is left in the bare map is deck.gl's own cost (PQ-6). V4 was
the user's choice; V5 would also lose the land fills (parks, woods, residential areas). Its screenshot at the
deepest zoom showed the 3D buildings, the trails and the road network intact; the two screenshots were not
compared side by side.

### The long stall on the first zoom in

One main-thread `_animationFrame` call of 547 to 722 ms. V8's sampling profile put about 310 ms of it in
`getProgramParameter`, the synchronous wait for a WebGL shader program to finish linking, and the trace showed
145 to 160 ms more waiting on the GPU command buffer (`GetProgramiv`, `WaitForGetOffset`).
The same deep cycle three times in one page, two runs, headed:

| Pass | Over 100 ms (run 1, run 2) | Longest frame (ms) |
| --- | --- | --- |
| 1 | 6, 9 | 517, 584 |
| 2 | 1, 2 | 234, 334 |
| 3 | 2, 1 | 200, 300 |

So a first-use cost, probably a shader compile, is about 250 ms of the largest stall. Compiling the programs at
load is the ceiling of what a warm-up could win (PQ-2).

### The hitches that stay after the first pass

A trace of a later pass (`DEEP=1 WARM_PASS=1 mise run perf:trace-zoom`, full style, 2026-11-30)
listed main-thread tasks of 771, 357, 105 and 54 ms. Inside them: `FireAnimationFrame` 510 ms, of which
`_animationFrame` 370 ms, and V8 sampled self time of 469 ms in an anonymous function at `index-CLr80MZO.js:9`
(a minified build of the console that is no longer the deployed one), 114 ms in `(program)`, 51 ms in
`requestAnimationFrame` and 27 ms in garbage collection. The anonymous function was not identified from that
minified build (PQ-1).

An unminified build of the console, served then in place of the deployed one (now `CONSOLE_MINIFY=false`, "How to
measure"), gave names. Two traces of a warm deep pass, full style, the same day:

| Run | Long main-thread tasks (ms) | What the sampled time was |
| --- | --- | --- |
| 1 | 381, 335, 95, 50 | 275 ms in React's `dispatchContinuousEvent` (the wheel event) inside a V8 interrupt callback (`V8.StackGuard`, `V8.InvokeApiInterruptCallbacks`, 275 ms); then luma.gl `getGLSLUniformBlocks` 43, deck.gl `_getContainerBounds` 34 (a forced layout), polygon `normalizePath` 33, `injectShader` 12, garbage collection 50 |
| 2 | 347 | `_animationFrame` 337 ms with no interrupt: luma.gl `getGLSLUniformBlocks` 41, `injectShader` 19, `createShader` 12, `bindVertexArray` 10, garbage collection 16, `setAttributes` 8 |

So the repeatable part is deck.gl creating shader pipelines inside `_animationFrame` for layers that are new (each
arriving building tile brings its own sub-layers), about 100 to 140 ms of sampled time in each run, in a frame
of 337 to 347 ms. The 275 ms interrupt appeared in one of two runs and is unexplained (PQ-10).

### Zooming in across the building zoom

The user's report: zooming from the flat map into the 3D buildings lagged every time. deck.gl 9.4.2's
`TileLayer.renderLayers` treats a view whose zoom is below the layer's `minZoom` (14) as hidden when the layer
has no `extent`: it sets every tile's cached `layers` to null and returns an empty list, which destroys the
sub-layers' GPU state, and on the way back it creates the layer of every cached tile in one frame (tessellation,
buffers, shader pipelines). Measured with `CROSS_ONLY=1` (two wheel notches in from the opening view, out, in,
out, in; headed; two runs before, three after; longest frame in ms, and long main-thread tasks in the "in" steps):

| Step | Before (run 1, run 2) | After (run 1, 2, 3) |
| --- | --- | --- |
| first in (tiles also arrive) | 550, 534 | 300, 450, 284 |
| out | 50, 34 | 83, 67, 50 |
| in again | 317, 267 | 83, 117, 50 |
| out again | 50, 50 | 50, 67, 50 |
| in a third time | 283, 250 | 117, 100, 67 |
| long tasks in the "in" steps | 543, 319, 279 ms and 534, 281, 256 ms | none in the first two runs' three "in" steps; one of 54 ms in run 2 |

The second "after" run was slow everywhere, even zooming out (24 to 34 frames over 33 ms per step against 2 to 11
in the others): the cluster's own Java processes (Kafka, the operators, the registry) were using the host's CPU
and the load average was 14 to 15 on 4 cores. The first crossing, when the tiles also arrive and the shaders
compile for the first time, is still 280 to 450 ms. Screenshots confirm the behaviour: the map is flat at zoom 13
and the 3D buildings are drawn at about zoom 14.7.

### Vehicles that look staggered

The user recorded the page in their Windows browser (`docs/videos/2026-11-30_15-49-46.mov`, kept on the user's machine and not in the repository, 1920 x 1080, 60
frames a second, 16.45 s, zoomed far in with the Trail slider at 10 s) and said the vehicles looked laggy and
that the 3 s playhead delay (`playhead.delay_seconds`) had not helped. In the stable stretch (8.5 to 16.4 s), a
crop around the pink trail showed no pixel change in 51% of the frames, in runs of up to 47 frames (0.8 s), and
its end moved 0 to 4 px per frame with many zeros. A recording cannot tell a page that missed frames from a
trail that did not move, and the pink is the colour of the metro (`TRAIL_STYLE.COLOURS.metro`). So the stream
itself was captured (`timeout 45 curl -sN http://127.0.0.1:18473/api/v1/vehicle-positions/stream`, 64,817
reports, 1,217 vehicles, 45 s) and analysed with `scripts/feed/analyse_report_capture.py` (deleted since; it
exists at commit `2005162`):

| Question | Answer |
| --- | --- |
| Do reports arrive in bursts? | No: 250 ms bins held 362 reports on average, at most 421, none empty |
| Does the 3 s playhead delay leave a report ahead of the playhead? | For 98% of vehicles: a vehicle's newest report was a median 0.55 s, p90 1.03 s and p99 6.14 s behind the newest of any vehicle |
| How often does a report repeat the position before it? | Buses 23%, trains 24%, **metro 79%, trams 83%** (a metro moves about 50 m every 2 s and repeats the position in between; a tram reports about four times a second at one position) |
| How does a trail head move at 60 frames a second, from those reports? | **Metro: 32% of frames inside a pause of 0.1 to 2.5 s, about 12 pauses per vehicle per minute**; buses, trains and trams 0 to 1% |

So the delay did its job (every vehicle has a point to move towards) and could not fix the cause: the head is
interpolated between two reports, and when both are at the same position it stands still until the next
report moves it. Dropping a repeat within 3 s of the last point makes the head move across the whole interval
between two distinct positions: in the simulation the metro's pauses fell from 32% to 1% of frames (0.4
pauses per vehicle per minute), the other modes unchanged. A repeat past 3 s is a vehicle standing (at a
station, a stop), so the hold is kept and its end follows the latest repeat; the vehicle then leaves when it
moves. The rule is deployed. It was checked by simulation and unit tests, and the page loads at 60 frames a
second with no console errors, but nobody has yet watched a metro on screen with it (PQ-12 is a separate
finding of the same capture).

### Tried and ruled out

- MapLibre's `fadeDuration: 0` on the opening view: no change (about 70 frames over 33 ms both ways).
- Removing the layers that are inactive at the view's zoom (V1, V2): no change.
- deck.gl as the cause of the opening-view lag: ruled out by the background-only style.
- `debounceTime: 200` on the building tile layer: no change beyond noise on the deep cycle (PQ-11).

## Building tiles

`BUILDINGS` in `map/buildings.ts`.

**Zoom.** Heights exist only in zoom 14 tiles: the zoom 13 tile holds one merged polygon with no properties. With
`ZOOM_OFFSET` 1 and a 512 px tile, a map at zoom 12.5 or above reads zoom 14 tiles, and `MIN_ZOOM` 14 keeps it from
asking for the zoom 13 tile.

**Cache cap** (`MAX_CACHED_TILES` 200). deck.gl's default cap is 5 times the tiles selected when a tile is created: 0
below zoom 12.5 and about 20 at zoom 16, so a pan while zoomed in drops the wide view's tiles and a zoom out asks for
them again. deck.gl's tile selection (`_Tileset2D`, 2026-11-29) picks 133 tiles at 1920x1080, pitch 45 and zoom 12.5,
the lowest zoom that has tiles; 200 is 1.5 times that, rounded up to a multiple of 50. At pitch 60 the same view selects
328, which is more than the cap. The 36 tiles of the opening view held 111 KB of decoded arrays each on average and
348 KB at most, so 200 tiles are 22 MB on average and 70 MB at most in typed arrays alone (GPU buffers and polygon
indices were not counted).

**Hidden, not left out** (`VISIBLE_FROM_ZOOM`, `EXTENT`). deck.gl 9.4.2's `TileLayer` treats a view below `minZoom` as
hidden and then destroys every tile's sub-layers, so each zoom in across that level created the layers of every cached
tile in one frame (a 250 to 550 ms stall, 2026-11-30). A layer with `visible: false` keeps its buffers and costs nothing
to show. Giving it an `extent` makes `TileLayer` skip that destroy branch (`!extent` in `renderLayers`); the tiles asked
for are still limited by `MIN_ZOOM`, and the extent is the whole world, so it excludes nothing.

## The trail playhead

The newest event time minus `project.toml`'s `playhead.delay_seconds`, carried forward by the wall clock
(`map/trail-playhead.ts`). Being behind the newest report, `TripsLayer` only interpolates between reports that have
arrived: nothing is extrapolated, and a vehicle silent for longer than the delay stays at its last report. The newest
event time does not advance by exactly the wall-clock second between two snapshots (the messages arrive in bursts), so
taking each snapshot's value at face value moved every trail head by the difference at once, a step a second. The
playhead keeps the offset between event time and the wall clock and closes on each snapshot's by changing its speed
(`playhead.ease`, capped in the code), so a burst is absorbed over several seconds, and it never runs backwards.

Moving the offset itself, even by a share, halted the whole map whenever the move was backwards. Over a 270 s
recording of the processor's output on 2026-12-07, in a simulation, that clock stood still or leapt about 57 times a
minute; on the same reports delivered once a second, never. The user saw both and called the second smooth.

## The past halts' layer (2026-12-26)

Small rings where each Vehicle halted along its drawn trail: a `ScatterplotLayer` of its own
(`map/create-past-halts-layer.ts`), filtered on the GPU by the halt's end, so a frame changes two numbers and uploads
nothing.

Frame intervals of the live view with the layer and with it left out of the frame, 20 s each, two runs each, in one
page, at the opening view with the trail at 180 s:

| Run | Layer | Frames | p50, p95, p99, max (ms) | Frames over 33 ms | Long tasks |
| --- | --- | --- | --- | --- | --- |
| 1 | with | 1199 | 16.7, 16.8, 16.8, 16.8 | 0 | 0 |
| 1 | without | 1199 | 16.7, 16.8, 16.8, 16.8 | 0 | 0 |
| 2 | with | 1199 | 16.7, 16.8, 16.8, 16.8 | 0 | 0 |
| 2 | without | 1199 | 16.7, 16.8, 16.8, 16.8 | 0 | 0 |

Conditions: this host's GPU (NVIDIA GeForce GTX 1660 Ti) in a visible window inside WSL, not the user's browser;
nonprod's test broker replaying 12 minutes of HSL's public feed recorded that morning, a Saturday and a holiday, with
395 to 398 Vehicles and about 280 past halts within their trails. Every frame held the display's 60 Hz, so the reading
shows that the layer drops no frame here and says nothing of its cost below one frame. A weekday peak has not been
tried.

The replay is a way to look at live motion without prod or the flag `live-feed`: record `mqtt.hsl.fi`, move each
message's times to now, and publish it to the test broker inside `mise run nonprod:run`.

## The history console's page (2026-12-26)

Frame intervals of `frame-baseline.mjs` for the live view before and after phase 06.1: the client built at
`dd895cfc` and the client with the history cursor, the full-window map and the map controls. Each build was served
from disk over `http://127.0.0.1:18473`, so one nonprod server answered both, while the test broker replayed
12 minutes of HSL's public feed recorded that afternoon. GPU: NVIDIA GeForce GTX 1660 Ti, under WSL.

Headless Chromium (`HEADLESS=1`, ANGLE over OpenGL ES 3.1), 17:18 to 17:21, 1-minute load about 1. **A headless
reading understates lag: it compares the two builds and does not show that the page is smooth.**

| Build, run | Phase | Frames | p50, p95, p99, max (ms) | Frames over 33 ms | Long tasks |
| --- | --- | --- | --- | --- | --- |
| before, 1 | 10 s of motion | 600 | 16.7, 16.7, 16.8, 16.8 | 0 | 0 |
| before, 2 | 10 s of motion | 600 | 16.7, 16.8, 16.8, 16.8 | 0 | 0 |
| after, 1 | 10 s of motion | 596 | 16.7, 16.7, 16.8, 200 | 2 | 2 |
| after, 2 | 10 s of motion | 582 | 16.7, 16.8, 50, 83 | 8 | 2 |
| before, 1 | zoom out and in | 546 | 16.7, 16.8, 33, 67 | 6 | 0 |
| before, 2 | zoom out and in | 552 | 16.7, 16.8, 33, 83 | 4 | 0 |
| after, 1 | zoom out and in | 538 | 16.7, 16.8, 50, 100 | 10 | 0 |
| after, 2 | zoom out and in | 519 | 16.7, 33, 50, 333 | 14 | 0 |
| before, 1 and 2 | 10 s of motion after the zoom | 599 | 16.7, 16.8, 16.8, 16.8 | 0 | 0 |
| after, 1 and 2 | 10 s of motion after the zoom | 599 | 16.7, 16.7, 16.8, 16.8 | 0 | 0 |
| after, once | 10 s of a past view | 574 | 16.7, 16.8, 16.8, 233 | 2 | not read |

The page after the phase loses a few frames more than the page before it in its first seconds and while it zooms, by
more than the two runs of either differ. In steady motion after the zoom the two are the same.

A visible window (ANGLE over OpenGL 4.6), 16:48 to 16:55, while another session loaded the machine (1-minute load
9 to 14). The same builds, two runs each:

| Build | 10 s of motion: frames, p95 (ms), long tasks | Zoom: frames over 33 ms | After the zoom: p95 (ms) |
| --- | --- | --- | --- |
| before | 577 and 595, 17 and 17, 0 and 0 | 50 and 54 | 33 and 33 |
| after | 146 and 251, 217 and 100, 23 and 13 | 90 and 104 | 33 and 17 |

The first column is far worse after the phase, with long tasks up to 673 ms. The quiet headless runs do not repeat
it, and they cannot rule it out in a window.

**Not verified:**

- Whether the page is smooth in a window on a quiet machine, and in the user's own browser.
- What the difference comes from. The backdrop blur lies on two elements of the live view (the map's two buttons).
  A run with it off was made under a load of 5 to 29, with stalls of up to 24 s, and says nothing. The blur stays.

## Open questions

Each question says what would answer it. Close one by moving it to "Answered" with the date, the number and
the commit; do not delete it.

| ID | Question | What would answer it | Status |
| --- | --- | --- | --- |
| PQ-1 | What holds the long main-thread tasks of a later pass (771 and 357 ms in the first trace)? | An unminified build, traced twice (`CONSOLE_MINIFY=false`, `DEEP=1 WARM_PASS=1`) | answered in part 2026-11-30: deck.gl creating shader pipelines for new tile layers inside `_animationFrame` (337 to 347 ms frames); the first trace's 469 ms anonymous function was not reproduced by name, and a 275 ms interrupt in one run is PQ-10 |
| PQ-2 | Is warming the shaders at load worth it? The ceiling is about 250 ms, once, on the first zoom in; the cost is a blank start while a hidden deep render compiles them | Prototype it and run the deep cycle (`DEEP_ONLY=1`) before and after; look at the first-paint delay | open, not built (2026-11-30: judged poor value) |
| PQ-3 | Do these numbers hold in the user's Windows browser? It draws through ANGLE on Direct3D directly; this host draws Mesa OpenGL over Direct3D 12, and its shader compile may be the slow part | Record a DevTools performance trace of the same zoom in Windows Chrome, or point `frame-baseline.mjs` at it through the DevTools protocol; read the renderer string first | open |
| PQ-4 | After V4, what do the roads and the water cost? V5 against V4 and the bare map suggest about 25 slow frames per deep cycle come from the 22 line layers and the water fill | Merge or drop the casing and inner road layers, or reduce line cost, and re-run the deep cycle; compare with the V4 row | open |
| PQ-5 | Is losing every label the right trade? Place names show only below zoom 14 to 15 and street names show when zoomed in; V4 drops all of them | Measure a style that keeps only `place_*` (11 layers) or only the street names; show the user screenshots | open: the user chose V4 and asked to revisit later |
| PQ-6 | What does deck.gl's 3D building layer cost on its own? The bare map still has 9 to 11 slow frames and one stall of about 450 ms per deep cycle | A debug switch that turns the `MVTLayer` off, then the deep cycle on the bare map; trace main-thread tessellation when a tile arrives | open |
| PQ-7 | How does the page behave on a device with no GPU (software WebGL)? Nothing is measured there | The to-do `.planning/todos/pending/2026-11-30-test-and-optimize-the-console-on-devices-with-no-gpu.md`: a software mode in the frame-time script, then a conditional lean mode | open |
| PQ-8 | Do MapLibre's engine settings help (pixel ratio while zooming, the tile cache size, pending tile requests)? | Try each against the deep cycle | open, not tried |
| PQ-10 | What is the 275 ms V8 interrupt callback (`V8.InvokeApiInterruptCallbacks`) that held React's `dispatchContinuousEvent` in one of two warm-pass traces? It may be the tracing and profiling, or a real stall: the untraced frames of later passes also reach 200 to 334 ms | Trace again without the CPU profiler category; compare the untraced longest frames of `DEEP_REPEAT=3` on the unminified build | open |
| PQ-11 | Can the shader-pipeline creation for each arriving building tile be cut? Untried ideas, none checked against the deck.gl 9.4.2 docs: a debounce on the tile layer's requests while the view changes, fewer sub-layers per tile, one merged layer, or keeping the tile layers alive across a zoom (the cache of 200 tiles already helps a zoom back out) | Read the `TileLayer` and `MVTLayer` props in the deck.gl docs for the installed version, try one, run the deep cycle twice | open. 2026-11-30, read from the installed 9.4.2 typings and source: `TileLayer` has `debounceTime` (default 0, "queue tile requests until no new tiles have been requested for at least `debounceTime` ms"); with `extruded: true` a building tile makes one fill sub-layer (`GeoJsonLayer` skips the stroke layer when extruded), so "fewer sub-layers per tile" does not apply. Tried `debounceTime: 200` on the buildings layer, deployed, `DEEP_REPEAT=3` twice against the V4 baseline (frames over 33 ms: pass 1 53 and 36 against 38 and 33, pass 2 24 and 37 against 28 and 25, pass 3 17 and 28 against 30 and 30; longest frame of passes 2 and 3 200 to 300 ms against 217 to 250 ms): no change beyond the run-to-run noise, reverted. Not tried: other values, a merged layer, keeping tile layers alive across a zoom |
| PQ-12 | Why do reports reach the platform about 11 s after their own timestamp, and why does that lag grow? In the 45 s capture every mode had a median arrival lag (ingest time minus event time) of 11.0 to 11.4 s, p99 13 s, maximum 55 s, and it grew 4.3 s per minute over the capture; the ingest pod's log shows `mqtt_disconnected` and reconnects. The map therefore shows positions about 11 s old | Compare a report's `tst` with the wall clock on arrival at the broker (`mise run feed:sample`, whose `tst` beside the payload's own is the arrival time), watch the ingest pod's CPU and its MQTT client's backlog, and see whether the lag resets at each reconnect. The host's cluster Java processes were using most of its 4 cores at the time | diagnosed 2026-11-30, partly confirmed (session `.planning/debug/pq-12-report-arrival-lag.md`). Causes measured on an evening feed of 500 to 900 reports/s: (1) the ingest pod has no spare CPU: one thread does all per-message work at 0.40 to 0.47 ms a report, capacity 770 to 1,250 reports/s against 1,100 to 1,550/s at busy hours, and it was limited to 500 m with a 100 m request, so after a stall it catches up only 14 to 21% faster than reports arrive; (2) the oversubscribed host freezes the process (memory and IO pressure 93 to 100%, an 8 s uninterruptible wait); (3) a separate 80 s stall of the whole MQTT path ended in `mqtt_disconnected`, and the lag dropped from 76.8 s to 0.2 s at the reconnect, so the lag resets at a reconnect (clean session, QoS 0); its cause is unknown. Not causes: a clock or unit error, a fixed HSL delay, Kafka backpressure, load average alone. Not proven: that the original capture was cause 1, because it was lost. Change made 2026-11-30: ingest CPU request 100 m to 500 m, limit 500 m to 1 core. To confirm at a busy hour (07:00 to 09:00 or 15:30 to 17:00 Helsinki), run `mise run feed:measure-ingest-threads` beside `mise run feed:measure-stage-age`: if the pod's lag grows while the outside client stays under 1 s, cause 1 is confirmed and the change should be compared before and after; if both grow, the path is the cause |
| PQ-13 | Does the repeat rule make the metro and tram heads move smoothly on screen? Verified only by simulation and unit tests | The user watches a metro at a deep zoom, or a screen recording is compared with `docs/videos/2026-11-30_15-49-46.mov` | open |
| PQ-9 | Does the flat `building` fill (layer 10) duplicate deck.gl's 3D buildings at zoom 12 and up, and is it cheap to drop? Alone it removed only 8 and 30 slow frames in the zoomed-out cycle (122 and 136 to 114 and 106) | Drop it from the page's list and run the deep cycle twice | open |

## Earlier changes

What was tried before 2026-11-30, so a similar problem starts from it. The numbers are as recorded when each
change was made (the handoff of 2026-11-29 and the commit messages); the decisions of 2026-11-30 are in
"Decisions in force".

| Change | Commits | Why, and the number that justified it |
| --- | --- | --- |
| The live snapshot is a zustand store over pure functions; the hook applies a second of reports as one batch | `ee8cff7`, `6c62996` | 811 to 894 ms per 11,700 reports one at a time against 30 to 37 ms batched |
| No allocation of a pair per trail point on publish; the playhead eases toward each snapshot's target instead of jumping | `e83e908` | the playhead stands 3 s behind the newest report (`project.toml`, `[playhead]`); the step at a snapshot was not measured |
| History on load is one compact `vehicle-backlog` frame, points kept 3 s apart, a server-wide budget of 1,000,000 held points | `98264b5` to `7df69a6` | an unthinned frame measured 2.85 MB; at 2 s spacing it exceeds what a 1 Mbit/s client takes in the 10 s send timeout |
| Building tiles are parsed in a bundled worker; the tile cache holds 200 tiles | `e43baf3`, `42e5469` | the default asked a CDN for the worker and failed; 200 is 1.5 times the 133 tiles of the lowest zoom with tiles. No frame time was measured for these two |

## How to measure

From the repository root. The two commands below are named in Constitution Section 2; everything else about them
is here. Each runs against nonprod through `cluster.fish run --`, which opens the SSH tunnel itself and refuses while the
flag `live-feed` is on. A run through it therefore sees the test broker's vehicles only (see "Where the live measurements
can run"), and the live-motion phases have nothing live to move.

**The measured page is the working tree's, on this machine** (2026-12-27): `tests/browser/look.ts` builds it and
serves it at `http://127.0.0.1:18474` for the length of a run (`vite.page.config.ts` of the client), and it asks
nonprod's server through the tunnel. Its files no longer pass the tunnel, so a reading of the first load is not
comparable with the earlier ones on this page, which loaded the cluster's page. Frame times are.

**The command.** `mise run perf:frame-baseline` (54 s with the wait for a healthy cluster, 2026-12-10), which runs
`tests/browser/drivers/perf/frame-baseline.mjs`. It needs WSL2 with `/dev/dxg` and the Chromium of
`tests/browser`'s Playwright install. Three phases: live motion for 10 s, a zoom out and back in over six wheel
notches each way, live motion again. Each prints frame-interval p50, p95, p99 and max in ms, the frames over 33 ms
and over 100 ms, long tasks and deck.gl's `?metrics` line. It has no pass or fail, and no gate step.

**Trust the renderer line first.** Chromium's default on this host is SwiftShader (software), whose frame times
mean nothing for a WebGL page. The probe prints `UNMASKED_RENDERER_WEBGL` and exits 1 without measuring unless
it contains `NVIDIA`. Headless reaches the GPU too, but understates the lag (numbers in "The host and the
browser"), so a window is opened by default, which is closer to what a user sees.
An empty page with only `requestAnimationFrame` holds 16.7 ms frames: a result near that is not the browser's.

**A look of your own.** Both commands are probes: modules that `mise run probe:look <module> [arguments]` runs in the
window of `tests/browser/drivers/perf/visible-window.ts`, which sets `GALLIUM_DRIVER=d3d12`,
`LD_LIBRARY_PATH=/usr/lib/wsl/lib` and the GPU arguments. A probe exports `probe(visibleWindow, args)` and holds
only its own steps. The window gives it `page`, `open(path)` (call it after setting any route), `pageErrors`,
`consoleMessages`, `takeScreenshot(name)`, `findDeck()` (the map's deck.gl instance) and `readRenderer()`.
Screenshots go to a new folder per run under `tests/browser/test-results/look/`. The run exits 1 when the probe
throws or the page threw.

```js
export const probe = async (visibleWindow) => {
    await visibleWindow.open();
    await visibleWindow.page.waitForTimeout(5000);
    console.log(await visibleWindow.takeScreenshot("opening-view"));
};
```

**Variants of `frame-baseline.mjs`**, all environment variables:

| Variable | Effect |
| --- | --- |
| `HEADLESS=1` | no window; not for judging lag |
| `WARMUP_MS` | wait before the first measurement (default 3000) |
| `OPENING_ONLY=1` | measure the opening view for 6 s and stop |
| `ZOOM_OUT_FIRST=1` | measure the opening view, then each zoom-out notch |
| `ZOOM_STEPS=1` | add motion at each of eight zoom-in notches |
| `INPUT_FIRST=1` | move the pointer over the map before the first measurement |
| `DEEP_ONLY=1` | the deep cycle only: four notches in (about zoom 16.5, where the 3D buildings stand out), six out, two in; `DEEP_REPEAT=3` repeats it in one page, so a first-use cost shows only in the first pass |
| `CROSS_ONLY=1` | crossing the building zoom: two notches in from the opening view, out, in, out, in, each with its own statistics. A zoom in that lags every time and a zoom out that does not points at something created on the way in |
| `SHOTS=1` | save a screenshot at the deepest point (`DEEP_ONLY`) or after each step (`CROSS_ONLY`) into the run's folder. Look at it before reading the numbers: a run that never reached the buildings proves nothing about them |
| `STYLE_EXPERIMENT` | rewrite the map style in flight to find which layers cost frames: `drop-<layer type>`, `drop-types:<a>,<b>`, `drop-ids:<id prefix>,<id prefix>` or `bare-map`; the style is `https://tiles.openfreemap.org/styles/dark`, so its layer ids come from `curl -s` on that URL |
| `CONSOLE_URL` | measure another address, such as the page on Vercel; nothing is then built or served here |

The plain zoom phase goes out and back to the opening view and never shows the 3D buildings; use `DEEP_ONLY` or
`CROSS_ONLY` for them.

**Where the time goes: `mise run perf:trace-zoom`.** A Chromium trace of the zoom, summed by thread
and event name, with the long main-thread tasks listed and the functions V8 sampled inside them. Same renderer
refusal. `DEEP=1` zooms in first as `DEEP_ONLY` does; `WARM_PASS=1` runs the sequence once untraced, so a
first-use cost such as a shader compile is not in the trace; `LONG_MS` is the shortest task listed (default 50);
`TOP` sets how many event rows print; `HEADLESS=1` runs headless; `TRACE_OUT=<file>` keeps the raw trace.
Headed runs include the present through WSLg (`RealSwapBuffers`), which headless does not, so read the page's own
cost from the `WebGL` rows of `CrGpuMain`. `CONSOLE_MINIFY=false` builds the page unminified for the run, so
function names are readable.

**Motion that looks staggered is a question about the data before the renderer.** Capture the stream
(`timeout 45 curl -sN http://127.0.0.1:18473/api/v1/vehiclePositions:stream > /tmp/stream.txt`) and read the
`data:` lines of its vehicle-position events (those with an `event_time`) with `duckdb` or `jq`. Four questions
answer it: how late each report arrives after its own timestamp and whether that grows; how often each vehicle
reports, per mode, and what share repeats the position before it; whether the playhead delay leaves every
vehicle a report to move towards; and how a trail head moves at 60 frames a second with and without the repeats
`trail.max_repeat_seconds` drops. The 2026-11-30 answers are the table above. The script that computed them,
`scripts/feed/analyse_report_capture.py`, was deleted in phase 04.2 and exists at commit `2005162`. A screen
recording (`docs/videos/`) can be read frame by frame with `ffmpeg`, but cannot tell a page that missed frames
from a trail that did not move.

**Hygiene.** Run each configuration at least twice and keep both numbers: one configuration gave 56 and then 10
frames over 33 ms in 6 s. Start nothing else while it runs; a lint, a Docker build or the cluster's own Java
processes on this 4-core host with about 3 GB free change a frame time more than most changes under test. Discard
a run that overlapped other work instead of averaging it.

**The order that found the causes so far**, each step ruling something out: the blank-page floor (the browser);
the same phase with the whole style removed (`bare-map`, so deck.gl); one layer type at a time (the symbol
layers); then the code that renders the map. For a lag that happens on every zoom in and never on a zoom out,
read the library's source for what happens on the way in. For staggered motion, the data first.

**A change of the page needs no deploy before it is measured**, since each run builds the working tree's. A change
of a service does: `mise run nonprod:deploy` builds the working tree's images on the server, pushes them to the
registry beside the cluster and rolls the services out, uncommitted edits included.

**This host is not the user's.** The WSL path is Mesa OpenGL over Direct3D 12 and the user's Windows browser
uses ANGLE on Direct3D directly, so an absolute number here is evidence for a comparison between two builds,
not a promise about the user's frame rate (PQ-3).

## Reading the live readings

The observability floor (phase 01.1) puts the platform's own readings in Prometheus, the logs in files and the
frame readout in the page. What each reading is, how to read it and what it does not say is here; the figures
measured with them are in `.planning/phases/01.1-observability-floor/01.1-MEASUREMENTS.md`. Prometheus has no
Service outside the cluster, so every query goes through the API server's service proxy.

**Prometheus.** From the repository root, one instant query is one command, which opens the tunnel itself and takes
no lock (it reads through the API server's service proxy, URL-encodes the query and prints one line per series,
`{label="value",...} value`; it exits 1 when the query matches no series or Prometheus refuses it):

```fish
mise run nonprod:metric '<query>'
```

`mise run nonprod:status` lists the pods with readiness, restarts and UID, and
`mise run nonprod:stream <seconds>` prints the console's live stream for that long; neither takes the cluster lock.

Each query below returned a series on 2026-12-01 against the then-local cluster; the dropped-reports and processor-memory rows returned theirs on 2026-12-06 (23:33 UTC), and the row for how far behind the processor is on 2026-12-23 against nonprod, and the row for OOM kills on 2026-12-24 against nonprod.

| Reading | Query | What it is |
| --- | --- | --- |
| Staleness | `staleness_seconds` | seconds since the newest Position report console-server consumed, by its own clock; about 0.03 when the Feed flows, 18.97 to 22.93 as sampled every 5 s during the four 20 s ingest stops |
| p95 Stage age per stage | `histogram_quantile(0.95, sum by (le, stage) (rate(stage_age_seconds_bucket[5m])))` | the stages are `ingest_receipt`, `after_produce` and `console_receipt`, each from the report's Event time |
| Clamped share per stage | `sum by (stage) (stage_age_clamped_total) / sum by (stage) (stage_age_seconds_count)` | the share of samples set to 0 because the age came out negative |
| SLI | `hsl:report_reached_console_within_5s:ratio_1h` | the share of reports that reached console-server within 5 s of Ingest time over one hour; computed from `ingest_to_console_seconds`, so it ends at console-server and not at the browser |
| Reports dropped by the processor, by reason | `sum by (reason) (increase(position_reports_dropped_total[10m]))` | the reports `refinement-processor` left out of the Clean event log in 10 minutes, one series per reason (`too_old`, `duplicate`, `not_newer`, `same_position`, `impossible_jump`, `undecodable`); Prometheus keeps this counter and `query_offsets_behind_latest`, and no other series from the processor |
| How far behind Kafka the processor is | `query_offsets_behind_latest` | per streaming query (`query`), the records the bound of its latest batch left waiting in Kafka when the batch was planned: 0 is caught up, no series means the query has not reported, and records that came after the planning are not in it (`ADR-tech-0018`, amended 2026-12-23); `max_over_time(query_offsets_behind_latest[1h])` shows a backlog that is over |
| Processor memory | `max_over_time(container_memory_working_set_bytes{namespace="hsl-platform",container="refinement-processor"}[10m])` | the processor pod's working set, which includes page cache charged to its cgroup; the bars are in "Reading the processor against the target" below |
| Ingest CPU against its limit | `rate(container_cpu_usage_seconds_total{namespace="hsl-platform",container="hfp-feed-ingest"}[1m]) / on (namespace, pod, container) (container_spec_cpu_quota{namespace="hsl-platform",container="hfp-feed-ingest"} / on (namespace, pod, container) container_spec_cpu_period{namespace="hsl-platform",container="hfp-feed-ingest"})` | 1 is the whole 1-core limit; the plain division returns nothing because the usage series carries `cpu="total"` and the quota series has no `cpu` label |
| Ingest CFS throttled share | `rate(container_cpu_cfs_throttled_periods_total{namespace="hsl-platform",container="hfp-feed-ingest"}[1m]) / rate(container_cpu_cfs_periods_total{namespace="hsl-platform",container="hfp-feed-ingest"}[1m])` | the share of scheduling periods in which the pod was throttled |
| OOM kills on the server | `increase(node_vmstat_oom_kill[1d])` | processes killed for memory in a day, not containers: a killed container counts once for each of its processes, and once more for the one the kernel chose first (Linux 6.12; a container of one process counts 2); `increase` extrapolates, so read the figure rounded; it is the whole server's, so the Prometheus of either cluster shows the kills of both; the count starts at 0 again when the server boots |

**OOM kills: when, and which container.** The time of the last kill, in Unix seconds:

```promql
max_over_time(timestamp(node_vmstat_oom_kill > min_over_time(node_vmstat_oom_kill[2m]))[7d:1m])
```

It is up to about two minutes late, and there is no series when there was no kill in the 7 days Prometheus keeps. With
that figure in place of both `T`s, the next query lists the containers that ended around then, each with its highest
sampled memory:

```promql
max_over_time(container_memory_working_set_bytes{container!=""}[10m] @ T) unless container_memory_working_set_bytes @ T offset -6m
```

- Wait until two minutes after `T`, or containers that still run are listed.
- A container that a deploy replaced or that went with a deleted pod in those minutes is listed too.
- Compare the memory with the container's limit, knowing that it is a sample every 15 s: a container that fills its
  memory between two samples reads low (the test kill's read 5.9 MB against a limit of 32 MiB).
- When nothing is listed, no container of `hsl-platform` in this cluster ended then: the kill was in another namespace,
  in the other cluster or outside both.

No series names the killed container itself: cAdvisor's own counter stays 0 under k3d (see the comment at the job
`cadvisor` in [`prometheus.yml`](../../deploy/base/prometheus/prometheus.yml)).

Read an Event-time Stage age beside its clamped share. Report timestamps come out ahead of the host's clock (the
median age column of the cost script reads about -0.45 s in most windows; whether the host's clock is behind or the
vehicles' are ahead was not isolated), so most of those ages are negative and set to 0: 84.3 to 84.5 % of the samples of the three stages in
the plan 10 reading, and 57.9 % in the minute after the ingest restarted. With that share, the median is the lower
edge of the lowest bucket and not a measured age; only the tail (the p95) shows the unclamped reports.
`ingest_to_console_seconds` uses one clock and is not clamped, which is why the SLI reads it.

From phase 3, console-server reads the Clean event log, not the raw one. The `after_produce` and `console_receipt` ages and `ingest_to_console_seconds` therefore include the refinement processor's batch wait and its write, and a reading taken before the cut-over is not comparable with one taken after it. Readings in this document dated before 2026-12-06 were taken with console-server on the raw log. The processor drops duplicate and impossible reports, so the count of reports reaching console-server is also lower than the count the ingest produced; the drop counter above says by how much and why.

**What the meters record** (`StageAgeMetrics`). The ages come from the timestamps every record already carries, so
no schema changes and the ingest does no timing of its own. The age at a stage is a Timer `stage.age`, exported as
`stage_age_seconds`, with the fixed tag `stage`, never a vehicle, route or operator, whose values are unbounded. The
three stages are the ingest receipt, after the Kafka produce and the console-server receipt, each counted from the
report's Event time. A fourth Timer, `ingest.to.console`, is the time from Ingest time to the console-server receipt:
it is not an age from Event time, so it is not a stage. The buckets are service-level objectives, the 5 s bound of the
delivery objective among them, so the share of reports within a bound is a ratio of two counters. Every series is
registered at construction, so it exists before the first record. A vehicle's clock can be ahead, so an age can be
negative; a Timer drops a negative amount, so it is recorded as zero and counted in `stage.age.clamped`, and the bad
clock stays visible. An age beyond ten years is recorded as ten years, so an absurd Event time cannot overflow the
Timer. The Staleness gauge is the seconds from the newest live Ingest time to the moment of the scrape, so once a live
record has arrived it keeps rising while the ingest delivers nothing. It is NaN until the first live record of this
process: a history record does not seed it, so after a restart with the feed already dead it stays NaN, which reads as
no data and not as a rising value, and no threshold on it can fire.

**The log files.** Fluent Bit writes the `hsl-platform` containers' lines to `container.log` and its rotated
siblings in the `logs` directory of the PVC `fluent-bit-logs`, which k3d keeps on the node under
`/var/lib/rancher/k3s/storage/`. On nonprod the node is the container `k3d-hsl-server-0` on netcup-hsl, so the
directory is streamed out with `tar` over SSH into a scratch directory in the repository (`build/` is git-ignored;
run on 2026-12-09: exit 0, one rotated file of 100 MB) and read with `duckdb`; remove the copy afterwards:

```fish
set pvc (ssh netcup-hsl "docker exec k3d-hsl-server-0 sh -c 'ls -d /var/lib/rancher/k3s/storage/*_hsl-platform_fluent-bit-logs'")
mkdir -p build/obs-probe; and ssh netcup-hsl "docker exec k3d-hsl-server-0 tar -C $pvc -cf - logs" | tar -C build/obs-probe -xf -
duckdb -c "select count(*) as n, min(time), max(time) from read_json_auto('build/obs-probe/logs/container.log*', ignore_errors=true) where filename like '%hsl-dual-0_hsl-platform%' and time < '2026-12-01T14:39:59Z'"
trash-put build/obs-probe
```

A line holds `time` (the CRI log time), `stream`, `log` (the text) and `filename`, which carries
`<pod>_<namespace>_<container>-<id>`; `_p` is the CRI partial flag. The example is plan 10's check that the logs of the
period before the Kafka pod deletion survived it: it printed 4,867 lines, the newest at 14:39:12Z. Rotated files are
plain text, so `grep` works too. console-server's lines are ECS JSON objects (plan 04.2-25), so its `log` field holds
a JSON string: `json_extract_string(log, '$.message')` and `json_extract_string(log, '$.log.level')` read its text and
level (run on 2026-12-11 over the three newest lines of the PVC: the text and `INFO` came out), and a `grep` for the
text of a message still matches unless the message holds a double quote, which is stored as `\"`.

**The `?debug=1` readout.** Open the console with `?debug=1` (`?metrics` still works as an alias, kept for
`frame-baseline.mjs`). Every 5 s the page shows one line, `frame p95 <n> ms | frame max <n> ms | draw median <n> ms`,
and writes the same line with `console.log`, so DevTools or Playwright can capture it. Frame p95 and max come from
a `requestAnimationFrame` loop; the draw median is the time from a report's arrival in the page to the frame that
drew it. A figure reads `n/a` when its window held under 30 frames or no draws, which is what the software renderer
of the default Playwright browser prints. There is no age-at-draw figure, because the map runs 3 s behind the
newest report by design. Nothing is sent to the server. On 2026-12-01 one headless GPU session printed
`frame p95 16.7 ms | frame max 16.8 ms | draw median 607 ms` in a steady window; these are readings from one session,
not a result. The numbers of the readout are a measurement for the person reading them, never a pass criterion: a
frame time depends on the GPU, the host load and the tab. So `tests/browser/specs/page-load/debug-readout.spec.ts` checks only that the
line appears with `?debug=1` and has the documented shape (`n/a` is accepted), and that it does not appear without;
it runs on nonprod in the browser suite's `page-load` project (`mise run browser:page-load`), and
`mise run gate:browser` does not name it.

**The ingest's cost per report.** (Taken on the local cluster's live feed; the script reads the host's `/proc`, so it runs
on the host the cluster runs on, against a live feed, which nonprod carries only while the flag `live-feed` is on.)
`mise run feed:measure-ingest-threads 300 10` (`scripts/feed/measure_ingest_threads.py`) divides the ingest
cgroup's CPU cores by the reports per second counted on the stream, over 10 s windows with at least 100 reports per
second. Median 0.362 ms per report before the phase's workloads were deployed (12:31 to 12:36Z) and 0.329 ms after
(14:22 to 14:27Z), each from 29 windows. The two medians are indicative, one run each (D-07): the feed's rate and the host's load
differed between the runs, and a gap of 0.033 ms is smaller than the spread inside one run (0.334 to 0.495 ms before).

**Reading the processor against the target.** The target (phase 3, D-09) is 95% of reports reaching console-server within 5 s of Ingest time, the processor included. SPIKE-06's `Verdict:` line (`docs/spikes/SPIKE-06-pyspark-live-cleaning.md`) sets the bars: under `PASS`, 95% within 5 s (`le="5.0"`) and the processor's working set at most 1,500,000,000 bytes; under `FALLBACK` (D-12), 95% within 10 s (`le="10.0"`) and at most 2,000,000,000 bytes. The reading is taken after at least 10 minutes on the live feed, over 10 minutes: the share of `ingest_to_console_seconds` at or under each bound is `sum(increase(ingest_to_console_seconds_bucket{le="<bound>"}[10m])) / sum(increase(ingest_to_console_seconds_count[10m]))`, and the memory is the processor row above. The 5 s share is recorded whatever the verdict, because the recording rule `hsl:report_reached_console_within_5s:ratio_1h` keeps the 5 s bucket and the target stays 5 s. A share under 0.95 at the verdict's bound, or memory above its bar, is reported to the user and the target is not changed.

Reading of 2026-12-06, 23:33:49 UTC (01:33 in Helsinki), verdict `PASS`, on the live feed with the built processor and console-server on the Clean log. The cluster had been unpaused at 23:22:49 UTC, so the whole 10-minute window is after the resume; it was taken once, by a one-off session script over the queries above that is not kept in the repository.

| Measure | Reading | Bar |
| --- | --- | --- |
| Share of reports within 5 s (`le="5.0"`) | 1 (Prometheus printed `1`; the last `query_range` point, taken shortly after, read 0.9992) | 0.95 |
| Share within 10 s (`le="10.0"`) | 1 | not the bar under `PASS`, recorded as asked |
| Reports in the window | 65,281 | |
| Dropped in the window | 46,914 (`duplicate` 22,761, `same_position` 24,104, `not_newer` 38, `impossible_jump` 12, `undecodable` 0) | |
| Processor working set, `max_over_time` over the window | 1,437,065,216 bytes | 1,500,000,000 bytes |

What the reading does not say:

- The load was low. The window held about 187 raw reports/s (65,281 kept plus 46,914 dropped, over 600 s) at 01:33 local time, against the 1,200 reports/s of SPIKE-06's runs. The reading shows the target met at night load, and says nothing about the daytime peak.
- The memory margin is 62.9 MB, 4.2% of the bar, and the working set includes page cache. SPIKE-06's job pod peaked at 1.32 to 1.34 GB at 1,200 reports/s, so the built processor at 187 reports/s is already higher than the representative job at the higher rate.
- The one-hour SLI (`hsl:report_reached_console_within_5s:ratio_1h`) read 0.889 at the same moment. Its hour included the redeploy, the stack specs in test mode, the live specs and the resume from a pause. The 5 s share per 10 minutes over the two hours before, from `query_range`, read 0.806 and 0.577 (21:34 and 21:44 UTC), no data for three points (the cluster paused), then 0.265 (22:44), 0.998 (22:54), 0.820 (23:14), 0.994 (23:24) and 0.999 (23:34). The windows under 0.95 overlap a deploy, test mode or a resume; I did not isolate which of them delays reports (a restart of the processor replaying from its checkpoint is one candidate, not tested).
- One reading, once; no repeat on another day or at another hour.

**Two shuffle partitions and a higher memory bar (2026-12-07).** With one partition a batch took longer than its 1 s trigger,
so reports reached the page in clumps and the map stuttered. Same host and live feed, one run each, read from the checkpoint:

| Shuffle partitions | Batch start to start, p50 and p90 | Memory peak | CPU periods throttled |
| --- | --- | --- | --- |
| 1 | 1.63 s, 1.89 s | 1.30 GB | 12% |
| 2 | 1.02 s, 1.18 s | 1.62 GB | 46% |

The user accepted the memory and raised the bar (2026-12-07). The processor's bar is now 1,800,000,000 bytes, a figure chosen
by Claude between the reading and the 2 GiB limit. With every service up for 20 minutes: processor working set 1,556,156,416
bytes (`max_over_time`, 15 min), the cluster's node 4.27 GiB, 1.9 GB of the host's 8.9 GB still available with swap full, and
0.956 of reports at console-server within 5 s over 10 minutes. The CPU limit of 2 is now the tighter constraint.

**What is not read.**

- The MQTT socket backlog (the `rx_queue` of the ingest's connection) is not read (D-09); the ingest-receipt Stage
  age and Staleness stand in for it. The `rxq_max_B` column of the cost script is the one direct reading, taken in
  the cost run and not during a stop.
- The browser stage is not in the stored record (D-06): nothing leaves the browser, so the draw delay is only on the
  readout and in the console.
- OBS-04 stops at console-server's receipt, not at the browser.
- Grafana is not deployed, and its memory has no figure.
- Prometheus's memory is one reading at an hour and one at 3 hours of uptime on this host with this phase's workloads (`01.1-MEASUREMENTS.md`, "Memory gate"); it says nothing about the total with Spark, SeaweedFS and DuckDB (Phase 5, SPIKE-04).

## The nonprod loop (2026-12-09)

What the loop of phase 04.1 costs, from plan 09 (`.planning/phases/04.1-remote-nonprod-and-test-loop-on-the-vps/04.1-09-SUMMARY.md`,
"Numbers", with the logs it names). Conditions: the nonprod cluster `hsl` on netcup-hsl (8 cores, 15,998 MB; the k3d node
container capped at 6 GiB), in test mode, the working tree at `8e9a9df`, clean. The idle figures are five samples a minute apart
(13:06 to 13:10 UTC), four minutes of one afternoon and not a day; each deploy time is one run.

Idle, from `ssh netcup-hsl "docker stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}}'"` and
`ssh netcup-hsl "free -m; cat /proc/loadavg"`:

| Reading | Value |
| --- | --- |
| Node container memory (of the 6 GiB cap) | 4.385 to 4.518 GiB |
| Node container CPU (a percentage of one core) | 16.22 to 32.68 %, which is 2 to 4 % of the server's eight cores |
| Server memory used, available | 5,011 to 5,149 MB, 10,848 to 10,987 MB |
| Load average, 1 minute | 0.45 to 0.80 |
| `refinement-processor` restarts, over the samples | 0 (and 0 since its start at 2026-12-08T20:54:26Z) |

Nonprod needs no pause command on these samples: the load never passed 0.80.

`/usr/bin/time -f '%e s' fish scripts/cluster/cluster.fish deploy`:

| Deploy | Total | Services stage (build on the server, push, deploy) |
| --- | --- | --- |
| no change | 48.9 s and 46.2 s | 15 s (second run) |
| a one-line text edit in `staleness-banner.tsx` (console-client) | 85.6 s | 54 s |
| a one-line log-string edit in one console-server source file (its Kafka consumer class at the time) | 161.3 s | 129 s |
| the revert of that edit, its image already in the registry | 64.3 s | 34 s |

The console-server deploy also carried the revert of the console-client edit. A no-change deploy took 25 to 27 s in plan 03,
before it waited on the test broker and registered the schema subjects.

Space: `ssh netcup-hsl 'docker exec hsl-registry du -sh /var/lib/registry; docker system df; df -h /'` read 878.6 MB in the
registry (five repositories), 8.618 GB of build cache (6.016 GB reclaimable) and 23 GB used of 314 GB on `/`. This machine's
clock ran 0.3 to 0.7 s behind the server's (`cluster.fish run` refuses past 2 s).

A reboot of the server: the cluster is healthy again after about 16 minutes and one `cluster.fish deploy`, and Kafka's data and
the schema subjects are gone (the topic's end offset went from 3,018 to 0). One reboot is one sample; `NONPROD.md`
("Known limits") and the todos of 2026-12-01, 2026-12-03 and 2026-12-07 hold the rest.

## Where the live measurements can run

Nonprod reads the test broker unless the flag `live-feed` is on, and then HSL's feed, so it carries live vehicles while the flag is
on. The measurements that need them are the frame time with live motion (`frame-baseline.mjs`, "How to measure"), the ingest's cost
per report (`mise run feed:measure-ingest-threads`, which also reads the host's `/proc`, so it runs on the host the cluster runs on),
the processor's lag and memory against the target ("Reading the processor against the target"), and later SPIKE-03, TUNE-01 and
ACC-02.

They can run on nonprod with the flag on (`mise run nonprod:live-feed on <minutes>`), and not through `mise run nonprod:run`, which
refuses while the flag is on, so a test never publishes fake vehicles beside live ones. `frame-baseline.mjs` is started through `cluster.fish run --` and so has to be reached some
other way, which has not been tried. None of the measurements listed above has been taken on nonprod with the flag on, so the earlier readings stay the ones
taken on the local cluster. The decision of 2026-12-08 that these measurements wait for a prod environment is replaced by the flag
(phase 5; the todo of 2026-12-09 that listed the work it held back is in `.planning/todos/done/`).

Since 2026-12-18 prod reads HSL's feed all the time ([PROD.md](PROD.md)), so a reading that is in Prometheus, such as the
processor's lag and memory, can be taken from prod without touching nonprod's flag. None of the measurements listed above has
been taken on prod, and `frame-baseline.mjs` and `feed:measure-ingest-threads` have not been tried against it.
