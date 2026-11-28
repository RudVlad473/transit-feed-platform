# review-tests report, plan 01-18

Depth: light (evidence capped at the four test files, `docs/stack/CONVENTIONS.md`, `services/console-client/vite.config.ts`).
Mode: Tagged. `/home/andre/dev/transit-feed-platform/docs/stack/CONVENTIONS.md` carries `TEST-RIGOR:` constraints (lines 40-47); the rule 4 line names `pitest` and `mutmut`, neither of which applies to TypeScript, and the rule 6 line names `MethodOrderer.Random` and `pytest-randomly`, so for these files rules 4 and 6 were read by hand plus the randomized vitest run (vite.config.ts sets `sequence: { shuffle: true }`).
Calibration read: `references/test-rigor-rulebook.md`, `references/parsimony-rulebook.md` (Calibration examples), `golden/fixtures/violations-suite/IDEAL_VERDICT.md`.

Files under review: `services/console-client/src/map/trailPlayhead.test.ts`, `services/console-client/src/stream/vehicleStore.test.ts`, `services/console-client/src/stream/useVehicleStream.test.ts`, `tests/browser/cluster-smoke.spec.ts`. Project rules also applied: `CLAUDE.md` "Test tasks", `ENGINEERING_PREFERENCES.md` X-02 and X-03.

## Rigor table

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | FAIL | The three vitest files go through public surface only (`VehicleStore.apply/snapshot/trails/newestEventSeconds`, `trailPlayhead`, the hook's returned value and the URL it opens). `cluster-smoke.spec.ts:49-72` (used at `:190`) reaches the map instance through React's `__reactFiber$` property and `memoizedProps.value.map`, and `:201-211` patches `WebGL*RenderingContext.prototype.shaderSource`; a react-map-gl or React upgrade breaks both with no behaviour change. The spec's own comment (`:46`) says it does this to avoid exposing the map in production code. |
| 2. 3:1 negative-to-positive ratio | PARTIAL | No violation heuristically detected, but not met by count. Counted by reading names: the three vitest files hold about 14 negative or boundary cases against 8 positive ones (roughly 1.75:1; not 3:1). No state-machine map was gathered at Light, so the required invalid transitions cannot be enumerated. Visible gap in the hook file: only invalid JSON (`useVehicleStream.test.ts:88`); valid JSON of the wrong shape and a stream error are not attempted. |
| 3. Boundary value analysis | FAIL | `vehicleStore.test.ts:155`: the `trailSeconds: 120` window is tested with points 140, 80 and 10 s behind the newest, none exactly 120 s or 121 s behind, so a `<` versus `<=` change at the edge survives. `:164` (`maxPoints: 3` with 5 points) catches an off-by-one by its final count. Present: empty store (`:19`), equal event time (`:42`, `:142`), zero elapsed and clock-behind in `trailPlayhead.test.ts:9,17`, unparseable time (`:206`, `:226`), invalid JSON (hook `:88`). |
| 4. Mental mutation testing | PARTIAL | Capped at PARTIAL at Light, no mutation tool run. Mutations the reading says would be caught: inverting the equal-time `>=` (`vehicleStore.test.ts:42`), dropping the `max(0, ...)` clamp (`trailPlayhead.test.ts:17`), dropping `close()` on unmount (hook `:104`). Mutations that would survive (leads only): window edge `<` to `<=` (`vehicleStore.test.ts:155`); removing the trails layer from the page (`cluster-smoke.spec.ts:223`). |
| 5. Assertion depth | FAIL | Vitest files assert literals and whole values; length-only assertions at `vehicleStore.test.ts:78` and `:88-89` are weak but paired with a distinguishing premise. `cluster-smoke.spec.ts:257-259` asserts three empty arrays, which says nothing about the trails, and `:220` asserts that one vendor string occurs in any shader source (the comment at `:218-219` states it proves existence only). |
| 6. Test independence and determinism | FAIL | Vitest files PASS: no shared mutable state between cases (`FakeEventSource.instances` is reset in `beforeEach`), timers and system time faked, and two randomized runs passed (see "Running things"). `cluster-smoke.spec.ts` FAILS by the rule's letter: every case needs the live HSL feed and the cluster (`:3-5`), uses fixed wall-clock sleeps (`:124`, `:148`, `:248`), and `:118-137` fails whenever the live feed has no moving vehicle (service gap at night). The file declares itself `@live` and outside the default gate, so this FAIL is the live-network cost the suite has chosen, not a hidden flake. |
| 7. Oracle provenance | PARTIAL | No violation heuristically detected; the specs and ADRs behind the literals were not read at Light. Vitest expected values are literals (`9.5` = 7 + 2.5 at `trailPlayhead.test.ts:6`; `[60, 130, 140]` at `vehicleStore.test.ts:161`; `Date.parse("2026-11-25T12:00:01Z")` at hook `:85` = faked now plus one tick). `position()` is used for both input and expected at `vehicleStore.test.ts:28,48,231`, which is acceptable only because the store passes the record through unchanged. Weak spot: `cluster-smoke.spec.ts:150` reads the allowed map origin from the cluster's own `config.json`, so a config pointing at an unapproved host is allowed by construction; the attribution text (`:7`) and pitch 45 (`:194`) are literals. |

X-03 (arrange-act-assert) breaks, cited per the brief (WARNING severity, review-only):

- `useVehicleStream.test.ts:48-57`: an assertion at `:53` sits between two acts (`emit` at `:52`, then `advanceTimersByTime` at `:54`).
- `useVehicleStream.test.ts:88-102`: two acts (`:93-94`, `:99-100`) with assertions between them, and three behaviours (dropped, warned, keeps serving) in one case.
- `vehicleStore.test.ts:195-204`: an assertion on a different behaviour (`toBeNull` on an empty store, `:197`) in the arrange phase, and two `apply` calls in the act phase (`:200-201`).
- `vehicleStore.test.ts:206-224`: two applies in the act phase (`:210-211`) and assertions on two accessors (`trails()` and `newestEventSeconds()`).
- `vehicleStore.test.ts:155-162`, `:164-171`, `:173-181`: the act is a `for` loop of applies written straight after the arrange, with no blank line between them.
- `cluster-smoke.spec.ts:100-116`, `:118-137`: awaits and assertions interleaved through the case (end-to-end idiom; borderline).

## Parsimony report

Case pattern: `^\s*(it|test)\(` (matches `it(` in the vitest files and `test(` in the Playwright spec; `test.describe(`, `test.setTimeout(` and `test.soft` do not match). Every hit was read; each is a real declaration. No case sits in a loop declaration. Counts are declarations, not runtime assertions.

Ledger and script: `parsimony.py` ran under `python3` 3.15.0 (the default `python3` on this machine; at least 3.14 as required), exit 0.

```text
counts services/console-client/src/map/trailPlayhead.test.ts B=4 S=0 M=0 D=0 total=4 smd=0%
counts services/console-client/src/stream/vehicleStore.test.ts B=18 S=2 M=0 D=0 total=20 smd=10%
counts services/console-client/src/stream/useVehicleStream.test.ts B=3 S=1 M=0 D=0 total=4 smd=25%
counts tests/browser/cluster-smoke.spec.ts B=7 S=1 M=1 D=0 total=9 smd=22%
counts TOTAL B=32 S=4 M=1 D=0 total=37 smd=14%
offenders, worst first:
tests/browser/cluster-smoke.spec.ts:223 M test("@live the trails run without a console error, page error or policy violation", async ({
    reason: Asserts only that three arrays of errors are empty; a page with the trails feature removed passes.
    breaks_on: TripsLayer removed from the deck layers so no trail is ever drawn
services/console-client/src/stream/useVehicleStream.test.ts:59 S it("publishes the trail of a vehicle with the time it was taken, for the map's playhead", () => {
    reason: Whole-object toEqual on trails repeats the trail shape pin in this document; the distinct behaviour here is takenAtMs and newestEventSeconds. Consumer not read at Light depth.
    breaks_on: a field added to or renamed in the trail object, with no behaviour change
services/console-client/src/stream/vehicleStore.test.ts:102 S it("joins the positions of one vehicle into a path, timestamped in seconds from the first report", () => {
    reason: The one whole-object pin of the trail shape {key, path, timestamps} in this document: keep it. Its consumer (the map layer) was not read at Light depth.
    breaks_on: a field added to or renamed in the trail object, with no behaviour change
services/console-client/src/stream/vehicleStore.test.ts:206 S it("does not let a report with an unparseable event time fix the timeline origin", () => {
    reason: Second whole-object pin of the trail shape in this document; the distinct behaviour (an unparseable time does not fix the origin) is already carried by the timestamps [0, 5] and newestEventSeconds 5 assertions. Recommend asserting timestamps only.
    breaks_on: a field added to or renamed in the trail object, with no behaviour change
tests/browser/cluster-smoke.spec.ts:198 S test("@live the trips layer is compiled in the page", async ({ page }) => {
    reason: Pins a vendor shader literal; the spec's own comment says it proves only that the layer initialises. Not a duplicate of any case.
    breaks_on: the vendor uniform block renamed (trips.currentTime) in a @deck.gl/geo-layers upgrade, with no behaviour change
evidence: 37 judged by reading, 0 verified by a mutation tool
```

Worksheet (the one M row; there are no D rows):

```text
M  tests/browser/cluster-smoke.spec.ts:223
  survives:     remove the TripsLayer from the deck.gl layer list in the console client, so no trail is drawn
  why it holds: the three assertions (:257-259) check that the CSP-violation, page-error and console-error arrays are empty; a page that never builds the trails layer raises none of them
  guard:        no (it asserts nothing about trails and cannot fail because of them)
```

Note on the S rows: the whole-trail-object equality is classed S by the rulebook ("equality on a whole output that an added field would break"). The map layer consumes `key`, `path` and `timestamps`, so the shape may be a contract; Light did not read the consumer, and `vehicleStore.test.ts:102` is recommended to stay as the one pin.

How the classes were reached: all 37 judged by reading, none verified by a mutation tool (mutation is Full depth only). Class D cases found: none; same-named or similar cases were compared by input and entry point (for example `vehicleStore.test.ts:62` and `:173` differ in entry point, `snapshot()` against `trails()`).

Suite-level check, simulation: not applicable. `useVehicleStream.test.ts` builds a 23-line `FakeEventSource` for a browser API jsdom lacks, against about 50 lines of assertions, and every expected value is a literal from the contract or the faked clock, not from the fake. The other two vitest files test pure logic with no imitation. `cluster-smoke.spec.ts` runs against the real cluster, which is the test this check asks for. Reading judgment.

Suite-level check, parametrisable groups:

- `trailPlayhead.test.ts:5, :9, :13, :17`: same call `trailPlayhead(snapshot, now)`, same `toBe` literal check, only the snapshot, clock and expected value vary (9.5, 7, 0, 7). Mechanism: `it.each` (vitest). A merge removes 3 declarations. Keep each case's name as the table's label, since each names a different behaviour a reader looks for.
- `vehicleStore.test.ts:155, :164`: same call chain (loop of `apply`, then `trails()[0].timestamps` `toEqual`), differing in constructor options, event times and expected array. Mechanism: `it.each`. A merge removes 1 declaration. Weak group: the options differ in kind (window against count), so the table would hold two unlike rows.

Corrective rule: one behaviour test per case, shape pinned once per document

Produced at Depth: light, for both the rigor table and the parsimony report.

## Running things

- Step 1 (copy): `git worktree add --detach "$(mktemp -d)/copy" HEAD` ran; `node_modules` was symlinked from the project's `services/console-client/node_modules`; the copy and its temp directory were deleted after the report. The four files are committed, so no uncommitted files needed copying.
- Step 2 (baseline): ran, passed. Command: `./node_modules/.bin/vitest run src/map/trailPlayhead.test.ts src/stream/vehicleStore.test.ts src/stream/useVehicleStream.test.ts` in `services/console-client` of the copy (`pnpm exec` was not used: it triggered `pnpm install` in the copy and failed, so the local vitest binary ran directly). vitest 5.1.1, 3 files, 28 tests passed.
- Step 3 (rule 6): vite.config.ts sets `sequence: { shuffle: true }`, so the baseline is itself a randomized run. It was run twice with seeds 1795893873260 and 1795893877324; both passed (28 of 28).
- Step 4 (mutation): not run (Full depth only).
- `tests/browser/cluster-smoke.spec.ts` was not run: it needs the live cluster and the HSL feed, and the host had about 2 GB free with the k3d stack running. Its verdicts are by reading only, including every `:line` cited above. Required-cases (`--cases`) was not requested.
- Parsimony script: `python3` 3.15.0 (default on PATH). Scaffold made with `parsimony.py --scaffold --case-pattern '^\s*(it|test)\(' --test-files <four files>`, filled in under a `mktemp -d` outside the repository, then checked with `parsimony.py --ledger <ledger> --case-pattern '^\s*(it|test)\(' --test-files <four files>`; exit 0. The first attempt was refused because the ledger's file column held relative paths (resolved against the ledger's own directory); it was corrected to absolute paths.

This report states findings only. It gates nothing and no test file was edited.
