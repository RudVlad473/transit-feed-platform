Rushmore Review, diff `3d07726..HEAD`, rules read: `docs/engineering-practices/ENGINEERING_PREFERENCES.md` (X-01 to X-03, Overrides) and the preset `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/{README,ENGINEERING_PREFERENCES}.md` (EP-01 to EP-13), 2026-11-28.

## Summary

9 findings across 16 rules over 13 files: 0 BLOCKER, 0 ERROR, 8 WARNING, 1 INFO.

Severity: X-01 to X-03 carry one in the project file (WARNING, ERROR, WARNING). The preset carries none, so EP findings are ranked here by what the violation costs. No project severity is raised or lowered.

## Findings

- **EP-13**, WARNING, `services/console-client/src/stream/vehicleStore.ts:4-6` and `services/console-client/src/map/VehicleMap.tsx:27-28`: the diff adds `TRAIL_SECONDS`, `TRAIL_MAX_POINTS`, `TRAIL_WIDTH_PIXELS` and `TRAIL_OPACITY` as four top-level constants tied only by the `TRAIL_` prefix, in two files. This is the rule's Bad case almost word for word. Should resemble: `const TRAIL = { SECONDS: 120, MAX_POINTS: 120, WIDTH_PIXELS: 3, OPACITY: 0.6 } as const;` read as `TRAIL.SECONDS`.
- **EP-10**, WARNING, `vehicleStore.ts:4` (imported at `VehicleMap.tsx:10`) and `VehicleMap.tsx:27-30`: `TRAIL_SECONDS` is defined in one module and imported by another, which is the Bad case (`LINK_TIMEOUT` in `links.py`, imported by `render.py`). The tunables `TRAIL_WIDTH_PIXELS`, `TRAIL_OPACITY`, `FRAME_MS` and `TRAIL_MAX_POINTS` sit beside their single users. Should resemble: one constants module under `services/console-client/src/` holding them, imported by both. The tree has no such module today (`ls src` shows config, contracts, map, stream, table). The older `VEHICLE_RADIUS_PIXELS` and `TICK_MS` follow the same beside-the-user layout and are legacy, so they are not findings.
- **X-01**, WARNING, `vehicleStore.ts:21` and `:26` (`timestamps` on `VehicleTrail` and `Points`; used at `:71-106` and `VehicleMap.tsx:74`): the diff names its own field `timestamps`, but `CONTEXT.md` lists "timestamp" on the `_Avoid_` line of Event time (`_Avoid_: timestamp, tst`). The values are seconds of Event time from the first report. Should resemble: an own name from the glossary, such as `eventSeconds`, with `timestamps` only as the alias at the deck.gl call `getTimestamps: (trail) => trail.eventSeconds`. The test title at `vehicleStore.test.ts:102` repeats "timestamped".
- **X-03**, WARNING, `vehicleStore.test.ts:155-181` (cases at 155, 164, 173): arrange and act are one block. A `for` loop applies 4, 5 and 2x2 events with no blank line between the earlier applies (arrange) and the last (act), so there is not one act. Should resemble the Good case: arrange (earlier events), blank, one `store.apply(...)` as the act, blank, `expect`.
- **X-03**, WARNING, `vehicleStore.test.ts:195-204` and `:206-224`: case 195 acts twice (`apply` of vehicle 00002 at 07 s, then `apply` of vehicle 00001 at 03 s, in one block), so one case checks two behaviours (the newest across vehicles, and an older report not regressing it). Case 206 puts the first valid `apply`, which should be arrange, in the same block as the act. Should resemble: split 195 into two cases, and move the arranging `apply` in 206 above the blank line.
- **X-03**, WARNING, `useVehicleStream.test.ts:59-86` ("publishes the trail of a vehicle ..."): the act block holds three acts (two `emit` calls and `advanceTimersByTime(1000)`). Should resemble: arrange the first `emit`, then one act (the second `emit` plus the tick, or a single tick), then the assertions.
- **EP-02**, WARNING, `scripts/cluster/down_cluster.fish:18-22`: the diff fixes a real bug (an unquoted empty `docker inspect` result left `test` one argument short when the load balancer container was missing), and commit `6dce36c` touches only that file. No test fails without it, and `grep` finds no other reference to the script except `.zed/tasks.json`. Should resemble: a test that fails on the unfixed script and passes on the fix, at the layer of the bug (a real `fish` run against a cluster whose balancer container is absent). Whether such a test is cheap here is not settled. A `PATH` stub of `docker` would be a mock and fall under EP-01. If no layer can hold it, the commit should say so. Not run: I did not check red against the old line.
- **EP-03**, WARNING, `VehicleMap.tsx:20-21`: the comment says "A check reads this literal from the source and compares it with the live style". The check in the diff (`cluster-smoke.spec.ts:185-196`) reads the zoom from the running map instance through the React fiber tree and compares it with the live style. It never reads the source literal, and `rg HELSINKI` over `services/console-client/src` and `tests/browser` finds it only in `VehicleMap.tsx`. A claim names a check that is not the one that runs. Should resemble the Good case: the comment says what is checked ("the smoke test compares the map's first-view zoom with the live style").
- **EP-12**, INFO, `VehicleMap.tsx:39-55`: `useAnimationClock` (a rendering clock) sits in the file that also builds the map layers, so the file's responsibility needs "and". The playhead arithmetic was split out to `trailPlayhead.ts`, which is the Good shape. Low confidence: the hook is private, 16 lines, and has one user. Should resemble: its own file, as `trailPlayhead.ts` does, if a second user appears.

## Rules checked and found clean

- **X-02**: no expected value read from the fixture that fed the input. Assertions are literals (`[0, 4]`, `45`, `Date.parse("2026-11-25T12:00:01Z")`), and the pitch comes from SERVE-10. Two cases build the expected value with the same `position(...)` helper as the input (`vehicleStore.test.ts:226-234` and the older line 92). Both are identity round trips with no mapping between, the same form as the Good example in X-03, so they are not findings. The shader-source wrapper and the fiber-tree read in `cluster-smoke.spec.ts` instrument the real page and do not feed the expectation.
- **EP-01**: the diff adds no mock or fake. `FakeEventSource` in `useVehicleStream.test.ts:5-28` predates the diff and the diff leaves it alone, so it is not a finding. The new case still runs through it. The smoke tests run against the real cluster, which covers the real stream.
- **EP-04**: the diff states no dated tool-behaviour claim. The `building-3d` minzoom comment is re-checked on every run by the smoke test. The comments on pnpm 11 and on deck.gl 32-bit floats are undated and prose-only, so they are outside the rule as written.
- **EP-05**: no cache or removal. Trail pruning is tested directly (`vehicleStore.test.ts:155-171`) by the points that remain.
- **EP-07**: the Constitution override treats it as review-only. The diff leaves nothing outside the framework's own output (`testInfo.attach` writes under Playwright's output directory). Mechanical check not seen.
- **EP-08**: `rg` over the diff for `eslint-disable`, `ts-ignore`, `ts-expect-error`, `biome-ignore`, `noqa`, `@SuppressWarnings`, `nosemgrep` finds none.
- **EP-09**: no value written to durable storage appears in the diff.
- **EP-11**: the playhead logic is a pure function (`trailPlayhead.ts`) with a millisecond table of cases, and trail logic is tested at the `VehicleStore` layer. The three browser tests (pitch and zoom against the live style, shader compile, console and policy errors) need a real browser and WebGL, so no lower layer reproduces them.

## Rules not judged

- **EP-06** (scope, pattern, idiom): it governs how a change is scoped and reported, and a diff carries no counted population. The commit messages are outside the listed files. The `TripsLayer` choice and the `pnpm-workspace.yaml` overrides state their reasons in the diff and give nothing to count.

## Notes on judgment

- `trailPlayhead.test.ts` (new file) holds four one-expression cases with literal inputs. No separate arrange exists to set apart, so I treated them as conforming to X-03. Reading the rule strictly, they have no blank-line phases.
- `tests/browser/cluster-smoke.spec.ts` new cases follow arrange, blank, act, blank, assert. The 20 s `waitForTimeout` at line 248 is a fixed wait, which no rule here covers.

## Gates and coverage

- Gates: Review runs none. Mechanical check not seen for every rule. No lint, test, `review-tests` or type-check output was available in this run.
- Read in full: both rules files (`README.md` and `ENGINEERING_PREFERENCES.md` of the preset, and the project file), the "Mode: Review" section of the rushmore skill.
- Read as diff hunks (about 10 to 12 lines of context, which covers nearly all of the new files): all 13 listed files. `VehicleMap.tsx` and `vehicleStore.ts` were read in the hunks only.
- Only grepped: `CONTEXT.md` (its `_Avoid_` lines and their term headings, not the whole file), the lint-suppression pattern over the diff, references to `down_cluster`, `HELSINKI` and `timestamps` in `services/console-client/src`, `tests/browser` and `scripts`, and line numbers in the test files.
- Not opened: the preset's `references/` detail files. Bad and Good were enough to decide each rule.
- Not run: no test, red/green flip or build. The claim that the NaN event-time handling is pinned by tests rests on reading `vehicleStore.test.ts:206-234`, not on a run.
