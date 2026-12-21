---
phase: 06-history-in-the-ui
plan: 05
subsystem: api
tags: [hexagonal, import-linter, pyspark, iceberg, kafka]

requires:
  - phase: 06-history-in-the-ui
    provides: "plan 06-02: codecs inside the Kafka modules, spark_session.py at the entry layer, Port-suffixed processor ports"
provides:
  - "refinement-processor adapters/outbound/ grouped into iceberg/, kafka/ and query_progress/, each .sql file beside the module that runs it"
  - "health.py in adapters/ in both Python services"
  - "Every Python port of the ingest ends in Port"
affects: [06-07, history reader]

actuals:
  tokens: 14602
  tasks: 2
  commits: 2
commits: 2
plan_head_before: de18efe98d3a71270fdba2ca1cd9f43a45e6870e
plan_head_after: 1a791f729d149b151a05b12c1436bdb2c58dd115

tech-stack:
  added: []
  patterns:
    - "Outbound adapters are grouped by what forces a file to change; the independence contract lists each module, not each folder"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/__init__.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka/__init__.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/__init__.py
  modified:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/table.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka/stream.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/progress_log.py
    - services/refinement-processor/src/refinement_processor/adapters/health.py
    - services/refinement-processor/pyproject.toml
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/health.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports/outbound.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ports/inbound.py
    - services/hfp-feed-ingest/pyproject.toml
    - docs/engineering-practices/ENGINEERING_PREFERENCES.md

key-decisions:
  - "Taken without the user: the ingest contract 'the leaf modules import no adapter' named health; health left it and got a contract of its own, so it still imports no inbound or outbound adapter"
  - "application/ingest_message.py keeps its name, though the entity router gives a use case module the _service ending; left for the user"

patterns-established:
  - "A folder of adapters groups by system or by the input it reads, and every module in it stays separately listed in the independence contract"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "Processor outbound adapters in three folders with their tests, health state an adapter"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "uv --directory services/refinement-processor run pytest (141 passed, 36 deselected; 141 before the move)"
        status: pass
      - kind: integration
        ref: "fish scripts/checks/gate.fish --full --part processor-integration (36 passed)"
        status: pass
      - kind: other
        ref: "lint-imports --no-cache, processor (6 kept; broken with query_health importing drop_metrics)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ingest health state an adapter, ingest ports ending in Port"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "uv --directory services/hfp-feed-ingest run pytest (313 passed, 43 deselected; 313 before the move)"
        status: pass
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (43 passed)"
        status: pass
      - kind: other
        ref: "lint-imports --no-cache, ingest (7 kept; broken with adapters/health importing adapters/outbound)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The two moved EP-01 health overrides and the query health override are repointed and await the user's confirmation"
    verification: []
    human_judgment: true
    rationale: "Only the user can confirm an override's new scope"
  - id: D4
    description: "Both services' READMEs describe the new layout"
    verification: []
    human_judgment: true
    rationale: "No check reads prose for accuracy"

duration: 41min
completed: 2026-12-21
status: complete
---

# Phase 6 Plan 05: Outbound grouping, health as an adapter, ingest ports Summary

**The processor's outbound adapters are grouped into `iceberg/`, `kafka/` and `query_progress/`, both Python services keep `health.py` in `adapters/`, the ingest's seven ports end in `Port`, and both services' unit and integration suites pass.**

`requirements-completed` above is copied from the plan as the template asks. The plan states that it has no requirement of its own: PLAN-01 is not delivered here.

## Performance

- **Duration:** 41 min, of which the processor integration suite's pytest run took 27 min
- **Started:** 2026-12-21T19:16:08Z
- **Completed:** 2026-12-21T19:57:43Z
- **Tasks:** 2
- **Actual tokens:** 14602 (characters of `git diff -M` over the two commits, divided by 4)

## Accomplishments

- `iceberg/` holds `table.py`, `upkeep.py` and six `.sql` files; `kafka/` holds `stream.py`, `encode_clean_records.sql` and `topic_identity.py`; `query_progress/` holds `archive_progress.py`, `drop_metrics.py`, `query_health.py` and `progress_log.py`. The plan says seven `.sql` files for `iceberg/`; there are seven in the two folders together.
- `kafka/` and `query_progress/` each have their own `tests/unit/`. `iceberg/` has none, since no case sat beside those two modules.
- The ingest's ports are `IngestMessagePort`, `GetTimePort`, `SendPositionPort`, `SendStopEventPort`, `SendDeadLetterPort`, `RecordRejectedPort` and `RecordIgnoredPort`.
- With this plan the folded processor todo's verdicts and its outbound grouping are all done. Its open point stays open: `topic_identity.py` both asks Kafka for a topic's id and lays out checkpoint directories.

## Task Commits

1. **Task 1: group the processor's outbound adapters and move its health state** - `45a419fb` (refactor)
2. **Task 2: ingest health state into adapters, ports named with Port** - `1a791f72` (refactor)

## Checks run

| Check | Result |
| --- | --- |
| Processor `pytest`, before and after | 141 passed both times, 36 deselected |
| Ingest `pytest`, before and after | 313 passed both times, 43 deselected |
| `mise run gate:fast`, and the pre-commit gate on both commits | passed (mypy, import-linter and ast-grep among its steps) |
| `gate.fish --full --part processor-integration` | 36 passed, 0 failed, image rebuilt first |
| Ingest `pytest -m integration`, test broker image rebuilt first | 43 passed, 0 failed |
| Task 1 and Task 2 acceptance checks | passed |

Each contract that changed was run both ways. The processor's independence contract broke when `query_health` imported `drop_metrics` from its own folder, and the ingest's new health contract broke when `adapters/health.py` imported `adapters/outbound`. Both were kept again with the probe line removed. `grimp` lists all eight outbound modules of the processor.

Not run here: the `rushmore`, `review-tests` and `review-comments` reviews (the phase's review step), browser specs (no console or deploy change) and a nonprod deploy.

## Departure left for the user

`application/ingest_message.py` does not end in `_service`, as the entity router's use case row says. Renaming it would move the `EP-01` override of its tests again, so the plan leaves it.

## Decisions Made

- **The ingest's health state got a contract of its own (taken without the user).** `the leaf modules import no adapter` named `hfp_feed_ingest.health`. That name is gone, and dropping the entry alone would have dropped the rule. `the health state imports no adapter side` forbids `adapters/inbound` and `adapters/outbound` to it. The processor had no such contract before and has none now.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Kept the health state's import rule**
- **Found during:** Task 2
- **Issue:** the plan names only `exhaustive_ignores`; a second contract listed the old module path.
- **Fix:** the contract above; the README's contract list updated from six to seven.
- **Committed in:** `1a791f72`

**2. [Rule 3 - Blocking] Two references outside `files_modified`**
- **Found during:** Task 1
- **Issue:** `tests/unit/test_history_table_fields.py` reads `create_history_tables.sql` by path, and a docstring of `clean_live_positions_service.py` named `drop_metrics.py` at its old place.
- **Fix:** both repointed.
- **Committed in:** `45a419fb`

The integration helpers that the plan lists (`conftest.py`, `history_reader.py`, `history_rows.py`, `test_drop_metrics_integration.py`, `test_feed_switch_integration.py`) import no moved module and are unchanged.

---

**Total deviations:** 2 auto-fixed. **Impact:** no behaviour change and no new dependency.

## Issues Encountered

- The processor's import rewrite was done with `sed` over ten files, under the edit hook's `# edit-ok` marker.

## Known Stubs

None.

## User Setup Required

None. Three `EP-01` override paths await the user's confirmation, in two lines of `docs/engineering-practices/ENGINEERING_PREFERENCES.md`: the processor's health tests and query health tests, and the ingest's health tests.

## Next Phase Readiness

- The reader's lake adapter (plan 06-07) has its place in `adapters/outbound/iceberg/`, and needs its own line in the independence contract.
- Plan 06-01 is still paused at its checkpoint; this plan touched none of its files.

## Self-Check: PASSED

The three new packages, both moved health modules and this file exist; commits `45a419fb` and `1a791f72` are ancestors of HEAD.
