---
phase: 03-refinement-processor-live-path
plan: 04
subsystem: console-server
tags: [hexagonal, web-adapter, archunit, refactor, sse]

requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 03's domain and application packages and plan 14's adapter/in/kafka and config/records
provides:
  - "console-server's one web adapter in adapter/in/web with records, enums and exceptions folders"
  - "the broadcaster's nested types as top-level files: StreamSubscriber, OpeningSseEmitter, SendPermitLease, CapacityExceededException, StreamItem and its three records"
  - "an ArchitectureTest of 11 rules that holds the layout, each new rule seen failing on a planted violation"
affects: [03-13, console-server]

actuals:
  tokens: 19000
  tasks: 3
  commits: 3
plan_head_before: 0415271cb856ded86655b4f416af26bcfdfb526c
plan_head_after: 708d60b576a598f16ab0d80603aa1642829b89d4

tech-stack:
  added: []
  patterns: ["one driving adapter per transport: controller, filter and the SSE broadcaster share adapter/in/web, and the broadcaster implements the outbound ports", "a sealed interface and its permitted records share one records package", "package-private top-level helpers in the adapter instead of inner classes"]

key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/StreamSubscriber.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/OpeningSseEmitter.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/SendPermitLease.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/exceptions/CapacityExceededException.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/StreamItem.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/PositionStreamItemRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/BacklogStreamItemRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/HeartbeatStreamItemRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/BacklogVehicleRecord.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/web/records/BacklogPointRecord.java
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/PositionIntakeConfig.java
    - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
    - services/console-client/src/entities/vehicle/api/stream-event-name.ts
  renamed:
    - "adapters/stream/VehicleStreamBroadcaster, adapters/web/VehicleStreamController and SecurityHeadersFilter -> adapter/in/web"
    - "adapters/stream/VehiclePositionEvent -> adapter/in/web/records/VehiclePositionEventRecord; VehicleBacklogEvent -> VehicleBacklogEventRecord (nested Vehicle and Point became BacklogVehicleRecord and BacklogPointRecord)"
    - "adapters/stream/StreamEventName -> adapter/in/web/enums/StreamEventNameEnum"
    - "the seven web and stream test classes -> test adapter/in/web"
  deleted:
    - "the now-empty adapters/ folders in main and test"

key-decisions:
  - "StreamSubscriber, OpeningSseEmitter and SendPermitLease are package-private: only the broadcaster and the adapter's tests are in their package"
  - "StreamSubscriber now has its own logger, so its three log lines (not opened within, send exceeded, executor already stopped) carry the logger name StreamSubscriber instead of VehicleStreamBroadcaster; nothing in scripts, deploy, tests or docs reads that name or those texts"
  - "The broadcaster is passed to HandlePositionReportService as both ports (new HandlePositionReportService(broadcaster, broadcaster)) instead of two method references"
  - "The no-technology rule keeps config.. in its forbidden list, as the two rules it replaces did, because the onion rule exempts config only as a dependency source and does not forbid application to config"
  - "controllerAndFilter_withWrongSuffix_failsTheBuild keeps its method name, because docs/rushmore/entity-router-polyglot.md names it"

requirements-completed: [CLEAN-02]

coverage:
  - id: D1
    description: "The web side is one adapter under adapter/in/web with records, enums and exceptions folders, behaviour unchanged"
    requirement: CLEAN-02
    verification:
      - kind: test
        ref: "./gradlew :console-server:test --rerun (99 cases, 0 failed), run before the Task 1 commit; web adapter tests 35 cases before the move and 35 after"
        status: pass
      - kind: other
        ref: "pnpm --dir services/console-client run test and run build: exit 0 both"
        status: pass
    human_judgment: false
  - id: D2
    description: "The broadcaster has no nested type and its send, lock and counter behaviour is unchanged"
    requirement: CLEAN-02
    verification:
      - kind: test
        ref: "./gradlew :console-server:test --tests 'dev.transitfeed.console.adapter.in.web.*' --rerun (35 passed, 0 failed) and three full runs (three-green; 99, 99, 99 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Layer direction, adapter independence, no technology in the core, ports as interfaces and naming by kind fail the build on a planted violation"
    requirement: CLEAN-02
    verification:
      - kind: test
        ref: "./gradlew :console-server:check (exit 0, 105 cases); ArchitectureTest run with ten planted files: nine rules FAILED with the lines listed below, the two untouched rules PASSED; plants removed, git status clean"
        status: pass
    human_judgment: false
  - id: D4
    description: "The deployed console streams as before"
    requirement: CLEAN-02
    verification:
      - kind: other
        ref: "cluster.fish up (247 s), then cluster-smoke.spec.ts with the building-tile case excluded: 11 passed (6.5 min)"
        status: pass
    human_judgment: false

duration: about 1 h 10 min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 4: Console-server web adapter and the rules that hold the layout Summary

**The controller, the SSE broadcaster and the security filter are one adapter in `adapter/in/web`, the broadcaster's inner classes are top-level files with its lock and counters untouched, and an 11-rule `ArchitectureTest` fails the build on each kind of layout drift; the deployed console passes the smoke spec.**

## Performance

- **Duration:** about 1 h 10 min (the start time was not recorded; the first Gradle run of this plan started at 17:40 and the SUMMARY was written at about 18:10), most of it test runs (about 1 min 30 s each), the deploy (247 s) and the smoke run (6.5 min)
- **Completed:** 2026-12-06
- **Tasks:** 3 of 3
- **Files:** 30 changed over the plan's range (715 insertions, 532 deletions)

## Accomplishments

- **One web adapter.** `VehicleStreamController`, `VehicleStreamBroadcaster` and `SecurityHeadersFilter` sit in `adapter.in.web`; `VehicleStreamBroadcaster implements SmartLifecycle, PublishPositionPort, RememberPositionPort`. Records are in `adapter/in/web/records` (`VehiclePositionEventRecord`, `VehicleBacklogEventRecord`, `BacklogVehicleRecord`, `BacklogPointRecord`, the sealed `StreamItem` with an explicit `permits` list and `PositionStreamItemRecord`, `BacklogStreamItemRecord`, `HeartbeatStreamItemRecord`), the event names in `enums/StreamEventNameEnum`, the capacity error in `exceptions/CapacityExceededException` with public constructors. The switch that turns an item into an SSE frame has no default label. Wire names, `@JsonProperty` names and the point-as-array `@JsonValue` are copied as they were; the schema-validating controller tests pass. The console client's `stream-event-name.ts` comment names `StreamEventNameEnum`.
- **No nested type left in the broadcaster.** `SendPermitLease` (was `SendInFlight`), `OpeningSseEmitter(long timeoutMillis, Runnable onResponseAttached)` and `StreamSubscriber` are package-private top-level classes. `StreamSubscriber` takes the stream settings, the subscriber set, the subscriber counter, the held-points counter, the send executor and the permits as constructor arguments. The `opened` flag is set before the check for waiting items and the drain start, in that order, as before. The broadcaster's lock, the snapshot-then-register order and every counter update are unchanged.
- **`ArchitectureTest` has 11 rules**: the mapper rule; `onionArchitecture()` over domain, application and the `web` and `kafka` adapters (optional layers, config exempted as a dependency source, every class contained except the root package and config); no technology in domain or application; ports are interfaces ending `Port`; enums in `..enums..` ending `Enum`; records in `..records..` ending `Record`; throwables in `..exceptions..` ending `Exception`; `@Configuration` classes ending `Config`; no non-anonymous nested class in main code; the `@RequestParam` rule; the controller and filter rules, now also requiring `adapter.in.web`. No rule has `allowEmptyShould(true)` any more. Only `dev.transitfeed.console` is imported, so the generated Avro classes with nested builders are out of scope.
- **Old folder gone.** `console/adapters/` no longer exists in main or test; `find` on both paths finds nothing, and the search for `dev.transitfeed.console.(model|pipeline|adapters)` in `services/console-server/src` returns 0 lines (`old-packages-gone`).

### Failing line per planted violation

One run of `ArchitectureTest` with ten planted main-code files (all removed afterwards; the first attempt did not compile because NullAway rejected an uninitialised field in a planted file, which was fixed in the plant and rerun). Clean tree before: 11 of 11 passed. With the plants, the rules below failed with these lines; `requestParam_...` and `genericRecord_...` had no plant and passed.

| Plant | Rule | Failing line |
| --- | --- | --- |
| a record nested in a record | `nestedType_inMainCode_failsTheBuild` | `Class <...adapter.in.web.records.PlantedHolderRecord$InnerRecord> is a nested class` |
| an enum in `domain` | `enumOutsideEnumsFolderOrWithoutEnumSuffix_failsTheBuild` | `Class <...domain.PlantedColourEnum> does not reside in a package '..enums..'` |
| a record in `domain` | `recordOutsideRecordsFolderOrWithoutRecordSuffix_failsTheBuild` | `Class <...domain.PlantedLooseRecord> does not reside in a package '..records..'` |
| an exception in `domain` | `throwableOutsideExceptionsFolderOrWithoutExceptionSuffix_failsTheBuild` | `Class <...domain.PlantedFailureException> does not reside in a package '..exceptions..'` |
| a Kafka adapter class holding the web adapter's broadcaster | `layerDirectionOrAdapterIndependence_violated_failsTheBuild` | `Field <...adapter.in.kafka.PlantedKafkaUser.broadcaster> has type <...adapter.in.web.VehicleStreamBroadcaster>` |
| an application class returning a Spring type | `domainOrApplicationClass_dependingOnATechnology_failsTheBuild` | `Method <...application.PlantedSpringUser.status()> has return type <org.springframework.http.HttpStatus>` |
| a class in `application.port` | `portClass_notAnInterfaceOrWithoutPortSuffix_failsTheBuild` | `Class <...application.port.out.PlantedClassPort> is no interface` |
| an interface in `application.port` without the suffix | same rule | `Class <...application.port.out.PlantedNotifier> does not have simple name ending with 'Port'` |
| a `@Configuration` class named `PlantedWiring` | `configurationClass_withoutConfigSuffix_failsTheBuild` | `Class <...config.PlantedWiring> does not have simple name ending with 'Config'` |
| a `@RestController` in `config` | `controllerAndFilter_withWrongSuffix_failsTheBuild` | `Class <...config.PlantedController> does not reside in a package 'dev.transitfeed.console.adapter.in.web..'` |

Not proven by a plant: the `config..` entry kept in the no-technology rule (it came from the two rules this plan replaced and has no plant here), the filter half of the controller-and-filter rule (same code path as the controller half, no plant), and the `.because` clause texts. The mapper rule and the `@RequestParam` rule are unchanged apart from the package name and the dropped `allowEmptyShould`; neither had a plant in this plan.

### Verification

- Web tests before any edit: 35 passed, 0 failed (`build/03-04-baseline-web.log`). After Task 2: 35 passed, 0 failed.
- Full suite: 99 cases after Task 1 (as after plan 14), 99 after Task 2 in each of three runs (`three-green`), 105 after Task 3 (11 architecture cases replace 5).
- `./gradlew :console-server:check`: exit 0. `gate.fish --fast`: passed before each of the three commits. Console client `test` and `build`: exit 0.
- Old-package search: 0 lines (the plan recorded 85 at HEAD).
- `cluster.fish up` rebuilt and redeployed (247 s); `cluster-smoke.spec.ts` with the building-tile case excluded: 11 passed in 6.5 min, including the response-header case that covers the moved security filter (T-03-10).

## Task Commits

1. **Task 1: One web adapter with records, enums and exceptions folders** - `a7bad84`
2. **Task 2: Extract the broadcaster's inner classes** - `6b85f47`
3. **Task 3: ArchUnit rules, each seen failing** - `708d60b`

**Plan metadata:** the docs commit that adds this file and the state updates.

## Decisions Made

See `key-decisions`. In short: the three extracted classes are package-private, the subscriber's log lines change logger name, the broadcaster is handed over as both ports, and the old rule's `config..` entry was kept.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] An Error Prone warning in a test the move touched**
- **Found during:** Task 1 (compile of `VehiclePositionConsumerTest`)
- **Issue:** once the broadcaster implements both ports, `broadcaster::remember, broadcaster::publish` triggers `UnnecessaryMethodReference`.
- **Fix:** the test and `PositionIntakeConfig` pass `broadcaster, broadcaster`.
- **Files modified:** `VehiclePositionConsumerTest.java`, `PositionIntakeConfig.java`
- **Commit:** `a7bad84`

**Total deviations:** 1 auto-fixed (1 bug). **Impact on plan:** none beyond two call sites.

## Issues Encountered

- The environment's hooks blocked a heredoc Python rewrite of the broadcaster, `sed -i` without an `edit-ok` marker, `rmdir` and a hand-written background chain; the broadcaster was edited with `Edit`/`Write`, the package lines of the seven moved tests were changed with one marked `sed`, and the empty folders were removed with `trash-put`.
- `docs/rushmore/entity-router-polyglot.md` rows 39 and 74 still say `adapters.<system>` and `adapters.stream`; plan 13 owns that file's rows and was not touched here.
- The building-tile case recorded open in phase 2 `deferred-items.md` was excluded by name and was not run; it stays open.

## Known Stubs

None.

## Threat Flags

None. T-03-09 is met (web tests 35 and 35, three full green runs, lock and counters unchanged); T-03-10 is met (`SecurityHeadersFilterTest` passes and the smoke spec's header case passed after the move); T-03-11 is met for the rules listed in the table (each seen failing once); T-03-SC is met (no package installed).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 13 still owns the Constitution and `entity-router-polyglot.md` rows that name `adapters.stream` and `adapters.web`.
- Phase verification still owes `/review-tests` at Full depth over the test files this plan changed (`ArchitectureTest.java` and the moved web tests), `/rushmore review`, `/review-comments` and `rushmore update` before shipping.

## Self-Check: PASSED

Created files found on disk: `StreamSubscriber.java`, `OpeningSseEmitter.java`, `SendPermitLease.java`, `CapacityExceededException.java`, `StreamItem.java` and the three item records, `BacklogVehicleRecord.java`, `BacklogPointRecord.java`. Commits found on HEAD: `a7bad84`, `6b85f47`, `708d60b`. No file is left under `console/adapters/` in main or test, and `git status` shows no `Planted*` file.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W3: `StreamItem` is an interface with no role word in a `records/` folder.
- W14: `check_no_ignored_source` in `gate.fish` (added by the follow-up fix 154ea3e) has no test and no recorded run against the unfixed state; it also passes if `git` fails.
