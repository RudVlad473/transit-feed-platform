---
phase: 03-refinement-processor-live-path
plan: 07
subsystem: refinement-processor
tags: [python, cleaning-rules, tdd, pydantic-settings, mypy, gate]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 02 (SPIKE-06 verdict PASS and settings), plan 05 (Python hexagonal layout, ast-grep bans)
provides:
  - "domain/cleaning_rules.py: decide, cap_event_ms, RULE_VERSION, the four frozen types, no Spark import"
  - "domain/drop_reason.py: DropReason StrEnum"
  - "settings.py: Settings (environment), SPIKE-06 tunables as module constants, load_cleaning_thresholds over project.toml"
  - "project.toml [cleaning] table; gate steps for the processor"
affects: [03-08, 03-09, refinement-processor]
status: complete
plan_head_before: b7cbb8d04b38904b9e17d615e91625f571c326fb
plan_head_after: 7c03452ea6bf30385dbf596141686a54962c35d1
actuals:
  tokens: 8189
  tasks: 2
  commits: 3
tech-stack:
  added: []
  patterns:
    - "boundary data read without an Any expression: tomllib's dict[str, Any] is assigned to a variable annotated dict[str, object], which disallow_any_expr allows, then validated by a strict pydantic model"
    - "a threshold compared by multiplication of integer milliseconds, with each bound held at the bound and one past it"
key-files:
  created:
    - services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py
    - services/refinement-processor/src/refinement_processor/domain/drop_reason.py
    - services/refinement-processor/src/refinement_processor/domain/tests/test_cleaning_rules.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/tests/test_settings.py
  modified:
    - services/refinement-processor/pyproject.toml
    - project.toml
    - scripts/checks/gate.fish
    - docs/engineering-practices/CONSTITUTION.md
key-decisions:
  - "The jump and the repeat are measured from the last kept report that had a position (planner choice in the plan, D-01 as clarified by the user 2026-12-06); kept coordinate-less reports do not restart the 10 s."
  - "Half-present or non-finite coordinates count as no coordinates (T-03-17)."
  - "The three console keys stay under [trail] with their values and a comment naming [cleaning] as the processor's copy, until plan 11 removes them."
requirements-completed: [CLEAN-01]
duration: "5 min of tool time after reading (start 2026-12-06T17:22:11Z); the reading before it is not counted"
completed: 2026-12-06
---

# Phase 3 Plan 07: Cleaning rules and processor project Summary

The rules of CLEAN-01 (cap at Ingest time plus 5 s, duplicate by raw Event time, not-newer by capped time, same position within 3 s, impossible jump over 60 m/s within 10 s) exist as one pure function with each boundary held at the bound and one past it, inside a processor project that the gate type-checks, lock-checks and tests.

## TDD record

- **RED (commit 62f7c52).** 30 cases in `domain/tests/test_cleaning_rules.py` against a stub whose `decide` keeps every report and whose `cap_event_ms` returns the raw time. Run: `20 failed, 10 passed`. Every failure is an assertion on the planned behaviour (a wrong `drop_reason`, `time_ms` or `state`; the output of the first failure showed `LastKeptReport` attribute differences), none an import, collection or fixture error. The 10 that pass are the cases the stub satisfies by construction (the first report, the rule version, the cap's unchanged cases, the kept sides of the boundaries). I read the pytest output; `gsd_run check tdd-red-evidence` was not run (no record file written).
- **GREEN (commit 7c009d9).** `30 passed` on the first run, including the exactly-60 m/s case (`0` to `0.0016187778227438284` degrees over 3 s is 180 m, and the float distance does not exceed 180).
- **REFACTOR.** None. Only a docstring wrap fixed a ruff W505 before the GREEN commit.
- **Mutation check, not planned.** On a scratch restore (original restored and `git diff` clean afterwards), five one-token mutants: `<=` to `<` in the repeat bound (2 cases failed), `>` to `>=` in the 10 s bound (2 failed), `>` to `>=` in the speed test (1 failed), `<=` to `<` in not-newer (1 failed), the cap raised by 1 ms (4 failed). All five were killed.

## Accomplishments

- **Task 1.** `decide(last, report, thresholds)` returns a `Decision(drop_reason, time_ms, state)`; a dropped report returns the state it was given. Order: no state, keep; raw Event time equal to the last kept one, `duplicate`; capped time not later than the last, `not_newer`; with both positions finite and known, same position within `max_repeat_seconds` of `position_time_ms`, `same_position`; else within `max_gap_seconds`, distance over `max_speed_ms` times elapsed seconds, `impossible_jump`; else keep. Windows are measured between capped times (D-20). Distance is the console's equirectangular formula with 111195 m per degree. `rg pyspark` over `cleaning_rules.py` prints nothing.
- **Task 2.** `settings.py` holds `Settings` (frozen; `kafka_bootstrap_servers`, `schema_registry_url`, `vehicle_position_topic`, `clean_topic`, `checkpoint_dir`, `health_port`, `project_settings_path`), `SPARK_MASTER = "local[2]"`, `SPARK_SHUFFLE_PARTITIONS = 1`, `MAX_OFFSETS_PER_TRIGGER = 10_000`, `TRIGGER_INTERVAL = "1 second"`, and `load_cleaning_thresholds(path)`. `project.toml` has a `[cleaning]` table (5, 60, 3) with the provenance comments moved from `[trail]`; `[trail]` keeps `max_gap_seconds`, now commented as read by both sides. mypy is strict with the pydantic plugin and a `disallow_any_expr` override for the three modules. `gate.fish --fast` gained `mypy-refinement-processor` and `uv-lock-refinement-processor`; `--full` gained `pytest-refinement-processor`.

## Verification (what was run and read)

| Check | Result |
| --- | --- |
| `uv --directory services/refinement-processor run mypy src/refinement_processor && ... pytest -q && uv lock --check && ruff check services/refinement-processor` | `processor-project-ok` printed; mypy: no issues in 9 files; pytest: 32 passed |
| `fish scripts/checks/gate.fish --fast` | `gate: fast passed`, exit 0, 32 PASS lines including `mypy-refinement-processor` and `uv-lock-refinement-processor` (the pre-commit hook ran it again for the commits) |
| `rg -c "refinement-processor" scripts/checks/gate.fish` | 5 (HEAD was 0 for the plan's grep) |
| `rg pyspark domain/cleaning_rules.py` | no output, exit 1 |
| Real `project.toml` through `load_cleaning_thresholds` | `CleaningThresholds(max_event_ahead_seconds=5, max_gap_seconds=10, max_speed_ms=60.0, max_repeat_seconds=3)` |
| Strict-expression override, `__import__("json").loads("1")` appended to each module | `cleaning_rules.py`, `drop_reason.py`, `settings.py` each: `Expression has type "Any"  [misc]`; control in `tests/test_settings.py` (no override): no issues. Files restored. |

`pytest-refinement-processor` in `--full` was not run; the same command ran inside the plan's verify.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Constitution sync] Constitution Command block and test row**
- **Found during:** Task 2 (CLAUDE.md: a task that adds a CI step treats the Constitution as a hard constraint)
- **Issue:** Section 3's Command block lists the mypy command for the ingest only, and the Python test row names one pytest gate step.
- **Fix:** added the processor's mypy line and the `pytest-refinement-processor` step name.
- **Files modified:** `docs/engineering-practices/CONSTITUTION.md`
- **Commit:** 7c03452

**2. [Rule 1 - Bug in the plan's approach] `tomllib.load` is an Any expression**
- **Found during:** Task 2
- **Issue:** `_ProjectFile.model_validate(tomllib.load(file))` failed the strict-expression override: `Expression type contains "Any" (has type "dict[str, Any]")`.
- **Fix:** the result is assigned to a variable annotated `dict[str, object]` before validation (pattern recorded above); no `cast`, no `type: ignore`.
- **Files modified:** `services/refinement-processor/src/refinement_processor/settings.py`
- **Commit:** 7c03452

### Other notes

- **Import-linter is not set up for the processor.** The plan does not ask for it; the Constitution still says the processor's imports are review-only until it has a contract.
- **Driver memory (`640m`) and the RocksDB provider class** are in the SPIKE-06 table but not in this plan's settings list, so they are not constants yet; the Spark session adapter will need them.
- **`[trail]` and `[cleaning]` hold the same three numbers until plan 11.** A change to one without the other would make the browser and the processor disagree; the `[trail]` comment says so. No check holds the pair.
- Unit tests only; no integration test exists yet for the processor, and the rules have not run against Spark or Kafka.

**Total deviations:** 2 auto-fixed (1 Rule 2, 1 Rule 1). **Impact:** none on the plan's goals.

## Deferred / open (for the phase close)

- `/review-tests --depth full` over `test_cleaning_rules.py` and `test_settings.py`, `/rushmore review`, `/review-comments` and `rushmore update` are owed by the phase verification step; none was run here. The mutation check above is mine and is not the review-tests rule 4 verdict.
- WARNING findings of those reviews, when they come, are listed in the summary of the plan that caused them.

## Known Stubs

None.

## Threat Flags

None. T-03-16 is mitigated (cap before ordering, copies recognised by raw time; cases for a one-hour-ahead clock and for a copy from a fast clock). T-03-17 is mitigated (cases for latitude only, longitude only, NaN and infinity: kept, stored position unchanged, never a distance). T-03-SC: no package was added; `uv lock --check` passes.

## Self-Check: PASSED

- Files found: `domain/cleaning_rules.py`, `domain/drop_reason.py`, `domain/tests/test_cleaning_rules.py`, `settings.py`, `tests/test_settings.py`.
- Commits 62f7c52, 7c009d9 and 7c03452 are ancestors of HEAD.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W7: the `_ms` suffix means milliseconds in `time_ms` and metres per second in `max_speed_ms`.
- W11: `test_cleaning_rules.py` asserts `RULE_VERSION == 1`, which restates the constant.
- W12: `test_settings.py` tests a missing key but not a mistyped one, which the docstring also promises.
