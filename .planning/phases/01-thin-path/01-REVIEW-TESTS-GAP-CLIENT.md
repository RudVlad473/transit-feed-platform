# review-tests report: console-client unit tests (8 files)

Depth: full (`--depth full`).
Mode: Tagged, `docs/stack/CONVENTIONS.md` carries the `TEST-RIGOR:` constraints (lines 40-47). Its mutation line (43) names `pitest` and `mutmut` only, so for TypeScript the `capability: mutation` row of `router.jsonl` (Stryker) was used, as the brief said. Every other constraint line is `Enforcement: review`, applied by hand.
Calibration files read: `references/test-rigor-rulebook.md`, `references/parsimony-rulebook.md` (including its Calibration examples), and `golden/fixtures/violations-suite/IDEAL_VERDICT.md`. The fixture was read after the first verdict drafts and before the table below was written, not before the first ledger row as step 1 asks.

Files reviewed (all under `services/console-client/src/`), 38 case declarations:
`entities/vehicle/model/vehicle-backlog.test.ts`, `pages/live-vehicles/lib/{building-feature,format-metrics,trail-colour,trail-playhead,trim-style}.test.ts`, `shared/api/load-client-config.test.ts`, `shared/lib/equirectangular.test.ts`.

## What ran ("Running things")

| Step | Ran | Command and result |
| --- | --- | --- |
| 1. Copy | yes | `git archive HEAD services/console-client project.toml contracts` extracted into `build/review-tests-client-copy/` (`build/` is git-ignored: `.gitignore:22`), with `node_modules` symlinked to the project's. Stryker was installed in `build/review-tests-client-stryker/`. Both are deleted after this report. The reviewed tests, tracked files and the cluster were not written. |
| 2. Baseline | yes | `./node_modules/.bin/vitest run` in the copy (vitest 5.1.1, node v24.22.2): 12 files, 143 tests passed. (`pnpm exec vitest` first tried to run `pnpm install` on the symlinked `node_modules` and aborted on "no TTY" without changing anything; the binary was called directly after that.) |
| 3. Rule 6 repeat | yes | The project's `vite.config.ts` already sets `sequence.shuffle: true`, so the baseline was shuffled (seed 1796163741487). Then `vitest run --sequence.shuffle --sequence.seed=<n> <the 8 files>` for seeds 1, 2, 3: 8 files, 49 tests passed each time. |
| 4. Mutation (rule 4, class evidence) | yes, all 8 source files | Tool: Stryker `@stryker-mutator/core@10.1.1` with `@stryker-mutator/vitest-runner@10.1.1`, `vitest@5.1.1`, `vite@8.3.8`, `typescript@5.9.3` (pnpm 11.20.0, setup per the router row, including the `typescript` symlink into core's store). Command, one source file at a time, inside the copy's `services/console-client`: `<scratch>/node_modules/.bin/stryker run --mutate <file>`, config `stryker.config.json` (`coverageAnalysis: perTest`, `disableBail`, `concurrency: 2`, `reporters: json, clear-text`, plugin path `.../vitest-runner/dist/src/index.js`). Adaptations: a copy of `project.toml` placed in `services/console-client/` because `vite.config.ts` reads `../../project.toml` and Stryker's sandbox sits two levels deeper. |

Smoke check: the smallest file (`trim-style.ts`, 5 mutants) ended 5 killed, 0 survived, 3 tests per mutant, and no survivor had `testsCompleted: 0`. Valid run. The other runs kept that check: in the JSON of every file, no mutant has status Survived with `testsCompleted: 0` and a non-empty `coveredBy`.

Mutation counts per source file (Killed / Survived / NoCoverage): `trim-style.ts` 5/0/0, `building-feature.ts` 10/0/0, `format-metrics.ts` 13/0/0, `trail-colour.ts` 3/0/0, `trail-playhead.ts` 24/0/0, `load-client-config.ts` 38/5/17, `equirectangular.ts` 10/1/0, `vehicle-backlog.ts` 67/25/15.

Run problems, so the numbers are read correctly:
- `vehicle-backlog.ts`, first try with the default config: the 400 s bound killed it during the mutant phase (107 mutants; the related-test set pulled in the heavy `use-vehicle-stream` jsdom tests). No report was kept.
- Second try (1200 s bound): the dry run failed with "Failed to start threads worker" for `use-vehicle-stream.test.ts` (host memory about 140 MB free). No numbers kept.
- Third try, the one reported: `vitest.backlog.config.ts` (in the copy only) restricts `test.include` to `vehicle-backlog.test.ts`, `--concurrency 1`. So the backlog kill data comes from the reviewed file alone. For the other seven files the default config ran every related test, so a "killed by" can name a test outside the 8 files (this matters only for `equirectangular.ts`, whose survivor survived those tests too).
- Hand mutations in the copy, restored afterwards (checked identical to `HEAD`): `Math.hypot(north, east)` replaced by `Math.abs(north) + Math.abs(east)`; `equirectangular.test.ts` still passed 3 of 3 with the exclusion `.stryker-tmp/**`. A throwaway probe test `trailColour("constructor")` and `trailColour("toString")` failed with `TypeError: ... is not iterable` on the real function.

Survivors were read before they became findings: equivalent mutants are named as such below.

## Rigor table (suite-level; the file-level detail is in the Detail column)

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | PASS | Every case calls an exported function (`parseBacklog`, `buildingHeight`, `isHidden3d`, `formatMetrics`, `trailColour`, `createPlayhead`, `trimStyle`, `parseClientConfig`, `metresBetween`) and asserts its return value or the playhead's `at()` reading; none touches a private helper. The three S cases (below) pin a constant, not an internal. |
| 2. 3:1 negative-to-positive ratio | FAIL | By declaration, negative or boundary cases to positive ones: `vehicle-backlog.test.ts` 4:2, `building-feature.test.ts` 4:2, `format-metrics.test.ts` 2:1, `trail-colour.test.ts` 1:2, `trail-playhead.test.ts` 2:3, `trim-style.test.ts` 1:2, `load-client-config.test.ts` 7:2 (meets it), `equirectangular.test.ts` 1:2; suite 22:16, about 1.4:1. The FAIL is `vehicle-backlog.test.ts:13-99`: `parseBacklog` has seven invalid-input transitions that no case attempts (top-level JSON that is not an object, a vehicle entry that is not an object (`vehicle-backlog.ts:48`), a missing or non-string `operator_id`, `vehicle_number` or `mode` (`:53-55`), `points` not an array (`:57`), a point that is not an array or has four elements (`:63`), a time outside the Date range (`:71`)), proved by 25 surviving and 15 uncovered mutants there. `trail-colour.test.ts:22` has one negative case and misses the inherited-key case (see rule 3). The other files have few invalid transitions; `format-metrics`, `building-feature` and `equirectangular` are pure arithmetic or formatting. |
| 3. Boundary value analysis | FAIL | `vehicle-backlog.test.ts:61`: the point-length bound is tested at 2 elements and not at 4 (`vehicle-backlog.ts:63` mutants `point.length !== 3` to false survived), and the Date-range bound of `:71` (a time of 8.64e15 ms plus 1) is never tried; it is the guard the source comment says protects `toISOString` from throwing. `trail-colour.test.ts:22` tries one unseen mode, `"ubus"`; an inherited property name as the mode (`"constructor"`, `"toString"`) makes `trailColour` throw `TypeError: ... is not iterable` (verified on the real function in the copy). The contract leaves `mode` an open set. Good bounds: `format-metrics.test.ts:20,24` (0 and 0.004 around `> 0`), `building-feature.test.ts:12` (0), `load-client-config.test.ts:57-71` (empty string, null, array, non-string types), `equirectangular.test.ts:18` (zero distance). Open and lower-weight: `trail-playhead` `ease` at 0 and 1 (project.toml documents the range) and `equirectangular` at negative or zero latitude. |
| 4. Mental mutation testing | FAIL | Completed Stryker run, 8 files. Survivors read; non-equivalent, load-bearing ones: `vehicle-backlog.ts:71` (the `NaN` time guard, mutant to `false` survives, test `:61`), `:48-49` and `:53-58` (entry and field validation, no case), `:63` (non-array point, and the 4-element point), `:85-88` and `:80` (tie-break by key at equal time: 8 uncovered or surviving mutants, no case has two points at the same time), `:14` (`isRecord`, top-level `null` or an array, no case). `equirectangular.ts:17` col 71 (`(a[1] + b[1]) / 2` to `* 2`) survives because `equirectangular.test.ts:12` uses latitude 60 on both points, where cos(120 deg) is the negative of cos(60 deg) and the distance is the same; a latitude of 45 would tell them apart. `equirectangular.ts:18`: `Math.hypot` replaced by a sum passes all 3 cases (north-only and east-only inputs; no diagonal case), found by hand, not by the tool. `load-client-config.ts:35-45` (`loadClientConfig`: the `response.ok` check, the `TypeError`/`SyntaxError` classification, the reason text) has 17 uncovered mutants: nothing in these 8 files calls it. Equivalent mutants, not findings: `vehicle-backlog.ts:16` col 61 (two mutants; `Number.isFinite` does not coerce), `:102` (`JSON.parse` throws only `SyntaxError`), `load-client-config.ts:20` (`new URL` throws only `TypeError`). |
| 5. Assertion depth | FAIL | `load-client-config.test.ts:37,58,62,71` assert only `.ok === false` where the code returns a specific reason: the mutants that blank the reasons of `load-client-config.ts:10` ("must be a JSON object") and `:21` ("must be an absolute URL") survive, so those two messages are unpinned. `trail-playhead.test.ts:53` asserts `toBeGreaterThanOrEqual(before)`, which a forward jump also passes (it still kills the `Math.max` mutant). `trim-style.test.ts:27` checks length only, not which layers. Deep elsewhere: `vehicle-backlog.test.ts:17-36,53,74`, `format-metrics.test.ts:15`, `trail-playhead.test.ts:21-22,32,43`, `building-feature.test.ts` all assert exact values. |
| 6. Test independence and determinism | PASS | Step 3 ran: 3 fixed seeds plus the project's own shuffled baseline, all green. Read directly: no clock, RNG, network or shared mutable state in any of the 8 files; `trail-playhead.test.ts` passes `nowMs`, delay and ease explicitly (`:5-6`), and `vehicle-backlog.test.ts` builds each frame from a constant. |
| 7. Oracle provenance | PASS | Every expected value is a literal in the test or worked from the spec in a comment: the epoch `T0 = 1795600800000` is 2026-11-25T10:00:00Z (checked by hand: 2026-01-01 is 1767225600, plus 328 days, plus 10 h); `1111.95` and `555.975` follow from the 6,371,008.8 m radius (111,195 m a degree) and cos 60 deg = 0.5; the playhead values 4, 6.5, 5.1 and 43.5 are worked from delay 3 and ease 0.2 passed in by the test. No snapshot, nothing read from a fixture variable. `trail-colour.test.ts:7-11,25` repeat the user's chosen config colours as literals: a provenance note, not an X-02 breach (see the S cases). |

## Parsimony report (as the script printed it)

Case pattern: `^\s*it(\.each)?\(` (checked with `rg -n` first: every hit is a declaration; no `test(`, `.only`, `.skip`, `.todo` or `test.each`). Counts are declarations. Two are `it.each`: `trail-colour.test.ts:6` (5 runs), `load-client-config.test.ts:47` (5 runs) and `:65` (4 runs); so 38 declarations run as 49 cases (the vitest count).

```text
counts services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts B=5 S=1 M=0 D=0 total=6 smd=17%
counts services/console-client/src/pages/live-vehicles/lib/building-feature.test.ts B=6 S=0 M=0 D=0 total=6 smd=0%
counts services/console-client/src/pages/live-vehicles/lib/format-metrics.test.ts B=3 S=0 M=0 D=0 total=3 smd=0%
counts services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts B=0 S=2 M=0 D=1 total=3 smd=100%
counts services/console-client/src/pages/live-vehicles/lib/trail-playhead.test.ts B=5 S=0 M=0 D=0 total=5 smd=0%
counts services/console-client/src/pages/live-vehicles/lib/trim-style.test.ts B=3 S=0 M=0 D=0 total=3 smd=0%
counts services/console-client/src/shared/api/load-client-config.test.ts B=9 S=0 M=0 D=0 total=9 smd=0%
counts services/console-client/src/shared/lib/equirectangular.test.ts B=3 S=0 M=0 D=0 total=3 smd=0%
counts TOTAL B=34 S=3 M=0 D=1 total=38 smd=11%
offenders, worst first:
services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts:16 D it("gives the five modes five different colours", () => {
    reason: Same five modes, same trailColour call, same result; the exact-value case is the stronger assertion.
    breaks_on: none: the five literals at lines 7-11 are pairwise different, so the kept case passing implies this one passes
    duplicates: services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts:6
services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts:14 S it("turns a point into a report with the key, mode and position and null for every other field", () => {
    reason: Whole-report toEqual on all 13 fields: the one deliberate shape pin of this document, keep it; its null-for-absent-fields claim is also the behaviour the store depends on.
    breaks_on: an extra field added to VehiclePositionEvent or reportOf, with no change to what the store reads
services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts:6 S it.each([
    reason: Five exact RGB triples are literals of the config table; the case is the one pin of the table, and it also fixes that each mode has its own entry.
    breaks_on: a colour value in TRAIL_STYLE.COLOURS changed with no change to the mode-to-colour mapping
services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts:22 S it("draws a mode it has not seen in a neutral colour that no known mode uses", () => {
    reason: The first assertion pins the literal [200, 200, 210]; the fallback behaviour is the second assertion, which would be B alone.
    breaks_on: the neutral colour value changed to another colour, with the fallback behaviour intact
evidence: 7 judged by reading, 31 verified by a mutation tool
```

(The script printed absolute paths; they are shortened above for width and are otherwise unchanged. The script exited 0.)

D/M worksheet blocks (no M rows; one D row):

```text
D  services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts:16  duplicates services/console-client/src/pages/live-vehicles/lib/trail-colour.test.ts:6
  case:         input: modes bus, tram, train, metro, ferry; entry point: trailColour; state checkpoint: a fresh call, no state; assertion: the five joined colours form a set of size 5
  kept case:    input: the same five modes; entry point: trailColour; state checkpoint: a fresh call, no state; assertion: each result equals its own literal triple, and the five literals at lines 7-11 are pairwise different
  countercheck: none. A change that makes two modes share a colour breaks line 16 and also breaks line 6 for one of the two modes. Stryker's per-test data agrees: all 3 mutants of trail-colour.ts killed by line 16 are also killed by the line-6 iterations (no mutant is killed by line 16 alone).
```

### How each class was reached

- 31 rows carry `mutation:stryker`: B rows in which the test killed at least one mutant in the Stryker run (per-test "killed" counts read from each report's JSON, never 0), plus the D row, whose kill set is a subset of the kept case's. A "killed" count shows that a test is not vacuous; it does not by itself show the test is non-redundant, which is why the D rests on the worksheet.
- 7 rows are `judged` by reading: the six `vehicle-backlog.test.ts` rows (their run used the restricted config; each of the six cases killed 8 to 49 of the 107 mutants, so none is a cannot-fail case, but the rows were written before that read) and `format-metrics.test.ts:24` (kills 6 mutants, none alone, so it is not an M; its `breaks_on` is a threshold change Stryker does not generate).
- Steps run: 1, 2, 3 and 4 (commands above). Stryker 10.1.1 is the tool; the skill's `parsimony.py` accepted `mutation:stryker` from the router row's status.

### Suite-level check 1: does it test the code or a simulation?

`not applicable`. The seven pure-function files build no fakes, stub servers or harness: the largest setup is `trim-style.test.ts`'s 11-line `STYLE` literal against 3 cases, and `vehicle-backlog.test.ts`'s two 3-line builders. The one unit that drives an external resource, `loadClientConfig` (a `fetch` of `/config.json`), is not tested here at all (rule 4); no simulation was built for it. I did not read its callers to judge whether a failure there is cheap, so I cannot say whether leaving it untested is right: `tests/browser/cluster-smoke.spec.ts` mentions `config.json` and was not part of this run.

### Suite-level check 2: parametrisable groups

Judged by reading; each member stays B. Mechanism: `it.each` (vitest). A merge loses the per-case name, so the first three are lower priority.
- `load-client-config.test.ts:36, 57, 61`: all `expect(parseClientConfig({ map_style_url: X }).ok).toBe(false)`; X is `"javascript:alert(1)"`, `"not a url"`, `""`. Merge removes 2 declarations. Pinning the reason strings (rule 5) would change the assertion form of these cases, so do the merge after that fix, not before.
- `building-feature.test.ts:6, 12, 18`: `buildingHeight(X)` then `toBe(n)`; X and n vary (`{render_height: 22}` to 22, `{render_height: 0}` to 0, `{}` to 0). Merge removes 2.
- `building-feature.test.ts:26, 32, 38`: `isHidden3d(X)` then `toBe(b)`; X and b vary. Merge removes 2.
- `format-metrics.test.ts:20, 24`: `formatMetrics({...SAMPLE, gpuTimePerFrame: g})` then `toContain(s)`; g and s vary (0 to `gpu n/a/frame`, 0.004 to `gpu 0.00 ms/frame`). Merge removes 1.
- `vehicle-backlog.test.ts:80, 87`: `parseBacklog(X)` then kind `rejected` and `reason` `toContain(s)`; X and s vary. Merge removes 1.
- `equirectangular.test.ts:6, 12`: `metresBetween(a, b)` then `toBeCloseTo(m, 2)`; the points and m vary. Merge removes 1. (`:18` uses `toBe(0)`, so it stays out.)
Not grouped: the `trail-playhead` cases (different Arrange), the `trim-style` cases (different assertion forms), and the `load-client-config` cases already inside an `it.each` (`:47`, `:65`).

## Findings in one place

FAIL verdicts: rule 2 (`vehicle-backlog.test.ts:13-99`), rule 3 (`vehicle-backlog.test.ts:61`, `trail-colour.test.ts:22`), rule 4 (`vehicle-backlog.ts:71`, `equirectangular.ts:17`, `load-client-config.ts:35-45`), rule 5 (`load-client-config.test.ts:37,58,62,71`). PASS: rules 1, 6, 7.

Offenders by class: M 0; D 1 (`trail-colour.test.ts:16`); S 3 (`vehicle-backlog.test.ts:14`, `trail-colour.test.ts:6`, `trail-colour.test.ts:22`); `vehicle-backlog.test.ts:14` and `trail-colour.test.ts:6` are each the one shape pin of their document and the report recommends keeping them.

Limits of this review: mutation covered the 8 source files named, not their dependencies (`vehicle-state.ts`, `config/map.ts`); the "no violation" cases of rule 1 and 7 rest on reading all 38 declarations, which is the whole population here; the rule 2 ratios count declarations, not runtime cases, and the state-machine map was drawn by me from the source, not from a spec; rule 4's non-equivalence calls were made by reading each survivor, not by a second tool.

Depth: full produced both the rigor table and the parsimony report.

## Disposition (2026-12-02)

Fixed, each shown red against a mutant of the source:

- `trailColour` (now `getTrailColour`) threw `TypeError` for a mode named like an `Object.prototype` member: a real bug, fixed with `Object.hasOwn` (`2f0b80e`).
- `vehicle-backlog.test.ts`: 23 cases for the invalid-input paths, the point-length bound, the Date-range limit and the same-time order. The `>` branch of the tie-break comparator is an equivalent mutant under V8's sort and is not pinned.
- `equirectangular.test.ts`: a diagonal at latitude 45 (mutants on the mean-latitude divisor and `Math.hypot` turn it red).
- `fetch-client-config.test.ts` (was `load-client-config`): the four rejection reasons are exact. `fetchClientConfig` itself (the `fetch` of `/config.json`) stays untested here: it drives an external resource and fails visibly, covered by the cluster run.

Deleted: the duplicate (D) `trail-colour.test.ts:16`; the five literals of the `it.each` above it are pairwise different, so it could not fail alone.

## Corrective rule

one behaviour test per case, shape pinned once per document
