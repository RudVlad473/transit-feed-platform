---
phase: 01-thin-path
plan: 18
subsystem: ui
tags: [deck.gl, trips-layer, maplibre, react, supply-chain, pnpm-overrides, playwright]

requires:
  - phase: 01-thin-path
    provides: console-client map and vehicle table (01-11), real-browser suite against the cluster (01-16, 01-17)
provides:
  - tilted map (pitch 45) opening at zoom 14, where the OpenFreeMap style draws its 3D buildings
  - a fading 120 s trail per vehicle with deck.gl TripsLayer under the vehicle dot, built in the browser
  - exact-version overrides for fflate and image-size in services/console-client/pnpm-workspace.yaml
  - three real-browser checks of the tilted trails view
affects: [phase-2 SERVE-09 WebGL degrade, phase-2 SERVE-08 silent vehicles, verify-phase review-tests]

actuals:
  tokens: 13000
  tasks: 3
  commits: 9

plan_head_before: 3292bc65fb8ae6ec62740be0278a50d547c9c76a
plan_head_after: 57f438dafbf40396452ca6bdd08ae6e6aa50ff09

tech-stack:
  added: ["@deck.gl/geo-layers 9.4.2 (92 transitive packages)", "pnpm overrides fflate 0.7.5 and image-size 2.0.3"]
  patterns: ["trail built in the browser from pushed messages; timeline in seconds from the first valid report", "playhead carried between one-second snapshots by an animation clock", "zoom literal held against the live style by a source-versus-style guard"]

key-files:
  created:
    - services/console-client/pnpm-workspace.yaml
    - services/console-client/src/map/trailPlayhead.ts
    - services/console-client/src/map/trailPlayhead.test.ts
  modified:
    - services/console-client/package.json
    - services/console-client/pnpm-lock.yaml
    - services/console-client/Dockerfile
    - services/console-client/src/App.tsx
    - services/console-client/src/map/VehicleMap.tsx
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/stream/useVehicleStream.ts
    - services/console-client/src/stream/useVehicleStream.test.ts
    - tests/browser/cluster-smoke.spec.ts
    - README.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - docs/adr/tech/0010-console-frontend-and-map-stack.md

key-decisions:
  - "Initial zoom 14 (the building-3d minzoom of the liberty style), not 12.5: below it the style draws no 3D buildings"
  - "Trails stay 3 px at opacity 0.6; the deck.gl example values (2 px, 0.3) were faint against the 3D buildings in a screenshot at zoom 14"
  - "Both advisories closed by exact-version overrides, no ignore entry; neither vulnerable code path is in dist"
  - "A report whose event time does not parse is skipped before the timeline origin is set"

patterns-established:
  - "An override file the Dockerfile copies: pnpm 11 reads settings only from pnpm-workspace.yaml, so the image build needs it for --frozen-lockfile"
  - "A test-only init script (shaderSource wrapper, securitypolicyviolation listener) and a React fiber read give the browser tests a handle without production code"

requirements-completed: [SERVE-10, SERVE-02]

coverage:
  - id: D1
    description: "Trail store: per-vehicle bounded trail (120 s, 120 points), newest event time, non-finite event time skipped"
    requirement: SERVE-10
    verification:
      - kind: unit
        ref: "services/console-client/src/stream/vehicleStore.test.ts#VehicleStore trails"
        status: pass
    human_judgment: false
  - id: D2
    description: "LiveSnapshot published each tick and the playhead function for TripsLayer currentTime"
    requirement: SERVE-10
    verification:
      - kind: unit
        ref: "services/console-client/src/stream/useVehicleStream.test.ts#publishes the trail of a vehicle with the time it was taken, for the map's playhead"
        status: pass
      - kind: unit
        ref: "services/console-client/src/map/trailPlayhead.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Map opens tilted at pitch 45 at a zoom from which the basemap draws 3D buildings"
    requirement: SERVE-10
    verification:
      - kind: e2e
        ref: "tests/browser/cluster-smoke.spec.ts#@live the map opens tilted at a zoom that draws 3D buildings"
        status: pass
    human_judgment: false
  - id: D4
    description: "Trails are visible, fade over about two minutes and end in the vehicle dot"
    requirement: SERVE-10
    verification:
      - kind: e2e
        ref: "tests/browser/cluster-smoke.spec.ts#@live the trips layer is compiled in the page"
        status: pass
    human_judgment: true
    rationale: "The test proves the layer initialises in the shipped bundle; visibility, fading and trail geometry were seen in screenshots, and nothing in the page exposes them to an assertion"
  - id: D5
    description: "Dependency set reviewed, both advisories closed, no console error or policy violation while the trails animate"
    requirement: SERVE-10
    verification:
      - kind: other
        ref: "osv-scanner scan source --config osv-scanner.toml -L services/console-client/pnpm-lock.yaml (exit 0)"
        status: pass
      - kind: e2e
        ref: "tests/browser/cluster-smoke.spec.ts#@live the trails run without a console error, page error or policy violation"
        status: pass
    human_judgment: false

duration: 78min
completed: 2026-11-28
status: complete
---

# Phase 01 Plan 18: The tilted trips view Summary

**Fading 120 s vehicle trails drawn by deck.gl TripsLayer on a pitch-45 map that opens at zoom 14 so the basemap's 3D buildings are drawn, with the 92-package dependency set reviewed, fflate and image-size pinned past their advisories, and three real-browser checks read red under flips.**

## Performance

- **Duration:** 78 min
- **Started:** 2026-11-28T17:20:16Z
- **Completed:** 2026-11-28T18:38Z
- **Tasks:** 3
- **Files modified:** 17 (plan files; a lockfile of 858 added lines is one of them)

## Accomplishments

- The adopted uncommitted implementation was reviewed against SERVE-10 and D-05, then committed: `TripsLayer` (id `trails`) comes before the `ScatterplotLayer` (id `vehicles`), the overlay is still the interleaved `MapLibreOverlay` from `@deck.gl/maplibre`, `@deck.gl/mapbox` is imported nowhere (count 0), the table still reads `live.vehicles`, and `git diff 3d07726 -- services/console-server contracts deploy` is empty (D-04, D-09 unchanged).
- Supply-chain gate cleared for the new dependency: 92 packages reviewed one by one, two HIGH advisories closed with exact overrides, scans clean.
- A real bug found and pinned: a report whose `event_time` does not parse fixed the timeline origin at NaN for the session. Now skipped before the origin is set.
- The first view now draws 3D buildings (zoom 12.5 to 14), seen in a screenshot and held by a test and a guard.
- Three new `@live` browser tests; every one read red under its own flip.

## Task Commits

1. **Task 1: adopt the trails slice** - `727a4ea` (chore: dependency, lockfile, `pnpm-workspace.yaml`, Dockerfile) and `cefb8dd` (feat: store, hook, playhead, layer, tests incl. the non-finite-time cases)
2. **Task 2: look at the real page, close the gap, assert what can be asserted** - `f0c9b44` (fix: zoom 14) and `fdf5f9e` (test: three `@live` tests)
3. **Task 3: keep the docs true** - `57f438d` (docs)

**Plan metadata:** the SUMMARY/STATE/ROADMAP commit follows this file.

Measured `commits: 9` is `git rev-list --count 3292bc6..57f438d`. Five of the nine are this plan's task commits above. The other four landed on `main` from outside this plan while it ran: `027e452`, `80724d3`, `1dfb60a` (engineering-practices docs) and `dfe5604` (CLAUDE.md). They are not this plan's work.

## Dependency review (T-01-46, T-01-SC)

Method: `yq` key lists of `HEAD:pnpm-lock.yaml` and the working copy, `comm -13` gave 92 added name@versions (321 entries against 229, none removed). Each was read with `pnpm view <name>@<version> --json` and `pnpm view <name> time versions --json` (first publish, this version's date, release count, maintainers, repository, install scripts, deprecation, license, attestation). Reachability: a traversal of the lockfile's `snapshots` graph from `@deck.gl/geo-layers@9.4.2` reached 92 of 92 (not `pnpm why` per package). The two override targets (fflate 0.7.5, image-size 2.0.3) were reviewed the same way after the lockfile was regenerated, so the table holds 94 rows; the two 0.7.4 rows are the replaced versions.

Halt conditions checked on all 94 rows, none fired: no install-time script (`preinstall`, `install`, `postinstall`) on any package; none deprecated; none with one release and no repository link; none first published within 30 days of 2026-11-28 with a single maintainer (the newest first publishes are `anynum` 2026-06-09, `is-unsafe` 2026-06-11, `xml-naming` 2026-05-08, `@nodable/entities` 2026-04-14, all one maintainer `amitgupta`, the publisher of `fast-xml-parser`, five to eight months old); registry metadata came back for every package. Notes that are not halts:

- `@mapbox/martini@0.2.0` and `texture-compressor@1.0.2` carry no `repository` field, so they are not "verified" by the plan's rule; both have more than one release. Cross-checks: `gh api repos/mapbox/martini` resolves (not archived, pushed 2026-06-24, mapbox-owned like `@mapbox/vector-tile`); `gh api repos/TimvanScherpenzeel/texture-compressor` resolves (archived since 2022, the npm author field matches the owner). Verdict: reviewed, accepted, flagged here.
- `xml-naming@0.3.1` was published one day before this plan ran (2026-11-27). Its first publish is older than 30 days, so no halt; it is the youngest version in the set.
- No provenance attestation on most packages published before 2025 (recorded, not a halt). `image-size@2.0.3` moved its repository from GitHub to Codeberg (same name and publisher `netroy`).
- As in 01-01, the review covers names, publishers and registry metadata, not package contents.

Columns: package | first published | this version | releases | maintainers | repository | install script | attestation | verdict.

| Package | First published | This version | Releases | Maintainers | Repository | Install script | Attestation | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| @deck.gl/extensions@9.4.2 | 2019-07-03 | 2026-11-24 | 437 | 5 (pessimistress,ibgreen,...) | github.com/visgl/deck.gl | none | yes | verified |
| @deck.gl/geo-layers@9.4.2 | 2019-03-05 | 2026-11-24 | 473 | 5 (pessimistress,ibgreen,...) | github.com/visgl/deck.gl | none | yes | verified |
| @deck.gl/mesh-layers@9.4.2 | 2019-03-05 | 2026-11-24 | 472 | 5 (pessimistress,ibgreen,...) | github.com/visgl/deck.gl | none | yes | verified |
| @loaders.gl/3d-tiles@4.5.5 | 2019-04-10 | 2026-11-17 | 357 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/compression@4.5.5 | 2020-07-29 | 2026-11-17 | 290 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/core@4.4.5 | 2018-12-14 | 2026-08-21 | 394 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/crypto@4.5.5 | 2020-07-29 | 2026-11-17 | 292 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/draco@4.4.5 | 2018-12-14 | 2026-08-21 | 378 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/draco@4.5.5 | 2018-12-14 | 2026-11-17 | 378 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/geoarrow@4.5.5 | 2024-11-11 | 2026-11-17 | 38 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/gis@4.5.5 | 2020-05-06 | 2026-11-17 | 295 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/gltf@4.4.5 | 2018-12-14 | 2026-08-21 | 381 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/gltf@4.5.5 | 2018-12-14 | 2026-11-17 | 381 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/images@4.4.5 | 2019-02-13 | 2026-08-21 | 384 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/loader-utils@4.4.5 | 2019-05-04 | 2026-08-21 | 358 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/math@4.5.5 | 2019-05-20 | 2026-11-17 | 345 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/mvt@4.5.5 | 2020-01-20 | 2026-11-17 | 308 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/schema-utils@4.4.5 | 2024-11-11 | 2026-08-21 | 37 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/schema@4.4.5 | 2021-06-21 | 2026-08-21 | 226 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/terrain@4.5.5 | 2020-02-13 | 2026-11-17 | 307 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/textures@4.4.5 | 2021-01-18 | 2026-08-21 | 246 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/textures@4.5.5 | 2021-01-18 | 2026-11-17 | 246 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/tiles@4.5.5 | 2020-02-28 | 2026-11-17 | 323 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/wms@4.5.5 | 2022-11-24 | 2026-11-17 | 153 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/worker-utils@4.4.5 | 2021-02-25 | 2026-08-21 | 244 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | no | verified |
| @loaders.gl/xml@4.5.5 | 2022-11-24 | 2026-11-17 | 156 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @loaders.gl/zip@4.5.5 | 2019-02-13 | 2026-11-17 | 369 | 8 (pessimistress,kylebarron,...) | github.com/visgl/loaders.gl | none | yes | verified |
| @luma.gl/gltf@9.4.2 | 2023-11-29 | 2026-09-19 | 125 | 7 (pessimistress,ibgreen,...) | github.com/visgl/luma.gl | none | yes | verified |
| @mapbox/martini@0.2.0 | 2019-08-19 | 2020-01-31 | 2 | 14 (mapbox-admin,mapbox-machine-user,...) | NONE | none | no | reviewed, no repository link (not a halt) |
| @mapbox/point-geometry@0.1.0 | 2017-04-21 | 2017-04-21 | 3 | flippmoke | github.com/mapbox/point-geometry | none | no | verified |
| @mapbox/vector-tile@1.3.1 | 2016-08-11 | 2018-03-03 | 13 | 218 (1ec5,aaaandrea,...) | github.com/mapbox/vector-tile-js | none | no | verified |
| @math.gl/culling@4.1.1 | 2019-06-12 | 2026-11-17 | 90 | ibgreen,pessimistress | github.com/visgl/math.gl | none | yes | verified |
| @math.gl/geospatial@4.1.1 | 2019-06-12 | 2026-11-17 | 112 | ibgreen,pessimistress | github.com/visgl/math.gl | none | yes | verified |
| @nodable/entities@3.1.0 | 2026-04-14 | 2026-09-29 | 9 | amitgupta | github.com/nodable/val-parsers | none | no | verified |
| @turf/boolean-clockwise@5.1.5 | 2017-06-30 | 2017-12-10 | 42 | 4 (deniscarriere,tcql,...) | github.com/Turfjs/turf | none | no | verified |
| @turf/clone@5.1.5 | 2017-06-30 | 2017-12-10 | 45 | 4 (deniscarriere,tcql,...) | github.com/Turfjs/turf | none | no | verified |
| @turf/helpers@5.1.5 | 2016-07-06 | 2017-12-10 | 75 | 4 (deniscarriere,tcql,...) | github.com/Turfjs/turf | none | no | verified |
| @turf/invariant@5.2.0 | 2016-07-06 | 2017-12-30 | 65 | 4 (deniscarriere,tcql,...) | github.com/Turfjs/turf | none | no | verified |
| @turf/meta@5.2.0 | 2016-07-06 | 2017-12-29 | 78 | 4 (deniscarriere,tcql,...) | github.com/Turfjs/turf | none | no | verified |
| @turf/rewind@5.1.5 | 2017-05-12 | 2017-12-10 | 42 | 4 (deniscarriere,tcql,...) | github.com/Turfjs/turf | none | no | verified |
| @types/brotli@1.3.5 | 2020-11-03 | 2026-03-06 | 6 | types | github.com/DefinitelyTyped/DefinitelyTyped | none | no | verified |
| @types/crypto-js@4.2.2 | 2016-05-17 | 2024-01-22 | 39 | types | github.com/DefinitelyTyped/DefinitelyTyped | none | no | verified |
| @types/pako@1.0.7 | 2016-05-17 | 2023-11-07 | 28 | types | github.com/DefinitelyTyped/DefinitelyTyped | none | no | verified |
| a5-js@0.10.1 | 2025-04-09 | 2026-09-15 | 30 | felixpalmer | github.com/felixpalmer/a5 | none | yes | verified |
| anynum@1.0.1 | 2026-06-09 | 2026-06-18 | 2 | amitgupta | github.com/NaturalIntelligence/anynum | none | no | verified |
| argparse@1.0.10 | 2012-05-16 | 2018-02-15 | 35 | vitaly | github.com/nodeca/argparse | none | no | verified |
| base64-js@1.5.1 | 2011-11-26 | 2020-11-11 | 23 | beatgammit,feross | github.com/beatgammit/base64-js | none | no | verified |
| brotli@1.3.3 | 2014-09-29 | 2022-06-08 | 11 | devongovett | github.com/devongovett/brotli.js | none | no | verified |
| buf-compare@1.0.1 | 2015-05-09 | 2016-09-30 | 3 | sindresorhus | github.com/sindresorhus/buf-compare | none | no | verified |
| charenc@0.0.2 | 2011-09-18 | 2016-12-22 | 3 | pvorb | github.com/pvorb/node-charenc | none | no | verified |
| core-assert@0.2.1 | 2015-09-28 | 2016-09-30 | 7 | jamestalmage,sindresorhus,vdemedes | github.com/sindresorhus/core-assert | none | no | verified |
| core-util-is@1.0.3 | 2013-08-26 | 2021-08-31 | 4 | isaacs | github.com/isaacs/core-util-is | none | no | verified |
| crypt@0.0.2 | 2011-09-18 | 2016-12-22 | 3 | pvorb | github.com/pvorb/node-crypt | none | no | verified |
| deep-strict-equal@0.2.0 | 2015-09-28 | 2016-06-16 | 3 | sindresorhus | github.com/sindresorhus/deep-strict-equal | none | no | verified |
| draco3d@1.5.7 | 2017-07-21 | 2024-01-17 | 29 | 5 (zhafang,frankgalligan,...) | github.com/google/draco | none | no | verified |
| fast-xml-builder@1.3.2 | 2026-02-25 | 2026-11-13 | 16 | amitgupta | github.com/NaturalIntelligence/fast-xml-builder | none | yes | verified |
| fast-xml-parser@5.12.1 | 2017-01-28 | 2026-11-13 | 203 | amitgupta | github.com/NaturalIntelligence/fast-xml-parser | none | yes | verified |
| fflate@0.7.4 (replaced) | 2020-09-20 | 2022-10-01 | 58 | 101arrowz | github.com/101arrowz/fflate | none | no | verified |
| fflate@0.7.5 (override target) | 2020-09-20 | 2026-07-20 | 58 | 101arrowz | github.com/101arrowz/fflate | none | no | verified |
| h3-js@4.5.0 | 2018-06-18 | 2026-07-01 | 31 | nrabinowitz,isaacbrodsky | github.com/uber/h3-js | none | no | verified |
| ieee754@1.2.1 | 2013-12-28 | 2020-10-27 | 17 | feross | github.com/feross/ieee754 | none | no | verified |
| image-size@0.7.4 (replaced) | 2013-07-02 | 2019-04-23 | 75 | netroy,shinnn,zeke | github.com/image-size/image-size | none | no | verified |
| image-size@2.0.3 (override target) | 2013-07-02 | 2026-09-14 | 75 | netroy | codeberg.org/image-size/image-size | none | no | verified |
| immediate@3.0.6 | 2013-09-17 | 2016-07-28 | 31 | cwmma | github.com/calvinmetcalf/immediate | none | no | verified |
| inherits@2.0.4 | 2011-04-07 | 2019-06-19 | 7 | isaacs | github.com/isaacs/inherits | none | no | verified |
| is-buffer@1.1.6 | 2014-10-31 | 2017-10-25 | 16 | feross | github.com/feross/is-buffer | none | no | verified |
| is-error@2.2.2 | 2015-03-08 | 2019-04-16 | 5 | 4 (jcorbin,kriskowal,...) | github.com/mk-pmb/is-error-js | none | no | verified |
| is-unsafe@2.0.3 | 2026-06-11 | 2026-11-03 | 5 | amitgupta | github.com/NaturalIntelligence/is-unsafe | none | yes | verified |
| isarray@1.0.0 | 2013-05-22 | 2015-12-10 | 9 | juliangruber | github.com/juliangruber/isarray | none | no | verified |
| jszip@3.10.2 | 2013-09-11 | 2026-09-08 | 39 | stuk,jkoops | github.com/Stuk/jszip | none | no | verified |
| ktx-parse@0.7.1 | 2020-12-16 | 2024-07-25 | 25 | donmccurdy | github.com/donmccurdy/ktx-parse | none | no | verified |
| lie@3.3.0 | 2013-08-16 | 2018-03-06 | 47 | cwmma | github.com/calvinmetcalf/lie | none | no | verified |
| long@3.2.0 | 2013-03-12 | 2016-07-22 | 39 | dcode | github.com/dcodeIO/long.js | none | no | verified |
| long@5.3.2 | 2013-03-12 | 2025-04-17 | 39 | dcode | github.com/dcodeIO/long.js | none | no | verified |
| lz4js@0.2.0 | 2016-07-05 | 2016-07-15 | 5 | johnwchadwick | github.com/Benzinga/lz4js | none | no | verified |
| md5@2.3.0 | 2011-08-27 | 2020-08-02 | 7 | coolaj86,pvorb | github.com/pvorb/node-md5 | none | no | verified |
| meshoptimizer@1.3.0 | 2021-08-07 | 2026-09-25 | 20 | zeux | github.com/zeux/meshoptimizer | none | no | verified |
| pako@1.0.11 | 2014-02-19 | 2020-01-29 | 36 | vitaly | github.com/nodeca/pako | none | no | verified |
| path-expression-matcher@1.6.2 | 2026-03-06 | 2026-07-08 | 13 | amitgupta | github.com/NaturalIntelligence/path-expression-matcher | none | no | verified |
| pbf@3.3.0 | 2014-01-14 | 2024-07-03 | 40 | 28 (mbx-npm-ci-production,mbx-npm-ci-staging,...) | github.com/mapbox/pbf | none | no | verified |
| process-nextick-args@2.0.1 | 2015-05-21 | 2019-06-19 | 10 | cwmma | github.com/calvinmetcalf/process-nextick-args | none | no | verified |
| readable-stream@2.3.8 | 2012-07-27 | 2023-02-23 | 106 | cwmma,matteo.collina,nodejs-foundation | github.com/nodejs/readable-stream | none | no | verified |
| resolve-protobuf-schema@2.1.0 | 2014-10-12 | 2018-07-20 | 5 | mafintosh | github.com/mafintosh/resolve-protobuf-schema | none | no | verified |
| safe-buffer@5.1.2 | 2016-01-13 | 2018-04-25 | 11 | feross,mafintosh | github.com/feross/safe-buffer | none | no | verified |
| setimmediate@1.0.5 | 2012-12-31 | 2016-09-12 | 6 | domenic | github.com/yuzujs/setImmediate | none | no | verified |
| snappyjs@0.6.1 | 2016-02-07 | 2021-06-11 | 11 | zhipengjia | github.com/zhipeng-jia/snappyjs | none | no | verified |
| sprintf-js@1.0.3 | 2013-04-03 | 2015-07-10 | 8 | alexei | github.com/alexei/sprintf.js | none | no | verified |
| string_decoder@1.1.1 | 2013-12-03 | 2018-03-30 | 17 | 5 (cwmma,matteo.collina,...) | github.com/nodejs/string_decoder | none | no | verified |
| strnum@2.5.1 | 2021-09-05 | 2026-10-10 | 27 | amitgupta | github.com/NaturalIntelligence/strnum | none | yes | verified |
| texture-compressor@1.0.2 | 2017-11-14 | 2019-11-06 | 31 | timvanscherpenzeel | NONE | none | no | reviewed, no repository link (not a halt) |
| util-deprecate@1.0.2 | 2014-04-30 | 2015-10-07 | 3 | tootallnate | github.com/TooTallNate/util-deprecate | none | no | verified |
| xml-naming@0.3.1 | 2026-05-08 | 2026-11-27 | 4 | amitgupta | github.com/NaturalIntelligence/xml-naming | none | no | verified |
| zod@4.6.7 | 2020-03-07 | 2026-10-12 | 1013 | colinhacks | github.com/colinhacks/zod | none | yes | verified |
| zstd-codec@0.1.5 | 2017-12-31 | 2024-07-27 | 15 | yoshihitoh | github.com/yoshihitoh/zstd-codec | none | no | verified |

## Advisories (T-01-47): both scans before and after the overrides

| Scan | Before (lockfile as adopted, 321 packages) | After (overrides, 321 packages) |
| --- | --- | --- |
| `osv-scanner scan source --config osv-scanner.toml -L services/console-client/pnpm-lock.yaml` | exit 1: fflate 0.7.4 GHSA-px8p-9vwx-vf98 (7.5, fixed 0.7.5) and image-size 0.7.4 GHSA-w3rx-r6r6-pgpr (8.7, fixed 2.0.3) | exit 0, "No issues found" |
| `trivy fs --scanners vuln,secret,license services/console-client` | exit 1: image-size 0.7.4 CVE-2025-71330, HIGH, fixed 2.0.3 | exit 0, 0 vulnerabilities |
| `trivy image --scanners vuln,secret console-client:dev` | not run | exit 0 |
| `hadolint services/console-client/Dockerfile`, `check_image_digests.py` | not run | exit 0 and exit 0 (45 references) |

Pinned by `services/console-client/pnpm-workspace.yaml` (`overrides`: `fflate: 0.7.5`, `image-size: 2.0.3`), copied by the Dockerfile's first `COPY`; the image build's `pnpm install --frozen-lockfile` succeeded (no `ERR_PNPM_*` in the build log). No entry in `osv-scanner.toml` or `.trivyignore.yaml`. The overrides broke neither `tsc`, Vitest nor `vite build`, so the halt checkpoint (accept the advisories or vendor TripsLayer) was not needed. Reachability in the shipped bundle (`vite build`, then a text search of `services/console-client/dist`): the ICNS parser, fflate's unzip code and `image-size`: **no** (searched `icns`, `ICNS`, `unzipSync`, `Unzip`, `inflateSync`, `zipSync`, `image-size`: no hits). One string does ship: `https://unpkg.com/@loaders.gl` in the loaders.gl worker-utils defaults, a CDN URL the page never requests (the request-origin test saw only the console-server and map origins, three runs) and its Content-Security-Policy would refuse.

## Tests shown red by a flip (CLAUDE.md, Test tasks)

Each line was changed with the Edit tool, the test run read red, the exact reverse edit made, `git diff --exit-code -- <file>` confirmed, and the test read green. Client lines that need a build were rebuilt and rolled into the cluster `hsl` before the browser run and again after the restore.

| Test | Production line flipped | Red result | Green after restore |
| --- | --- | --- | --- |
| `vehicleStore.test.ts` | `vehicleStore.ts`: `(trail.timestamps[drop] ?? seconds) < cutoff` changed to `> cutoff` | 9 of 20 failed, among them "drops points older than the trail window behind the newest report" | 20 passed |
| `trailPlayhead.test.ts` | `trailPlayhead.ts`: `snapshot.newestEventSeconds + Math.max(` changed to `-` | 1 of 4 failed: "is the newest event time plus the seconds since the snapshot was taken" | 4 passed |
| `useVehicleStream.test.ts` | `useVehicleStream.ts`: `trails: store.trails(),` changed to `trails: [],` | 1 of 4 failed: "publishes the trail of a vehicle with the time it was taken, for the map's playhead" | 4 passed |
| `vehicleStore.test.ts`, the new non-finite-time cases | `vehicleStore.ts`: the `if (!Number.isFinite(eventMs)) { return; }` guard removed | 2 of 20 failed: timestamps `NaN, NaN` against `0, 5`, and `newestEventSeconds()` NaN against null | 20 passed (53 in the suite) |
| zoom guard | `VehicleMap.tsx`: initial `zoom: 14` changed to `13` | guard exit 1 ("initial zoom 13 building-3d minzoom 14") | exit 0 at 14 |
| `@live the map opens tilted ...` | `VehicleMap.tsx`: `zoom: 13, pitch: 0` (one build) | both soft assertions red: pitch expected 45 received 0; zoom expected >= 14 received 13 | in the 9-test run |
| `@live the trips layer is compiled in the page` | `VehicleMap.tsx`: the `TripsLayer` entry removed from `layers` | red: expected true received false | in the 9-test run |
| `@live the trails run without ...`, layer-fault claim | `VehicleMap.tsx`: `getPath` body replaced by a throw | the console-error assertion went red (deck.gl logs `deck: update of TripsLayer({id: 'trails'}): flip getPath Error: flip getPath` through `console.error`, 761 messages); the page-error list stayed empty, so only the console-error assertion carries this claim | in the 9-test run |
| `@live the trails run without ...`, policy claim | cluster, not source: `kubectl set env deploy/console-server PLATFORM_CSP_EXTRA_ORIGINS=https://other.example.org` | the violation assertion went red: `connect-src blocked https://tiles.openfreemap.org/styles/liberty` (the console-error assertion went red in the same run, for the same blocked fetch) | value restored to the manifest's `https://tiles.openfreemap.org`; the served header diffs identical to the one read before the flip |

The shader test stayed independent of the layer-fault test: in the build with `TripsLayer` removed, the clean-run test stayed green (a missing layer is not an error), so the clean-run test does not claim a layer is present, only that it raises no error. No test stayed green through its own flip. The orchestrator's earlier flips were repeated, not trusted.

TDD note (task 1 carries `tdd="true"`): the new non-finite-time cases were written and read red (`NaN`) before the guard, then green after it, but the plan is `type: execute` and the adopted slice was committed together with them in `cefb8dd`, so no separate `test(01-18)` RED commit exists. The RED classifier (`check tdd-red-evidence`) was not run.

## Evidence for SERVE-10 (task 2, step 6)

Screenshots live under `tests/browser/test-results/`, which is not tracked; the scratch spec that produced the look files was deleted as planned, so `look-*.png` is overwritten by the next suite run. What each shows is recorded here.

| Claim | How it is held | What was seen or not covered |
| --- | --- | --- |
| Tilt (pitch 45) | asserted: `@live the map opens tilted at a zoom that draws 3D buildings`, pitch literal 45 read from the map instance through the React fiber tree (worked on every run: 4 runs) | red at pitch 0; the `pitch: 45` count gate is 1 |
| 3D buildings in the first view | asserted: the same test (zoom >= the `building-3d` `minzoom` 14 read from the live style document) and the source-versus-style guard (exit 0 at 14, 1 at 13); seen: `look-8s.png` at zoom 14 shows extruded grey buildings across central Helsinki | at 12.5 the first look (`look-0s.png`) showed a flat map |
| Trail drawn | seen: `look-48s.png` (0.6 opacity, 3 px) shows blue lines along streets behind the dots, one over water at the lower right; asserted only that the layer is compiled: `@live the trips layer is compiled in the page` (`trips.currentTime` in a WebGL shader source) | the test does not prove a trail is visible |
| Trail fading | seen only: the trail tapers from a dark head to a faint tail in `look-48s.png` | not asserted: nothing in the page exposes opacity or geometry. A pixel or golden-image check would need a pinned tile source and a replayed feed |
| Dot at the head of the trail | seen in `look-48s.png`; by construction `TripsLayer` is first in the `layers` array and `ScatterplotLayer` second | not asserted |
| Attribution visible | asserted: existing `@live attribution is visible in full` (text `OpenFreeMap © OpenMapTiles Data from OpenStreetMap`, not compact); seen in every screenshot | passed in 4 runs |
| Only permitted origins | asserted: existing `@live the page contacts only console-server and the map origin` (30 s observation, outsiders empty) | passed in 4 runs |
| No console error or policy violation | asserted: `@live the trails run without a console error, page error or policy violation` (20 s), each claim read red under its own flip | baseline measured on the adopted build and on the final build: no error, no violation, no filter needed. Warnings seen (attached, not asserted): three MapLibre style-validation warnings from the liberty style (`layers[highway-shield-non-us].filter[1]`, `layers[highway-shield-us-interstate].filter[1]`, `layers[road_shield_us].filter[1]`: "Expected value to be of type number, but found null instead"). No loaders.gl version-mismatch warning appeared |
| Table unchanged | asserted: existing `@live the map canvas and the vehicle table appear`, `@live vehicles move`; seen: the table under the map in every screenshot (623 to 659 rows); `useVehicleStream.test.ts` pins that `vehicles` is still the store snapshot | |

Vehicles in view (projected through the live map, canvas 1248 x 432, 2026-11-28 about 18:00 UTC): at zoom 12.5, 172 of 640; at zoom 14, 55 of 631 and 60 of 623 (two looks). The first view at 14 covers about an eighth of the area, so most vehicles are off screen until the user pans out. Built JavaScript: `dist/assets/index-*.js` 1,884.90 kB (515.20 kB gzip); all assets 2,611,050 bytes; no before figure was taken.

## Choices and their evidence

- **Initial zoom 14.** The liberty style's `building-3d` layer has `minzoom` 14 and `fill-extrusion-height` from `render_height`, read from `https://tiles.openfreemap.org/styles/liberty` on 2026-11-28. The adopted 12.5 showed no building. Recommended and reversible: one constant, and the user can pan out.
- **Trail 3 px at opacity 0.6, not the example's 2 px at 0.3.** Tried at zoom 14: the 2 px / 0.3 trails were barely discernible against the grey buildings (`look-48s.png` of that build); at 3 px / 0.6 they read clearly. The plan's rule (keep unless unreadable) therefore restored the adopted values. The comment in `VehicleMap.tsx` says why.
- **Pitch 45** kept.

## WebGL-off probe (T-01-50, no test added)

A throwaway spec with `--disable-gpu --disable-3d-apis --disable-software-rasterizer` opened the page. `WEBGL_AVAILABLE false`, then: **zero table rows and no map canvas**, no alert element. Console error: `GPUInitializationError: WebGL2 is required to display this map`; page errors: `MapLibreOverlay interleaved rendering requires WebGL2.` and `Cannot read properties of undefined (reading 'destroy')`. So the vehicle table does **not** still render without WebGL2: an uncaught error in the map tree takes the page down. The plan expected to record whether the table survives; it does not. I did not test the pre-01-18 build, and `MapLibreOverlay` was already in it, so this is probably not new, but that is unverified. SERVE-09 (Phase 2) owns the degrade; this is its starting point. Both scratch specs were deleted with `trash-put`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A second non-finite-time case**
- **Found during:** Task 1 (step 4)
- **Issue:** the plan names one case (valid reports after an unparseable one give timestamps 0 and 5). The guard also changes what happens to a vehicle whose only report is unparseable (no trail, `newestEventSeconds()` stays null, the table row stays).
- **Fix:** a second case pins that, so the table behaviour the plan promises ("the report still replaces the vehicle's latest message") is held.
- **Files modified:** `services/console-client/src/stream/vehicleStore.test.ts`
- **Verification:** both cases red without the guard, green with it; 53 passed in the suite (plan expected at least 52).
- **Committed in:** `cefb8dd`

---

**Total deviations:** 1 auto-fixed (1 Rule 1 test addition). **Impact on plan:** none on scope.

## Issues Encountered

- **A flaky Playwright run was my own doing.** The first rolled-build run reported "1 flaky" (the skip-link test failed once with `ENOENT` on a trace file under `test-results/.playwright-artifacts-0` and passed on retry). Cause: I had started the same run in the background twice (the first launch looked as if it had not run), so two Playwright processes shared and cleaned the same `test-results/` directory. A clean single run right after gave 6 passed, no flake, and every later run was single. The failure was not in the page.
- **Four unrelated commits landed on `main` during the plan** (see Task Commits). They touched only docs and CLAUDE.md; nothing of mine conflicted.
- **Cluster state after the CSP flip.** `kubectl set env` wrote the env var into the live Deployment spec (same value as the manifest); the repository is unchanged. A later `kubectl apply -k` or `up_cluster.fish` converges it.

## Known Stubs

None.

## Threat Flags

None. The `shaderSource` wrapper and the `securitypolicyviolation` listener exist only in test init scripts, not in production code. No new endpoint, auth path or schema.

## Left stale on purpose and left alone

- README: the status checklist and the Quick start note are stale in ways unrelated to the map; not touched.
- The orchestrator's and user's pending files stayed out of every commit: `.planning/config.json`, `.planning/state.json` (untracked) and `.planning/STATE.md` (modified before this plan; this plan's STATE update follows in the metadata commit).
- Not run: the full `fish scripts/checks/gate.fish --fast` (about 11 minutes), per the plan; the next `--full` run is where OSV-Scanner and `trivy fs` cover the whole tree. `core.hooksPath` is unset, so no commit ran a hook.
- For verify-phase: `/review-tests` over `vehicleStore.test.ts`, `trailPlayhead.test.ts`, `useVehicleStream.test.ts` and `cluster-smoke.spec.ts`; `01-UAT.md` item 1 (the human look in a non-headless browser, still open).
- The frame rate on a real GPU is unmeasured; headless SwiftShader is not that measurement (ADR 0010 says so).
- Final Playwright run on the restored cluster: 9 passed in 2.9 min, no retry. Vitest: 53 passed (5 files), 4.5 s.

## Next Phase Readiness

- Plan 01-18 is the last plan of the phase's wave 10; the phase is ready for verification with the open items above.
- A vehicle that stops reporting keeps its faded trail in memory until reload (T-01-49 residual, accepted until SERVE-08).

## Self-Check: PASSED

- Files: `pnpm-workspace.yaml`, `trailPlayhead.ts`, `trailPlayhead.test.ts` tracked (`git ls-files --error-unmatch` exit 0); `test -z "$(git status --porcelain -- services/console-client tests/browser)"` exit 0.
- Commits found as ancestors of HEAD: `727a4ea`, `cefb8dd`, `f0c9b44`, `fdf5f9e`, `57f438d`.
- `yq` count of `fflate@0.7.4` and `image-size@0.7.4` in the lockfile: 0; `@deck.gl/mapbox` imports: 0; `git diff --quiet 3d07726 -- services/console-server contracts deploy`: exit 0 (re-run at the end).
- `grep -c 'test("@live '` is 9 (plan: 7 or more); `zoom: 12.5` count 0; `pitch: 45` count 1; zoom guard exit 0.
- Docs acceptance: `A WebGL vehicle layer on a vector basemap` 0, `33 Vitest cases` 0, `pnpm-workspace.yaml` 2 in the Constitution and 1 in the Router, `TripsLayer` 1 in ADR 0010, markdownlint 0 issues in 2 files; the docs commit has no deleted ADR line.
- The Constitution edit was by hand, not by the rushmore skill.

---
*Phase: 01-thin-path*
*Completed: 2026-11-28*
