---
phase: 01-thin-path
plan: 04
subsystem: console-server-build
tags: [gradle, spring-boot, kafka-clients, errorprone, nullaway, checkstyle, archunit]
requires: [01-02]
provides:
  - root Gradle wrapper (9.9.2, distribution checksum pinned) and settings.gradle.kts
  - console-server build on Spring Boot 4.2.0, Java 21, virtual threads, readiness endpoint
  - verifyKafkaClients gate (kafka-clients must be 4.3.2)
  - Java totality rules of docs/stack/CONVENTIONS.md wired before any behaviour exists
affects: [01-07, 01-09, 01-10, 01-12]
tech-stack:
  added: [Spring Boot 4.2.0, io.spring.dependency-management 1.1.7, Error Prone 2.53.0, NullAway 0.14.4, errorprone plugin 5.2.0, Checkstyle 14.4.0, ArchUnit 1.5.1, JSpecify 1.0.1]
  patterns: [kafka.version override through the dependency-management plugin, fixture-driven gate for a negative rule]
key-files:
  created:
    - settings.gradle.kts
    - gradlew
    - gradlew.bat
    - gradle/wrapper/gradle-wrapper.jar
    - gradle/wrapper/gradle-wrapper.properties
    - .dockerignore
    - console-server/build.gradle.kts
    - console-server/gradle.lockfile
    - console-server/config/checkstyle/checkstyle.xml
    - console-server/src/ruleFixtures/java/SwitchDefaultFixture.java
    - console-server/src/main/resources/application.yml
    - console-server/src/main/java/dev/transitfeed/console/ConsoleServerApplication.java
    - console-server/src/main/java/dev/transitfeed/console/package-info.java
    - console-server/src/test/java/dev/transitfeed/console/ConsoleServerApplicationTest.java
    - console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
    - console-server/src/test/java/dev/transitfeed/console/NullMarkedPackagesTest.java
    - console-server/src/test/java/dev/transitfeed/console/JunitRandomOrderConfigTest.java
    - console-server/src/test/resources/junit-platform.properties
  modified: []
key-decisions:
  - "kafka-clients pin through Boot's managed kafka.version property (dependency-management plugin applied); dependencyInsight reports 4.3.2 'selected by rule'"
  - "Spring starters named by Boot 4 modularisation: spring-boot-starter-webmvc, -actuator, -validation, -webmvc-test; no Spring Kafka starter"
  - "Closed-set rule is one MatchXpath query: //LITERAL_DEFAULT[ancestor::LITERAL_SWITCH and not(ancestor::ANNOTATION_FIELD_DEF)]; it matched all three forms on the first run"
  - "Confluent repository restricted to groups io.confluent and org.apache.avro with includeGroup so it cannot serve other artifacts"
requirements-completed: [VER-01, VER-06, PLAT-05, PLAT-06]
duration: about 70 min
completed: 2026-11-25
status: complete
estimate:
  tokens: 74000
  tasks: 3
actuals:
  tokens: 12000
  tasks: 3
  commits: 3
plan_head_before: e44e697c95190d02d6e1b8a8b6491cb934ea0cbf
plan_head_after: 03babb9184c9e77b39d1939571b2e648eaab7c7e
---

# Phase 1 Plan 04: console-server build and Java rules Summary

console-server builds on Spring Boot 4.2.0 (Java 21, virtual threads) and answers `/actuator/health/readiness` with 200 `UP`; kafka-clients is pinned to 4.3.2 with a gate that fails at 4.4.0, and NullAway, IllegalCatch, a ban on `default` in any switch, ArchUnit and random test order are wired and each shown failing on a deliberate violation.

## Tasks

1. Wrapper, build, empty Boot app, kafka-clients pin: commit `df224cf`.
2. NullAway, IllegalCatch, closed-set rule, ArchUnit, NullMarked test: commit `54e2f4c`.
3. Random order, dependency locking: commit `03babb9`.

## Verification (all run in this worktree)

- `./gradlew :console-server:check --rerun-tasks` exit 0: runs `verifyKafkaClients`, `verifyClosedSetRule`, `checkstyleMain`, `checkstyleTest` and `test`; 7 tests across `ConsoleServerApplicationTest`, `ArchitectureTest` (4), `NullMarkedPackagesTest`, `JunitRandomOrderConfigTest` all PASSED.
- `ruff check . && ruff format --check .`: "All checks passed!", "69 files already formatted", exit 0.
- `dependencyInsight --dependency kafka-clients --configuration runtimeClasspath`: `org.apache.kafka:kafka-clients:4.3.2 (selected by rule)`, no `4.4.0`.
- `./gradlew :console-server:verifyKafkaClients -PkafkaClientsVersion=4.4.0` fails: "kafka-clients resolves to [4.4.0] in runtimeClasspath; the broker pin is 4.3.2 (ADR 0001)". (Exit code was not captured by my shell pipeline; the task printed FAILED and the build printed BUILD FAILED.)
- The "artifact absent" branch of `verifyKafkaClients` was not exercised.

### Observed failing runs (acceptance: one per rule)

| # | Deliberate violation | Rule that failed |
|---|----------------------|------------------|
| 1 | `domain.DomainProbe` holding a `web.WebProbe` | `ArchitectureTest.domainClass_dependingOnBoundaryPackage_failsTheBuild` FAILED |
| 2 | `catch (Exception e)` in a main class | `checkstyleMain`: "Catching 'Exception' is not allowed. [IllegalCatch]" |
| 3 | package `dev.transitfeed.console.probe` with no `package-info` | `NullMarkedPackagesTest` FAILED, the package named in the assertion's list |
| 4 | `switch` with `default ->` in a main class | `checkstyleMain`: "A closed set is matched without default ... [closedSetSwitchDefault]" at 7:13 |
| 5 | `MatchXpath` module commented out of `checkstyle.xml` | `verifyClosedSetRule`: "found 0 violations in SwitchDefaultFixture.java, expected 3" |

Also observed, beyond the five: a `@NonNull field not initialized` error from NullAway at `[NullAway]` made `compileJava` FAILED (NullAway runs at ERROR); a `@RestController` method with a bare `@RequestParam` made `requestParam_withoutValidationConstraint_failsTheBuild` FAILED, and the same method with `@NotBlank` passed. All probe files were removed (`git status` clean). The `GenericRecord` rule was not run against a violation: Avro is not on the classpath until plan 01-10, so the failing direction of that rule is not verified.

### Random order seeds

JUnit logs the seed at CONFIG level, not INFO as the plan states; `--info` alone showed nothing. With a throwaway JUL config (kept under `console-server/build/`, untracked) and `JAVA_TOOL_OPTIONS`, two `test --rerun` runs logged:

- run 1: `ClassOrderer.Random default seed: 22850568925602`, `MethodOrderer.Random default seed: 22850568925602`
- run 2: `ClassOrderer.Random default seed: 22862001287798`, `MethodOrderer.Random default seed: 22862001287798`

Different seeds. No JUL config is committed.

## Deviations from Plan

**1. [Rule 3 - Blocking] Kotlin DSL imports and task registration**
- **Found during:** Task 1 and 2
- **Issue:** `Provider.map` on a `Provider` returned a nested provider (use `flatMap`); `net.ltgt.gradle.errorprone.errorprone` needs an explicit import in the Kotlin DSL; the `by tasks.registering` delegate is deprecated in Gradle 9.9.
- **Fix:** `flatMap`, the import, and `tasks.register(...)`.
- **Files modified:** `console-server/build.gradle.kts`

**2. [Plan wording] Seed log level**
- The plan says seeds are logged at INFO; they are logged at CONFIG. Recorded above how they were captured.

**3. [Choice within plan] Confluent repository scope**
- The plan says to declare the repository. I added `content { includeGroup(...) }` for `io.confluent` and `org.apache.avro` so it cannot serve unrelated artifacts (supply chain, T-01-05). Plan 01-10 must add any further group it needs from that repository.

**4. Ledger file**
- The per-plan commit ledger could not be written into the shared `.git` directory from the isolated worktree; `plan_head_before` is the base commit named in the dispatch (`e44e697`), and `git rev-list --count e44e697..HEAD` gave 3.

## Notes for later plans

- `checkstyleRuleFixtures` prints three `[ant:checkstyle] [ERROR]` lines on every `check`; this is the fixture being flagged on purpose, and `verifyClosedSetRule` is what decides pass or fail.
- The Checkstyle rule bans `default` in main and test source alike. Plan 01-07 must exclude `src/generated` from Checkstyle (Avro classes contain switches with `default`); this build does not yet have that source directory.
- Not verified: that a drifted resolution fails the build against `gradle.lockfile` (locking is on with `lockAllConfigurations()`; I did not provoke drift). Not verified: `mise` or Gradle checksum behaviour beyond the wrapper's `distributionSha256Sum` being set and the wrapper downloading successfully.
- Boot's test starter logs a Mockito self-attach warning on JDK 21; left as is.
- `CONSTITUTION.md` Sections 2, 3 and 5 still say Gradle is not installed and no Java check is wired; `rushmore update` is due before shipping the phase (CLAUDE.md). The file is outside this plan's `files_modified`.

## Known Stubs

None.

## Threat Flags

None. T-01-05 (lockfile, wrapper checksum, exact plugin versions) and T-01-06 (kafka-clients drift gate, shown failing at 4.4.0) are implemented as planned.

## Self-Check: PASSED

- Created files present (checked against `git ls-files`): all 18 listed under key-files.created.
- Commits `df224cf`, `54e2f4c`, `03babb9` are ancestors of HEAD.
