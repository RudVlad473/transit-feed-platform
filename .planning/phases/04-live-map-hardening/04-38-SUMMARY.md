---
phase: 04-live-map-hardening
plan: 38
subsystem: testing
tags: [playwright, pytest, kafka, avro, boundary-tests, e2e]

requires:
  - phase: 04-35
    provides: mise tasks and the browser projects as they stood
provides:
  - Four service tests for what only the browser tests asserted on the topics
  - A browser suite of 24 cases in four projects that reads nothing from Kafka
  - Requirements, ADR-tech-0017, conventions, Constitution, roadmap and plans 04-18 and 04-21 saying where each boundary is tested
affects: [04-18, 04-21, phase-06 PLAN-05]

actuals:
  tokens: 18747
  tasks: 3
  commits: 3
plan_head_before: 74ba39edb4b472060c1691e269efad1a12dc883f
plan_head_after: bc1556e928cc9f6d22360de8f34b6a93885513e1

tech-stack:
  added: []
  patterns:
    - "An end-to-end test sends input through the test broker and asserts only what the page shows or receives (EP-16)"

key-files:
  created: []
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py
    - services/refinement-processor/src/refinement_processor/domain/tests/test_cleaning_rules.py
    - tests/browser/specs/scenario-map/feed-burst.spec.ts
    - tests/browser/specs/property/feed-properties.spec.ts
    - tests/browser/playwright.config.ts
    - scripts/checks/gate.fish
    - docs/adr/tech/0017-boundary-contract-tests.md
    - .planning/REQUIREMENTS.md

key-decisions:
  - "The event schemas are tested by the services that write and read the topics (gate --full); the browser boundary stays in gate --browser (user decision 2026-12-10, EP-16)"
  - "The property project's timeout is 80 s: its slowest remaining case (49.7 s in plan 04-37) times 1.5, rounded up to 10 s"

requirements-completed: [VER-09, VER-10]

coverage:
  - id: D1
    description: "The unknown delay, both topics' timestamps, the late copy and the jump are asserted by the ingest's integration tests, and the burst sequence by the processor's rule tests"
    requirement: "VER-09"
    verification:
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (16 passed)"
        status: pass
      - kind: unit
        ref: "uv --directory services/refinement-processor run pytest (81 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "No browser test reads Kafka; the suite lists 24 cases in 12 files and the three edited cases pass on nonprod"
    requirement: "VER-09"
    verification:
      - kind: e2e
        ref: "mise run nonprod:run -- pnpm --dir tests/browser exec playwright test specs/scenario-map/feed-burst.spec.ts specs/property/feed-properties.spec.ts (3 passed)"
        status: pass
      - kind: other
        ref: "rg -l -w kubectl tests/browser/{specs,dsl,drivers} (no file)"
        status: pass
    human_judgment: false
  - id: D3
    description: "gate.fish --browser names six titles and passes"
    requirement: "VER-10"
    verification:
      - kind: e2e
        ref: "mise run gate:browser (6 passed, gate: browser passed)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The documents say where each boundary is tested now, with dated notes, and the project's engineering preferences include EP-16"
    requirement: "VER-09"
    verification:
      - kind: other
        ref: "search for the removed names in the live files (no hit); EP-16 present in the six documents"
        status: pass
    human_judgment: true
    rationale: "The searches show the old names are gone and EP-16 is named; whether the reworded requirements and ADR say what the user meant is a reading"

duration: 17min
completed: 2026-12-10
status: complete
---

# Phase 4 Plan 38: Kafka assertions moved from the browser tests into the services Summary

**The browser suite no longer reads any topic, Schema Registry or dead letter; four new service tests, each seen failing on broken code, assert what only the browser tests asserted.**

## Performance

- **Duration:** 17 min
- **Started:** 2026-12-10T15:58:35Z
- **Completed:** 2026-12-10T16:16:24Z
- **Tasks:** 3
- **Files changed:** 28 (129 lines added, 479 removed)

## Task Commits

1. **Task 1: the owning services assert it, each test seen failing** - `c8591ef` (test)
2. **Task 2: the browser tests stop reading Kafka** - `a0d7a67` (test)
3. **Task 3: the documents say where each boundary is tested** - `bc1556e` (docs)

## The coverage table as it ended up

SI = the ingest's `test_service_integration.py`, CI = the processor's `test_cleaning_integration.py`, CR = the processor's `test_cleaning_rules.py`. "New" rows were written and run here. The "already" rows rest on planning's reading of the existing tests on 2026-12-10; I did not re-check them.

| Assertion the browser made on Kafka | Asserted now by |
| --- | --- |
| Raw topic holds position reports only | already: SI 18-event-types case, SI rejected-message case |
| Raw record: identity, mode, coordinates, Delay sign flipped | already: `test_tracer_one_report.py`, SI one-published-report case |
| A report with no `dl` has a null Delay | **new:** SI `test_a_report_without_dl_is_recorded_with_an_unknown_delay_and_timestamps` |
| Raw `event_time` is a timestamp | already, and the new case above |
| Raw `ingest_time` is a timestamp | **new:** the same case |
| Clean record fields, `rule_version`, timestamps | already: CI kept-report case |
| Stop-event topic: `ARS` then `DEP` at the Stop | already: SI 18-event-types case |
| Stop events' times are timestamps, 20 s apart by the Vehicle's clock | **new:** SI `test_stop_events_are_recorded_with_the_event_and_ingest_times_as_timestamps` |
| One dead letter with key, bytes and reason | already: SI `json_decode_error` case, `test_event_log.py`, `test_ingest_message.py` |
| Malformed messages leave only the valid report | already: SI malformed-messages case |
| Raw topic keeps every copy sent in a row | already: SI every-copy property |
| Raw topic keeps a late copy and a jump | **new:** SI `test_a_late_copy_and_a_report_that_jumps_are_recorded` |
| Clean topic drops a copy sent in a row and a jump | already: CI, CR |
| Clean topic holds each report once when copies arrive late | **new:** CR `test_a_burst_keeps_each_report_once_and_never_the_jump` |
| Each Vehicle is cleaned on its own | already, by planning's reading of CI (not tried) |

## The six breaks

All four new cases passed on the unchanged services. Each break was then made, the one case run, and the file restored with `git checkout --`. The three production files equal `fb147c1`. Full output is in `build/04-38/break-N.log` (ignored by git).

| # | Break | Failing assertion |
| --- | --- | --- |
| 1 | `normalize_delay` returns 0 for None | `assert record["delay_seconds"] is None` → `assert 0 is None` |
| 2 | `normalize` takes `ingest_time` from `tst` | `assert earliest_ingest <= ingest_time <= latest_ingest` → `2026-12-10 16:00:52 <= 2019-05-23 14:15:16` is false |
| 3 | `normalize_stop` takes `event_time` from the clock | `assert [(event["event_type"], event["event_time"]) ...] == [...]` → index 0: `('ARS', 2026-12-10 16:01:21) != ('ARS', 2019-05-23 14:15:16)` |
| 4 | `normalize_stop` takes `ingest_time` from `tst` | `assert earliest_ingest <= event["ingest_time"] <= latest_ingest` → `2026-12-10 16:01:48 <= 2019-05-23 14:15:16` is false |
| 5 | `record` skips a key and Event time already sent | `assert [(record["event_time"], record["latitude"]) ...] == [...]` → index 2: the 14:15:19 jump where the late 14:15:16 copy was expected, one record short |
| 6 | the impossible-jump branch returns None | `assert [decision.time_ms ... if decision.drop_reason is None] == [...]` → index 3: `999000 != 1000000` |

## Measured durations of the three edited browser cases

One run on nonprod, all under the 80 s project limit:

| Case | Duration |
| --- | --- |
| burst with duplicates and an impossible jump | 11.4 s |
| generated scenarios give one trail per identity | 46.4 s |
| same trail with and without repeats (fast-check seed 1622648295) | 49.2 s |

The identity property ran with fast-check seed 1622601625.

## What ran and what did not

- Ran: the ingest's unit (314) and integration (16) suites, the processor's unit suite (81), `gate:fast` before each commit, the three edited browser cases, `gate:browser` (deployed the tree to nonprod, 6 passed). The tunnel was closed afterwards.
- Did not run: `gate.fish --full`, the processor's and console-server's integration tests (none of their files changed), and the other browser cases outside the gate's six. Plan 04-18 runs everything.

## Decisions Made

None beyond the plan.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

- The commit ledger `.git/gsd-plan-head-before-04-38` already existed, written before this run started (by the dropped earlier 04-38, going by its time) and holding `fb147c1`. `plan_head_before` above is `74ba39e`, the HEAD this run started from, so `commits: 3` counts the task commits and not the planning commit.

## Left open

- `playwright.config.ts` (`globalTimeout` comment) and Constitution Section 2 still say one invocation of the whole browser suite exceeds 15 minutes. The slowest cases are gone and the whole suite was not timed, so this may no longer be true. Plan 04-18's per-project runs give the figures to check it.
- No change to `CLAUDE.md` is needed: it names none of the removed tests or tasks.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 04-18 can run. It now names four browser projects.

## Self-Check: PASSED

The three commits are ancestors of HEAD; the two service test files and the moved burst spec exist; `specs/scenario-log/`, `drivers/event-log.ts` and `dsl/logged-keys.ts` are gone.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-10*
