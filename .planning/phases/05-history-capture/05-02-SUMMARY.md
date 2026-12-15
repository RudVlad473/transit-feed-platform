---
phase: 05-history-capture
plan: 02
subsystem: api
tags: [kafka, schema-registry, confluent, java, testcontainers, error-handling]

requires:
  - phase: 04.2-refactoring
    provides: VehicleReportConsumer and its integration and unit tests
provides:
  - "console-server reads a record again while the Schema Registry does not answer, instead of skipping it"
  - "TcpForwarder test support: a closable relay to a real server, for outage tests"
affects: [console-server, phase-05-verification]

actuals:
  tokens: 7294
  tasks: 2
  commits: 7
plan_head_before: 8b45fb7fc74a22e6add01425b8a7d9d05398d819
plan_head_after: 782b8caef386ab65e4f15dd0d47f5ecd7922a3ed

tech-stack:
  added: []
  patterns:
    - "An outage test gives its consumer topics of its own and waits for the failed decode before restoring the dependency"

key-files:
  created:
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/TcpForwarder.java
    - .planning/todos/done/2026-12-10-keep-good-records-while-the-schema-registry-is-down.md
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumer.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumerIT.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumerTest.java
    - docs/engineering-practices/CONSTITUTION.md

key-decisions:
  - "A registry outage is recognised by exact causes only: SocketException, SocketTimeoutException, UnknownHostException, or RestClientException with status 500 or above"
  - "A registry answering 408 or 429 is still skipped, as the plan's cause list says"

patterns-established:
  - "Retry at the same offset with a backoff held across polls, apart from run()'s own reconnect backoff"

requirements-completed: [SC-10]

coverage:
  - id: D1
    description: "A record read while the registry refuses connections is handed on once the registry answers"
    requirement: SC-10
    verification:
      - kind: integration
        ref: "VehicleReportConsumerIT#record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers"
        status: pass
    human_judgment: false
  - id: D2
    description: "Records that reading again cannot mend are still skipped"
    requirement: SC-10
    verification:
      - kind: integration
        ref: "VehicleReportConsumerIT#truncatedRecord_followedByAValidOne_isSkippedAndTheValidOneIsPushed"
        status: pass
      - kind: integration
        ref: "VehicleReportConsumerIT#record_afterForeignBytes_isStillPushed"
        status: pass
      - kind: unit
        ref: "VehicleReportConsumerTest#isRegistryUnreachable_failureThatReadingAgainCannotMend_isFalse"
        status: pass
    human_judgment: false
  - id: D3
    description: "The wait doubles up to the longest backoff and starts again from the first after a successful poll"
    requirement: SC-10
    verification:
      - kind: manual_procedural
        ref: "one scratch run of the outage case with a 40 s outage: logged waits 0.5, 1, 2, 4, 8, 10 s"
        status: pass
    human_judgment: true
    rationale: "No test holds the doubling or the reset. The doubling was observed once; the reset was read from the code and not observed."

duration: 30min
completed: 2026-12-12
status: complete
---

# Phase 5 Plan 02: Keep good records during a registry outage Summary

**console-server now reads a record again at the same offset while the Schema Registry does not answer, and still skips records that are broken themselves.**

## Performance

- **Duration:** 30 min
- **Started:** 2026-12-12T22:16:57Z
- **Completed:** 2026-12-12T22:47:55Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `pollOnce` retries a `RecordDeserializationException` only when `isRegistryUnreachable` finds a network or registry 5xx cause; every other one is skipped to `offset + 1` as before.
- An integration test with a real Kafka and Schema Registry reproduces the outage through `TcpForwarder`. It failed on the old code and passes on the fix.
- 11 unit rows pin the classification, and an integration case holds that a truncated record does not stall the stream.
- The todo `2026-12-10-keep-good-records-while-the-schema-registry-is-down` is closed.

## RED and GREEN evidence

- **RED:** `record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers` ran against the unchanged consumer and failed on `assertThat(received).isNotNull()` after the forwarder opened. The log shows `skipping an undecodable record: topic outage.vehicle-position.clean.v1 partition 0 offset 0`. `check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the planned assertion failed for the planned reason.
- **GREEN:** the same case passed with the fix, with the rest of the console-server suite.
- **Task 2 had no RED:** the classification was written in Task 1, so its unit rows passed on first run. Two scratch edits, both reverted, show the cases can fail:
  - status bound `>= 500` changed to `>= 400`: 2 unit rows failed (404 and 499);
  - "any `IOException`" added to the retried causes: the truncated-record integration case failed.

## Verification

| Check | Result |
| ----- | ------ |
| `:console-server:test` | passed before the last parenthesis change |
| consumer test classes and Checkstyle, after that change | 41 passed |
| `mise run gate:fast` and the pre-commit hook | passed |
| `mise run nonprod:deploy` | exit 0 |
| `mise run browser:page-load` | 10 passed |
| `rg -n 'offset\(\) \+ 1'` on the consumer | one line |
| `rg -n 'TcpForwarder'` on the Constitution | one row, `unapproved` |

## Task Commits

1. **Task 1 (tracer), RED:** `4e2d57a` (test)
2. **Task 1 (tracer), GREEN:** `fb94520` (fix)
3. **Task 2:** `782b8ca` (test)

`commits: 7` is the measured `plan_head_before..plan_head_after` count. Only the three above are this plan's. The other four (`01f7656`, `c3edb73`, `ffb38eb`, `23661be`) are planning commits another session made on `main` while this plan ran.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned outage test passed on the unfixed code**
- **Found during:** Task 1, RED
- **Issue:** with the shared topic and a 5 s outage window, the case passed against the old consumer. The registry client retries a refused connection up to three times with jittered backoff, so the old consumer only reached and skipped the earliest record on the topic during the window, never the case's record.
- **Fix:** the case has its own Clean and stop-event topics, holding only its record, and waits for the consumer's warning about that record instead of a fixed time before opening the forwarder.
- **Files modified:** `VehicleReportConsumerIT.java`
- **Verification:** failed on the old code, passed on the fix
- **Committed in:** `4e2d57a`

**2. [Rule 2 - Missing test boundary] A 499 row beside the planned 404**
- **Found during:** Task 2
- **Issue:** with 404 as the only refused status, a bound of `> 404` would pass every case.
- **Fix:** added a status 499 row.
- **Committed in:** `782b8ca`

**3. The 500 and 503 rows use the client's real wrapper**
- **Found during:** Task 2
- **Issue:** the plan names a `SerializationException` for them. The source of `kafka-schema-serializer` 8.4.1 (`toKafkaException`) throws Kafka's `TimeoutException` for 500 and 503.
- **Fix:** those two rows build a `TimeoutException`. The classification walks the cause chain, so the wrapper does not change the result.
- **Committed in:** `782b8ca`

**4. [Rule 1 - Warning] Error Prone `OperatorPrecedence` on the new condition**
- **Fix:** added parentheses.
- **Committed in:** `782b8ca`

---

**Total deviations:** 4 (1 test that could not fail, 1 boundary row, 1 wrapper type, 1 warning).
**Impact on plan:** no scope change to the production behaviour the plan describes.

## Issues Encountered

- Another session committed to `main` and edited phase plan files during this run. None of its files overlapped this plan's source or tests, and none of its uncommitted files went into this plan's commits.

## What is not covered

- The outage case asserts on the consumer's position port, not on the SSE stream. `record_onTheTopic_arrivesAsSchemaValidVehiclePositionEvent` covers port to stream.
- A registry answering 408 or 429 is skipped. For 429 the client drops the cause (`ThrottlingQuotaExceededException`), so the cause list cannot see it.
- A hanging registry (`SocketTimeoutException`) and a real 5xx answer were not run against a server; only unit rows with constructed exceptions cover them.
- A registry that answers 500 for one schema id for good would stop the consumer at that record, by the plan's cause list.
- After the registry returns, the record can wait up to the longest backoff (10 s) plus the client's own lookup.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Success criterion 10 is implemented and verified as above.
- The role word `Forwarder` is in the Constitution as `unapproved` and waits for approval.

## Self-Check: PASSED

- FOUND: `TcpForwarder.java` and the moved todo.
- FOUND: `4e2d57a`, `fb94520`, `782b8ca`, each an ancestor of HEAD.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-07: open
- WR-11: open
