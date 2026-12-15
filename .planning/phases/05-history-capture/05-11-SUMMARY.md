---
phase: 05-history-capture
plan: 11
subsystem: database
tags: [pyspark, structured-streaming, iceberg, kafka, health-probes, restart-safety]

requires:
  - phase: 05-history-capture
    provides: "05-10: the two archive queries, _start_archive, topic_id and latest_schema"
provides:
  - "Health, drop counters and the process's end tied to the query named live-cleaning"
  - "Archive queries started and restarted by __main__ (handle_archive), backoff 5 s to 300 s"
  - "Archive checkpoint <ARCHIVE_CHECKPOINT_DIR>/<table>/<topic id>, and topic_recreated"
  - "Test helpers: running_processor, recreate_topic, fetch_logged_events, Platform.publish_frames"
affects: [05-12, 05-13, 05-14, 05-15, 05-16]

# estimateTokens scale: chars/4 of the diff from plan_head_before, .planning excluded.
actuals:
  tokens: 15314
  tasks: 2
  commits: 3
commits: 3
plan_head_before: acbc53aea57044b4565c6b3a78c1735519b37299
plan_head_after: ada65480608732909c54cc7006c12a4af58c7741

tech-stack:
  added: []
  patterns:
    - "One query listener, acting on the live query's id alone"
    - "A secondary streaming query is supervised from the wait loop and never raises out of main"
    - "A checkpoint keyed by the topic's id, so a recreated topic starts a new one"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/tests/test_history_coupling_integration.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_wipe_integration.py
    - services/refinement-processor/src/refinement_processor/tests/test_archive_restart.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_topic_identity.py
  modified:
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/topic_identity.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/log.py
    - services/refinement-processor/README.md

key-decisions:
  - "The topic id is standard base64, so + and / are written as - and _ in the checkpoint directory's name"
  - "topic_recreated is logged at the first start on a new id only; old directories stay, and would otherwise report the loss again at every restart"
  - "A topic id check that Kafka does not answer leaves the query running and logs topic_id_check_failed"

# Copied from the plan. Neither is marked in REQUIREMENTS.md: requirements.ready-ids reads both as
# blocked on sibling plans.
requirements-completed: [HIST-02, HIST-05]

coverage:
  - id: D1
    description: "With the history store down at start, or lost under running queries, the live path writes the Clean topic, stays live and ready, and the archive catches up without a process restart"
    requirement: "HIST-05"
    verification:
      - kind: integration
        ref: "tests/test_history_coupling_integration.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "Only the live query feeds health and the drop counters"
    requirement: "HIST-05"
    verification:
      - kind: unit
        ref: "adapters/outbound/tests/test_query_health.py"
        status: pass
    human_judgment: false
  - id: D3
    description: "A topic recreated under a stopped or a running processor is archived from offset 0 and logged with both ids"
    requirement: "HIST-05"
    verification:
      - kind: integration
        ref: "tests/test_history_wipe_integration.py"
        status: pass
    human_judgment: false
  - id: D4
    description: "The wait between archive starts doubles from 5 s to 300 s and returns to 5 s after progress"
    verification:
      - kind: unit
        ref: "tests/test_archive_restart.py"
        status: pass
    human_judgment: false
  - id: D5
    description: "The behaviour on nonprod"
    verification: []
    human_judgment: true
    rationale: "Nothing was deployed; latency and memory with the archive queries are unmeasured"

duration: 90min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 11: Archive and live path kept apart Summary

**The live map no longer depends on the history store, and a recreated Kafka topic is archived in full from its start and logged; shown in the integration suite, not on nonprod.**

## Performance

- **Duration:** about 90 min
- **Started:** 2026-12-14T20:15:28Z
- **Completed:** 2026-12-14T21:45:00Z
- **Tasks:** 2 of 2
- **Files changed:** 16

## Task Commits

1. **Task 1: history store down (tracer)** - `a6bbb33` (test), `a8268d4` (feat)
2. **Task 2: checkpoint by topic id** - `ada6548` (feat, cases and code together)

Tracer feedback gate: after `a8268d4` the Task 1 verify commands ran again (9 unit, 2 integration passed).

## Failing first

| Task | Run against | Result |
| --- | --- | --- |
| 1 | listener cases, unchanged code | 4 failed, 5 passed |
| 1 | coupling cases, image of unchanged source | 2 failed: store down at start, the processor exited while resolving the catalog; store lost later, no `archive_query_failed` within 360 s, so the case stopped before its health assertions |
| 2 | wipe cases, image of Task 1 | 2 failed: 0 of 30 and 0 of 250 records under the new topic id. How many reached the table under the old id was not read |
| 2 | checkpoint directory cases | import error before the functions existed; with the `+` `/` translation removed, 3 of 5 failed |

`test_archive_restart.py` was written after the code and was never seen failing.

## Verification

| Check | Result |
| --- | --- |
| Whole processor integration suite, random order, final production code | 28 passed (30 min 22 s) |
| Coupling module again, after changing its wait | 2 passed; cases 146 s and 113 s |
| Unit suite | 103 passed |
| mypy | no issues, 61 files |
| import-linter | 6 kept, 0 broken |
| `ruff check` and `ruff format --check` on the service | passed |
| `mise run gate:fast` (pre-commit hook) | passed on each of the three commits |

After the unit run and the whole integration run, only the coupling case's wait and two comments changed.

## Deviations from the plan

### Auto-fixed

1. **[Rule 1] A topic id can hold `/`.** confluent-kafka returns standard base64, so the planned `<table>/<topic id>` would have nested directories for some ids, and `topic_recreated` would have named a part of the old id. `build_checkpoint_dir` translates it; `test_topic_identity.py` pins it.
2. **[Rule 2] `topic_id_check_failed`** is a log event the plan does not name, for a check Kafka does not answer.

### Changed against the plan

3. `topic_recreated` is logged only while the new id has no directory yet, not whenever another id's directory exists.
4. `_start_archive` creates the tables itself and returns the query and the topic id.
5. The probes are `/healthz/live` and `/healthz/ready`; the plan wrote `/livez` and `/readyz`.
6. The coupling module has a second case, the store lost under running queries: with the store down from the start no archive query ever ends.
7. The running wipe case registers the newer schema before the topic is deleted, not after, so no restart can read the older version; on the Clean subject too, and removes both afterwards.

### Outside `files_modified`

`topic_identity.py`, `tests/conftest.py` (shared helpers, and `history_store` yields its container), `tests/test_history_integration.py` (helpers moved out), `test_drop_metrics.py` (one call), `test_archive_restart.py`, `test_topic_identity.py`, the service README and `deferred-items.md`.

## Review

All three passes were run by the author's own model (claude-sonnet-5-5), with no independent reader.

- **rushmore review.** Fixed: a query stub in the first version of `test_archive_restart.py` (EP-01, BLOCKER); two exceptions without a reason on the line (EP-08); cases not grouped or parametrised (X-06); two raised limits without a measurement (EP-15); a coupling case of 215 s (EP-14).
- **Warnings left:** `__main__.py` now holds the wiring and the archive supervision (EP-12; the plan put it there); `progress_json` takes `sources`, which nothing passes until 05-12 (EP-17, from the plan); the coupling cases and the running wipe case have more than one act (X-03); several test helpers do not start with a Router verb.
- **review-comments.** 48 comments graded; 12 verdicts applied; `verify` exit 0 then. Two measurement comments were updated afterwards.
- **review-tests, Light.** 20 declarations classed, all behaviour (18 after the two parametrise merges it named). Rules 5, 6 and 7 pass; rules 1 to 4 are partial: the backoff cases read `ArchiveState.next_start`, no state-machine map, the 30 s check has no boundary case, and no mutation tool ran.

## Do before deploying

05-10's hold ("do not deploy before 05-11") is met in code. This plan deployed nothing.

## Not verified

- Nothing ran on nonprod: no latency or memory reading, and the claim there was not looked at.
- A wipe was simulated by deleting and recreating one topic. Kafka restarted empty, a schema registry that reassigns ids, and a recreated stop-event topic were not run.
- A history store or Kafka that hangs instead of refusing (in `deferred-items.md`).
- No case reaches `topic_id_check_failed`.
- The rows an old query writes under the old id before the check stops it (T-05-32) were not counted.
- "Python worker failed to connect back" (from 05-10) appeared in no failure output of this plan. A passing run keeps no processor output.

## Notes for later plans

- 05-12: `progress_json` takes `id`, `name`, `sources` and `observed`; the observed rows are no longer free keywords. `running_processor` and `Platform.publish_frames` are in `conftest.py`.
- 05-12: register `ArchiveLossListener` beside `QueryHealthListener`; a query restarted by `handle_archive` keeps its name.
- 05-16: the README now states the checkpoint layout and the backoff; the re-read after deleting the claim is still to be written.
- `rushmore update` is due at phase close.

## Known Stubs

None.

## User Setup Required

None.

## Self-Check: PASSED

The four created test files and this file exist, and `a6bbb33`, `a8268d4` and `ada6548` are ancestors of `HEAD`.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-08: open
- WR-09: fixed in quick 261215-sb3
- WR-10: open
- WR-13: open
- WR-15: open
- WR-20: open
