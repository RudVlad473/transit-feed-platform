---
phase: 06-history-in-the-ui
plan: 02
subsystem: api
tags: [pyspark, hexagonal, kafka, avro, import-linter, ast-grep]

requires:
  - phase: 05-history-capture
    provides: the archive queries, the history upkeep entry point and the processor integration suite
provides:
  - "Cleaning in two files: domain/cleaning_rules.py (rules and DropReasonEnum) and application/clean_live_positions_service.py (operator, drop counts, filter)"
  - "Use cases that hand their result to the write port they are given and return the started query"
  - "Decode and encode inside the two Kafka adapter modules; run_live, run_archive, write_clean_positions"
  - "spark_session.py at the entry layer, imported by __main__ and upkeep"
affects: [06-05, 06-06, history reader]

actuals:
  tokens: 18510
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 0a3ae6174a8faa912a862e437ef08b4ad97a59e8
plan_head_after: f689429356009222cadd216909d99207ae22f877

tech-stack:
  added: []
  patterns:
    - "A use case takes its write port as a parameter and returns what the port returns"
    - "Session wiring is a layer between the entry points and the adapters"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/application/clean_live_positions_service.py
    - services/refinement-processor/src/refinement_processor/application/archive_raw_records_service.py
    - services/refinement-processor/src/refinement_processor/spark_session.py
  modified:
    - services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/application/ports/inbound.py
    - services/refinement-processor/src/refinement_processor/application/ports/outbound.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/pyproject.toml
    - scripts/checks/ast-grep/rules/use-case-starts-no-query.yml
    - services/refinement-processor/README.md
    - docs/engineering-practices/CONSTITUTION.md

key-decisions:
  - "Taken without the user: the Spark session is built in spark_session.py at the entry layer, not in __main__.py as verdict 2 says, because upkeep.py (added in Phase 5) builds one too and the layers contract keeps the two entry points independent"
  - "use-case-starts-no-query refuses only start and awaitTermination calls under application/; its ignore of application/ports is gone with the StreamingQuery identifier rule it served"

patterns-established:
  - "Python ports end in Port, use case modules in _service (entity router, 2026-12-13)"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "Cleaning in two files, ports ending in Port, use cases that call their write port, cleaning thresholds and kept days as Settings methods; drop reason values unchanged"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "uv --directory services/refinement-processor run pytest (141 passed, 36 integration deselected)"
        status: pass
      - kind: integration
        ref: "fish scripts/checks/gate.fish --full --part processor-integration (36 passed)"
        status: pass
      - kind: other
        ref: "ast-grep scan --filter '^use-case-starts-no-query$' (exit 1 with a .start() call in the use case, exit 0 after the revert)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Decode and encode inside the Kafka modules, the session built by the entry layer"
    requirement: PLAN-01
    verification:
      - kind: integration
        ref: "fish scripts/checks/gate.fish --full --part processor-integration (36 passed against the rebuilt image)"
        status: pass
      - kind: other
        ref: "lint-imports --no-cache in services/refinement-processor (6 kept, 0 broken)"
        status: pass
    human_judgment: false
  - id: D3
    description: "README, Constitution, stack conventions and the cleaning diagram note describe the new layout"
    verification: []
    human_judgment: true
    rationale: "No check reads prose for accuracy"

duration: 37min
completed: 2026-12-21
status: complete
---

# Phase 6 Plan 02: Processor core reshaping Summary

**The refinement processor now has the folded todo's layout (two cleaning files, use cases that call their write port, codecs inside the Kafka adapters, one session factory at the entry layer), and its 36 integration cases pass against the rebuilt image.**

`requirements-completed` above is copied from the plan as the template asks. The plan states that it has no requirement of its own: PLAN-01 is not delivered here.

## Performance

- **Duration:** 37 min, of which the integration suite's pytest run took 26 min
- **Started:** 2026-12-21T18:25:26Z
- **Completed:** 2026-12-21T19:02:33Z
- **Tasks:** 2
- **Actual tokens:** 18510 (characters of `git diff -M` over the two commits, divided by 4)

## Accomplishments

- `DropReason` is `DropReasonEnum` in `domain/cleaning_rules.py`. Its six member lines were compared with the old file and are identical: `too_old`, `duplicate`, `not_newer`, `same_position`, `impossible_jump`, `undecodable`.
- `clean_live_positions` and `archive_raw_records` return `write(...)`. The ports are `CleanLivePositionsPort`, `ArchiveRecordsPort`, `WriteCleanPositionsPort` and `WriteHistoryPort`.
- Both `confluent_avro.py` modules are gone. `__main__` passes no decoder and no encoder.

## The amended ast-grep rule, both ways

- **Violating run:** `kept.writeStream.start()` written into `clean_live_positions`, then `ast-grep scan --filter '^use-case-starts-no-query$'`: `error[use-case-starts-no-query]` at that line, exit 1.
- **Clean run:** the line reverted, same command: no output, exit 0.

## Task Commits

1. **Task 1: two cleaning files, ports, write ports, Settings methods** - `90eae507` (refactor)
2. **Task 2: codecs in the Kafka modules, session at the entry layer** - `f6894293` (refactor)

## Checks run

| Check | Result |
| --- | --- |
| Task 1 verify: `pytest` over `domain`, `adapters/outbound/tests`, `tests/unit` | 138 passed |
| `pytest`, the whole unit suite, after Task 2 | 141 passed, 36 deselected |
| `mise run gate:fast` | passed, both mypy and import-linter steps of the processor included |
| `lint-imports --no-cache` (processor) | 6 contracts kept, 0 broken |
| `gate.fish --full --part processor-integration` | 36 passed, 0 failed, image rebuilt first |
| Task 1 and Task 2 acceptance checks | passed |

The integration output holds rdkafka "Connection refused" log lines inside two test files. Their cases passed.

Not run here: the `rushmore`, `review-tests` and `review-comments` reviews (the phase's review step), browser specs (no console or deploy change) and a nonprod deploy.

## Decisions Made

- **The session is in `spark_session.py`, not `__main__.py` (taken without the user).** Verdict 2 predates `upkeep.py`, which builds a session too, and the layers contract keeps `__main__` and `upkeep` independent, so neither can import the other. The layers are now `__main__ | upkeep`, `spark_session`, `adapters`, `application`, `domain`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Task 1 also rewired `__main__`, `upkeep` and the inbound Kafka adapter**
- **Found during:** Task 1
- **Issue:** the plan leaves `__main__` and `upkeep` to Task 2, but Task 1 changes the names and signatures they use. Task 1's mypy run covers the whole package, and the pre-commit hook runs it again.
- **Fix:** minimal rewiring in Task 1, finished in Task 2.
- **Committed in:** `90eae507`

**2. [Rule 2 - Migration] Two documents outside `files_modified` named the old type and files**
- **Found during:** Task 2
- **Issue:** `docs/stack/CONVENTIONS.md` named `DropReason`; `docs/diagrams/system/ingest-and-cleaning-rules.md` named `domain/drop_reason.py` and `adapters/inbound/confluent_avro.py`.
- **Fix:** both repointed. The spike records under `docs/spikes/` are left as written.
- **Committed in:** `f6894293`

**3. [Rule 3 - Blocking] Removed the emptied `adapters/tests` package**
- **Found during:** Task 2
- **Issue:** moving the only test left two empty `__init__.py` files.
- **Committed in:** `f6894293`

---

**Total deviations:** 3 auto-fixed. **Impact:** no behaviour change and no new dependency.

## Issues Encountered

- The first Task 1 commit was refused by the gate's `ruff` step for one docstring line of 101 characters; fixed and committed.
- The type rename at about 40 sites in six files was done with `sed`, under the edit hook's `# edit-ok` marker.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- The reader can be added against this layout. Verdicts 1 and 7 and the grouping of `outbound/` are plan 06-05, so the folded todo stays pending.
- Plan 06-01 is still paused at its checkpoint; this plan touched none of its files.

## Self-Check: PASSED

The three created modules and this file exist; commits `90eae507` and `f6894293` are ancestors of HEAD.
