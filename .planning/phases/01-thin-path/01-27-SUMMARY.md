---
phase: 01-thin-path
plan: 27
subsystem: docs
tags: [adr, ui-spec, requirements, migration-cleanup, gap-closure, live-spec, gate]

requires:
  - phase: 01-thin-path
    provides: plans 01-22 to 01-26 (the example's map, the playhead, the lit buildings, the deletions)
provides:
  - ADR-tech-0010 and ADR-tech-0011 amended to the DeckGL root, the dark style by URL and the buildings from OpenFreeMap's TileJSON
  - the UI-SPEC, the README and SERVE-10 (text and Src line) describing the page as built
  - a superseded-note line in D-05 of 01-CONTEXT.md and in the P-011 record of docs/stack/PROPOSITIONS.md
  - the closing searches, the suite, the build, the whole live spec and the fast gate read on the final tree
affects: [verify-phase]

plan_head_before: b4615cc7a1f191d977039cb0dcebe999bd2caa28
plan_head_after: 150a3b3b5671e38b7314217dd1be13bdf0e564e2

actuals:
  tokens: 14962   # chars/4 over the realized diff b4615cc..150a3b3 (59,849 chars), documents only
  tasks: 2
  commits: 2      # MEASURED: git rev-list --count b4615cc..HEAD at SUMMARY write; the docs commit of this plan follows

tech-stack:
  added: []
  patterns: ["a retained record that names the old home carries a one-line superseded note in its own text instead of a rewrite"]

key-files:
  created: []
  modified:
    - docs/adr/tech/0010-console-frontend-and-map-stack.md
    - docs/adr/tech/0011-basemap-tiles-openfreemap.md
    - .planning/phases/01-thin-path/01-UI-SPEC.md
    - README.md
    - .planning/REQUIREMENTS.md
    - .planning/phases/01-thin-path/01-CONTEXT.md
    - docs/stack/PROPOSITIONS.md
    - .planning/phases/01-thin-path/deferred-items.md

key-decisions:
  - "ADR-tech-0010 is amended in place (title, status, drivers, options, consequences, sources), not superseded by a new ADR: the unwind trigger was in the ADR itself"
  - "The old overlay stays in ADR-tech-0010 as a replaced option with its 2026-11-23 pros and cons, so the history is in the ADR and nowhere else"
  - "The P-011 note is added as the line directly under the Recommendation paragraph with no blank line, so the file gains exactly one line and loses none (the acceptance count is 1,0); in rendered markdown it joins that paragraph"

requirements-completed: [SERVE-03, SERVE-10]
# SERVE-10's text and Src line were rewritten on the user's decision of 2026-11-29; its status is not a verification, the user's second look (UAT items 1 and 8) is.

duration: about 35 min (about 16:25Z to 17:00Z; the start time was not recorded and is estimated from the first command), of which the cluster rebuild was about 5 min, the live spec 3.9 min and the fast gate 14 min 22 s
completed: 2026-11-29
status: complete
---

# Phase 01 Plan 27: The documents of the trips example copy, and the proof of the whole Summary

**ADR-tech-0010, ADR-tech-0011, the UI-SPEC, the README and SERVE-10 now describe the DeckGL root, the dark style, the buildings drawn by deck.gl from OpenFreeMap's tiles, the 180 s trails coloured by mode, no head marker and the 3 s delay. No old name is left in a living document or in the client source except the listed pointers. The suite prints 98 passed, the build exits 0, the whole live spec is 12 of 12 green on a cluster rebuilt from the final tree, and `gate.fish --fast` passed 17 of 17.** The look and the frame rate are not claimed.

## Commits

| Task | Commit | What it did |
| ---- | ------ | ----------- |
| 1 | `7be4572` | Seven documents: the two ADRs, the UI-SPEC, the README, SERVE-10 with its Src line, and one superseded-note line each in `01-CONTEXT.md` and `docs/stack/PROPOSITIONS.md` |
| 2 | `150a3b3` | `deferred-items.md`: the ingest producer that does not recover after a broker restart (the orchestrator's note) |

Both were made with `git commit -- <paths>` on `main`; neither holds `.planning/config.json` or `.planning/state.json` (`git show --name-only` guard: 0 hits for the first; the second names one path). Task 1's commit holds nothing under `services/`, `deploy/`, `tests/` or `contracts/` (0 hits). The task 1 and 2 commits of the plan are one document commit and the proof, which changes no tracked file; the SUMMARY's own commit follows.

## Task 1: what each document says now

- **ADR-tech-0010.** Title and Status ("accepted 2026-11-23, amended 2026-11-29") name the DeckGL root. The interleaved driver is in the past tense. The chosen option is `@deck.gl/react` 9.4.2 with a non-interleaved `Map` child (pros: the documented reverse-controlled pattern and the example's own; the basemap repaints only when the view changes. Cons: layers draw over the basemap and cannot sit under its labels; WebGL2 not re-checked). The first choice (`MapLibreOverlay`, interleaved) is kept as a replaced option. The unwind bullet says the 2026-11-23 trigger fired and gives the new trigger. The two 2026-11-28 consequences were rewritten to what is still true (`TripsLayer`, its 92 transitive packages and the two overrides, the CDN worker and the policy, the 300 points and 180 s bound). A dated 2026-11-29 consequence cites `01-UAT.md` items 1 and 8, the three causes read against the example's source, the user's decision, the dependencies, the 3 s delay, the 180 s trail (the example's 180 is in playback units), the example's opening view, the main-thread parse and the unmeasured frame rate. Sources gained the example's source and the MapLibre documentation read through Context7.
- **ADR-tech-0011.** The 2026-11-28 consequence (the client restyle) is replaced by a 2026-11-29 one: the dark style by URL as configuration; the buildings from `https://tiles.openfreemap.org/planet` as a second address held in code; the tile figures (zoom 14: 198 buildings, heights 0 to 70 m, median 22, 23 shells with `hide_3d`; zoom 13: one merged polygon with no properties); the policy unchanged. It also records, as plan 01-22 asked, that the attribution is now a constant in code above the canvas and no longer follows the style's source. The exit-cost bullet names the style value, the TileJSON constant, the attribution text and the field names. The figures are the plan's and the earlier SUMMARYs'; I did not re-decode a tile.
- **UI-SPEC.** The retrospective paragraph says it was updated on 2026-11-29. Rewritten: the Stack row, the Secondary and Data mark rows and the paragraphs under the colour table (colour now carries the mode; the `Mode` column carries it too), the error-state rows, the UI Considerations rows for the map (empty, loading, no WebGL2, basemap failure marked unresolved again, populated), the Built Page Components table (`VehicleMap`, `Attribution`), the whole Layout and Map Contract table (basemap, opening view at zoom 13, why zoom 14 tiles and the 3 s delay, rendering, layer order, no vehicle marker, trail, trail data, redraw, attribution, interaction, basemap warnings), Accessibility, and the Gaps (WebGL2, eviction 180 s, failure copy, the look and motion of the example copy). The Checker Sign-Off is untouched.
- **README.** Both lines now say a tilted map over 3D buildings that deck.gl draws from OpenFreeMap's tiles, with a fading 180 s trail coloured by mode, the map running 3 s behind the newest report.
- **REQUIREMENTS.md.** SERVE-10's text and its Src line were rewritten as the plan specifies (the Src line has the words "amended 2026-11-29" and "non-interleaved base map" and not "vehicles behind 3D buildings"). The `[x]` and the traceability row are unchanged; no other requirement was edited. Its text rests on the user's decision of 2026-11-29 as quoted in the plan set; the user may want to read that line.
- **The two superseded notes** (the same text in both, one added line each, no removed line: `git show --numstat` prints `1 0` for each file):

  > Superseded 2026-11-29: the overlay rendering mode and the overlay package named above were replaced by a DeckGL root with a non-interleaved Map; see ADR-tech-0010 (amended 2026-11-29) and gap G-01-1 in 01-UAT.md.

  In `01-CONTEXT.md` it is a sub-bullet under the ADR 0010 line (the line the plan calls D-05's, line 28), and in `docs/stack/PROPOSITIONS.md` it is the line under the P-011 Recommendation paragraph with no blank line (see Decisions).

## The searches

Before: the plan's figures at HEAD `89e6620` (47 names over the closing set; 17 liberty hits; 4 overlay hits in source and deploy; 2 head-marker hits; 15 hits for the removed behaviour; 4 for the interleaved mode in README, REQUIREMENTS and the UI-SPEC; 1 for "vehicles behind 3D buildings"). I did not re-run the full set on `b4615cc` before editing, so those are the plan's counts and not mine; plans 01-22 and 01-26 had already cleared the source and deploy. The first run of task 1's search after my first edits found 3 remaining hits in the UI-SPEC (a "liberty" in the warnings row, a "120 s" in the eviction row and an "interleaved" in the WebGL2 row, all my own history wording); I reworded them and re-ran.

After, on the committed tree (`7be4572`):

| Search | Result |
| ------ | ------ |
| old file and constant names (`darkBasemap`, `useBasemapStyle`, `deadReckoning`, `drawnVehicles`, `libertyStyle`, `BASEMAP`, `FRAME_MS`) over README, CLAUDE.md, CONTEXT.md, `docs/adr`, `docs/engineering-practices`, REQUIREMENTS.md, the UI-SPEC, `deploy`, the browser spec and `services/console-client/src` | 0 |
| `liberty` (case-insensitive) over README, REQUIREMENTS.md, the UI-SPEC, `docs/engineering-practices`, `deploy`, the browser spec and `src` | 0 (also 0 over `docs/adr`, README, CLAUDE.md, CONTEXT.md) |
| removed-behaviour words (`dead reckon`, a dot at the head, `120 s`, `vehicle dot`, `stopped dot`) over README, REQUIREMENTS.md, the UI-SPEC | 0 |
| `interleaved` not preceded by `non-` over README, REQUIREMENTS.md, the UI-SPEC | 0 |
| `vehicles behind 3D buildings` over REQUIREMENTS.md | 0 |
| `MapLibreOverlay`, `@deck.gl/maplibre` over `src`, `package.json`, `deploy` and the browser spec | 0 |
| `ScatterplotLayer` over `src` | 0 |
| the Src-line pattern (amended 2026-11-29 with non-interleaved base map) in REQUIREMENTS.md | 1 |
| files holding `Superseded 2026-11-29` | 2 |
| personal-wording search (`portfolio`, `job search`, `recruiter`, `CV`, `showcase`) over the six edited documents | 0 |

**Remaining hits that are pointers (overlay names over the retained documents):**

| Where | What | Why it is kept |
| ----- | ---- | -------------- |
| `docs/adr/tech/0010-console-frontend-and-map-stack.md` lines 18, 19 and 30 | the replaced option's name and pros and cons (2026-11-23), and the 2026-11-29 consequence naming the removed package | history text in the ADR that records the unwind |
| `.planning/phases/01-thin-path/01-CONTEXT.md` line 28 | the ADR 0010 line in the decisions list names `@deck.gl/maplibre` | the user locked that text; the superseded note follows it on line 29 |
| `docs/stack/PROPOSITIONS.md` lines 238, 240, 242 and 246 | the P-011 table row, verified facts, Recommendation and one source's query text | a dated research record of 2026-11-23; the superseded note follows on line 243 |

**Guard on the plan set's changes:** `git diff --name-only 89e6620 HEAD -- services/console-server contracts deploy` lists only `deploy/base/console-server/config.json`.

## Suite and build

`pnpm --dir services/console-client run test`: 98 passed (8 files), before task 1 and again on the committed tree. `pnpm --dir services/console-client run build`: exit 0 (a chunk-size warning, as before).

## The cluster rebuild and the live spec

Commands, in order, on the committed tree (`7be4572`):

1. `docker build -f services/console-client/Dockerfile -t console-client:dev .` (exit 0)
2. `mise exec -- k3d image import console-client:dev -c hsl` (imported)
3. `mise exec -- kustomize build deploy/overlays/local-services | kubectl --context k3d-hsl apply --server-side --force-conflicts -f -` (serviceaccounts, configmaps, the service and the two deployments server-side applied)
4. `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server`, then `rollout status` (rolled out; the old pod showed `Error` for a moment while it terminated)

`curl http://127.0.0.1:18473/config.json` returned `{"map_style_url": "https://tiles.openfreemap.org/styles/dark"}`. The new console-server pod was 30 s old at that check (about 5 min old at the end of the live spec). Its log held no line at level ERROR (I read it through `rg 'ERROR'`, which printed nothing; the `rg` ran without `-c`, so an empty result is a real zero and not a crashed check, but I did not separately confirm the pattern against a known ERROR line). The ingest pod was 23 min old, left from plan 01-26's restart, and was not restarted: its log had no `delivery_failed` or `_MSG_TIMED_OUT` line and the SSE stream delivered `vehicle-position` events.

`pnpm --dir tests/browser exec playwright test --grep @live`: **12 passed (3.9 min), no retries, exit 0**:

```
attribution is visible in full (20.6s)               the map zooms in under the pointer (36.9s)
the map canvas and the vehicle table appear (9.1s)   deck.gl draws the buildings from the tile origin (10.0s)
vehicles move (49.9s)                                the attribution links are not covered by the map canvas (3.7s)
the page contacts only console-server and the map origin (44.0s)   the trips layer is compiled in the page (7.2s)
the response headers hold (6.5s)                     the trails run without a console error, page error or policy violation (29.4s)
the first Tab reaches the skip link (4.1s)           the map opens at the trips example's view (8.4s)
```

**An agent's reading of the screenshots, not the user's look.** I opened `map-and-table.png`, `map-after-30s.png` and `map-zoomed.png` with the Read tool.
- `map-and-table.png` (first view, zoom 13): a dark basemap, tilted, with street names and the attribution strip bottom right; no trail is drawn yet and **I could not make out grey buildings**, the area reads flat and dark (the same observation plan 01-25 made). A thick black curve at the left edge is part of the basemap, not a trail, as far as I can tell.
- `map-after-30s.png`: short orange and teal trail segments along streets across the whole view; the table lists the mode `bus` in its rows. I cannot tell from one still which trail is which mode, how they fade, or how they move.
- `map-zoomed.png` (after the zoom test's wheel events): one extruded grey building with a lighter roof and darker faces, and one wide orange trail; as plan 01-25 found, the shot is taken the moment the zoom poll passes, before the tiles for the new view have drawn, so it shows one building.

These show that the page renders and that trails and an extruded building exist; they do not show how it looks or moves at the user's screen.

## The gate

`fish scripts/checks/gate.fish --fast`, once, in the background, on the committed tree after the live spec (nothing else running beside it): **exit 0, 14 min 22 s (16:41:43Z to about 16:56:05Z)**, 17 of 17 PASS: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config. The gate does not lint TypeScript, so its PASS says these commits introduced no secret and broke no static rule, not that the console works; the console proof is the suite, the build and the live spec. It ran before this SUMMARY and the `deferred-items.md` commit existed, so it did not read those two files (the gitleaks step ran on the tree with the document edits of task 1).

## Test tasks rule (CLAUDE.md)

This plan adds no test, so there is nothing to flip.

## `rushmore update`

Not run. This plan added no lint rule, test setup, CI step or deploy scaffolding (documents only; one config value and the packages changed in plans 01-22 to 01-25). What would make it necessary: a change to the Constitution's folder layout, the lint or test tooling, the CI steps or the deploy config. Plans 01-22 to 01-26 changed none of those as their SUMMARYs report; I did not re-open `docs/engineering-practices/CONSTITUTION.md` to check that against the packages' addition (Section 4 on overrides names none that changed).

## Deviations from Plan

**1. [Rule 1 - own wording] Three words in the UI-SPEC that the search rejects.** The first search after my edits found "liberty", "120 s" and "interleaved" in three UI-SPEC rows I had written as history. I reworded them (`the earlier style`, `raised from 120 to 180 seconds`, `the earlier overlay`) and re-ran: 0. Commit `7be4572` holds the final text.

**2. [Rule 1 - plan acceptance vs markdown] The P-011 note has no blank line around it.** The plan wants each file to gain one line and lose none. A note with a blank line after it would add two lines, so it sits directly under the Recommendation paragraph and joins it in rendered markdown. The line itself starts with the required words and is on its own line in the source.

**3. [Plan step not run as written] No `UAT` or `STATE.md` edit.** As the plan prohibits.

**4. [Orchestrator note] `deferred-items.md` gained the ingest entry** (commit `150a3b3`), because it was not there. I did not look at the ingest source or fix it.

### Out of scope, unchanged

The HIGH CVE in the hfp-feed-ingest base image (already in `deferred-items.md` under 01-23).

## Known Stubs

None.

## Threat Flags

None. T-01-68: the personal-wording search printed 0 over the six edited documents; no document names the user or frames the console as a showcase; the gate's gitleaks step passed. T-01-SC: no install ran and no package file is in either commit.

## For the user's second look (not claimed here)

**UAT items 1 and 8 are not claimed and stay open.** What to look at, and the open risks from the earlier plans:

- **The frame rate with 300 to 650 vehicles and the smoothness of zooming out** (UAT items 1 and 8): never measured; headless rendering is not that measurement.
- **The once-a-second step of the playhead** (plan 01-24): the playhead re-anchors to the newest report at each snapshot and is not smoothed; whether the newest event second advances by exactly the wall second between snapshots was not measured. A visible step once a second is the sign.
- **The first view's zoom 14 tile load** (plan 01-22): the opening zoom 13 reads zoom 14 tiles, about four times the tile count of a zoom 13 basemap, parsed on the main thread; the cost was not measured.
- **The once-a-second re-tessellation of every trail at 180 s** (plan 01-22): the trails' data change each second; the cost was not measured.
- **The floating building parts and the shell filter** (plan 01-25): whether the filter, and not the tile, leaves courtyards open was not compared; the base of floating parts was not looked at specifically; no test covers the lights, the ground layer or the data filter.
- **Whether grey buildings read at the zoom 13 opening view**: an agent's headless screenshots show none there (this plan's, and plan 01-25's); they show shaded buildings once zoomed in.
- **The attribution links**: now an element above the canvas with a constant text; check that the links work and read on the dark map, and that the text still matches what the provider requires.
- **The deleted style alert** (plan 01-22, Design decision 4): a failed style or tile now shows nothing and MapLibre only logs it; no test covers that.
- **The trail colours by mode** on the dark basemap and the 3 s delay (plan 01-24): neither was seen in motion.
- **WebGL2**: what the DeckGL root does without it was not re-checked.
- **SERVE-10's rewritten text** (rests on the user's decision of 2026-11-29 as quoted in the plan set).
- **The ingest producer** does not recover after a Kafka broker restart (`deferred-items.md`); check it first if the stream shows heartbeats only.

## Not run

`fish scripts/cluster/up_cluster.fish` (the live spec ran against the existing cluster, updated in place with the rebuilt console-client image and the applied config), `gate.fish --full`, `gate.fish --e2e`, `gate.fish --scan`, `/review-tests` at Full depth and `/rushmore review` (the phase verification step runs the last two over the whole diff; `CLAUDE.md` makes their FAIL, BLOCKER and ERROR findings a condition of closing the phase). The frame rate, the smoothness and the look as the user sees it were not measured or seen.

## Self-Check: PASSED

Checked after writing: the eight modified files exist; commits `7be4572` and `150a3b3` are ancestors of HEAD; `git rev-list --count b4615cc..HEAD` is 2 at write time, matching `commits: 2` (the SUMMARY's own docs commit follows); `git show --name-only` of both commits lists no `config.json` or `state.json`; `git status --short` shows only the user's `.planning/config.json` and `.planning/state.json` besides this SUMMARY.
