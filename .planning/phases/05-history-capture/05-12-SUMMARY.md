---
phase: 05-history-capture
plan: 12
subsystem: database
tags: [pyspark, structured-streaming, iceberg, kafka, restart-safety, data-loss-logging]

requires:
  - phase: 05-history-capture
    provides: "05-11: the supervised archive queries, the checkpoint keyed by topic id, running_processor and publish_frames"
provides:
  - "ArchiveLossListener and skipped_offsets: offsets_lost logged per archive batch with table, partition and count"
  - "HIST-05's restart test: a SIGKILL during archiving and a replayed batch both leave one row per offset"
  - "Platform.kill_processor, an archive checkpoint directory of the test's own, frames and RAW_SCHEMA in conftest.py"
affects: [05-13, 05-14, 05-15, 05-16]

# estimateTokens scale: chars/4 of the diff from plan_head_before, .planning excluded.
actuals:
  tokens: 7385
  tasks: 2
  commits: 3
commits: 3
plan_head_before: 53285bc6455b8bbe8b3ac2ee2a1ea8b78c4e950f
plan_head_after: 83406484f866932bbe485aaf83787cead0b10b5a

tech-stack:
  added: []
  patterns:
    - "A progress listener keyed by query name, mapping each archive query to its table"
    - "A test's own directory mounted over the container's checkpoint directory, changed as the container's uid"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/archive_progress.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_archive_progress.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_restart_integration.py
  modified:
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/log.py
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py
    - services/refinement-processor/src/refinement_processor/tests/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_wipe_integration.py
    - services/refinement-processor/README.md

key-decisions:
  - "The listener acts on the query names it is given a table for, not on a name prefix, so the table in offsets_lost is the one archive_query_failed and topic_recreated name"
  - "A source with more than one partition raises ValueError: the rows of a source cannot be split by partition, and both raw topics have one"
  - "An offset string that is not JSON (a query's first batch, which pyspark prints as None) reads as no offsets and logs nothing"

requirements-completed: [HIST-05, HIST-02]

coverage:
  - id: D1
    description: "Records trimmed past an archive query's position are logged as offsets_lost with the table, the partition and the number skipped; an end offset below the start counts as lost"
    requirement: "HIST-05"
    verification:
      - kind: unit
        ref: "adapters/outbound/tests/test_archive_progress.py"
        status: pass
      - kind: integration
        ref: "tests/test_history_wipe_integration.py#test_records_trimmed_past_the_archive_are_logged_as_lost_and_the_rest_archived"
        status: pass
    human_judgment: false
  - id: D2
    description: "A processor killed with SIGKILL while it archives and started again on the same checkpoint holds offsets 0 to 299 once each"
    requirement: "HIST-05"
    verification:
      - kind: integration
        ref: "tests/test_history_restart_integration.py#test_a_processor_killed_while_it_archives_and_started_again_holds_every_record_once"
        status: pass
    human_judgment: false
  - id: D3
    description: "A batch run again after its commit file was removed while the processor was stopped adds no row"
    requirement: "HIST-05"
    verification:
      - kind: integration
        ref: "tests/test_history_restart_integration.py#test_a_batch_run_again_from_a_commit_file_that_is_gone_adds_no_row"
        status: pass
    human_judgment: false
  - id: D4
    description: "The behaviour on nonprod, and a restart during the upkeep job's commit"
    verification: []
    human_judgment: true
    rationale: "Nothing was deployed, and the upkeep job does not exist yet; the plan assumes Iceberg's optimistic commit makes that restart safe"

duration: 32min
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 12: Archive loss and restart safety Summary

**Records Kafka trims past an archive query are logged as `offsets_lost` with their count, and a SIGKILL or a replayed batch leaves one row per offset; the restart cases were seen to fail with duplicates when the checkpoint is deleted.**

## Performance

- **Duration:** about 32 min
- **Started:** 2026-12-15T14:15:46Z
- **Completed:** 2026-12-15T14:48:00Z
- **Tasks:** 2 of 2
- **Files changed:** 10 (9 of the production and test code, the README)

## Task Commits

1. **Task 1: offsets_lost (tracer)** - `3eb87b0` (feat, cases and code together)
2. **Task 2: HIST-05's restart test** - `4f32ed7` (test)
3. **README** - `8340648` (docs)

Tracer feedback gate: the Task 1 verify commands ran again on the committed code (unit suite 112 passed; wipe module 3 passed) before Task 2 started.

## Failing first

| Task | Run against | Result |
| --- | --- | --- |
| 1 | listener cases, module absent | import error: no `archive_progress` |
| 1 | trim case, image of the unchanged source | failed at the last assertion: the 50 rows of offsets 300 to 349 were archived, `offsets_lost` was `[]` |
| 1 | the same case, with the listener | passed (89 s) |
| 2 | scratch: whole checkpoint directory deleted while stopped, kill case | failed: 400 rows for 300 offsets, 100 more than published, first duplicate offset 0 |
| 2 | scratch: the same deletion in the replay case | failed: 500 rows for 300 offsets |
| 2 | committed cases | passed twice: 2 passed (238 s), then 5 passed with the wipe module (500 s, random order) |

The scratch edits were removed by hand before the commit; `rg SCRATCH` over `src/` prints nothing.

**Direction checked for HIST-05's restart test:** the test fails without the checkpoint (duplicates seen) and passes with it. The kill case did not run against a build that lacks Iceberg's replay check, so what the test would say about a broken sink is not shown, only that it counts duplicates.

## Verification

| Check | Result |
| --- | --- |
| Unit suite | 112 passed |
| `mypy` | no issues, 64 files |
| import-linter | 6 kept, 0 broken (with `PYTHONPATH=src`) |
| `ruff check` and `ruff format --check` | passed |
| Wipe and restart modules together, random order | 5 passed in 499 s |
| `mise run gate:fast` (pre-commit hook) | passed on each of the three commits |

## Deviations from the plan

### Auto-fixed

1. **[Rule 3] The restart module's checkpoint directory is removed through a container.** What the processor writes belongs to uid 10001, which the test's user cannot remove, so `run_as_processor` runs `find ... -delete` and the other file changes in a container of the same image with `--user 10001:10001`. The directory is `0o777` so the processor can write into it.
2. **[Rule 3] `Platform.kill_processor` waits for the container to stop before starting it.** A start right after `kill` leaves a dying container running.
3. **[Rule 1] Offsets as pyspark prints them are not always JSON.** The first batch of a query has no start offset and pyspark prints it as `None`; `skipped_offsets` reads that as no offsets instead of failing in the listener.

### Changed against the plan

4. `ArchiveLossListener` takes a mapping from query name to table, built in `__main__` from `HistoryTableEnum` (`archive_query_name` is now one function, used there and by `_start_archive`). The plan keyed it by the `archive-` prefix; the mapping gives the log the same table name the other events carry, and `archive_progress` stays independent of `iceberg_table`.
5. `skipped_offsets` raises `ValueError` for a source with several partitions, where the plan wrote "no branch": a source's rows cannot be split by partition, so a quiet wrong answer was the alternative.
6. The replay case is the plan's "newest commit file removed" case; the kill case is `kill_processor` after publishing, not a kill timed to a commit.

### Outside `files_modified`

`services/refinement-processor/README.md` (the `offsets_lost` and restart paragraph).

## Review

No review skill was run in this plan; the phase verification step runs `/rushmore review`, `/review-tests` at Full depth and `/review-comments`. The restart module and the new listener cases were not mutation-tested, so rule 4 of `review-tests` has no verdict for them.

## Not verified

- That the replay case really replays a batch. The test removes the newest commit file and that removal is checked (`rm` without `-f`), but nothing in the run shows the processor ran the batch again. What was shown is that the same removal of the whole checkpoint duplicates rows.
- The kill does not land at a chosen point of a commit: it comes right after the second chunk is published, in the next 5 s trigger. Whether it fell inside Iceberg's commit in either run is unknown.
- A restart during the upkeep job's commit (the plan's unresolved edge); the job does not exist yet.
- More than one partition per topic, Kafka transaction markers and compaction (which leave offsets with no row, and would read as lost). Both raw topics have one partition and are not transactional or compacted.
- Nothing ran on nonprod.

## Notes for later plans

- 05-16: the README states the loss log and the restart guarantee now; the re-read after the claim is deleted is still to be written.
- `frames` and `RAW_SCHEMA` are in `conftest.py`; `running_processor` and `history_processor` take `archive_checkpoints`.
- `rushmore update` is due at phase close.

## Known Stubs

None.

## User Setup Required

None.

## Self-Check: PASSED

The three created files exist, and `3eb87b0`, `4f32ed7` and `8340648` are ancestors of `HEAD`.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-09: fixed in quick 261215-sb3
- WR-13: open
- WR-16: open
- WR-18: open
- WR-20: open
