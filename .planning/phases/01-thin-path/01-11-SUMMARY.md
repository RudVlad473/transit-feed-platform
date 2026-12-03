---
phase: 01-thin-path
plan: 11
subsystem: console-client
tags: [react, typescript, vite, maplibre, deck.gl, ajv, json-schema, wcag, dockerfile]
requires: [01-01, 01-07]
provides:
  - services/console-client, a strict-TypeScript React page: EventSource stream, Ajv-validated messages, accessible text table, MapLibre map with OpenFreeMap style and expanded attribution, deck.gl vehicle layer
  - src/contracts/vehicle-position-event.d.ts, generated from contracts/vehicle-position-event.schema.json
  - services/console-client/Dockerfile, an assets-only image (assets at /dist, default command copies them to /target)
  - scripts/checks/check_schema_regen.fish also covers the TypeScript type
affects: [01-16, 01-17]
tech-stack:
  added: [react 19.3.1, react-dom 19.3.1, react-map-gl 8.1.3, maplibre-gl 5.24.1, "@deck.gl/core, layers, maplibre 9.4.2", ajv 8.20.0, typescript 7.0.2, vite 8.3.8, "@vitejs/plugin-react 6.3.0", vitest 5.1.1, jsdom 31.0.1, "@testing-library/react 16.3.3, dom 10.4.2", json-schema-to-typescript 16.0.0]
  patterns: [schema file compiled by Ajv at the browser boundary, discriminated-union parse result, store snapshot pushed to React on a one-second tick, runtime config from /config.json]
key-files:
  created:
    - services/console-client/package.json
    - services/console-client/pnpm-lock.yaml
    - services/console-client/tsconfig.json
    - services/console-client/vite.config.ts
    - services/console-client/index.html
    - services/console-client/Dockerfile
    - services/console-client/src/main.tsx
    - services/console-client/src/App.tsx
    - services/console-client/src/styles.css
    - services/console-client/src/contracts/vehicle-position-event.d.ts
    - services/console-client/src/config/loadClientConfig.ts
    - services/console-client/src/config/loadClientConfig.test.ts
    - services/console-client/src/stream/parseVehiclePositionEvent.ts
    - services/console-client/src/stream/parseVehiclePositionEvent.test.ts
    - services/console-client/src/stream/vehicleStore.ts
    - services/console-client/src/stream/vehicleStore.test.ts
    - services/console-client/src/stream/useVehicleStream.ts
    - services/console-client/src/table/VehicleTable.tsx
    - services/console-client/src/table/VehicleTable.test.tsx
    - services/console-client/src/map/VehicleMap.tsx
  modified:
    - scripts/checks/check_schema_regen.fish
    - .dockerignore
key-decisions:
  - "TypeScript with strict, noUncheckedIndexedAccess and exactOptionalPropertyTypes (plan's choice, rated costly)"
  - "The image build context is the repository root, like the other two service images, because the bundle compiles contracts/vehicle-position-event.schema.json"
  - "A message older by event_time than the held one is ignored by the store; an equal one replaces it"
  - "MapLibreOverlay is mounted with interleaved: true (ADR 0010 driver); not run in a browser here"
status: complete
estimate:
  tokens: 90000
  tasks: 3
actuals:
  tokens: 8000
  tasks: 3
  commits: 3
plan_head_before: 90409aead3e234d2c67d01d6e8c09d193962f41b
plan_head_after: e5b46aa97e4363da67c55a8fe03ce9739cfed083
---

# Phase 1 Plan 11: console-client Summary

console-client turns a pushed vehicle message into a row of an accessible text table only if it validates against the shared JSON Schema, draws the same vehicles with a deck.gl layer on a MapLibre map (OpenFreeMap style URL read at runtime, attribution expanded), and builds as a digest-pinned image that holds only the built assets. The browser-level behaviour (map renders, attribution visible, markers move, origins contacted) was NOT run: no browser exists on this machine, and plan 01-17's Playwright check owns it.

`actuals.tokens` is chars/4 over the 18 authored files plus the two edited ones (32,158 characters; the lockfile and the generated type are excluded). The harness's own token use was not measured, so "context actually used" against the 90,000 estimate is not known. The plan lists 22 files; the diff touches 22 paths (20 created, 2 edited: `.dockerignore` and `check_schema_regen.fish`; the plan's `services/console-client/.dockerignore` is replaced, see deviation 2). `commits: 3` is `git rev-list --count 90409ae..HEAD` before this summary's own commit; the per-plan ledger file was not written (the git directory is shared and outside the worktree, as in plans 01-04, 01-07 and 01-10), so `plan_head_before` is the base commit named in the dispatch.

## Tasks

1. Tracer, schema-valid message to one table row: commit `fbb3d91`. Tracer gate (interactive mode, `human_verify_mode` end-of-phase, automated-only verify) re-run end to end: install `--frozen-lockfile`, 53 tests, `tsc --noEmit` all passed, so expansion continued.
2. Map, attribution, deck.gl layer, config and stream wiring: commit `a1ab8a0`.
3. Assets-only Dockerfile and the regeneration check: commit `e5b46aa`.

## Verification (all run in this worktree, final tree)

| Check | Result |
|-------|--------|
| `pnpm --dir services/console-client install --frozen-lockfile` | "Already up to date", exit 0 |
| `pnpm --dir services/console-client run test` | 4 files, 69 tests passed; the run prints `Running tests with seed "..."` (seeds differ per run), `sequence.shuffle` is true in `vite.config.ts` |
| `pnpm --dir services/console-client exec tsc --noEmit` | exit 0, no output |
| `pnpm --dir services/console-client run build` | exit 0; `dist/index.html` written; Vite warns that two chunks exceed 500 kB (`index` 991 kB, `maplibre-gl` 1,029 kB); not addressed |
| `rg` for `dangerouslySetInnerHTML`, `innerHTML`, `deck.gl/mapbox` over `src/` and `index.html` | no hit in source; `VehicleMap.tsx:47` has `<AttributionControl compact={false} />` |
| `docker build -f services/console-client/Dockerfile -t console-client:dev .` | succeeded; image size 2,832,426 bytes |
| `docker run --rm --entrypoint id console-client:dev -u` | `10001` |
| `docker run --rm --entrypoint ls console-client:dev /dist` | `assets`, `index.html` |
| Default command run against a world-writable mounted temp directory | `index.html` and `assets/` copied into it, exit 0; temp directory trashed |
| Both `FROM` lines carry `@sha256:` | 2 of 2 |
| `uv run python scripts/checks/check_image_digests.py --root .` | exit 0, "checked 37 references" |
| `ruff check . && ruff format --check .` | "All checks passed!", "114 files already formatted" |
| `uv run python scripts/checks/check_test_map.py --root .` | exit 0, "checked 20 modules" (console-client is not in that check's scope) |
| `fish -n scripts/checks/check_schema_regen.fish` | exit 0 |
| `fish scripts/checks/check_schema_regen.fish` on the committed tree | exit 0, "generated Java and Python match schemas/*.avsc, the TypeScript type matches contracts/" |
| Same, after adding a `probe_field` property to `contracts/vehicle-position-event.schema.json` with no regeneration | **exit 1**; diffstat names `services/console-client/src/contracts/vehicle-position-event.d.ts` (4 insertions); message "generated code differs from its schema; commit the regenerated files" |
| Same, after `git checkout --` of the schema and the generated type | **exit 0** |

TDD, task 1: the three test files were written first and run before any implementation; all three failed with "Failed to resolve import" (RED observed). After the implementation 53 tests passed. Two mutations were then run and both made tests fail, and both were reverted: the table's absent-Delay text changed from `unknown` to `0` (3 tests failed: null Delay, absent Delay, null designation); the parser's date check replaced by `return true` (3 tests failed: both date fields, month 13). Not mutation-checked: the store's ordering and older-message rule, the config parser, the parser's required-field and bound cases.

Against the review rule of about three negative or boundary tests per positive: the parser test has 5 accepting and 11 rejecting `it` groups (several are `it.each`); the table, store and config tests are closer to one to one. The ratio was not counted rigorously.

## Deviations from Plan

**1. [Rule 3 - Blocking] Image build context is the repository root, not `services/console-client`**
- **Found during:** Task 3 design.
- **Issue:** the bundle imports `contracts/vehicle-position-event.schema.json` (`../../../../contracts/` from `src/stream/`) and `package.json`'s `generate:contracts` reads `../../contracts/...`. With the plan's context (`services/console-client/`) neither file exists inside the build, so `pnpm run build` cannot run.
- **Fix:** the Dockerfile copies `contracts/` and `services/console-client/` from a root context, as `console-server` and `hfp-feed-ingest` do. Command: `docker build -f services/console-client/Dockerfile -t console-client:dev .`.
- **Effect on later plans:** plan 01-16's `scripts/cluster/build_images.fish` line (`docker build -t console-client:dev console-client`) must become the command above, or the cluster build fails. Not edited here (outside this plan's files).
- **Commit:** `e5b46aa`.

**2. [Rule 3 - Blocking] `.dockerignore`**
- With a root context Docker reads the root `.dockerignore`, so `services/console-client/.dockerignore` (in the plan's file list) would be dead. I added `**/dist` to the root file instead (`**/node_modules` was already there). The root file's existing `console-client` line matches only a top-level path and does not affect this build; left alone.

**3. [Choice within plan] Store ignores an older message**
- The behaviour list says "a newer message for the same key replaces the older". I read "newer" as event time: an out-of-order message with an older `event_time` is ignored; an equal one replaces. Two tests pin both directions. If "newer" meant arrival order, this differs; no source says which.

**4. [Choice within plan] Parser tightens the date check**
- Besides `Date.parse` (the plan), `event_time` and `ingest_time` must match an RFC 3339 shape (`T`, seconds, `Z` or offset), because `Date.parse` alone accepts forms such as `Nov 25 2026`, which the schema's `date-time` format excludes. `allowUnionTypes: true` is set on Ajv because strict mode rejects the schema's `["string","null"]` types without it.

**5. [Choice within plan] Additions**
- The table shows a row "No vehicles received yet" when empty, and the vehicle key is a `<th scope="row">`. `App.tsx` shows the map-unavailable reason as text (`role="alert"`) when `/config.json` fails, and the table still renders (T-01-27). `check_schema_regen.fish` runs `pnpm install --frozen-lockfile` itself so a missing `json2ts` fails the check instead of skipping it.

**6. [Choice within plan] Versions**
- The plan names `maplibre-gl` "the newest 5.x" and "9.4.x"; installed 5.24.1 (npm also lists 6.19.0, deliberately not used, ADR 0010) and 9.4.2. Versions not named by the plan resolved to the newest: TypeScript 7.0.2, Vite 8.3.8, Vitest 5.1.1, React 19.3.1. `@deck.gl/maplibre` has a peer dependency on `@luma.gl/core`, which pnpm resolved as a transitive package of `@deck.gl/core`; it is not a separate approved package and was not installed by name.

**7. Ledger file** not written (see top).

## Not verified

- Anything in a browser: that the map renders, that the deck.gl layer draws in `interleaved: true` mode (the ADR 0010 driver; if it misbehaves in headless Chromium, drop the prop to get overlaid mode), that the attribution reads `OpenFreeMap © OpenMapTiles Data from OpenStreetMap` (the text comes from the style's source, not from this code), keyboard focus visibility, and the skip link. Plan 01-17.
- `useVehicleStream` (EventSource, tick) and `loadClientConfig` (fetch glue) have no unit test, as the plan intends; `parseClientConfig` is tested.
- That the Content-Security-Policy of plan 01-10 (`default-src 'none'`, `worker-src blob:`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `connect-src 'self'` plus the extra origin) lets MapLibre 5 start its worker and load glyphs and tiles. Read from the source, not run.
- `/config.json` and the init-container copy are plan 01-16's; the copy command was run here only against a temp directory.
- Frame rate with several hundred moving vehicles (ADR 0010 risk) is unmeasured. The 1 MB chunks are untouched.
- `axe`/WCAG 2.2 AA: not run. The ADR records compliance as partial.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-01-26 is implemented: messages are validated against the closed schema before use (rejection tests pass), values render as React text nodes (a test pushes `<img src=x onerror=...>` as a designation and finds no `img` element), no `dangerouslySetInnerHTML` or `innerHTML` in source. T-01-28: exact pins, committed `pnpm-lock.yaml`, `--frozen-lockfile` in the image build. Package review of plan 01-01 covered the named packages; transitive packages (including `@luma.gl/*`) are held by the lockfile only.

## Self-Check: PASSED

- Files present (checked against `git ls-files`): all 20 created files listed under key-files.created, plus the two modified.
- Commits `fbb3d91`, `a1ab8a0`, `e5b46aa` are ancestors of HEAD.

## Rushmore warnings

From `01-RUSHMORE-REVIEW.md` (2026-12-02), attributed to this plan by `git blame` of the cited lines; not re-checked against later code.

- EP-10: shared tunables restated beside their users (`use-vehicle-stream.ts`).
- X-04, EP-13: the SSE event names held as separate constants (`use-vehicle-stream.ts`).
- EP-12: `vehicle-map.tsx` needs "and" to state its responsibility (337 lines at review).
