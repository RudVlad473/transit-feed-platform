---
phase: 06-history-in-the-ui
plan: 06
subsystem: tooling
tags: [ast-grep, python, functools-partial, gate, lint]

requires:
  - phase: 06-history-in-the-ui (plan 05)
    provides: "the processor's modules where the plan counted the nested functions"
  - phase: 06-history-in-the-ui (plan 15)
    provides: "the processor's Python and image as last changed, and the upkeep test fixed here"
provides:
  - "ast-grep rule no-nested-function, run by the gate's ast-grep step over every Python file"
  - "no Python function nested in a function"
  - "HealthServer and a top-level Handler in service_observability.health_server"
affects: [any later plan that writes Python, history upkeep tests]

actuals:
  tokens: 9278
  tasks: 2
  commits: 3
commits: 3
plan_head_before: f96a32c50caf11b5c3363bb86a52c0deceb797e8
plan_head_after: 3f5e7df0898490f59834dc55eb7dac4eed6938bf

tech-stack:
  added: []
  patterns:
    - "A callback's state is its leading parameters, bound with functools.partial"
    - "What an HTTP handler answers with is held by its server, a ThreadingHTTPServer subclass"

key-files:
  created:
    - scripts/checks/ast-grep/rules/no-nested-function.yml
  modified:
    - scripts/feed/measure_stage_age.py
    - scripts/feed/publish_scenario.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/tests/integration/test_mqtt_feed_integration.py
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/tests/integration/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/integration/history_reader.py
    - services/refinement-processor/src/refinement_processor/tests/integration/test_history_upkeep_integration.py
    - services/refinement-processor/src/refinement_processor/tests/unit/test_archive_restart.py
    - shared/libs/event-log/python/src/event_log_client/producer.py
    - shared/libs/observability/python/src/service_observability/health_server.py
    - shared/libs/observability/python/src/service_observability/tests/unit/test_health_server.py
    - scripts/checks/gate.fish
    - docs/engineering-practices/GATE.md
    - docs/rushmore/entity-router.md

key-decisions:
  - "The health server's state sits on HealthServer and its Handler is top-level, as the plan says; serve_health and health_response keep their signatures"
  - "The entity router gained the Python role word Server, since no role word could spell the server subclass (not confirmed by the user)"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "The gate's ast-grep step fails on a function nested in a function in any Python file"
    requirement: PLAN-01
    verification:
      - kind: other
        ref: "ast-grep scan with a planted nested function under scripts/feed/tests: exit 1; without it: exit 0"
        status: pass
      - kind: other
        ref: "no-nested-function.yml over f96a32c5: 26 findings; over 3f5e7df0: 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "The moved functions behave as before in both services and the shared libraries"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "pytest in hfp-feed-ingest (313), refinement-processor (141), shared/libs/observability (4), scripts/feed (29)"
        status: pass
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (43)"
        status: pass
      - kind: integration
        ref: "gate.fish --full --part processor-integration (35 of 36), then the upkeep file after the test fix (3 of 3)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The two feed scripts run with their callbacks moved"
    verification:
      - kind: manual_procedural
        ref: "publish_scenario.py to a throwaway mosquitto:dev: 2 messages acknowledged; measure_stage_age.py 15 5 against HSL: about 1,200 messages/s"
        status: pass
    human_judgment: false

duration: 63min
completed: 2026-12-23
status: complete
---

# Phase 6 Plan 06: The nested function ban Summary

**The gate now refuses a Python function nested in a function, and the 26 it found in 11 files are top-level functions or methods of top-level classes.**

Nothing was pushed, and nothing was deployed to nonprod or prod.

## Performance

- **Duration:** 63 min, most of it integration suites
- **Started:** 2026-12-23T16:22:00Z
- **Completed:** 2026-12-23T17:25:35Z
- **Tasks:** 2 of 2
- **Files modified:** 17 in three commits

## Task Commits

1. **Outside the tasks: the upkeep test's isolation** - `aa72bdec` (fix)
2. **Task 2: move every nested function** - `4b99e7cb` (refactor)
3. **Task 1: the rule** - `3f5e7df0` (feat)

## The rule, red then green

Ruff 0.16.8 has no rule that refuses a function defined inside a function: its full rule list was searched, and the nearest entries (`E306`, `B023`, `PLC0415`) judge something else. So the check is an ast-grep rule.

Run over the tracked Python files before any move, it reported **26 findings in 11 files**, the count and files the plan gave:

| File | Findings |
| --- | --- |
| `scripts/feed/measure_stage_age.py` | 3 |
| `scripts/feed/publish_scenario.py` | 1 |
| `services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py` | 6 |
| `services/hfp-feed-ingest/.../adapters/inbound/mqtt_feed.py` | 3 |
| `services/hfp-feed-ingest/.../tests/integration/test_mqtt_feed_integration.py` | 2 |
| `services/refinement-processor/src/refinement_processor/__main__.py` | 1 |
| `services/refinement-processor/.../tests/integration/conftest.py` | 2 |
| `services/refinement-processor/.../tests/integration/history_reader.py` | 1 |
| `services/refinement-processor/.../tests/unit/test_archive_restart.py` | 4 |
| `shared/libs/event-log/python/.../producer.py` | 1 |
| `shared/libs/observability/python/.../health_server.py` | 2 |

On a scratch file it also reported a nested `async def`, a decorated nested function and a method of a class defined in a function, and did not report a lambda, a method of a top-level class or a function under a top-level `if`.

## Verification

- `mise run gate:fast` passed, and again in each commit's hook.
- Unit suites: ingest 313 passed, processor 141, observability 4, `scripts/feed` 29.
- Ingest integration: 43 passed.
- Processor integration: the full part gave **35 passed, 1 failed**; the failure and its fix are deviation 1. After the fix the two cases in the failing order passed, and the upkeep file passed (3 of 3, random order). The whole processor suite was not run again after that one-file test change.
- **`uv --directory shared/libs/event-log/python run pytest` collects no tests (exit 5).** The plan's criterion for that library cannot pass as written; its producer is exercised by the ingest's suites.
- **No test covers `KeyedProducer`'s retry on a full queue**, before or after this plan. It was checked once by hand on a real producer with a one-message queue and no broker, on the old file and the new: both reported `queue_full` when the queue stayed full, and produced after the poll freed it.

## Decisions Made

- The two identical delivery callbacks of the processor's conftest are one function, `record_delivered_offset`.
- `handle_feed_message` takes the feed's source and binds `send` itself, so mypy still checks it against both send ports.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The upkeep's sort case failed when it ran after another case**
- **Found during:** Task 2, the processor's integration run
- **Issue:** `ingest_seconds_of_day`, added by plan 06-15, read every row of the day from a history store the three cases share. Run last, the case read 320 rows for its 10.
- **Fix:** it filters by the case's topic id, as the sibling helpers do.
- **Verification:** run second in a forced order, the case failed on the unfixed test (20 rows for 10) and passed with the fix.
- **Committed in:** `aa72bdec`

**2. [Rule 3 - Blocking] The library's health server test changed too**
- `test_health_server.py` built its server from `health_handler`, which `HealthServer` replaces. It is not in the plan's file list.
- **Committed in:** `4b99e7cb`

**3. [Rule 2] A role word and two descriptions**
- `docs/rushmore/entity-router.md` gained the Python role word `Server` (`4b99e7cb`).
- The ast-grep rules are listed in `gate.fish`'s comment and in `GATE.md`; both now name this one (`3f5e7df0`).

**4. [Rule 3 - Blocking] The moves were committed before the rule**
- The pre-commit hook scans the working tree, so a commit of the rule alone would have been refused while the functions were still nested. Task 1's red run is recorded above and has no commit of its own.

---

**Total deviations:** 4 (3 blocking, 1 missing critical). One changes a test that plan 06-15 wrote; none changes product behaviour.

## Issues Encountered

None beyond the deviations.

## Known Stubs

None.

## Next Phase Readiness

The Python half of the todo `2026-12-12-ban-nested-java-types-in-tests-and-nested-python-functions` is done. Plan 06-03, the Java half, has its SUMMARY; the todo is still in `pending/`.

## Self-Check: PASSED

The rule file and this file exist; `aa72bdec`, `4b99e7cb` and `3f5e7df0` are ancestors of HEAD.

---
*Phase: 06-history-in-the-ui*
*Completed: 2026-12-23*
