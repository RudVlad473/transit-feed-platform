---
phase: 02-feed-emulator-and-test-restructure
plan: 14
subsystem: api
tags: [java, spring-boot, pipes-and-filters, archunit, jetcheck, kafka, sse]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-13
    provides: "tests on the record-to-stream path and the broadcaster, written to survive a package move"
provides:
  - "console-server: pipeline (Pipeline, Deliver, parsing), model, adapters (kafka, stream, web), config.PipelineConfig"
  - "ArchUnit rules over pipeline and model that do not accept an empty selection"
affects: [console-server]
tech-stack:
  added: []
  patterns:
    - "The pipeline is a plain class given its outside effects as Consumer ports; the Kafka consumer is given a BiConsumer"
key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/pipeline/Pipeline.java
    - services/console-server/src/main/java/dev/transitfeed/console/pipeline/Deliver.java
    - services/console-server/src/main/java/dev/transitfeed/console/model/Origin.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/PipelineConfig.java
    - services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumer.java
    - services/console-server/src/main/java/dev/transitfeed/console/pipeline/parsing/VehiclePositionMapper.java
    - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapters/stream/VehicleStreamLifecycleTest.java
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
key-decisions:
  - "The ArchUnit rules over pipeline and model leave failOnEmptyShould on, so a renamed package cannot pass them"
  - "The nested Shutdown test class gets a property no other class sets, so it never inherits another class's subscribers"
requirements-completed: [VER-12]
actuals:
  tokens: 6619
  tasks: 2
  commits: 5
commits: 5
plan_head_before: 0f3db780453ec5d69e70833c9773e9b0b6c1de68
plan_head_after: c908242b53e57b301f1c29a5324915e6b798c572
coverage:
  - id: D1
    description: "History with coordinates is remembered only, live is published only, a record without coordinates is skipped"
    requirement: "VER-12"
    verification:
      - kind: unit
        ref: "PipelineTest (4 cases, one a jetCheck property)"
        status: pass
      - kind: integration
        ref: "VehiclePositionDispatchTest, VehiclePositionConsumerIT"
        status: pass
    human_judgment: false
  - id: D2
    description: "pipeline uses no adapter, config or framework type, and model no outer package"
    verification:
      - kind: unit
        ref: "ArchitectureTest#pipelineClass_dependingOnAnAdapterOrFramework_failsTheBuild, #modelClass_dependingOnAnOuterPackage_failsTheBuild"
        status: pass
    human_judgment: false
  - id: D3
    description: "Kafka, stream and web sides moved under adapters with no behaviour change"
    requirement: "VER-12"
    verification:
      - kind: integration
        ref: "three runs of ./gradlew :console-server:test --rerun, 97 passed each; ./gradlew :console-server:check; image build"
        status: pass
    human_judgment: false
duration: 59min
---

# Phase 02 Plan 14: console-server as pipes and filters Summary

**console-server now has `pipeline/`, `model/` and `adapters/`: one class gives the order from consumed record to hand-off (parse, then deliver), and ArchUnit fails the build on a wrong dependency.**

## Performance

- **Duration:** about 59 min (first recorded timestamp 2026-12-04T15:53:08Z, last 16:51:51Z); each fast gate run took about 10 min
- **Tasks:** 2
- **Commits:** 5

## Task Commits

1. **Task 1** - `aa9dc09` (refactor: record types into `model`), `7933743` (test: RED), `a36f132` (feat: GREEN)
2. **Task 2** - `1cae24e` (refactor: moves, rules, docs), `c908242` (test: isolation fix)

## RED evidence and flips

RED: `PipelineTest` against a `Pipeline` whose `run` did nothing. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` for `run_historyRecordWithCoordinates_reachesTheRememberPortOnly()`, which failed on its assertion; the live case and the property failed too. The no-coordinates case passed against the empty stub and was seen red only by the second flip. The first classification was `INVALID_RED` because the record named the method without the `()` that Gradle's report carries; only that name was changed.

| Test file | Line flipped | Red | Stayed green |
|-----------|--------------|-----|--------------|
| `PipelineTest` | the two arms of `Deliver` swapped | history case, live case, property | no-coordinates case |
| `PipelineTest` | the mapper's missing-coordinate condition set to `false` | no-coordinates case, property (both by `NullPointerException`, not an assertion) | history case, live case |
| `ArchitectureTest` | a `VehicleStreamBroadcaster` field in `Pipeline` | pipeline rule | the other rules |
| `ArchitectureTest` | a `KafkaConsumer` field in `Pipeline` | pipeline rule | the other rules |
| `ArchitectureTest` | an adapter-typed field in the model record `VehicleId` | model rule | the other rules |
| `ArchitectureTest` | `VehicleStreamController` renamed to `VehicleStreamEndpoint` | controller suffix rule, so `..web..` still selects the moved class | the other rules |

Every flip was restored.

## The preset: what held and what did not

Held as written:
- `pipeline/`, `adapters/` and `model/`; the order readable in `Pipeline`; `Consumer<T>` ports; no filter framework; the callback given to what drives the pipeline.
- The Spring note: a `@Configuration` class in place of `Main`, and `org.springframework..` forbidden in the core.
- "Partly a pipeline": serving browsers stayed ordinary code under `adapters/`.
- A closed-set `switch` in the filter breaks the build on a new `Origin` (existing ErrorProne setting).

Did not hold, or differed:
- **The library list has a blind spot.** `Pipeline.run` takes the generated `dev.transitfeed.events.VehiclePosition`, which extends Avro's `SpecificRecordBase`. The rule forbids `org.apache.avro..` and still passes, because the generated class is in another package. The core therefore does know the wire record.
- Ports are constructor arguments, not `run` arguments as in the preset's example, so that the consumer can be handed `pipeline::run`.
- The parsing step is not a verb-named filter: it keeps the project's `<Shape>Mapper` name.
- The wiring is one of three classes in `config/`; adapters read `config.PlatformSettings` and `config` builds adapters, a two-way package dependency the preset's rules do not mention (it existed before with `stream` and `kafka`).
- The annotated `@AnalyzeClasses` form was not used, as the plan said.

## Suite runs against the baseline

Plan 13's baseline: 0 failures in 5 runs of 87 cases, taken before plan 13 added its 5 cases.

| Run | Result | Cases PASSED | Wall seconds | Property seed |
|-----|--------|--------------|--------------|---------------|
| before the fix | **1 failed** | 96 of 97 | not recorded | 7940414659591034881 |
| 1 | ok | 97 | 176 | 8383068086296703701 |
| 2 | ok | 97 | 119 | 6287773917737728779 |
| 3 | ok | 97 | 115 | 961023291213620607 |

97 is 92 after plan 13, plus 4 `PipelineTest` cases, plus one net architecture rule. Three runs do not show the suite is free of flakes. Logs: `build/layout-run-1-failed.log`, `build/layout-run-1..3.log`.

`./gradlew :console-server:check` and `docker build ... -t console-server:dev` passed (`layout-ok`). `fish scripts/checks/gate.fish --fast` passed before each code commit, with one exception noted below.

## Acceptance criteria

- `VehicleStreamBroadcaster` occurrences in the consumer: 0 (expected 0).
- `PipelineConfig` lines in the Constitution: 2 (expected 1 or more).
- Tracked files under `console/(kafka|stream|web|domain)/`: 0 (expected 0).
- `VehiclePositionDispatchTest` passes with unchanged assertions.

## Deviations from Plan

**1. [Rule 1 - Bug] The shutdown test depended on class order**
- **Found during:** Task 2, the first of the three suite runs.
- **Issue:** `VehicleStreamLifecycleTest$Shutdown` failed with `expected: 1 but was: 4` before it called `stop()`. Its context configuration equalled that of `VehiclePositionDispatchTest`, so run after it, it started with that class's closed but not yet released subscribers. The test came in with plan 13, after that plan's baseline.
- **Not caused by this plan:** with the class order fixed by name, the same assertion failed on `0f3db78` (`but was: 3`) in a throwaway worktree, since removed.
- **Fix:** `properties = "test.context=shutdown"` on the nested class. With the same fixed order it was red before the change and green after; the order setting was then restored to random.
- **Effect on a must-have:** "HTTP-level tests pass with nothing changed but packages, imports and construction" has this one exception. No assertion changed.
- **Commit:** `c908242`.
- Other test classes were not examined for the same dependence.

**2. Commit shape**
- Task 1 has three commits: the model move came first so that the RED commit holds only the test and the stub.
- The gate ran once for `1cae24e` and `c908242`, on the tree holding both. `1cae24e` alone was not gated.

**3. Small additions**
- `VehiclePositionMapperTest` moved with its class in Task 1.
- `docs/rushmore/entity-router-polyglot.md`, not in the plan's file list, named the `web` package; it now says `adapters.web`.

## Not done

- The project's review skills (`rushmore` review, `review-tests`, `review-comments`) were not run by this executor.
- Nothing was run on the cluster: the rebuilt image was not deployed. `VehiclePositionConsumerIT` did run the wired consumer against a real broker and registry.
- The todo `2026-12-03-fold-the-pipes-and-filters-refactor-into-phase-2.md` is left pending for the phase close.

## Known Stubs

None.

## Next Phase Readiness

Plan 15 can start.

## Self-Check: PASSED

The created source and test files, the five commits and the four run logs were found.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-08: the suppression reason is on the line above, not on the excused line (`services/console-server/src/test/java/dev/transitfeed/console/pipeline/PipelineTest.java:67`).
