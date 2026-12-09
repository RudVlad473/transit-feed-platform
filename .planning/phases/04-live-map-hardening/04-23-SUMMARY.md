---
phase: 04-live-map-hardening
plan: 23
subsystem: refinement-processor
tags: [hexagonal, pyspark, ast-grep, kafka, inbound-adapter]

requires:
  - phase: 04-live-map-hardening (plan 22)
    provides: "the tree at 715b9fe"
provides:
  - "clean_live_positions(frame, thresholds): the use case as a pure DataFrame transform"
  - "adapters/inbound/kafka_stream.run: the driver that builds the source, calls the use case and the writer it is given and returns the started query"
  - "ast-grep rule use-case-starts-no-query, in the gate step sql-strings"
affects: []

actuals:
  tokens: 6068
  tasks: 2
  commits: 2
plan_head_before: 715b9fe2c03fe445fcdd068fed287d7ccc4dcb3b
plan_head_after: e058fa03108b5c45393ce7a5616965c39983309d

tech-stack:
  added: []
  patterns:
    - "An inbound adapter is given the inbound port (a Callable alias) and the outbound port, and starts the work; the entry point only wires them with functools.partial"

key-files:
  created:
    - scripts/checks/ast-grep/rules/use-case-starts-no-query.yml
    - scripts/checks/ast-grep/rule-tests/use-case-starts-no-query-test.yml
  modified:
    - services/refinement-processor/src/refinement_processor/application/clean_live_positions.py
    - services/refinement-processor/src/refinement_processor/application/ports/inbound.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/README.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - sgconfig.yml
    - .planning/todos/done/2026-12-09-make-refinement-processors-kafka-adapter-drive-the-use-case.md

key-decisions:
  - "No new decision: the plan's two departures from the todo (run takes the decoder; WritePositions still returns the started query) were carried out as written"

patterns-established: []

requirements-completed: []

coverage:
  - id: C10
    description: "The use case is a pure transform, the Kafka adapter drives it with the use case and the outbound port as arguments, __main__ only wires, and a gate rule holds the direction (success criterion 10)"
    verification:
      - kind: other
        ref: "ast-grep scan on the unchanged tree reported application/clean_live_positions.py; on the refactored tree it reports nothing; unit suite 78 passed; mypy, ruff and lint-imports (5 kept) clean; integration suite 10 passed against the rebuilt image; cluster.fish deploy and cluster.fish run -- true healthy"
        status: pass
    human_judgment: false
  - id: T-04-34
    description: "No drop observation or decodable filter was lost in the refactor"
    verification:
      - kind: other
        ref: "the use case body keeps both observations and the filter (diff of 268a0de); the integration cases for removed copies, unknown schema ids and the drop counters passed against the rebuilt image"
        status: pass
    human_judgment: false

duration: about 35min
completed: 2026-12-09
status: complete
---

# Phase 4 Plan 23: The Kafka adapter drives the use case Summary

**`refinement-processor`'s use case is now a pure DataFrame transform and its inbound Kafka adapter starts the one query, with an ast-grep rule that was red on the old shape holding the call direction.**

## What changed

- `application/clean_live_positions.py`: `start_cleaning(read, write, thresholds)` became `clean_live_positions(frame, thresholds) -> DataFrame`. Both observations (`decoding`, `rules`), `_count_of`, the decodable filter and the kept-column select are unchanged. It imports neither port module and no `StreamingQuery`.
- `application/ports/inbound.py`: `ReadPositions` became `CleanPositions = Callable[[DataFrame], DataFrame]`. `WritePositions` stays in `ports/outbound.py`.
- `adapters/inbound/kafka_stream.py`: the source options are untouched (`subscribe`, `startingOffsets` latest, `failOnDataLoss` false, `maxOffsetsPerTrigger`), so checkpointing and offsets are unchanged; the read function is now private and `run(spark, settings, decode, clean, write)` returns `write(clean(decode(source)))`.
- `__main__.py`: builds `partial(decode_positions, raw=raw)` and `partial(clean_live_positions, thresholds=thresholds)`, registers DropMetrics before the call, calls `run`, and keeps the SIGTERM wait and stop. The schema variable `clean` was renamed `clean_schema` so it does not read as the use case.
- Docs: README Layout, Constitution Section 1, the router's line 43 and the `sgconfig.yml` header describe the new direction; the todo is in `.planning/todos/done/` with its resolution. `rushmore update` found only Section 1 affected (a rule inside the existing `sql-strings` step adds no Command), so nothing else changed.

## The rule, checked in both directions

Against the unchanged tree (rule and rule test added, nothing else changed):

```
ast-grep test --skip-snapshot-tests   -> 5 passed; 0 failed (use-case-starts-no-query: 6 cases)
ast-grep scan                         -> exit 1
error[use-case-starts-no-query] ... application/clean_live_positions.py:10:41   (the StreamingQuery import)
error[use-case-starts-no-query] ... application/clean_live_positions.py:45:6    (the -> StreamingQuery return type)
Error: 2 error(s) found in code.
```

After the refactor: `ast-grep test --skip-snapshot-tests` passes and `ast-grep scan` exits 0 with no output. The rule's `ignores` of `application/ports/**` held: `ports/outbound.py` names `StreamingQuery` and was not reported on the old tree.

What this does not show: the `.start(...)` and `.awaitTermination(...)` branches matched in the rule test only; the old tree had neither call in `application/`, so the scan never exercised them.

## Verification run

| Check | Result |
| --- | --- |
| `ast-grep test --skip-snapshot-tests && ast-grep scan` | pass, clean |
| `pytest` (processor unit) | 78 passed, 10 deselected |
| `mypy src/refinement_processor` | no issues, 37 files |
| `ruff check`, `ruff format --check` | clean |
| `lint-imports --no-cache` | 5 kept, 0 broken |
| image rebuilt; `pytest -m integration` | 10 passed in 180 s; the image holds `run` and no `read_raw_records` |
| `cluster.fish deploy` | exit 0, deployed in 117 s |
| `cluster.fish run -- true` | healthy after 6 s, a vehicle-position event reached the console stream |
| pod log (`hsl-platform`) | `query_started` and `processor_started` present; the only lines matching error or exception are Spark's existing `AvroSerializer` WARNs about a nullable schema, which this plan did not touch |
| `gate.fish --fast` | passed in the pre-commit hook of both commits |

Memory was low before the integration run (`free -m`: 197 MB free, 4,689 MB available); the run completed without failure.

## Commits

- `268a0de` refactor(04-23): the Kafka adapter drives the refinement processor's use case (rule, rule test and refactor)
- `e058fa0` docs(04-23): README, Constitution, router and sgconfig header; the todo closed

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] `sgconfig.yml` header named only two things the rules keep out**
- **Found during:** Task 2, the search for text that still describes the old shape
- **Issue:** its header says what the rules keep out of the code and would have been silent on the third
- **Fix:** one added clause naming the query start
- **Files modified:** `sgconfig.yml` (not in the plan's `files_modified`)
- **Commit:** e058fa0

Otherwise none: the plan executed as written. Tracer gate: `<verify>` was run end to end on the proven slice (Task 1) before Task 2; it passed.

## Not checked

- The todo's second test shape (an inbound adapter that returns a frame without calling `clean`) has no rule and no test. I did not test it by removing `clean` from `run`.
- `/review-tests`, `/rushmore review` and `/review-comments` over this plan's diff belong to the phase verification step and were not run here. Rushmore WARNING findings for this plan are therefore not listed.
- `sgconfig.yml` now has a header comment over six lines; the comment-length advisory fired on it. It is a pre-existing block I extended by one clause, not rewritten.

## Known Stubs

None.

## Threat Flags

None: no new endpoint, auth path, file access or schema; the Kafka source and the decoder are the same.

## Self-Check: PASSED

All created and modified files exist, and commits `268a0de` and `e058fa0` are ancestors of HEAD.
