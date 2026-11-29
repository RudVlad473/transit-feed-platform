---
phase: 01-thin-path
plan: 25
subsystem: console-client
tags: [deck.gl, lighting-effect, data-filter-extension, mvt, vitest, playwright, mutation-flip]

requires:
  - phase: 01-thin-path
    provides: plan 01-22's page (DeckGL root, MVTLayer buildings, controller) and plan 01-24's trails
provides:
  - buildingHeight and isHidden3d, the two pure readings of a tile feature's properties
  - the trips example's LightingEffect and ground layer on the page (G-01-1)
  - building shells (features with hide_3d) dropped by deck.gl's DataFilterExtension
  - "@live the map zooms in under the pointer", shown red under a flip
affects: [01-26, 01-27]

plan_head_before: 28d41c48997c140de8edda9dcc6f87b51d01a96d
plan_head_after: 8a67527e56d73064f491ca69d4e543a0fdecc459

actuals:
  tokens: 3224   # chars/4 over the realized diff 28d41c4..8a67527 in services/console-client and tests/browser (12,896 chars)
  tasks: 2
  commits: 3     # MEASURED: git rev-list --count 28d41c4..HEAD at SUMMARY write; the docs commit of this plan follows

tech-stack:
  added: ["@deck.gl/extensions 9.4.2 (promoted from transitive to direct; approved at plan 01-22's checkpoint)"]
  patterns: ["a pure function per tile-feature rule with literal expectations; layer accessors are module-level functions so their identity is stable"]

key-files:
  created:
    - services/console-client/src/map/buildingFeature.ts
    - services/console-client/src/map/buildingFeature.test.ts
  modified:
    - services/console-client/package.json
    - services/console-client/pnpm-lock.yaml
    - services/console-client/src/constants.ts
    - services/console-client/src/map/VehicleMap.tsx
    - tests/browser/cluster-smoke.spec.ts

key-decisions:
  - "The lights and the ground square are the example's, placed from VIEW by the example's offsets (LIGHTING, GROUND in constants.ts), so a change of the view centre moves them"
  - "A feature is hidden when hide_3d is true; a missing render_height is a height of 0"
  - "The shells are dropped with DataFilterExtension (filterSize 1, range [0, 0] over a 1-or-0 hidden flag), not by a hand-rolled change of the tile data"

requirements-completed: [SERVE-10]
# VER-04 and VER-05 are cited by this plan but left unmarked in REQUIREMENTS.md, as plan 01-24 did: they are phase-wide rules over every layer, and this plan covers only the console client's new cases.
# SERVE-10 was NOT marked complete in REQUIREMENTS.md: `requirements.ready-ids` blocked it because plans 01-26 and 01-27 still declare it without a SUMMARY.
# `state advance-plan` and `state update-progress` declined (01-26 and 01-27 have no SUMMARY; STATE.md names milestone "v1.0" but ROADMAP.md has no milestone headings), so STATE.md's plan counter and progress bar are unchanged; the decision, metric and session lines were recorded.

duration: about 40 min (about 15:22Z to 16:02Z), of which the fast gate was 14.5 min
completed: 2026-11-29
status: complete
---

# Phase 01 Plan 25: Lit buildings, the example's ground layer and the dropped shells Summary

**The page now has the trips example's `LightingEffect` and `ground` layer, drops building shells (`hide_3d`) with `DataFilterExtension`, and reads a building's height through a tested pure function. The suite prints 151 passed, the build exits 0, the whole live spec is 12 of 12 green on a rebuilt cluster, and `gate.fish --fast` passed 17 of 17. At the first view (zoom 13) I could not make out grey buildings in the screenshot; zoomed in, they are extruded and shaded.**

## Commits

| Task | Commit | What it did |
| ---- | ------ | ----------- |
| 1 | `dc2945c` | `buildingFeature.ts` (`buildingHeight`, `isHidden3d`) and its six cases |
| 2 (install) | `dcc9e87` | `@deck.gl/extensions` 9.4.2 as a direct dependency |
| 2 (page) | `8a67527` | `LIGHTING` and `GROUND` constants, the lighting effect, the ground layer, the data filter, the zoom spec |

Each commit was made with `git commit -- <paths>`; none holds `.planning/config.json` or `.planning/state.json` (checked with the plan's `git show --name-only` guard, 0 hits for each of the three). The task 1 commit holds no package file either.

## Task 1: red run and flips

**Red run (before the module existed):** `vitest run src/map/buildingFeature.test.ts` failed to load the suite: `Failed to resolve import "./buildingFeature" from "src/map/buildingFeature.test.ts". Does the file exist?`

Then 6 passed. The production file was staged after that green run, so each restore check (`git diff --exit-code`) compares to what was green.

| Flip | File, line in words | Cases red | Restore diff exit | Green |
| ---- | ------------------- | --------- | ----------------- | ----- |
| C1 | `buildingFeature.ts`: the fallback `0` of `buildingHeight` changed to `1` | "gives a feature with no render_height a height of 0" (received 1, expected 0); 1 failed, 5 passed | 0 | 6 passed |
| C2 | `buildingFeature.ts`: `hide_3d === true` of `isHidden3d` changed to `!== true` | "hides a feature that has hide_3d", "does not hide a feature whose hide_3d is false", "does not hide a feature with no hide_3d"; 3 failed, 3 passed | 0 | 6 passed |

**Line flipped for `buildingFeature.test.ts` (CLAUDE.md, Test tasks):** C1 (the height fallback) and C2 (the hidden-flag comparison).

Suite 151 passed (145 plus 6), build exit 0, at the task 1 commit.

## Task 2

**Install.** `pnpm --dir services/console-client add --save-exact @deck.gl/extensions@9.4.2`. The lockfile diff is the importer's new direct entry only (3 lines: the `'@deck.gl/extensions'` key with `specifier: 9.4.2` and its `version`), and `package.json` gains one line. No package was added to the lockfile's package sections, so the orchestrator's stop condition did not trigger. `install --frozen-lockfile` was "Already up to date"; suite 151 passed; build exit 0.

**Spec first.** "@live the map zooms in under the pointer" opens the console, waits for the first row, reads the view, moves the mouse to the centre of `.map-region`, sends eight wheel events of -300, polls until the zoom is more than the first zoom plus 1, and writes `map-zoomed.png`. Run alone on the cluster as it was (plan 01-22's page has the controller): 1 passed (green, as the plan expected).

**Page.** `LIGHTING` and `GROUND` in `constants.ts` with the example's own numbers in their comments; in `VehicleMap.tsx` a module-level `LightingEffect` (white ambient 1.0, white point light 2.0 at [24.8884, 60.1499, 8000] computed from `VIEW`) passed to `DeckGL` as `effects`; a `PolygonLayer` `ground` first, then the trails, then the buildings; on the buildings an accessor for the height through `buildingHeight`, and `extensions` (one `DataFilterExtension`, `filterSize` 1), `getFilterValue` (1 when `isHidden3d`, else 0) and `filterRange` [0, 0]. No `any`, no suppression comment, no mock.

**Live results (cluster rebuilt from commit `8a67527`).** `docker build -f services/console-client/Dockerfile -t console-client:dev .`, `mise exec -- k3d image import console-client:dev -c hsl`, `rollout restart deploy/console-server`, `rollout status` (rolled out). `pnpm --dir tests/browser exec playwright test --grep @live`: **12 passed (4.8 min)**, no retries, including the zoom test (56.1 s).

**Flip of the zoom test (one build):** the `controller={true}` prop removed from `DeckGL` in `VehicleMap.tsx`. Rebuilt, imported, rolled, ran only the zoom test: **red**, `1 failed` after its retry, the `expect.poll` on the zoom timed out waiting for a value above the first zoom plus 1 (call log "Timeout 5000ms exceeded while waiting on the predicate", at the `toBeGreaterThan` line). I did not capture the received zoom value, only the timeout (my `tail` cut the head of the failure). Reversed with the exact reverse edit: `git diff --exit-code -- services/console-client/src/map/VehicleMap.tsx` **exit 0** against commit `8a67527`. Rebuilt, imported, rolled, ran the test: **1 passed (42.0 s)**.

**Line flipped for the zoom test in `cluster-smoke.spec.ts`:** the `controller` prop on `DeckGL`.

**Gate.** `fish scripts/checks/gate.fish --fast`, once, in the background, nothing else running beside it: **exit 0, about 14.5 min (15:44:35Z to 15:59:01Z)**, 17 of 17 PASS: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config. It does not lint TypeScript; the type check is the build's `tsc` (exit 0).

## Agent's reading of the screenshots (an agent's reading, not the user's look)

- **`map-zoomed.png` from the zoom test (zoom after eight wheel events):** one large extruded box with a light grey roof and dark side faces, streets and street names (Mannerheimintie, Kaivokatu) on a near-black ground, and one orange trail. Nothing else is drawn as a building. This is a **tile-loading artifact of the test, not the final look**: the test takes the screenshot the moment the zoom poll passes, before the tiles for the new view have drawn. Whether it matters: the test asserts the zoom only, so it does not.
- **A disposable spec (written, run once, deleted) that waited 8 s after each step.** At the first view (zoom 13, 8 s after the first row): I could **not** make out grey extruded buildings; the city is dark with orange and teal trails and labels, and there are only faint lighter patches. After three wheel events and 8 s: a dense field of grey extruded buildings, roofs a uniform light grey, side faces darker (lit from one side), courtyards of the perimeter blocks open and not filled, no black outlines, no building that seems doubled, the dark ground showing between them, trails (orange and teal) running along streets and passing behind taller buildings. After six wheel events and 8 s: close buildings with the same shading and one orange trail. So buildings load and draw; at the default view they are too small or too dim for me to see them.
- **The shells:** in the middle shot the courtyards are open, which is what the filter should give; I did **not** compare against a run without the filter, so I cannot say the filter, and not the tile, is what leaves them open. I saw no large flat roof over parts.
- **The floating parts (base above 0):** drawn from the ground by construction; I saw no overlap that looked wrong, but I did not look for one specifically.
- **The ground layer:** it is fully transparent, so it draws nothing visible; nothing in the screenshots shows it.
- **The lighting:** the roofs are lighter than the side faces and the roofs of different buildings look the same shade, which is what an overhead point light gives. I did not compare with the unlit look.

I did not re-decode the tile to re-check the plan's counts (198 features, 23 with `hide_3d`, 67 with a base above 0); those are the plan's figures, not mine. The tile requests in the scratch run were all 200 (30 responses), at zoom 14.

## Deviations from Plan

**1. [Rule 3 - Blocking] The type arguments of `MVTLayer`**
- **Found during:** Task 2, first `tsc`
- **Issue:** the plan names the layer's generic parameters as the place a build can fail; the first generic of `MVTLayer` is the feature *properties* type, not the feature, so `MVTLayer<BuildingFeature, ...>` made the accessors fail to type-check.
- **Fix:** `MVTLayer<BuildingProperties, DataFilterExtensionProps<BuildingFeature>>`; no `any`.
- **Files modified:** `services/console-client/src/map/VehicleMap.tsx`
- **Commit:** `8a67527`

**2. [Process] A disposable spec to look at the buildings**
- The plan's screenshot (taken straight after the zoom) showed one building, so I wrote `tests/browser/scratch-look.spec.ts`, ran it once and deleted it (`trash-put`) before any commit; `git status` showed only the user's two `.planning` files afterwards. It is not in any commit. The zoom test's own screenshot still has the early timing (see above); I did not change the test.

**3. [Process] Production file staged before the flips**
- As in plan 01-24, `buildingFeature.ts` was staged with `git add` after the green run so that `git diff --exit-code` means "equals what was green"; `git diff --cached --name-only` printed only that file, and the commit names its paths.

**Total deviations:** 1 auto-fixed (Rule 3), 2 process notes. **Impact:** none on the plan's goal.

## Known stubs

None.

## Threat Flags

None beyond the plan's register. T-01-66: a non-number `render_height` reads as 0, pinned by the absent-field case; a very large finite value is not capped, as accepted. T-01-SC: one package promoted, already in the lockfile, the lockfile diff holds no other package.

## What no test shows

The lighting, the ground layer and the data filter are covered by no test beyond task 1's two pure functions; the zoom test covers the controller. A removed `LightingEffect`, ground layer or `DataFilterExtension` leaves the suite and the live spec green.

## Not run, not shown

- Not run: `gate.fish --scan`, `gate.fish --full`, `gate.fish --e2e`, `/review-tests`, `/rushmore review` (verify-phase runs the last two).
- Not shown: the look as the user sees it, the frame rate, whether the buildings read at the first view, the base of floating parts, the behaviour at a tile edge, and whether the filter and not the tile leaves the courtyards open.
- The old dots, dead reckoning and the darkening stay until plan 01-26.
- **UAT items 1 and 8 are not claimed**; they stay open for the user's second look.

## Self-Check: PASSED

Checked after writing: `buildingFeature.ts`, `buildingFeature.test.ts` and this SUMMARY exist; commits `dc2945c`, `dcc9e87` and `8a67527` are ancestors of HEAD; `git rev-list --count 28d41c4..HEAD` is 3, matching `commits: 3` at write time (a docs commit follows); `git status --short` shows only the user's `.planning/config.json` and `.planning/state.json`.
