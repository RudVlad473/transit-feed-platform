---
phase: 04-live-map-hardening
plan: 25
subsystem: tooling
tags: [checks, tests, constitution, pytest, gate]

requires:
  - phase: 04-live-map-hardening (plan 36)
    provides: "the recorded answers Q2 1 and Q6 1 (orchestrator's, not the user's own) and no approved tool"
provides:
  - "scripts/checks/tests/ deleted whole (9 files, 2,217 lines); the gate's pytest-checks step is gone"
  - "the root pyproject.toml collects only scripts/feed/tests"
  - "test_clean_schema_fields.py moved into refinement-processor's unit tests, shown failing on a renamed field"
  - "the Constitution's Check script row, Section 2 and seed table, and the cached router row, say a check is proven by one run and keep no test file"
affects: [04-26, 04-35]

actuals:
  tokens: 24000
  tasks: 2
  commits: 2
plan_head_before: 6891b2f466e65c21a65ffcdacf7ae8e57313f30b
plan_head_after: 384b8de8ea13362a70bd27f66caa63878cd47cbb

tech-stack:
  added: []
  patterns:
    - "A check is proven when it is written or changed by one run over a violating and a clean input, recorded in that plan's SUMMARY; no test file is kept"

key-files:
  created: []
  modified:
    - pyproject.toml
    - scripts/checks/gate.fish
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - services/refinement-processor/src/refinement_processor/tests/test_clean_schema_fields.py

key-decisions:
  - "Q2 option 1: the Clean schema test moves into the processor's unit tests (path depth fixed to parents[5], the same as that suite's conftest REPO_ROOT)"
  - "Q6 option 1: the five ast-grep rule tests, testConfigs and `ast-grep test` in the sql-strings step are untouched"
  - "No one-off is deleted: 04-24 kept all four and Q8 was not asked"

requirements-completed: []
status: complete
---

# Phase 4 Plan 25: The check tests are gone Summary

No check script has a test file any more, nothing runs one, and the Constitution says how a check is proven instead; the Clean schema test now runs in the processor's suite.

## Provenance of the answers followed

Q2 1 and Q6 1 are the orchestrator's answers under the user's standing instruction of 2026-12-09, not the user's own (04-36-SUMMARY, "Answers recorded"). They are revisable by the user. Deleting the check tests itself is the user's own instruction (todo item 5, 2026-12-06, "testing checks is stupid").

## Task 1 (commit `ddd6a42`)

- `git rm -r scripts/checks/tests`: `check_harness.py`, `conftest.py` and seven test files; the leftover untracked `__pycache__` was trashed, so `test -d scripts/checks/tests` prints 0.
- `scripts/checks/gate.fish`: the `--full` step `pytest-checks` is removed (`fish -n` exit 0).
- `pyproject.toml`: `testpaths = ["scripts/feed/tests"]`, `pythonpath = ["scripts/feed"]`, the comment names only `feed_scenario.py`.
- `CONSTITUTION.md`: the Check script row drops "tested in ..." and says a check is proven by one run over a violating and a clean input when it is written or changed, recorded in that plan's SUMMARY, with no test file kept; its Enforcement cell names the gate steps that run the checks; Section 2 loses the `uv run pytest scripts/checks/tests` command, "the repository checks' tests" in the "In order" paragraph, and the check row of the seed table (now "scenario tests"); the `uv run pytest` sentence says it runs the scenario model's tests; the Section 1 folder-layout sentence on `checks/` no longer mentions tests. `rg -c 'scripts/checks/tests'` over the Constitution, `pyproject.toml` (non-comment lines) and `gate.fish` (non-comment lines) prints 0 each.

### Root `uv run pytest`

```
collected 29 items

scripts/feed/tests/test_feed_scenario.py .............................   [100%]

============================== 29 passed in 0.33s ==============================
```

Only `scripts/feed/tests/test_feed_scenario.py` was collected, which stays.

### Q2: which direction was checked

The moved file passes in the processor's suite (`uv --directory services/refinement-processor run pytest`: 80 passed, 10 deselected). To show it can fail, a scratch copy of both schemas was made under `build/` with `jq`, renaming the third field of `CleanVehiclePosition.avsc` (`operating_contractor_id` to `operating_contractor_id_x`), and the module was run with `SCHEMA_DIR` pointed at the copy:

| Schemas | `test_clean_fields_are_the_raw_fields_in_order_by_name_type_and_default` | `test_clean_adds_exactly_one_field_rule_version_of_type_int_with_no_default` |
|---------|------|------|
| scratch, one field renamed | FAIL | PASS |
| the real `schemas/` | PASS | PASS |

The second test passes on the rename because it counts and checks only the added field, which a rename does not change; the rename is caught by the first. The scratch copy was trashed (only the directory this run made).

### Q6

Left as answered: the five rule tests still run inside `sql-strings` (`Running 5 tests ... test result: ok. 5 passed` in the gate output). Whether they catch a rule that stopped matching was not tested here, as 04-36 also states.

### Gate

`fish scripts/checks/gate.fish --fast` after the edits: exit 0, `gate: fast passed` (log kept in the untracked `build/04-25-gate-fast-1.log`). The commit hook ran it again and it passed.

## Task 2 (commit `384b8de`)

- **Deleted one-offs: none.** 04-24 kept `measure_ingest_threads.py`, `analyse_report_capture.py`, `measure_broker_lag.py` and `capture_hfp_at.fish`, and 04-36 did not ask Q8. `test -e` shows all four still present, so the acceptance line for a deleted one-off has no subject, and no `PERFORMANCE.md` passage was rewritten (its lines naming them stay true).
- **`rushmore update` changed:** the Constitution edits above (Section 1 Check script row and layout sentence, Section 2) and one more file the mode's own check turned up: the cached router `docs/rushmore/entity-router-polyglot.md` still held the old Check script row, so its row now matches the Constitution's. `rg` over `docs/rushmore` and `docs/engineering-practices` for `checks/tests`, `pytest-checks`, `test_check_` and `check_harness` finds nothing. `docs/rushmore/tooling-proposals.md` and `discrepancy-report.md` needed no change. The Constitution's "How to Maintain" trigger list was not changed.
- Gate `--fast` passed in the commit hook.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The cached router still named the deleted tests**
- **Found during:** Task 2, `rushmore update`
- **Issue:** `docs/rushmore/entity-router-polyglot.md` mirrors the Constitution's Check script row; leaving it would have kept a live doc naming `scripts/checks/tests` (a file the plan did not list).
- **Fix:** the same row text as the Constitution's.
- **Files modified:** `docs/rushmore/entity-router-polyglot.md`
- **Commit:** `384b8de`

**2. [Rule 3 - Blocking] Section 1's folder-layout sentence named the checks' tests**
- **Found during:** Task 1
- **Issue:** `checks/` was described as "the repository checks and their tests, run from the root `pyproject.toml`", which is false after this plan.
- **Fix:** "the repository checks, run by the gate".
- **Commit:** `ddd6a42`

## Known Stubs

None.

## Threat Flags

None. T-04-37 (a check that silently stops catching its violation): every check still runs in the gate on every commit; the Constitution now requires the violating and clean run in the SUMMARY of the plan that writes or changes a check.

## Open for the user

- Q2 1 and Q6 1 are the orchestrator's answers, not the user's own; either is revisable (a Q6 2 would delete the rule tests, `testConfigs` and `ast-grep test`).
- The deleted tests held the only regression proof of `check_python_pins.py`, `check_image_digests.py`, `check_event_log_registry.py`, `check_workload_spec.py`, `check_test_mode.py` and `check_browser_report.py`; this is the user's own instruction, and the Constitution's new row is the replacement. Plan 04-26 (which swaps `check_test_mode.py` for a yq expression) and 04-27 will each need their own violating-and-clean run recorded in their SUMMARY.
- `docs/engineering-practices/CONSTITUTION.md` table columns for the Check script row are wider than their header padding; no tool checks that, so it was left.

## Self-Check: PASSED

- `scripts/checks/tests` absent; the moved test exists at `services/refinement-processor/src/refinement_processor/tests/test_clean_schema_fields.py`; `scripts/feed/tests/test_feed_scenario.py` exists.
- Commits `ddd6a42` and `384b8de` are ancestors of HEAD; `git rev-list --count 6891b2f..HEAD` was 2 when measured.
