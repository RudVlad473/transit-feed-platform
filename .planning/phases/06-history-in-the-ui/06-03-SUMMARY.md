---
phase: 06-history-in-the-ui
plan: 03
subsystem: testing
tags: [archunit, spring-boot-test, junit5, java]

requires: []
provides:
  - "ArchitectureTest.nestedType_inTestCode_failsTheBuild: nested types in console-server test code fail the build, except JUnit @Nested groups and anonymous classes"
  - "Five test types in files of their own: EventLogContainersRecord, ErrorProbeController, StoppedClockConfig, BufferStepRecord, SseFrameRecord"
affects: ["06-06 (Python half of the same todo)", "06-07", "06-08"]

actuals:
  tokens: 11982
  tasks: 2
  commits: 2
plan_head_before: 7b8b4e7e09c812a337440d2870d0f2f480ea5f49
plan_head_after: b98dbd3f935f4244d96ebc70cb658d8265c98f94

tech-stack:
  added: []
  patterns:
    - "A Spring class in a test source set that is a top-level file carries @TestComponent or @TestConfiguration, and its test @Imports it"

key-files:
  created:
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/records/EventLogContainersRecord.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/ErrorProbeController.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/StoppedClockConfig.java
    - services/console-server/src/test/java/dev/transitfeed/console/application/records/BufferStepRecord.java
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/records/SseFrameRecord.java
  modified:
    - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/ReportIntakeIT.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/SecurityHeadersFilterTest.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/ServerTimeControllerTest.java
    - services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java

key-decisions:
  - "ErrorProbeController carries @TestComponent: top-level in a scanned package, a @RestController is otherwise registered in every test context"
  - "EventLogContainersRecord takes its topics and timeout as arguments, so the topic names stay in ReportIntakeIT"

requirements-completed: [PLAN-05]  # copied from the plan, which says it has no requirement of its own (folded todo, D-23); this plan does not deliver PLAN-05

coverage:
  - id: D1
    description: "A nested type in console-server test code that is neither anonymous nor a @Nested group fails the build"
    verification:
      - kind: unit
        ref: "services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java#nestedType_inTestCode_failsTheBuild"
        status: pass
    human_judgment: false
  - id: D2
    description: "The five nested test types are in files of their own and the console-server suite passes"
    verification:
      - kind: integration
        ref: "shared/configs/java/gradlew -p shared/configs/java :console-server:check"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-12-21
status: complete
---

# Phase 6 Plan 03: Nested-type ban in console-server test code Summary

**ArchUnit now fails the build on a nested type in console-server's test code; the five it named moved to files of their own, and the suite passes with 177 cases.**

## Performance

- **Duration:** 9 min
- **Started:** 2026-12-21T19:05:10Z
- **Completed:** 2026-12-21T19:14:29Z
- **Tasks:** 2
- **Files changed:** 16

## Task Commits

1. **Task 1: the test-code rule, red** - `acaf7ac6` (test)
2. **Task 2: move each nested test type** - `b98dbd3f` (refactor)

## The red run

`:console-server:test --tests dev.transitfeed.console.ArchitectureTest` before any move: 15 cases, 1 failed, `nestedType_inTestCode_failsTheBuild`, "was violated (5 times)":

```text
Class <dev.transitfeed.console.adapter.inbound.kafka.ReportIntakeIT$EventLog> is a nested class in (ReportIntakeIT.java:0)
Class <dev.transitfeed.console.adapter.inbound.web.SecurityHeadersFilterTest$ErrorProbeController> is a nested class in (SecurityHeadersFilterTest.java:0)
Class <dev.transitfeed.console.adapter.inbound.web.ServerTimeControllerTest$StoppedClockConfig> is a nested class in (ServerTimeControllerTest.java:0)
Class <dev.transitfeed.console.application.RecentPositionsBufferPropertyTest$Step> is a nested class in (RecentPositionsBufferPropertyTest.java:0)
Class <dev.transitfeed.console.testsupport.SseTestClient$Frame> is a nested class in (SseTestClient.java:0)
```

These are the five the plan expected. The existing `@Nested` groups and anonymous classes were not named.

## Verification

- `:console-server:check` (suite and Checkstyle) passed: 177 cases, 0 failed, 0 skipped. Before the plan the suite had 176; the added one is the new rule.
- `ArchitectureTest`'s report lists `nestedType_inTestCode_failsTheBuild` with no failure.
- `gate:fast` passed as the pre-commit hook of both commits (`scripts/checks/gate.fish --fast`).
- The five new files exist.
- Scan probe (temporary test, deleted, not committed): a `@SpringBootTest` that imports neither moved Spring class. Without `@TestComponent` it failed with `["errorProbeController"]`; with it, it passed. No committed test holds this.
- Not run here: `rushmore review`, `review-tests` and `review-comments` over this diff.

## For the user

The Java preset in `custom-ai-skills` still exempts tests: `docs/reference/language-presets/java/PRESET.md`, "No nested types", lines 92-103 ("Test code is exempt, so JUnit `@Nested` groups stay; so are anonymous classes", with an example that uses `DoNotIncludeTests`). It is in another repository and was not edited.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] `@TestComponent` on the moved test controller**
- **Found during:** Task 2
- **Issue:** The plan reads the nested controller as found by component scanning today. Spring Boot's `TestTypeExcludeFilter` excludes classes enclosed by a test class, so only the `@Import` reached it. Moved to the top level it would be scanned into every context (threat T-06-04).
- **Fix:** `@TestComponent` on `ErrorProbeController`; `@Import` stays in `SecurityHeadersFilterTest`. `StoppedClockConfig` keeps `@TestConfiguration`, which already excludes it.
- **Verification:** the scan probe above
- **Committed in:** `b98dbd3f`

**2. [Rule 3 - Blocking] Users of `SseTestClient.Frame` outside the plan's file list**
- **Found during:** Task 2
- **Issue:** Moving `Frame` breaks the compile of every test that imports it.
- **Fix:** Renamed to `SseFrameRecord` in `VehicleReportHandlerDispatchTest`, `VehicleStreamBroadcasterTest`, `VehicleStreamBroadcasterBacklogTest`, `VehicleStreamBroadcasterSubscribeDuringPublishTest` and `VehicleStreamControllerTest` (type name and import only).
- **Committed in:** `b98dbd3f`

---

**Total deviations:** 2 auto-fixed (1 missing critical, 1 blocking). No production code changed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- Plans 06-07 and 06-08 change `ArchitectureTest` and the buffer property test; any new test type there must be a top-level file.
- The todo `2026-12-12-ban-nested-java-types-in-tests-and-nested-python-functions.md` stays pending: its Python half is plan 06-06.
- The `compileTestJava` run printed an Error Prone `AddressSelection` warning at `VehicleStreamBroadcasterTest.java:445`, on a line this plan did not change.

## Self-Check: PASSED

The five new files and commits `acaf7ac6` and `b98dbd3f` were found.
