---
phase: 06-history-in-the-ui
plan: 07
subsystem: api
tags: [history, duckdb, iceberg, fastapi, spring-restclient, kustomize, networkpolicy, json-schema]

requires:
  - phase: 06-history-in-the-ui
    provides: the history tables and their store (06-04, 06-05), the no-nested-function gate rule (06-06)
provides:
  - history-reader, its own Deployment of the processor's image, answering one past moment from the lake
  - GET /api/v1/history-moments on the console's public path (nonprod)
  - contracts/history-moment.schema.json and the client's HistoryMoment type
  - ArchitectureTest rule keeping every lake library out of console-server
affects: [06-08, 06-09, 06-10, 06-11, 06-12]

actuals:
  tokens: 29082
  tasks: 3
  commits: 3
commits: 3
plan_head_before: 1ed113881b8a59567245797ba9c9669dcf5d7220
plan_head_after: 6fac20830789842285d52600a9cdd5e10908eee4

tech-stack:
  added: [duckdb 1.5.6 with the avro, httpfs and iceberg extensions, numpy 2.5.5, fastapi 0.168.0, uvicorn 0.56.0, httpx 0.29.0 (dev)]
  patterns:
    - "A secret reaches DuckDB as a bound SET VARIABLE parameter, read back with getvariable in a .sql file"
    - "A service's answer is parsed whole by the caller: unknown, absent or null field fails"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/history_reader.py
    - services/refinement-processor/src/refinement_processor/domain/past_moment.py
    - services/refinement-processor/src/refinement_processor/application/read_history_moment_service.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/attach_lake.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/position_rows.sql
    - deploy/base/refinement-processor/deployment-history-reader.yaml
    - deploy/base/refinement-processor/service-history-reader.yaml
    - deploy/base/refinement-processor/serviceaccount-history-reader.yaml
    - deploy/base/refinement-processor/networkpolicy-history-reader.yaml
    - contracts/history-moment.schema.json
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsController.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryMomentReader.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/HistoryConfig.java
    - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsControllerTest.java
    - services/console-client/src/shared/api/history-moment.d.ts
  modified:
    - services/refinement-processor/Dockerfile
    - services/refinement-processor/src/refinement_processor/settings.py
    - deploy/base/seaweedfs/networkpolicy.yaml
    - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
    - scripts/checks/check_schema_regen.fish
    - docs/rushmore/entity-router.md

key-decisions:
  - "The store's keys reach DuckDB as bound SET VARIABLE parameters that attach_lake.sql reads with getvariable; they are never in SQL text or a log"
  - "ATTACH takes its warehouse path as a literal only, so attach_lake.sql writes 's3://history'; a HISTORY_WAREHOUSE override would not reach the reader"
  - "The reader listens before it reports ready, so a request sent the moment it is ready is queued and not refused"
  - "console-server asks the reader over HTTP/1.1 and takes its answer whole or answers 503"
  - "The reader's route test file alone lets sockets be made (allow_hosts, loopback), because the test client's event loop needs a socket pair"

patterns-established:
  - "A request's instant is checked by a pattern (shape, years 1970 to 2999) and by Instant.parse (calendar); both answer 400"

requirements-completed: []  # PLAN-01 is shared with later plans of this phase; none of it is marked complete here.

coverage:
  - id: D1
    description: "history-reader answers one past moment from the lake, with the live cleaning rule"
    requirement: "PLAN-01"
    verification:
      - kind: e2e
        ref: "mise run nonprod:run -- fish build/06-tracer/reader-check.fish (gitignored, throwaway)"
        status: pass
      - kind: unit
        ref: "services/refinement-processor: domain/tests/unit/test_past_moment.py, adapters/inbound/tests/unit/test_history_api.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "GET /api/v1/history-moments on the console's public path serves the reader's answer"
    requirement: "PLAN-01"
    verification:
      - kind: e2e
        ref: "mise run nonprod:run -- fish build/06-tracer/check.fish (gitignored, throwaway)"
        status: pass
      - kind: integration
        ref: "HistoryMomentsControllerTest"
        status: pass
    human_judgment: false
  - id: D3
    description: "Only console-server may reach the reader, and console-server uses no lake library"
    verification:
      - kind: e2e
        ref: "reader-check.fish: a call from the processor's pod is refused"
        status: pass
      - kind: unit
        ref: "ArchitectureTest#lakeLibrary_usedByAnyClass_failsTheBuild"
        status: pass
    human_judgment: false
  - id: D4
    description: "The history-moment contract, checked against console-server's answer, and its client type"
    verification:
      - kind: integration
        ref: "HistoryMomentsControllerTest contract cases; scripts/checks/check_schema_regen.fish"
        status: pass
    human_judgment: false
  - id: D5
    description: "The page still loads as before"
    verification:
      - kind: automated_ui
        ref: "mise run browser:page-load (11 of 11)"
        status: pass
    human_judgment: false

duration: 109min
completed: 2026-12-23
status: complete
---

# Phase 6 Plan 07: History read tracer Summary

**On nonprod, the console's public path now answers what the fleet looked like at a past moment: console-server asks a new history reader, which reads the lake with DuckDB and applies the live cleaning rule.**

## Performance

- **Duration:** 109 min, of which the full gate took 42
- **Tasks:** 3 of 3
- **Commits:** 3 task commits, 56 files
- **Actual tokens:** 29,082 (characters / 4 of the diff, `uv.lock` included) against an estimate of 170,000

## Task Commits

1. **Task 1: history reader** - `eeb1f3e2` (feat)
2. **Task 2: tracer through console-server** - `b604f051` (feat)
3. **Task 3: tests and client type** - `6fac2083` (test)

## Evidence on nonprod

The two check scripts were throwaway and are removed; this is what they printed.

Task 1, the reader itself (`reader-check.fish`):

```text
vehicle 9000/98480, published by 1798048480745
after 31 s: HTTP 200, points: 5
GET /api/v1/history-moments?at=1798048480474 (the last report's time) -> HTTP 200
{"at":"2026-12-23T17:54:40.474000Z","vehicle":{"operator_id":"9000","vehicle_number":"98480","mode":"bus",
 "ingest_time_ms":1798048481109,"points":[[1798048468474,60.17,24.94],[1798048471474,60.1702,24.94],
 [1798048474474,60.1704,24.94],[1798048477474,60.1706,24.94],[1798048480474,60.1708,24.94]]},
 "listed":2,"halts":[],"ended_halts":[]}
from the processor's pod: refused URLError <urlopen error [Errno 111] Connection refused>
```

Tracer, the console's public path (`check.fish`, last run, on the committed code):

```text
vehicle 9000/80665, published by 2026-12-23T18:31:07.440Z
after 61 s: HTTP 200, points: 5
GET /api/v1/history-moments?at=2026-12-23T18:31:07.154Z (the last report's time) -> HTTP 200
{"at":"2026-12-23T18:31:07.154Z","vehicle":{"operator_id":"9000","vehicle_number":"80665","mode":"bus",
 "ingest_time_ms":1798050667818,"points":[[1798050655154,60.17,24.94],[1798050658154,60.1702,24.94],
 [1798050661154,60.1704,24.94],[1798050664154,60.1706,24.94],[1798050667154,60.1708,24.94]]},
 "listed":2,"halts":[],"ended_halts":[]}
at=2026-02-30T00:00:00Z -> HTTP 400
at=yesterday -> HTTP 400
```

The tracer gate ran the check again before Task 3, and it passed.

## Cases seen failing, then passing

| Case | Broken line that made it fail |
| --- | --- |
| reports from the trail's start to the moment | upper bound `at_ms` made `at_ms + 1` |
| no reports give an empty moment | a stray Vehicle put into the collection |
| the route refuses `-1` and `x` | `ge=0` removed (the `-1` input failed) |
| the route's literal answer | `vehicle_number` filled with the operator id |
| console answer is the reader's | latitude and longitude swapped in the reader's point |
| console answer matches the contract | `ended_halts` renamed `endedHalts` in the response |
| 503 with `Retry-After` when not listening | the header changed to `Warning` |
| 503 for an extra field | the unknown-field check removed |
| 503 for a halt without `mode` | the null check removed |
| 400 for a 1969 instant | the pattern widened to every year from 1900 |
| 400 for 30 February | the catch changed to another exception |
| the contract refuses an extra key | `additionalProperties` made `true` |
| no lake library (ArchitectureTest) | in a scratch copy, a stand-in `org.duckdb.LakeStub` and a class calling it |

The `x` input was not seen failing on its own: the route's integer type refuses it, and no break of that type was run.

## Full gate

`gate.fish --full`, once, after the third task commit: **failed** on `osv-scanner` and `trivy-fs`, 42 minutes. Every other step passed: the unit suites, the ingest's 43 and the processor's 36 integration tests, the console client's 281 tests and build, the schema regeneration check, `gradle-check` and `trivy-licences`.

Both failures are one advisory, CVE-2026-118028 (Critical) against `tomcat-embed-core` 11.0.27 in `services/console-server/gradle.lockfile`, fixed in 11.0.29. This plan did not change that lockfile (last changed 2026-12-19). `uv.lock`, with this plan's new packages, has no finding. It is logged in `deferred-items.md` and not fixed: a dependency change outside this plan's scope.

The push workflow's image scan was run by hand on the new processor image with `shared/configs/supply-chain/trivy.yaml`: exit 0, no finding.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] ATTACH takes no expression.** `ATTACH getvariable('warehouse')` is a parser error. The path is a literal in `attach_lake.sql`. Commit `eeb1f3e2`.

**2. [Rule 1 - Bug] The reader said it was ready before it listened.** A request sent on readiness got no connection in the local smoke run. The socket is now bound before readiness. Commit `eeb1f3e2`.

**3. [Rule 2 - Missing validation] The reader bounds `at` above (year 9999) and drops a point with a non-finite coordinate.** Commit `eeb1f3e2`.

**4. [Rule 2 - Observability] Two log events added in `log.py`** (not in the plan's file list), and console-server logs a warning with the cause when it answers 503.

**5. [Rule 2 - Coverage] Cases beyond the five behaviours:** an answer of another shape gives 503, and a bad or pre-1970 instant gives 400.

**6. [Rule 3 - Blocking] `history-moment.d.ts` added to `services/console-client/.prettierignore`**, as the other generated types are. Commit `6fac2083`.

**7. The reader's `FAIL_ON_MISSING_CREATOR_PROPERTIES` was removed** after its case passed without it: the null check refuses an absent object or text, and Jackson refuses an absent number by default. Commit `6fac2083`.

**8. Naming:** the validator method is `historyMomentViolations`, like its siblings, not `validateHistoryMoment` as the plan wrote. Plan 06-12 writes `validateHistoryGaps` and may want the same spelling.

## Known Stubs

| What | Where | Closed by |
| --- | --- | --- |
| `halts` and `ended_halts` are always empty: the reader reads no stop event | `domain/past_moment.py` | 06-09 |
| The contract says `ingest_time_ms` is never after `at`; today it can be (seen on nonprod, 664 ms after) | `domain/past_moment.py` | 06-09 |
| The contract says a Vehicle silent past the age limit is not listed; no age limit is applied yet | `domain/past_moment.py` | 06-09 |
| No thinning of points | `domain/past_moment.py` | 06-09 |
| No bound on concurrent reads (T-06-11, accepted by the plan) | `history_reader.py` | 06-11 |

## Not verified

- The reader's memory and time at real volume: the 896 MiB limit and the 2 CPU limit come from C-046's harness, which had no web server. The nonprod reads held a handful of rows. Importing the pyspark types costs the reader about 32 MiB, measured locally.
- "Times strictly increase within one Vehicle", as the contract says: no test or check of it.
- The 503 path on nonprod; it is covered against a stub only.
- The NetworkPolicy's refusal was tried from the processor's pod only.
- Nothing was pushed and prod was not touched. ADR-tech-0023 records that C-046's rule 6 was missed and that nothing of phase 6 may be pushed yet.

## Issues Encountered

- This machine's `date` (uutils 0.10.0) reads `@<seconds>.039` as `.390`. One tracer run therefore asked 351 ms later than the time it printed. The throwaway script now formats the instant in `jq`, and the gotcha is recorded in the learning queue.
- An untracked file, `.planning/todos/pending/2026-12-23-split-the-refinement-processor-by-pod.md`, appeared during the run. This plan did not write it and left it uncommitted.

## Next Phase Readiness

06-08 (console-server's buffer) and 06-09 (the reader's rules, thinning, halts) can start on this path. A push is blocked twice over: ADR-tech-0023's condition above, and the Tomcat advisory the push workflow's scans would fail on.

## Self-Check: PASSED

The key files listed as created exist and commits `eeb1f3e2`, `b604f051` and `6fac2083` are ancestors of HEAD. "PASSED" covers the files and commits only; the full gate's two failed steps are above.

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md` and, where marked, `06-FIX-REVIEW.md`:

- **WR-03:** a reader whose every refresh fails after the first scan stays live and ready (`adapters/health.py`, `history_reader.py`). The cause inside DuckDB was inferred by the review, not reproduced.
- **WR-05 (`EP-10`):** `EPOCH` (defined twice), `ROWS_PER_SLICE` and `APPENDED_SLACK` sit beside their users (`history_api.py`, `history_rows.py`).
- **WR-06 (`EP-08`):** the lint switch of `attach_lake.sql` carries no reason on its line (the reason is on line 2), and `position_rows.sql` states none since the comment review removed its copy.
- **Fix review, WR-04:** `RefusingOnce` in `test_history_reader.py` (the attach retry's case, `5bc8aae9`) ends in no role word of the Router.
