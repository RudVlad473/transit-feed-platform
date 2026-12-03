# Test review: the three files without a report

Depth: Full.
Mode: Tagged (`docs/stack/CONVENTIONS.md`).
Calibration read: both rulebooks and `golden/fixtures/strong-suite/IDEAL_VERDICT.md`.

Date 2026-12-03, HEAD 169b775. Files, under `services/console-server/src/test/java/dev/transitfeed/console/`: `domain/RecentPositionsTest.java` (RPT), `stream/VehicleStreamBacklogTest.java` (VSBT), `web/StaticAssetCachingTest.java` (SACT).

## Rigor

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box | FAIL | RPT asserts on the internal class `RecentPositions`; the tagged constraint says never a private method or internal class. SACT asserts on HTTP only; VSBT arranges through the broadcaster and asserts on HTTP. |
| 2. 3:1 negative to positive | FAIL | By reading: RPT 6 to 1 (meets it), VSBT 3 to 4, SACT 0 to 2. |
| 3. Boundary values | FAIL | No case at the exact window edge (`RecentPositions.java:66`), at the sweep edge (`:73`, `:93`), or with held points equal to the budget (`VehicleStreamBroadcaster.subscribe`). The point cap is tested at 305, not 300 and 301. |
| 4. Mutation | FAIL | Three survivors a test should catch: `RecentPositions.java:66`, `:73`, `:93` (exact boundaries). |
| 5. Assertion depth | PASS | Specific points, statuses, header values and payloads. |
| 6. Independence and determinism | PASS | Passed three times, with JUnit's random method and class order configured; loopback only, event times injected. |
| 7. Oracle provenance | PASS | Expected values are literals derived from the stated inputs. |

## Dispositions (2026-12-03, the user's choice)

- Rules 3 and 4: fixed. Seven boundary cases added (six in RPT, one in VSBT). Each went red against a one-line fault in a disposable copy, and `./gradlew :console-server:check` passes. Lines flipped, `RecentPositions.java`: window `<` to `<=`; window `- windowMillis` to `- windowMillis - 1`; sweep trigger `>=` to `>`; sweep edge `<` to `<=`; cap `>` to `>=`; cap to `maxPointsPerVehicle + 1`. `VehicleStreamBroadcaster.java`: backlog budget `>` to `>=`. PIT was not re-run.
- Rules 1 and 2: accepted as they stand.

The tables above describe the files before these additions.

## Mutation runs

PIT 1.30.1, Gradle plugin `info.solidsoft.pitest` 1.19.0, JUnit 5 plugin 1.2.3, `addJUnitPlatformLauncher` false, in a disposable worktree, `./gradlew :console-server:pitest`.

- `RecentPositions*` against RPT: 25 mutants, 20 killed. Survivors: lines 66, 73, 93 (above); lines 58 and 94 change only when a sweep runs and were judged to have no visible effect.
- `VehicleStreamBroadcaster*` and `VehicleBacklogEvent*` against VSBT: 100 mutants, 58 killed, 10 timed out, 26 without coverage, 6 survived. Uncovered and lifecycle mutants (`stop`, stalled sends, `start`, `isRunning`, `getPhase`) are outside what this file claims; other test files were not part of the run.
- PIT reported `remember` losing its `history.add` call (line 147) as surviving. Removing it by hand made `remember_reportOfHistory_appearsInTheBacklogOfTheNextConnection` fail, so it is not a gap.
- SACT has no Java code to mutate. Setting `no-cache: false` in `application.yml` made both its cases fail.

## Parsimony

Case pattern `^\s*void [a-z]\w*_\w+\(`. RPT B=7, VSBT B=7, SACT B=2; total 16 behaviour, 0 shape, 0 mirror, 0 duplicate. Offenders: none. All 16 judged by reading (`parsimony.py` exit 0).

Simulation suite: not applicable. Parametrisable group: `StaticAssetCachingTest.page_isRevalidatedOnEveryLoad` and `asset_isRevalidatedOnEveryLoad` differ only in the path (`@ParameterizedTest`, one declaration fewer).

one behaviour test per case, shape pinned once per document

Both passes ran at Full depth. Baseline and the two further random-order runs used `./gradlew :console-server:test --tests` for the three classes.
