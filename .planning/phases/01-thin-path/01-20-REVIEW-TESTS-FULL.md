# review-tests report, plan 01-20, Full depth

Depth: full (implementation, plan 01-20 `must_haves`, `CLAUDE.md` "Test tasks", `ENGINEERING_PREFERENCES.md` X-02 and X-03 read; a mutation run completed on all three production files).
Mode: Tagged. `/home/andre/dev/transit-feed-platform/docs/stack/CONVENTIONS.md` carries `TEST-RIGOR:` constraints (lines 40-47). Its rule 4 line names `pitest` and `mutmut`, which do not apply to TypeScript, so rule 4 used the router's TypeScript row (Stryker). Its rule 6 line names `MethodOrderer.Random` and `pytest-randomly`; for these files the stack's own flag is vitest's `sequence.shuffle` (set in `vite.config.ts`). Line 47 (X-02) was applied to rule 7.
Calibration read: `references/test-rigor-rulebook.md`, `references/parsimony-rulebook.md` (Calibration examples), and the Light report `01-20-REVIEW-TESTS.md`. The golden `IDEAL_VERDICT.md` fixtures were not opened.

Files under review (production file in brackets), all under `services/console-client/src/`:

- `stream/vehicleStore.test.ts` (`stream/vehicleStore.ts`)
- `map/deadReckoning.test.ts` (`map/deadReckoning.ts`)
- `map/darkBasemap.test.ts` (`map/darkBasemap.ts`)

Spec evidence: `01-20-PLAN.md` `must_haves` (its boundaries: 10 s joins, 11 s breaks; 58.9 m/s joins, 60.05 m/s breaks; 120 s behind stays; 0.5 m/s not slow, 0.49 slow; 9 s not stopped, 10 s stopped; luminance bands 0.02, 0.2, 0.3, 0.05, spread 24, raster 0.3 and -1). `01-CONTEXT.md` holds only the ADR decisions and says nothing about trails, motion or the basemap look, so it gave no figure for these files. Every plan boundary is present in the suites (checked line by line, see rule 3).

## Verdict per rigor rule per file

| Rule | `vehicleStore.test.ts` | `deadReckoning.test.ts` | `darkBasemap.test.ts` |
| --- | --- | --- | --- |
| 1. Black-box | PASS | PASS | PASS |
| 2. 3:1 ratio | PARTIAL | PARTIAL | PARTIAL |
| 3. Boundary values | FAIL | FAIL | PARTIAL |
| 4. Mutation (Stryker run) | FAIL | FAIL | FAIL |
| 5. Assertion depth | PARTIAL | PARTIAL | PARTIAL |
| 6. Independence, determinism | PASS | PASS | PASS |
| 7. Oracle provenance | PASS | PASS | FAIL |

### The Light leads

- Rule 3 FAIL (60 m/s tested at 58.9 and 60.05, not 60): confirmed by Stryker (`vehicleStore.ts:169` `<=` to `<` survived) and by a case at exactly 60 m/s that is green on the real code and red on the mutant.
- Rule 7 FAIL (`darkBasemap.test.ts:160-162` reads its expected value from the fixture): confirmed as a violation of X-02's text; refuted as a risk, since reversing the layers and writing into the input are both caught (see rule 7).
- Five S-class shape pins: three of them are in these files (`darkBasemap.test.ts:148`, `vehicleStore.test.ts:328`, `:502`) and are confirmed; the other two are outside this run. One S is new here (`vehicleStore.test.ts:139`).
- New, not in Light: fourteen further load-bearing survivors across all three files (rule 4 below; one of them, `vehicleStore.ts:73`, is caught by another file's suite), among them the trimmed and per-run `path` of a trail and the longitude half of the dot blend, which no case reads.

### Detail

**1. Black-box.** All three go through exported functions and the store's methods; none reads a private member. `vehicleStore.test.ts` reads `snapshot`, `trails`, `motion`, `newestEventSeconds` and the constructor options. `darkBasemap.test.ts` has one over-specification, left as PASS: its `luminance` helper (`:21-30`) throws on any colour that is not `#rrggbb`. The palette in `constants.ts` is hex, so no current output breaks it; a refactor that emitted `rgb()` would break `:87-136` with no change MapLibre could see.

**2. 3:1 ratio** (counts by reading case names, state machine mapped from the implementation).
- `vehicleStore.test.ts`: 34 negative or boundary against 15 positive (2.3:1). Held, replaced, ignored (older), equal, evicted, kept, joined, broken, trimmed and stopped are each attempted both ways. Not attempted: an unparseable `ingest_time` on `apply` (the `placedMs` guard is only reached with an unparseable event time, `:502`, `:521`, `:597`); a negative or NaN `speed_ms` through `updateStopped` (`vehicleStore.ts:111-115`); `maxPoints` of 0 or 1.
- `deadReckoning.test.ts`: 6 against 7. Not attempted: a negative speed (`deadReckoning.ts:17`, see rule 4), a NaN or infinite speed, a negative heading, any `drawnPosition` case with a previous fix whose reckoned longitude differs.
- `darkBasemap.test.ts`: the rejections (`:61` three rows, `:72`) and the no-mutation case against seven positive cases. `darkenBasemapStyle` is only given the one recording. Not attempted: a layer with no `paint`, a raster layer with no `paint` (a mutant survived there, rule 4), an empty `layers` array, a colour in a form the recording lacks. `parseBasemapStyle` is never given a number, `undefined` or `{layers: []}`.

**3. Boundary values.**
- `vehicleStore.test.ts` FAIL. The trail speed limit is pinned at 58.9 m/s (`:568`) and 60.05 m/s (`:577`), which are the two figures the plan states, but not at 60 m/s. The Light lead is confirmed: Stryker's `<=` to `<` mutant at `vehicleStore.ts:169` survived, and a case at the bound written for this review (below) kills it. CONVENTIONS line 42 asks for "the bound and one past it", so this is a rule 3 FAIL even though the plan's own list does not name the exact bound. Present and sound against the plan: gap 10 s joined and 11 s split (`:545`, `:531`); eviction exactly 120 s kept and 121 s evicted (`:107`, `:94`); trail window exactly 10 s kept and 11 s dropped (`:393`, `:402`); stopped at 9 s and 10 s (`:219`, `:209`); 0.5 and 0.49 m/s (`:229`, `:238`); empty store, equal event time, older report, unparseable event time. Smaller gap: `maxPoints` is only run past the bound (3 with 5 points, `:412`).
- `deadReckoning.test.ts` FAIL. Speed 60 moves and 61 holds (`:55`, `:61`), ease at 0, 200 and 400 ms, clock before the report, 1500 ms cap: present. The documented guard "a speed of 0 or below holds still" (`deadReckoning.ts:8`, `:17`) is tested at 0 only; the step past the bound (a negative speed) is not, and the mutant that deletes the guard survived (rule 4).
- `darkBasemap.test.ts` PARTIAL. The band edges are checked against a fixed palette far inside each band; the input-side boundaries are the gaps named under rule 2.

**4. Mutation.** See "Running things" step 4 for the tool and commands. Result on the three production files: 397 mutants; the three-file suite killed 298, timed out 2, left 96 surviving and 1 uncovered. Each of the 97 survivors was read:

| Class of survivor | Count | Verdict |
| --- | --- | --- |
| Load-bearing, a test should catch it | 15 | listed below; each was killed by a test written for this review that passes on the unmutated code |
| Equivalent for every input the contract admits | 35 | not findings, reasons below |
| Palette routing inside the spec's luminance bands (`darkBasemap.ts:34-48`) | 47 | not findings, reason below |

Equivalent (35): `vehicleStore.ts:111`, `:112` (5: `null` and `undefined` are also ended by the `!Number.isFinite(speed)` guard at `:113`; only a NaN speed differs, and JSON cannot carry one); `:162` (the first point's join flag is never read: `trails()` starts at index 1); `:163` (4: `last` and `lastSeconds` are undefined together, and `elapsed` is then NaN, so `elapsed > 0` is false before `metresBetween` runs); `:167` (2: `elapsed` cannot be 0, equal times return at `:156`, and a negative `elapsed` makes `metres <= 60 * elapsed` false anyway); `:177` (2: the `?? seconds` fallback makes the `drop <= length` and `true` forms stop at once for a trail window of 0 or more); `:189`, `:199` (10 sort-comparator mutants: the `a <= b` forms are equal because keys are unique, and the `a > b` forms return 0 instead of 1, which V8's sort reads the same way, an engine detail I did not check on another engine); `:203` (2); `:236` (2, including the one uncovered branch: with no finite Ingest time `Math.max()` is `-Infinity` and nothing is evicted anyway); `deadReckoning.ts:15` (null speed, as for `:111`) and `:17` (`speedMs < 0`: a zero speed moves 0 m); `darkBasemap.ts:49` (2: the last rule is the fallback value), `:54` (unreachable `undefined` rule), `:65` (2: a paint-less non-raster layer gains `paint: {}`, which MapLibre cannot tell apart).
Palette routing (47): `COLOUR_RULES` picks which dark colour a layer gets. The plan states the claim as luminance bands and `constants.ts` calls the palette "a tunable: the tests assert luminance bands, not these values", so a survivor that only changes which colour inside a band a layer gets is not a gap against the spec. For the recorded layers that is what every one of the 47 does (the run shows it: the bands still hold). It is not true of every possible input: a label layer whose id begins with `building`, if rule 34 (text halo) were skipped, would fall to `BUILDING` (about 0.08, over the halo's 0.05); the recording has no such layer, so no case sees it. I left that as a note, not a finding, because the plan names no such layer.

The Light lead on `deadReckoning.ts:13-19` called the `speedMs <= 0` guard redundant. Refuted for negative speeds: only the `< 0` form is equivalent (a zero speed moves 0 m); deleting the guard lets a negative speed move the dot backwards (row `deadReckoning.ts:17` in the table below). The `speedMs === null` guard is equivalent, as Light said.

**5. Assertion depth.**
- `vehicleStore.test.ts` PARTIAL. The cases that name a trail behaviour assert `eventSeconds` but not `path` (`:381`, `:393`, `:402`, `:412`, `:531`, `:545`, `:554`, `:586`), and the map draws `path` (`VehicleMap.tsx:35`) and `eventSeconds` (`:36`). Mutants that stop trimming `path` or stop slicing it per run survived (`vehicleStore.ts:180`, `:209`). The motion cases for an equal-time report and an unparseable-time report assert no motion field.
- `deadReckoning.test.ts` PARTIAL. The three `drawnPosition` cases that blend a previous fix assert `position[1]` only (`:88`, `:94`, `:100`; the first-fix case at `:81-82` asserts both) and their fixtures differ in latitude alone, so the longitude half of the blend is never read (three mutants survived at `deadReckoning.ts:52`).
- `darkBasemap.test.ts` PARTIAL. `:79-83` asserts only `ok === true`; `:92`, `:105`, `:119`, `:122`, `:132` assert luminance bands and a spread whose figures the plan states (0.02, 0.2, 0.3, 0.05, 24), so they are spec-backed; the one-line plan figure for the raster brightness (0.3) is likewise stated.

**6. Independence and determinism.** PASS for all three. No clock, RNG or network reaches an assertion: motion cases inject `now` (`vehicleStore.test.ts:140`, `:157`, `:169`, `:190`), and the shared JSON recording is cloned per case (`darkBasemap.test.ts:13`). The baseline and three seeded shuffles passed (step 3). The store cases that do not inject `now` stamp `Date.now()` into `receivedAtMs` and never assert it.

**7. Oracle provenance.**
- `vehicleStore.test.ts` PASS. Expected values are typed literals or arithmetic from the stated figures (event seconds from the timestamps, `5000` and `6000` from the injected clock, the 58.9 and 60.05 latitudes from `111195` m per degree). The `toEqual([position(...)])` cases (`:28`, `:37`, `:48`, `:57`, `:602`) build the expected message with a fresh call of the same builder rather than reading the object that was fed in, so an in-place edit of the held message would still be seen.
- `deadReckoning.test.ts` PASS. Literals and the spec's own conversion (11.1195 m is 0.0001 degree; `60.1699 + 0.00053959` for 60 m/s over 1 s).
- `darkBasemap.test.ts` FAIL, as Light found: `:160-162` takes its expected id and type list from `style.layers`, the object that was passed to `darkenBasemapStyle`, which X-02 and CONVENTIONS line 47 forbid by name. The lead is confirmed as a rule-text violation and refuted as a risk, by two hand flips in the copy: making `darkenBasemapStyle` return the layers reversed goes red at `:160` (so the check has teeth), and making it write into its input goes red at `:148` and `:169` (the one change that would move expected and actual together is caught by the separate no-mutation case). Related and weaker, not counted: `:153-159`, `:163-166` expect literals copied from the recording, which is the spec's pass-through (the plan says sources, glyphs, sprite, ids, types and zoom limits are unchanged); `:159` pins 111 layers, a count the file's own header says is the recording's and not from a spec; the bands at `:92`, `:105`, `:119`, `:122`, `:132` are the plan's. The one floor set after a green run (`:116`, `toBeGreaterThan(15)`, recorded in the SUMMARY as 20 raised to over 15) guards against a vacuous loop and sets no expected value.

## Surviving load-bearing mutants

All 15 survived the three suites and were killed by the review's own cases (file `probe.test.ts`, deleted with the copy; its cases are named in the right-hand column). "Missed by" names the tests that run the mutated line without seeing it.

| Mutant (production file:line) | Missed by | Killed by a case that was green on the unmutated code |
| --- | --- | --- |
| `vehicleStore.ts:169` `<=` to `<` (a move implying exactly 60 m/s) | `vehicleStore.test.ts:568`, `:577` (and `:554`) | latitude 0 to `0.0016187778227438284` 3 s apart, expect one trail `[0, 3]`. Exactly 60 m/s is reachable: `(b - 0) * 111195 === 180` holds for that double (a search over 10,000 elapsed values found 10,195 exact pairs, 8 on whole seconds) |
| `vehicleStore.ts:180` `trail.path.splice(0, drop)` deleted | `:381`, `:393`, `:402`, `:412`, `:586` (assert `eventSeconds` only) | trail window 15 s, four reports, expect `path` to hold the last two points |
| `vehicleStore.ts:209` `.slice(start, end)` on `path` replaced by the whole `path` | `:531`, `:554`, `:586` (assert `eventSeconds` only) | gap break, expect each run's own `path` |
| `vehicleStore.ts:156` `at(-1)` to `at(+1)` (equal event time) | `:368` (two points, where index 1 is also the last) | three points, a repeat of the last event time, expect the last point replaced |
| `vehicleStore.ts:158` `return false` to `true` (equal-time report counts as a break) | `:42`, `:368` (assert the snapshot and the path, not the motion) | equal-time report keeps its heading 90 in `motion()` |
| `vehicleStore.ts:144` `return false` to `true` (unparseable event time counts as a break) | `:597` (asserts snapshot, trails and newest only) | unparseable event time keeps heading 90 in `motion()` |
| `vehicleStore.ts:73` default clock `() => undefined` | no case in this file reads `receivedAtMs` without injecting `now`. The wider suite does catch it: `useVehicleStream.test.ts` "returns the motion of a vehicle as soon as its message arrives" killed it in the whole-console run | `Date.now` stubbed to 1234, expect `receivedAtMs` 1234 |
| `vehicleStore.ts:199:68` `trails()` comparator `a < b` to `true` | `:424` (two vehicles) | three vehicles in a shuffled arrival order, expect key order |
| `deadReckoning.ts:17` `speedMs <= 0` to `false` | `:49` (speed 0 only) | speed -5, expect the fix position |
| `deadReckoning.ts:52` col 5, 17, 18 (longitude half of the blend: `+` to `-`, `*` to `/`, `-` to `+`) | `:85`, `:91`, `:97` (assert `position[1]`) | previous track heading 90 at latitude 60, expect longitude 24.938425 at 200 ms |
| `darkBasemap.ts:65` col 29, 29, 44 (a raster layer with no `paint` is returned undimmed; three mutants of the same branch) | `:138` (`natural_earth` has a paint) | a raster layer with no `paint`, expect `raster-saturation` -1 |

Two things the table does not claim. Which of the equal-time and unparseable-time motion behaviours is wanted is read from the code (`apply`'s comment: an equal report replaces; `extendTrail`'s comment: the report is skipped), and the plan's truth "a report that broke a trail is held" does not cover them, so `:158` and `:144` are findings against an unpinned behaviour, not against a stated requirement. The `:73` row is covered elsewhere in the project's suite.

## X-03 (arrange, act, assert), WARNING, review-only

Re-read in these three files; the Light items hold:
- `vehicleStore.test.ts:277-316`: `store.evictSilent()` at `:302` is an act inside the arrange, before the act at `:304`.
- `vehicleStore.test.ts:257-265`, `:267-275`: arrange and act both sit in the `stoppedAfter` helper (`:201-207`); the case body holds no act.
- `darkBasemap.test.ts:95-107`, `:109-124`: one act, assertions in loops over every colour (not a break).
No X-02 finding in `vehicleStore.test.ts` or `deadReckoning.test.ts`; the one in `darkBasemap.test.ts` is rule 7 above.

## Parsimony report

Case pattern: `^\s*it(\.each\(|\()`. Every match was read: 72 declarations, all real (`darkBasemap.test.ts:22` holds the text `.test(colour)` and does not match). No `test(`, `.skip`, `.only` or `.todo` in these files. `darkBasemap.test.ts:61` is one `it.each` over three rows and counts once, so 72 declarations are 74 runtime cases.

Script: `parsimony.py` under `python3` 3.15.0, ledger written under the scratch `mktemp -d`, exit 0.

```text
counts services/console-client/src/stream/vehicleStore.test.ts B=46 S=3 M=0 D=0 total=49 smd=6%
counts services/console-client/src/map/deadReckoning.test.ts B=13 S=0 M=0 D=0 total=13 smd=0%
counts services/console-client/src/map/darkBasemap.test.ts B=9 S=1 M=0 D=0 total=10 smd=10%
counts TOTAL B=68 S=4 M=0 D=0 total=72 smd=6%
offenders, worst first:
darkBasemap.test.ts:148 S it("keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers", () => {
    reason: Pins literals copied from the recording (URLs, 111 layers, minzoom 14, maxzoom 7) and an expected id/type list read from the input style; pass-through is the spec, so keep one case but assert it on a small inline style.
    breaks_on: the recording is retaken with another provider URL, layer count or zoom limit
vehicleStore.test.ts:139 S it("records the fix of a report with the time it was received", () => {
    reason: Whole-object toEqual of the VehicleFix; the one shape pin of that structure in this document, keep it (the behaviour is receivedAtMs from the injected clock).
    breaks_on: VehicleFix gains or renames a field with no behaviour change
vehicleStore.test.ts:328 S it("joins the positions of one vehicle into a path, counted in event seconds from the first report", () => {
    reason: Whole-object toEqual of the trail; the one shape pin of that structure in this document, keep it (the map reads path and eventSeconds).
    breaks_on: VehicleTrail gains or renames a field with no behaviour change
vehicleStore.test.ts:502 S it("does not let a report with an unparseable event time fix the timeline origin", () => {
    reason: Second whole-object pin of the trail shape in this document; the behaviour is eventSeconds [0, 5]. Assert eventSeconds only.
    breaks_on: VehicleTrail gains or renames a field with no behaviour change
evidence: 72 judged by reading, 0 verified by a mutation tool
```

(Paths shortened; the script printed absolute ones.) Offenders by class: M 0, D 0, S 4. Two of the four are recommended changes (`darkBasemap.test.ts:148`, `vehicleStore.test.ts:502`); `:139` and `:328` are each the one pin of their structure and stay. Against Light: `:148`, `:328`, `:502` are confirmed; `vehicleStore.test.ts:139` is new, from the rulebook's sentence that equality on a whole public output an added field would break is S (Light classed it B). That is a reading call and a defensible B if the user prefers to count the five fields as the contract. Light's `drawnVehicles.test.ts:43` and `useVehicleStream.test.ts:72` are outside this run.

No M or D rows, so no worksheet blocks. The cases nearest to M were weighed and kept B: `deadReckoning.test.ts:37` and `:49` (the null and zero speed guards are redundant with each other and with a zero-metre move, so deleting all three guards still holds the dot; but a version that moves a null-speed fix breaks both, so each pins a caller-visible behaviour) and `darkBasemap.test.ts:79` (every later case's `recordedStyle()` also throws on a rejection, but a non-boolean `ok` breaks only `:79`, so the countercheck exists and it is not D).

How the classes were reached: all 72 judged by reading. The Stryker run decided no class, because its `killedBy` lists the first failing test only under the default bail; a no-bail run (below) lists them all, and in it the four least-killing cases, `vehicleStore.test.ts:19` and `:447` (1 mutant each) and `deadReckoning.test.ts:37` and `:49` (2 each), each kill mutants that other tests also kill, so none is shown to be unable to fail and none was classed M. The survivors were cross-read against the cases (rule 4) and changed no class.

Suite-level check, simulation: not applicable. `vehicleStore.test.ts` and `deadReckoning.test.ts` test pure logic with no imitation of an external resource. `darkBasemap.test.ts` runs a pure function over a 43 kB recording of a real style; the recording is input data, not a stand-in for a resource, and about 35 lines of helpers sit against about 90 lines of cases. Reading judgment.

Suite-level check, parametrisable groups (mechanism: `it.each` in vitest; keep each name as a row title):
- `deadReckoning.test.ts:37, :43, :49, :61`: `reckonedPosition(fix(overrides), 2000)` and `toEqual([24.9384, 60.1699])`; only the override varies (`speedMs: null`, `headingDegrees: null`, `speedMs: 0`, `speedMs: 61`). Removes 3 declarations. Strong.
- `vehicleStore.test.ts:209, :219`: the same two slow reports, then a third at 10 s or 9 s; time and expected value vary. Removes 1.
- `vehicleStore.test.ts:229, :238`: two `apply` calls 10 s apart, then `motion().get(...)?.stopped`; speed (0.5, 0.49) and expected value vary. Removes 1.
- `vehicleStore.test.ts:257, :267`: the same `stoppedAfter(reports)` call and `toBe(false)`; only the report table varies. Removes 1.
- `vehicleStore.test.ts:568, :577`: one report, a second 1 s later at a different latitude, read through `trails()`; latitude and expected value vary. Removes 1. Weak: one expects a trail and one expects none.
A full merge removes up to 7 declarations; the strong groups alone remove 6.

Corrective rule: one behaviour test per case, shape pinned once per document

Produced at Depth: full, for both the rigor table and the parsimony report.

## Running things

- Step 1 (copy): `rsync -a --exclude node_modules --exclude dist services/console-client/ <mktemp -d>/copy/` (not `git worktree add`, which writes into the main tree's `.git`; the three files and everything they import are committed and clean). `pnpm install --frozen-lockfile` in the copy: succeeded in 45 s (pnpm 11.20.0, node v24.22.2, network available). Inside the copy the other six test files were removed for the mutation runs and restored for one wider run. The copy, the scratch Stryker directories and the ledger directory are deleted after this report.
- Step 2 (baseline): ran, passed. `./node_modules/.bin/vitest run src/stream/vehicleStore.test.ts src/map/deadReckoning.test.ts src/map/darkBasemap.test.ts` in the copy: vitest 5.1.1, 3 files, 74 tests passed. The whole console suite (`vitest run`): 9 files, 121 tests passed.
- Step 3 (rule 6): `vite.config.ts` sets `sequence: { shuffle: true }`, so the baseline is itself shuffled (seed 1795907276515). Three more runs with `--sequence.shuffle --sequence.seed=` 7919, 15838 and 23757: 74 of 74 each. A first attempt passed the three file names through an unquoted zsh variable and vitest found no test files; it was rerun under `bash -c` and that attempt is not counted.
- Step 4 (mutation, TypeScript row of `router.jsonl`: Stryker, `@stryker-mutator/core`, `pnpm --dir <scratch> exec stryker run`):
  - detect: `command -v stryker` printed nothing, exit 1, so setup ran into a scratch directory outside the repo.
  - setup with the router's pin: `pnpm --dir <scratch> add @stryker-mutator/core@10.0.0 @stryker-mutator/vitest-runner@10.0.0`, plus `typescript@5.9.3` (core imports it; it is not hoisted, so it was symlinked into core's `node_modules` in the pnpm store) and the plugin loaded by its `dist/src/index.js`. The run completed on 397 mutants in about 8 minutes but is not valid: `vitest-runner` 10.0.0 on vitest 5.1.1 reported every runtime-activated mutant as `Survived` with `testsCompleted: 0` (13 of 397 killed, all static or timeouts; a mutant that empties a function body survived). It is discarded.
  - setup used for every result below: exact pins `@stryker-mutator/core@10.1.1` and `@stryker-mutator/vitest-runner@10.1.1` with `vitest@5.1.1` and `vite@8.3.8` (the project's own versions) and `typescript@5.9.3`, in a second scratch directory. This is a departure from the router row's pin (10.0.0) and 10.1.1 was the newest release when I installed it; it is an exact pin, not `latest`. The router row's notes say "the use string is unverified"; this run verified it only with the setup above. `stryker.config.json` in the copy: `testRunner: vitest`, `mutate` the three production files, `coverageAnalysis: perTest`, `concurrency: 2`, `timeoutMS: 20000`, `vitest.related: false`; all runs were bounded by `timeout 1500` and finished well inside it.
  - runs on the three-file suite (default bail): 3 min 10 s, `stryker run --reporters json,clear-text`. `vehicleStore.ts` 220 mutants (182 killed, 2 timeout, 35 survived, 1 no coverage, 83.64%); `darkBasemap.ts` 127 (72 killed, 55 survived, 56.69%); `deadReckoning.ts` 50 (44 killed, 6 survived, 88.00%); all files 75.57%. The Stryker score is not the verdict: the survivor reading above is.
  - run with the review's 11 cases added: 4 min 46 s; 15 of the 97 survivors killed, 0 new survivors, the 11 cases pass on the unmutated code (checked by `vitest run` before the run).
  - run with `disableBail: true` (all failing tests recorded per mutant): 8 min 54 s; used only for the per-test cross-read in the parsimony section. Its status for a few mutants at `vehicleStore.ts:111`, `:167`, `:169`, `:203` differs from the default run (hit-limit timeouts); I used the default run's statuses and read those mutants by hand.
  - run with the other six console test files restored: 8 min 8 s; killed `vehicleStore.ts:73` (via `useVehicleStream.test.ts`) and nothing else of the 97.
  - Hand flips in the copy, reverted by `Edit` back: `darkenBasemapStyle` returning `.reverse()`d layers (red at `darkBasemap.test.ts:160`); `darkenBasemapStyle` writing `glyphs` into its input (red at `:148` and `:169`).
- Parsimony script: `python3` 3.15.0; scaffold from `parsimony.py --scaffold`, merged with the judgments by a 20-line script in the scratch directory (mechanical merge of 72 rows), then `parsimony.py --ledger <ledger> --case-pattern '^\s*it(\.each\(|\()' --test-files <the three files>`: exit 0 on the first run.

### Not run, not verified

- `--cases` (required cases) was not requested. No browser or Playwright run. The SUMMARY's flip table (F1-F17, G1-G17) was not re-run; Stryker covers the same production lines.
- A NaN or infinite `speed_ms` was not exercised with a case: the equivalence of the `:111-113` survivors holds for every input a JSON stream can carry, and I could not verify it for NaN because the plan does not say what a NaN speed should do.
- The sort-comparator survivors (`vehicleStore.ts:189`, `:199`) are equivalent under V8 only; not checked on another engine.
- The 47 palette-routing survivors are called in-band by reading the palette constants against the plan's bands; I did not run a case per rule.
- `useVehicleStream.test.ts`, `drawnVehicles.test.ts`, `equirectangular.test.ts` and the table and config tests were not reviewed (outside the three files given); only their effect on the mutants was read.
- `.planning/phases/01-thin-path/01-20-REVIEW.md` appeared as an untracked file in the main tree during this run; it is not mine and I did not read it.

This report states findings only. It gates nothing; no test or source file in the main tree was edited, and no git command that writes was run there.
