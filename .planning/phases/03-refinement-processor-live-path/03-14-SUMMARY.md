---
phase: 03-refinement-processor-live-path
plan: 14
subsystem: console-server
tags: [hexagonal, kafka-adapter, settings-records, refactor]

requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 03's domain and application packages, the HandlePositionReportPort bean and the mapper already in adapter/in/kafka
provides:
  - "console-server's Kafka adapter in adapter/in/kafka: VehiclePositionConsumer, HistoryBacklogRead, StageAgeMetrics, StageAgeSeries"
  - "the settings in config/records: PlatformSettingsRecord with Kafka, Stream, Backlog and Csp SettingsRecord"
affects: [03-04, 03-13, console-server]

actuals:
  tokens: 15800
  tasks: 2
  commits: 2
plan_head_before: e398c510e9376f1ae40ba0bf890a420980620b24
plan_head_after: cab0c924837d2c7295e8d6e426342ae106497d94

tech-stack:
  added: []
  patterns: ["driving adapter folder adapter/in/<system> holds the consumer, its helper classes as top-level package-private files, and the metrics class it feeds", "settings as top-level records under config/records with the Record suffix"]

key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/HistoryBacklogRead.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/StageAgeSeries.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/PlatformSettingsRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/KafkaSettingsRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/StreamSettingsRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/records/CspSettingsRecord.java
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/PositionIntakeConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapters/stream/VehicleStreamBroadcaster.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapters/web/SecurityHeadersFilter.java
    - docs/engineering-practices/PERFORMANCE.md
    - docs/rushmore/entity-router-polyglot.md
    - deploy/base/prometheus/rules.yml
  renamed:
    - "adapters/kafka/VehiclePositionConsumer -> adapter/in/kafka/VehiclePositionConsumer (nested HistoryReplay extracted as HistoryBacklogRead)"
    - "adapters/kafka/StageAgeObserver -> adapter/in/kafka/StageAgeMetrics (nested Series extracted as StageAgeSeries)"
    - "the five Kafka test classes -> test adapter/in/kafka, StageAgeObserverTest -> StageAgeMetricsTest"
  deleted:
    - "config/PlatformSettings.java and the now-empty adapters/kafka folders"

key-decisions:
  - "HistoryBacklogRead and StageAgeSeries are package-private top-level classes, since only the adapter's own classes and tests use them"
  - "HistoryBacklogRead carries its own logger, so the replay line keeps its text and its logger name changes from VehiclePositionConsumer to HistoryBacklogRead"
  - "StageAgeSeries owns the bucket list, the longest-age cap and the clamped counter's name; StageAgeMetrics keeps the Timer names and the stage names"

requirements-completed: [CLEAN-02]

coverage:
  - id: D1
    description: "The Kafka adapter sits in adapter/in/kafka with the D-17 names, behaviour unchanged"
    requirement: CLEAN-02
    verification:
      - kind: test
        ref: "./gradlew :console-server:test --rerun (99 cases, 0 failed, 0 skipped, exit 0), run before the first commit"
        status: pass
    human_judgment: false
  - id: D2
    description: "The settings are records under config/records, with every property name, default and constraint carried over"
    requirement: CLEAN-02
    verification:
      - kind: test
        ref: "./gradlew :console-server:check (exit 0; 99 cases, 0 failed, 0 skipped)"
        status: pass
      - kind: other
        ref: "annotation tokens of PlatformSettings.java at HEAD and of the five new files diffed identical (annotations-identical, 26 distinct tokens)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The deployed console works after both moves"
    requirement: CLEAN-02
    verification:
      - kind: other
        ref: "cluster.fish up (200 s), then cluster-smoke.spec.ts with the building-tile case excluded: 11 passed (7.5 min)"
        status: pass
      - kind: other
        ref: "console-server pod log: 'replayed 157492 record(s) of history in 5977 ms' from the moved HistoryBacklogRead"
        status: pass
    human_judgment: false

duration: about 21 min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 14: Console-server Kafka side and settings to the hexagonal layout Summary

**The consumer, its history-backlog helper and the stage-age metrics now live in `adapter/in/kafka`, the settings are five records in `config/records`, and the deployed console passes the smoke spec with the same 99 test cases green and the same meter names, tags and `platform.` properties.**

## Performance

- **Duration:** about 21 min (the start time was not recorded; the first Gradle run started at 17:09 and this file was written at 17:29 by `date`), most of it the test and check runs (about 1 min 45 s each), the deploy (200 s) and the smoke run (7.5 min)
- **Completed:** 2026-12-06
- **Tasks:** 2 of 2
- **Files:** 22 changed over the plan's range (304 insertions, 256 deletions)

## Accomplishments

- `VehiclePositionConsumer` and its four tests moved with `git mv` to `adapter/in/kafka`, beside the mapper plan 03 put there. The nested `HistoryReplay` is the top-level package-private `HistoryBacklogRead`; its logic, messages and the `replayed N record(s) of history in M ms` line are unchanged.
- `StageAgeObserver` is `StageAgeMetrics` and its nested `Series` is `StageAgeSeries`. The Timer and counter names (`stage.age`, `ingest.to.console`, `stage.age.clamped`, `staleness.seconds`), the `stage` tag, the buckets and the clamp are unchanged; `StageAgeObserverTest` is `StageAgeMetricsTest` with all its expected values untouched. `PERFORMANCE.md` and the comment in `deploy/base/prometheus/rules.yml` name the new class and test.
- `PlatformSettings` is `config/records/PlatformSettingsRecord`; its four nested records are `KafkaSettingsRecord`, `StreamSettingsRecord`, `BacklogSettingsRecord` and `CspSettingsRecord`. Component names (so the `platform.` property names), every `@DefaultValue` and every constraint annotation are copied as they were: the annotation tokens of the old file and the five new ones diff identical (T-03-08).
- The three callers outside the Kafka folder (`BroadcastConfig`, `PositionIntakeConfig`, `VehicleStreamBroadcaster`, `SecurityHeadersFilter`) and the three tests that build settings import from `config.records`.
- Verification: `./gradlew :console-server:test --rerun` (99 cases, 0 failed, 0 skipped) before the first commit; `:console-server:check` (exit 0, 99 cases) and the old-names search (`old-names-moved`, 0 lines, was 83) before the second; `gate.fish --fast` passed before each commit. After the commits `cluster.fish up` rebuilt and redeployed the images (up in 200 s) and `cluster-smoke.spec.ts` with the building-tile case excluded passed 11 of 11.
- The console-server pod log after the redeploy shows `consuming 1 partition(s) of hfp.vehicle-position.v1 ...` and `replayed 157492 record(s) of history in 5977 ms`.

## Task Commits

1. **Task 1: The Kafka adapter in adapter/in/kafka** - `873e290`
2. **Task 2: Settings records, then deploy and smoke** - `cab0c92`

**Plan metadata:** the docs commit that adds this file and the state updates.

## Files Created/Modified

See the frontmatter; the full list is `git diff --stat e398c51..cab0c92`.

## Decisions Made

- The two extracted helpers are package-private: nothing outside `adapter/in/kafka` and its tests names them.
- `HistoryBacklogRead` has its own logger rather than borrowing the consumer's, so the log line's logger name is now `d.t.c.a.in.kafka.HistoryBacklogRead`. Nothing in `scripts`, `deploy`, `tests`, `docs` or `.github` reads that logger name or the line's text.
- In `StageAgeMetrics` a small private factory `stageSeries` builds the three Event-time stage series, replacing three copies of the same Timer builder call; the meters it registers are the same.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A stale test name left in a doc outside the plan's file list**
- **Found during:** Task 2 (old-name search over `docs`)
- **Issue:** `docs/rushmore/entity-router-polyglot.md` line 102 says the clamped counter's export name is "pinned by `StageAgeObserverTest`", a class this plan renamed. The plan's verify search does not cover `docs/rushmore`, and plan 13 owns that file's pipeline rows.
- **Fix:** one token changed to `StageAgeMetricsTest`; the rest of the file is left for plan 13.
- **Files modified:** `docs/rushmore/entity-router-polyglot.md`
- **Commit:** `cab0c92`

**Total deviations:** 1 auto-fixed (1 bug). **Impact on plan:** none beyond one repointed word.

## Issues Encountered

- The environment's hooks blocked `sed -i` without an `edit-ok` marker and blocked `rmdir`; the mechanical renames were run with the marker and the two empty folders were removed with `trash-put`. The new classes and the `StageAgeMetrics` restructure were written with `Write` and `Edit`.
- The first `sed` rename of the nested `HistoryReplay` left `import ...adapter.in.kafka.HistoryBacklogRead;` lines in two tests, which are same-package imports; they were deleted. The consumer likewise had a same-package import of `VehiclePositionMapper` left from plan 03, deleted in Task 2.
- The building-tile case recorded open in phase 2 `deferred-items.md` was excluded by name and was not run; it stays open.

## Known Stubs

None.

## Threat Flags

None. T-03-08 is met (constraint annotations identical, `:console-server:check` green including the context-start tests); T-03-31 is met (meter names and tags unchanged, `StageAgeMetricsTest` keeps its literal expected values and passes); T-03-SC is met (no package installed).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 04 moves the web side (`adapters/stream`, `adapters/web`) and writes the full ArchitectureTest rule set; until then `VehicleStreamBroadcaster` and `SecurityHeadersFilter` still sit in `adapters/` and import `config.records`.
- `adapters/kafka` no longer exists in main or test.
- Phase verification still owes `/review-tests` at Full depth over the test files this plan changed, `/rushmore review`, `/review-comments` and `rushmore update` before shipping.

## Self-Check: PASSED

Created files found on disk: `HistoryBacklogRead.java`, `StageAgeSeries.java` and the five `config/records` files. Commits found on HEAD: `873e290`, `cab0c92`. No file is left under `console/adapters/kafka/` in main or test, and `config/PlatformSettings.java` is gone.

---
*Phase: 03-refinement-processor-live-path*
*Completed: 2026-12-06*
