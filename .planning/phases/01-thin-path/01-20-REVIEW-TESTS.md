# review-tests report, plan 01-20

Depth: light (evidence capped at the six test files, `docs/stack/CONVENTIONS.md`, `services/console-client/vite.config.ts`; the one exception is stated under "Running things": two source files were read in the disposable copy to run hand flips, and those results are leads only).
Mode: Tagged. `/home/andre/dev/transit-feed-platform/docs/stack/CONVENTIONS.md` carries `TEST-RIGOR:` constraints (lines 40-47); the rule 4 line names `pitest` and `mutmut`, neither of which applies to TypeScript, and the rule 6 line names `MethodOrderer.Random` and `pytest-randomly`, so for these files rules 4 and 6 were read by hand plus the randomized vitest run (vite.config.ts sets `sequence: { shuffle: true }`). Line 47 is the X-02 self-referential-oracle constraint and was applied to rule 7.
Calibration read: `references/test-rigor-rulebook.md`, `references/parsimony-rulebook.md` (Calibration examples), and `01-18-REVIEW-TESTS.md` for the report's shape. The golden `IDEAL_VERDICT.md` fixtures were not opened this run.

Files under review: `services/console-client/src/equirectangular.test.ts`, `src/map/darkBasemap.test.ts`, `src/map/deadReckoning.test.ts`, `src/map/drawnVehicles.test.ts`, `src/stream/vehicleStore.test.ts`, `src/stream/useVehicleStream.test.ts`. Project rules also applied: `CLAUDE.md` "Test tasks", `ENGINEERING_PREFERENCES.md` X-02 and X-03. Plan 01-20's SUMMARY flip table was used as a lead and not taken as proof.

## Rigor table

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | PASS | Every case goes through an exported surface: `VehicleStore.apply/snapshot/trails/motion/evictSilent/newestEventSeconds` and its constructor options, `metresBetween`, `moveByMetres`, `reckonedPosition`, `drawnPosition`, `drawnVehicles`, `parseBasemapStyle`, `darkenBasemapStyle`, and the hook's returned value plus the URL it opens. The `FakeEventSource` in `useVehicleStream.test.ts:7-29` is driven only through `emit` and read through `url` and `closed`. One caveat, not a verdict change: the `luminance` helper (`darkBasemap.test.ts:21-30`) throws on any colour that is not `#rrggbb`, so a refactor that emitted the same dark colours as `rgb()` would break `:87-136` with no change MapLibre could see. Whether hex is a contract of the output needs the implementation, which Light did not read. |
| 2. 3:1 negative-to-positive ratio | PARTIAL | No violation heuristically detected, but not met by count. Counted by reading names: `vehicleStore.test.ts` about 32 negative or boundary cases against 17 positive (about 2:1); `deadReckoning.test.ts` 6 against 7; `drawnVehicles.test.ts` 2 against 2; `equirectangular.test.ts` 1 against 4; `darkBasemap.test.ts` about 5 against 6 (the three `it.each` rejections plus the layers check and the no-mutation case). No state-machine map was gathered at Light. Visible gaps: `parseBasemapStyle` is never given a number, `undefined` or a layers array of non-objects (`darkBasemap.test.ts:61-77`); `darkenBasemapStyle` is only run on the one recording, so a layer with no `paint`, an empty `layers` array or a colour form the recording lacks is not attempted; the hook has one failure input (invalid JSON, `useVehicleStream.test.ts:126`) and no valid-JSON-of-the-wrong-shape or stream-error case. |
| 3. Boundary value analysis | FAIL | `vehicleStore.test.ts:554-584`: the trail-break speed limit (`MAX_SPEED_MS` 60) is tested at 58.9 m/s (`:568`) and 60.05 m/s (`:577`), never at the limit. A hand flip in the copy of `vehicleStore.ts:169` from `<=` to `<` left all 58 store and hook cases green (see rule 4). Present and fine: eviction at exactly 120 s kept and 121 s evicted (`:107`, `:94`; hook `:99` at 122 s), trail window exactly 10 s kept and 11 s dropped (`:393`, `:402`), gap exactly 10 s joined and 11 s split (`:545`, `:531`), stopped at 9 s and 10 s (`:219`, `:209`) and at 0.49 and 0.5 m/s (`:238`, `:229`), speed limit 60 moves and 61 holds (`deadReckoning.test.ts:55`, `:61`), ease at 0, 200 and 400 ms (`:85-97`), empty store (`:19`, `:447`), equal event time (`:42`, `:368`), unparseable times (`:126`, `:502`, `:521`, `:597`). Smaller gaps: `maxPoints` is only run past the bound (3 with 5 points, `:412`); `moveByMetres` is never given 0 m; `equirectangular` has no pole or antimeridian input. |
| 4. Mental mutation testing | PARTIAL | Capped at PARTIAL at Light, no mutation tool run. Hand flips in the disposable copy (leads, not a tool run): `deadReckoning.ts:18` `>` to `>=` goes red at `deadReckoning.test.ts:55`; `vehicleStore.ts:139` lead cap plus 1000 ms goes red at `vehicleStore.test.ts:470` and `:486`; `vehicleStore.ts:169` `<=` to `<` survives every case (the exactly-60 m/s join, the rule 3 gap). Equivalent mutants noticed by reading `deadReckoning.ts:13-19`: the `speedMs === null` and `speedMs <= 0` guards are each redundant with another guard or with a zero-metre move, so removing either leaves `deadReckoning.test.ts:37` and `:49` green; the cases still pin the behaviour a caller depends on, so they are classed B. The SUMMARY's 34 flips (F1-F17, G1-G17) name a red case each; this review re-ran none of them. |
| 5. Assertion depth | PARTIAL | Most assertions state a literal or a whole value. Weak spots: `darkBasemap.test.ts:79-83` asserts only `ok === true` (every later case's `recordedStyle()` throws on rejection, so it is covered by side effect); length-only assertions at `vehicleStore.test.ts:78`, `:88-89`, `drawnVehicles.test.ts:37`, `:57`, `useVehicleStream.test.ts:144`, each paired with a distinguishing premise. `darkBasemap.test.ts:92`, `:105`, `:119`, `:122`, `:132` assert luminance bands (0.02, 0.2, 0.3, 0.05) and a channel spread of 24 whose source is not in the test file; the UI spec that would justify them was not read at Light. |
| 6. Test independence and determinism | PASS | No clock, RNG, network or shared mutable state reaches an assertion: `VehicleStore` motion cases inject `now` (`:140`, `:157`, `:169`, `:190`), the hook cases fake timers and system time, `FakeEventSource.instances` is reset in `beforeEach`, and the shared JSON import is cloned per case (`darkBasemap.test.ts:13`, the fix of commit dd38fda). Three randomized runs passed (see "Running things"). |
| 7. Oracle provenance | FAIL | `darkBasemap.test.ts:160-162`: the expected value of the ids-and-types check is `style.layers.map(...)`, read from the fixture that fed the input, which X-02 and the CONVENTIONS line 47 forbid by name. It is an invariance check and the input is cloned, so the real risk is small, but the rule is written without that exception. Related and weaker: `:153-159`, `:164-166` expect literals (two URLs, `111`, minzoom 14, maxzoom 7) copied from the recording, and the file's own comment says 111 is "not a value from any spec"; the SUMMARY says one floor (20 to 15, `:116`) was set after a green run. Elsewhere expected values are typed literals or arithmetic from the stated conversion (11.1195 m = 0.0001 degree, 60 m/s times 1 s over 111195 m per degree at `deadReckoning.test.ts:58`, `Date.parse("2026-11-25T12:00:01Z")` at hook `:96`). `drawnVehicles.test.ts:40` expects `stopped` true where the fixture also says true; the other cases (`:46`) give false, so a constant cannot pass both. The specs behind the 120 s, 10 s, 60 m/s, 0.5 m/s and 1500 ms figures were not read at Light. |

X-03 (arrange-act-assert) breaks, cited per the brief (WARNING severity, review-only):

- `vehicleStore.test.ts:277-316`: `store.evictSilent()` at `:302` is an act run in the arrange phase, directly after the last `apply` with no blank line, before the act (the final `apply` at `:304`).
- `vehicleStore.test.ts:257-265` and `:267-275`: arrange and act both sit inside the `stoppedAfter` helper (`:201-207`), so the case body holds no act.
- `useVehicleStream.test.ts:62-70`: an `expect` at `:65` sits between the emit and the tick; it reads as a precondition (nothing published before the tick), which X-03 allows.
- `useVehicleStream.test.ts:136-145`: the arrange holds an `emit` of invalid JSON (`:139`), itself an act, before the emit and tick that are the behaviour under test.
- `useVehicleStream.test.ts:72-97`: one act, but three behaviours asserted (trails, `newestEventSeconds`, `takenAtMs`); the name says so.
- `useVehicleStream.test.ts:147-153`: an assertion before the act (`:149`), allowed as a precondition.
- `darkBasemap.test.ts:95-107`, `:109-124`: the assertions loop over every colour, one act.

## Parsimony report

Case pattern: `^\s*it(\.each\(|\()` (matches `it(` and the one `it.each(`; there is no `test(` and no `.skip`, `.only` or `.todo` in these files). Every hit was read; each is a real declaration. `darkBasemap.test.ts:61` is an `it.each` over three values and counts as one declaration. Counts are declarations (90), not runtime cases (92).

Ledger and script: `parsimony.py` ran under `python3` 3.15.0 (the default `python3`; at least 3.14 as required), exit 0.

```text
counts services/console-client/src/equirectangular.test.ts B=5 S=0 M=0 D=0 total=5 smd=0%
counts services/console-client/src/map/darkBasemap.test.ts B=9 S=1 M=0 D=0 total=10 smd=10%
counts services/console-client/src/map/deadReckoning.test.ts B=13 S=0 M=0 D=0 total=13 smd=0%
counts services/console-client/src/map/drawnVehicles.test.ts B=3 S=1 M=0 D=0 total=4 smd=25%
counts services/console-client/src/stream/vehicleStore.test.ts B=47 S=2 M=0 D=0 total=49 smd=4%
counts services/console-client/src/stream/useVehicleStream.test.ts B=8 S=1 M=0 D=0 total=9 smd=11%
counts TOTAL B=85 S=5 M=0 D=0 total=90 smd=6%
offenders, worst first:
services/console-client/src/map/darkBasemap.test.ts:148 S it("keeps the sources, glyphs, sprite and the ids, types and zoom limits of the layers", () => {
    reason: Pins literals copied from the recording (source url, glyphs, sprite, 111 layers, minzoom 14, maxzoom 7); the comment in the file says the 111 is not from a spec.
    breaks_on: the recording is retaken with a changed provider URL, layer count or building minzoom, with no behaviour change
services/console-client/src/map/drawnVehicles.test.ts:43 S it("draws a vehicle without a motion entry where its report put it and not stopped", () => {
    reason: The one whole-object pin of the drawn entry in this document: keep it; the fallback to the reported position and stopped false are the distinct behaviour. Its consumer was not read at Light depth.
    breaks_on: a field is added to the drawn entry, with no behaviour change
services/console-client/src/stream/useVehicleStream.test.ts:72 S it("publishes the trail of a vehicle with the time it was taken, for the map's playhead", () => {
    reason: Third whole-object trail pin; the distinct behaviours are newestEventSeconds and takenAtMs. Recommend dropping the toEqual on trails.
    breaks_on: a field is added to or renamed in the trail object, with no behaviour change
services/console-client/src/stream/vehicleStore.test.ts:328 S it("joins the positions of one vehicle into a path, counted in event seconds from the first report", () => {
    reason: The one whole-object pin of the trail shape {key, path, eventSeconds} in this document: keep it. Its consumer (the map layer) was not read at Light depth.
    breaks_on: a field is added to or renamed in the trail object, with no behaviour change
services/console-client/src/stream/vehicleStore.test.ts:502 S it("does not let a report with an unparseable event time fix the timeline origin", () => {
    reason: Second whole-object pin of the trail shape in this document; the distinct behaviour is carried by eventSeconds [0, 5]. Recommend asserting eventSeconds only.
    breaks_on: a field is added to or renamed in the trail object, with no behaviour change
evidence: 90 judged by reading, 0 verified by a mutation tool
```

(Paths above are shortened from the absolute paths the script printed.) There are no M or D rows, so no worksheet blocks. Two M or D candidates were weighed and rejected: `deadReckoning.test.ts:37` and `:49` (equivalent mutants, so the case still pins a caller-visible behaviour, class B) and `darkBasemap.test.ts:79` (weak assertion, but a different assertion from any other case, so not D).

How the classes were reached: all 90 judged by reading, none verified by a mutation tool (mutation is Full depth only, and no tool is pinned for TypeScript). Hand flips in the copy (three, under "Running things") fed rule 4 only and changed no class. Same-named or similar cases were compared by input and entry point: `vehicleStore.test.ts:94` and `useVehicleStream.test.ts:99` differ in entry point (store against hook); `:393` and `:545` differ in behaviour (window against gap); `:209` and `:219` differ in the final event time.

Suite-level check, simulation: not applicable. `useVehicleStream.test.ts` builds a 23-line `FakeEventSource` for a browser API jsdom lacks, against about 70 lines of assertions, and its expected values are literals from the contract or the faked clock, not from the fake. `darkBasemap.test.ts` runs on a recording of the real style (the recording is data, not a simulated resource) with about 55 lines of helpers against about 90 lines of cases. The other four files test pure logic with no imitation. Reading judgment; the cheap-failure half was not needed.

Suite-level check, parametrisable groups (mechanism: `it.each`, vitest; each case's name is a label a reader looks for, so keep it as the row title):

- `deadReckoning.test.ts:37, :43, :49, :61`: same call `reckonedPosition(fix(overrides), 2000)`, same `toEqual([24.9384, 60.1699])`; only the override varies (`speedMs: null`, `headingDegrees: null`, `speedMs: 0`, `speedMs: 61`). A merge removes 3 declarations. Strong group.
- `vehicleStore.test.ts:229, :238`: two `apply` calls 10 s apart, then `motion().get(...)?.stopped`; only the speed (0.5, 0.49) and the expected value (false, true) vary. Removes 1.
- `vehicleStore.test.ts:209, :219`: same two slow reports, then a third at 10 s or 9 s; the time and expected value vary. Removes 1.
- `vehicleStore.test.ts:257, :267`: same `stoppedAfter(reports)` call, same `toBe(false)`; only the report table varies. Removes 1.
- `vehicleStore.test.ts:568, :577`: one report, then a second at 1 s with a different latitude, read through `trails()`; the latitude and expected value vary. Removes 1. Weak: one expects a trail and one expects none.
- `equirectangular.test.ts:5, :11` and `:25, :32`: same call per pair and same `toBeCloseTo` form; the points and literals vary. Removes 2 in all. Weak: each pair is two axes, which a reader may want named apart.

A full merge of the strong and the weaker groups removes up to 9 declarations; the strong group alone removes 3.

Corrective rule: one behaviour test per case, shape pinned once per document

Produced at Depth: light, for both the rigor table and the parsimony report.

## Running things

- Step 1 (copy): `git worktree add --detach "$(mktemp -d)/copy" HEAD` ran; `node_modules` was symlinked from the project's `services/console-client/node_modules`. All six files are committed, so no uncommitted files needed copying. The worktree, its temp directory and the ledger directory are deleted after this report.
- Step 2 (baseline): ran, passed. Command: `./node_modules/.bin/vitest run src/equirectangular.test.ts src/map/darkBasemap.test.ts src/map/deadReckoning.test.ts src/map/drawnVehicles.test.ts src/stream/vehicleStore.test.ts src/stream/useVehicleStream.test.ts` in `services/console-client` of the copy (the local vitest binary, as in plan 01-18; `pnpm exec` was not used). vitest 5.1.1, 6 files, 92 tests passed.
- Step 3 (rule 6): vite.config.ts sets `sequence: { shuffle: true }`, so the baseline is itself a randomized run. Three runs in all, seeds 1795906754044, 1795906838162 and 1795906841798; all passed (92 of 92).
- Step 4 (mutation): not run (Full depth only; no TypeScript mutation tool is pinned). Three hand flips were made in the copy and reverted with `git checkout -- services/console-client/src` inside the copy, each run against the relevant test directory: `deadReckoning.ts:18` `>` to `>=` (1 red: `deadReckoning.test.ts:55`), `vehicleStore.ts:139` lead plus 1000 ms (2 red: `vehicleStore.test.ts:470`, `:486`), `vehicleStore.ts:169` `<=` to `<` (0 red of 58). These read two implementation files, which goes beyond the Light evidence cap; they are leads for rule 4 and the rule 3 finding, and set no class.
- Parsimony script: `python3` 3.15.0. Scaffold made with `parsimony.py --scaffold --case-pattern '^\s*it(\.each\(|\()' --test-files <six files>`, filled under a `mktemp -d` outside the repository by a throwaway script, then checked with `parsimony.py --ledger <ledger> --case-pattern '^\s*it(\.each\(|\()' --test-files <six files>`; exit 0 on the first run.
- Not run: the SUMMARY's flip table (F1-F17, G1-G17) was not re-executed; `--cases` (required cases) was not requested; no browser or Playwright run.

This report states findings only. It gates nothing and no test or source file in the main tree was edited.
