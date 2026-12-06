---
phase: 03-refinement-processor-live-path
plan: 03
subsystem: console-server
tags: [hexagonal, archunit, nullaway, constitution, refactor]

requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 02's spike verdict and the Constitution Section 4 exception (the file this plan edits next)
provides:
  - "Constitution layout statements for the hexagonal layout (Java and Python), written before any file moved"
  - "console-server domain and application packages with the D-13, D-17 and D-18 names"
  - "no package-info.java and no NullMarkedPackagesTest: NullAway:AnnotatedPackages alone marks every package"
affects: [03-04, 03-05, 03-10, 03-13, 03-14, console-server, constitution]

actuals:
  tokens: 33600
  tasks: 3
  commits: 3
plan_head_before: 7761c3241f5ff1856807f0fc27f554d82b5448c4
plan_head_after: 72a9eb75bf43444c535aed36bca2fec8c2ec2f87

tech-stack:
  added: []
  patterns: ["inbound port implemented by the use case service, outbound ports as one-method interfaces satisfied by method references", "kind folders domain/records, domain/enums, application/records with Record and Enum suffixes"]

key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/application/port/in/HandlePositionReportPort.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/port/out/PublishPositionPort.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/port/out/RememberPositionPort.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/records/TrailPointRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/records/VehicleTrailRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java
  modified:
    - docs/engineering-practices/CONSTITUTION.md
    - docs/stack/CONVENTIONS.md
    - docs/rushmore/tooling-proposals.md
    - .planning/REQUIREMENTS.md
    - services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumer.java
    - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
  renamed:
    - "model/PositionReport -> domain/records/PositionReportRecord; model/VehicleId -> domain/records/VehicleIdRecord; model/Origin -> domain/enums/OriginEnum"
    - "pipeline/Pipeline -> application/service/HandlePositionReportService (Deliver folded in, then deleted)"
    - "adapters/stream/RecentPositions -> application/RecentPositionsBuffer"
    - "pipeline/parsing/VehiclePositionMapper -> adapter/in/kafka/VehiclePositionMapper"
    - "config/PipelineConfig -> config/PositionIntakeConfig"
  deleted:
    - "nine package-info.java files and NullMarkedPackagesTest.java"

key-decisions:
  - "The outbound ports are two one-method interfaces, so broadcaster::remember and broadcaster::publish satisfy them without the broadcaster implementing them yet (plan 04 does that)"
  - "The consumer owns its VehiclePositionMapper instance (the old Pipeline did) and is handed the inbound port; the port bean in PositionIntakeConfig is typed HandlePositionReportPort"
  - "The coordinate-less case is pinned in VehiclePositionDispatchTest for both origins, since mapping moved into the consumer"

requirements-completed: [CLEAN-02]

coverage:
  - id: D1
    description: "The Constitution's layout statements describe the hexagonal layout before the first file moves"
    requirement: CLEAN-02
    verification:
      - kind: other
        ref: "Task 1 verify command (rg over the old-layout terms returned 0 lines, application/port and refinement-processor present): constitution-layout-ok printed"
        status: pass
    human_judgment: false
  - id: D2
    description: "NullAway covers every package with no package-info.java: a planted null return fails compileJava with a [NullAway] error"
    requirement: CLEAN-02
    verification:
      - kind: other
        ref: "Task 2 planted-null check printed null-planted-caught; annotations-gone printed; git status showed no planted file"
        status: pass
    human_judgment: false
  - id: D3
    description: "console-server's domain and application follow the hexagonal layout with the D-13, D-17 and D-18 names, behaviour unchanged"
    requirement: CLEAN-02
    verification:
      - kind: test
        ref: "./gradlew :console-server:test --rerun (99 cases, 0 failed, 0 skipped) and :console-server:check (exit 0)"
        status: pass
      - kind: other
        ref: "cluster-smoke.spec.ts against the redeployed console, building-tile case excluded: 11 passed"
        status: pass
    human_judgment: false

duration: 60min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 03: Console-server core to the hexagonal layout Summary

**The Constitution now prescribes the hexagonal layout, the nine `package-info.java` files are gone (NullAway's `AnnotatedPackages` proved to cover every package), and console-server's domain and application are `domain/{records,enums}` and `application/{port,service,records}` with the agreed names, 99 tests green and the deployed console passing the smoke spec.**

## Performance

- **Duration:** about 1 h (start time not recorded; the first command ran shortly before 16:35 and this file was written at 17:06 by `date`), much of it the five-run flake baseline, the image build (252 s) and the 7-minute smoke run
- **Completed:** 2026-12-06
- **Tasks:** 3 of 3
- **Files:** 46 changed over the plan's range (405 insertions, 465 deletions), 10 of them moved test files

## Accomplishments

- Constitution Section 1 lists `refinement-processor`, states the Java and Python hexagonal layouts (D-13 to D-16), loses the pipeline stage, order and port rows, and gains the Java port, Python port and Python use case rows. Section 3's two bullets about the old folder are replaced. The router file under `docs/rushmore` and the Section 2 command paths were left for plans 13 and 05, as the plan says.
- Flake baseline of the untouched service: five runs of `./gradlew :console-server:test --rerun`, five `ok`, no failing case, 99 cases per run (this includes `NullMarkedPackagesTest` and the four `PipelineTest` cases).
- Nine `package-info.java` files and `NullMarkedPackagesTest` deleted before any move. The planted class returning `null` from a method in `dev.transitfeed.console` failed `compileJava` with `PlantedNull.java:5: error: [NullAway] returning @Nullable expression from method with @NonNull return type`; the file was removed afterwards. Direction checked: only the failing one, after the deletion; the clean direction is the whole service compiling and its suite passing on the same tree.
- `HandlePositionReportService` (was `Pipeline` with `Deliver` folded in, a switch over `OriginEnum` with no default label, no Spring annotation) implements `HandlePositionReportPort` and takes `RememberPositionPort` and `PublishPositionPort`. `PositionIntakeConfig` builds it from `broadcaster::remember` and `broadcaster::publish` and hands it to the consumer.
- `RecentPositionsBuffer` keeps its behaviour including the Event and Ingest time minimum in `add` (plan 10 removes it); its nested `Point`, `VehicleTrail` and private `Trail` became `TrailPointRecord`, `VehicleTrailRecord` and package-private `VehicleTrailBuffer`.
- The consumer now maps with `VehiclePositionMapper` and calls the port; a record without coordinates is skipped there for history and live, and a live one is still observed first.
- `ArchitectureTest`: the mapper's fully qualified name, the application rule (was the pipeline rule) and the domain rule (was the model rule) repointed; both the singular and plural adapter packages are refused until plan 04; no `allowEmptyShould` on the layer rules.
- After the commits the plan's third verify ran: `cluster.fish up` rebuilt and redeployed the images (up in 309 s), then `cluster-smoke.spec.ts` with the building-tile case excluded: 11 passed (7.0 min).

## Task Commits

1. **Task 1: Constitution layout statements to the hexagonal target** - `0df5681`
2. **Task 2: Flake baseline, then delete package-info files and their test** - `91de5ec`
3. **Task 3: Domain and application packages, then deploy and smoke** - `72a9eb7`

**Plan metadata:** the docs commit that adds this file and the state updates.

## Files Created/Modified

See the frontmatter; the full list is `git diff --stat 7761c32..72a9eb7`.

## Decisions Made

- The outbound ports are one-method interfaces satisfied by method references; the broadcaster does not implement them until plan 04 moves the web side.
- The consumer builds its own `VehiclePositionMapper` (the old `Pipeline` did), and receives the port rather than a `BiConsumer`.
- The inbound port bean is typed `HandlePositionReportPort`, so the consumer's constructor depends on the interface.

## Deviations from Plan

### Auto-fixed Issues

None needed a fix beyond the plan's wording. Three notes on interpretation:

**1. [Plan wording] Task 1's diff touches table rows beyond the changed ones**
- **Found during:** Task 1 acceptance (diff of layout statements only)
- **Issue:** the role tables are column-padded, so changing one row's width re-padded its table. The six changed tables are rewritten whole; every unchanged table is byte-identical to HEAD. `git diff -w` is 21 insertions and 25 deletions.
- **Fix:** none; padding is the file's existing format.
- **Committed in:** `0df5681`

**2. [Plan wording] Test counts**
- The plan's "fewer PASSED lines than the baseline minus the deleted NullMarked case" reads 98 as the floor; the run has 99: the four `PipelineTest` cases became three (the coordinate-less case moved) and two consumer dispatch cases were added (one each for live and history).
- **Committed in:** `72a9eb7`

**3. [Plan wording] Phase-2 `deferred-items.md` building-tile case**
- Excluded by name in the smoke run as instructed. It stays open and was not run.

---

**Total deviations:** 0 auto-fixed, 3 notes on wording.
**Impact on plan:** none.

## Issues Encountered

- The first attempt to rewrite the Layering rule paragraph used a heredoc script; the repository's hook refused it, and nothing was written. The edit was redone with the `Edit` tool.
- `gate.fish --fast` passed before the Task 2 and Task 3 commits; the pre-commit hook ran it again on each.
- The Playwright smoke spec needed the cluster resumed from its paused state; `cluster.fish run` did that and paused it again afterwards.

## Known Stubs

None.

## Threat Flags

None. T-03-07 is met: the GenericRecord rule names `dev.transitfeed.console.adapter.in.kafka.VehiclePositionMapper` and `ArchitectureTest` passes. T-03-SC is met: no package was installed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 04 moves the web side (`adapters/stream`, `adapters/web`) and writes the full ArchitectureTest rule set; until then the layer rules refuse both adapter spellings and the broadcaster still sits in `adapters/stream`.
- Plan 14 moves the Kafka side: `VehiclePositionConsumer` and `StageAgeObserver` are still in `adapters/kafka`, with their nested `HistoryReplay`.
- `docs/rushmore/entity-router-polyglot.md` still has the pipeline rows and `PipelineConfig`; plan 13 brings it in line.
- Phase verification still owes `/review-tests` at Full depth over the test files this plan added or changed, `/rushmore review`, `/review-comments`, and `rushmore update` before shipping.

## Self-Check: PASSED

Created files found on disk: the six new Java files under `application/`, and this summary. Commits found on HEAD: `0df5681`, `91de5ec`, `72a9eb7`. No file is left under `console/model/` or `console/pipeline/`; the nested-declaration search over `application/` and `domain/` printed nothing.

---
*Phase: 03-refinement-processor-live-path*
*Completed: 2026-12-06*
