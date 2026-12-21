---
phase: quick-261221-juk
plan: 01
subsystem: refinement-processor
tags: [pyspark, structured-streaming, logging, rocksdb]
status: complete
requirements-completed: [JUK-01, JUK-02, JUK-03, JUK-04, JUK-05, JUK-06]
key-files:
  created:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py
  modified:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/log.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/README.md
actuals:
  tokens: 8289
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 6585089e8449196233125e90f656587ec86516dd
plan_head_after: 52d64bea328f0b8582706df924c6376ef2597a56
metrics:
  duration: about 12 minutes to the last commit
  completed: 2026-12-21
---

# Quick 261221-juk: batch timing and state log Summary

The processor now logs one `query_progress` line per streaming query about once a minute: mean time per batch for each Spark phase, input rows, the slowest batch and, for a stateful query, state store commit time, size and RocksDB metrics. Committed on `main`; not pushed, not deployed.

## Commits

- `66a286c3` feat: the log, its hand-off from `QueryHealthListener`, tests, README (the nine planned paths)
- `52d64bea` fix: comment review verdicts (`query_progress.py`, `tests/progress_json.py`)

## Red and green

- Red (before the implementation): `test_query_progress.py`, `test_query_health.py`, `test_archive_progress.py` stopped at collection with 2 errors, `ModuleNotFoundError: ... adapters.outbound.query_progress`. It is an import error, so the run shows no individual case failing on behaviour.
- Green: those three files 29 passed; unit suite 139 passed, 35 deselected (129 at the base); mypy clean over 75 files; `Contracts: 6 kept, 0 broken`; ruff check and format clean; count gates 1, 1, 2.
- `mise run gate:fast` passed after the last change, and the pre-commit hook passed on both commits. It linted the debugger's uncommitted Dockerfile too.

## Deviations from Plan

- `__main__.py`: the listener call is wrapped over more lines than planned-for, because ruff refused the one-line form (101 characters).
- README Layout also names `archive_progress`, which the list lacked, so that "a query listener" reads true.
- **The reviews were not independent.** This executor had no tool for starting subagents, so rushmore, review-tests and review-comments were run by the same agent that wrote the code. `CONSTITUTION.md` Section 5 asks for a reviewer that did not write it. A second review by another agent is open.

## Reviews

### rushmore (Mode: Review)

No BLOCKER or ERROR. Judged clean: the third constructor argument of `QueryHealthListener` (same injected-callable shape as `record_observed`, no adapter import, no second listener), and the three mappings against X-04.

Warning level, listed for the user, none applied:

| Rule | Where | Finding | Why not applied |
| --- | --- | --- | --- |
| EP-10 | `query_progress.py:19` | `_WINDOW` is a tunable beside its user; this service keeps its periods in `settings.py` | `settings.py` is outside the nine paths, and the plan put the constant in the module |
| X-05 | `query_progress.py:22-44` | three translation tables (constant groups) in one module | the plan's call: one table per kind, private to the module that reads it |
| X-07 | `tests/unit/test_query_progress.py:21` | a third `progress` helper over `QueryProgressEvent.fromJson` in this folder | merging them needs `test_archive_progress.py`, outside the nine paths |
| Router, verbs | `query_progress.py:47,75,88,91,104`, `tests/progress_json.py:23` | `_sum_reported`, `add`, `_add_total`, `_add_state`, `fields`, `state_operator_json` start with no listed verb | the plan names `add` and the fields method; `state_operator_json` follows `source_json` |
| Router, role words | `query_progress.py:58,120` | `_Window` and `QueryProgressLog` end in no Python role word | `QueryProgressLog` is named by the plan's must-haves |

### review-tests (depth full, tagged mode: `docs/stack/CONVENTIONS.md`)

| Rigor rule | Verdict | Detail |
| --- | --- | --- |
| 1 black-box | PASS | cases read log lines and health |
| 2 negative ratio | PARTIAL | not 3:1; the tagged constraint counts ingest outcomes this layer has not. Short window, other query, no state, missing phase and unreadable timestamp are covered |
| 3 boundaries | PASS | 59.999 s and 60.000 s; zero rows; no, one and two state operators |
| 4 mutation | PASS | mutmut 3.10.0 on a disposable copy, over the changed functions of `query_progress.py` and `QueryHealthListener.__init__` and `onQueryProgress`: 132 mutants, 130 killed, 2 survived |
| 5 assertion depth | PASS | |
| 6 determinism | PASS | three random-order runs of the two files and one of the whole suite passed in the copy |
| 7 oracle provenance | PASS | literals from the plan, written before the code |

- The survivors: `_live_query_id` starting as `""` instead of `None` (equivalent, on an unchanged line), and `max(..., or 1)` instead of `or 0`, which differs only if every batch in a window reports `triggerExecution` 0.
- Not mutated: `main()` (no unit test runs it; mypy types the wiring) and the module constants (mutmut mutates functions only). By reading, the first line case names every mapping entry.
- Parsimony, 18 declarations: B 12, S 6, M 0, D 0, judged by reading. S rows are whole-line equality pins: one each for `query_terminated`, `query_started` and `query_progress` (keep), and three more of `query_progress` (`test_query_progress.py:194,238,273`), which the plan asked for. Simulation suite: not applicable (pure aggregation). Parametrisable groups: none.
- Cost pass: C1, C3, C4 PASS; C2, C5 not applicable.
- No FAIL, so nothing was changed.

### review-comments (diff scope against `6585089e`, model claude-sonnet-5-5)

`verify` exits 0. Applied: one comment above the mappings deleted; the `state_operator_json` docstring deleted; `QueryProgressLog`'s docstring rewritten; the no-lock comment narrowed. The old wording, "Spark calls a listener's callbacks one at a time", was too broad: the 4.1.3 bytecode also delivers a query-start event synchronously on the query's thread. Progress events, the only ones that touch the windows, go through the listener bus alone.

The debugger's comment in its uncommitted Dockerfile fell in the scan's scope; it was recorded as outside this review and not touched. The README is prose, which this review does not scan.

## Not run

- The processor's integration suite and the browser specs: no query, image or console change, and the brief keeps the cluster out.
- The log against a real Spark query. So it is unmeasured whether `transformWithStateInPySparkExec` reports the RocksDB custom metrics (a missing one shows as an absent field), and what the log costs on the listener thread.
- Log volume: estimated at 3 lines a minute, a few MB a day; not measured.
- The tests ran on the workspace's Python 3.14; the plan states Python 3.13 for the image, where nothing was run.

## Reading it once deployed

In the stored logs of container `refinement-processor`, take lines whose JSON `event` is `query_progress`, split by `query`, and plot `trigger_execution_ms` and each phase against `uptime_seconds`.

## Push note

Nothing was pushed or deployed and no server was touched. A push to `main` releases to prod by itself and needs the user's word. `services/refinement-processor/Dockerfile` (uncommitted experiment) and `.planning/debug/processor-falls-behind-feed.md` are as the debugger left them.

## Known Stubs

None.

## Self-Check: PASSED

Commits `66a286c3` and `52d64bea` are ancestors of HEAD; the two created source files and this file exist; the only uncommitted tracked change is the debugger's Dockerfile.
