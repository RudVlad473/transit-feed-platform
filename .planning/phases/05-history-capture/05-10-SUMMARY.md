---
phase: 05-history-capture
plan: 10
subsystem: database
tags: [iceberg, pyspark, structured-streaming, kafka, avro, seaweedfs, testcontainers]

requires:
  - phase: 05-history-capture
    provides: "05-07: SeaweedFS and the history bucket; 05-08: the Iceberg jars, the catalog session and the archive claim; 05-09: offset bound, trigger, no FAIR pools"
provides:
  - "Tables lake.history.positions and lake.history.stop_events, partitioned by days(appended_time)"
  - "Two archive queries (archive-positions, archive-stop-events) beside the live query, with checkpoints <ARCHIVE_CHECKPOINT_DIR>/positions and /stop_events"
  - "_start_archive(spark, settings, table, topic) in __main__, the one place an archive query is started"
  - "topic_id and latest_schema, read at each start"
  - "Test helpers: the history_store fixture, Platform.history_rows and Platform.archived"
affects: [05-11, 05-13, 05-14, 05-16]

# estimateTokens scale: chars/4 of the diff from plan_head_before, .planning excluded.
actuals:
  tokens: 15116
  tasks: 3
  commits: 5
commits: 5
plan_head_before: b4e6ec769286f47d0225535d7f3972ced3da9155
plan_head_after: 82fcb86d1b1b6b7826d789bb919825fe2e94ec6f

tech-stack:
  added: []
  patterns:
    - "Iceberg's own streaming sink for appends, never foreachBatch"
    - "A record counts as decoded only when its required event_time is there; otherwise its bytes are kept"
    - "A table's columns are read from the catalog at each query start and the rows are selected to them"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/application/archive_raw_records.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/decode_history.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg_table.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/create_history_tables.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/topic_identity.py
    - services/refinement-processor/src/refinement_processor/tests/history_rows.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_integration.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_table_fields.py
  modified:
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/confluent_avro.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/schema_registry.py
    - services/refinement-processor/src/refinement_processor/adapters/sql_query.py
    - services/refinement-processor/src/refinement_processor/application/ports/inbound.py
    - services/refinement-processor/src/refinement_processor/application/ports/outbound.py
    - services/refinement-processor/src/refinement_processor/tests/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/topic.py
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/README.md

key-decisions:
  - "archive_raw_records takes the table's columns as a second argument, read from the catalog, so the table definition is the one list of columns"
  - "Settings.archive_checkpoint_dir is added with its first reader, as 05-08 left it"
  - "SIGTERM stops every active query, the archive ones included"
  - "05-10 is not deployed: the health listener still hears every query (plan 05-11 changes that)"

# Copied from the plan. Not marked in REQUIREMENTS.md: requirements.ready-ids reads HIST-02 as blocked
# on sibling plans.
requirements-completed: [HIST-02]

coverage:
  - id: D1
    description: "Every position record is a row with topic id, partition, offset, append time, header feed_source and its Avro fields"
    requirement: "HIST-02"
    verification:
      - kind: integration
        ref: "tests/test_history_integration.py#TestADecodedRecord"
        status: pass
    human_judgment: false
  - id: D2
    description: "A record that does not decode is a row that keeps its bytes (null, short, foreign, truncated, corrupt, other schema id)"
    requirement: "HIST-02"
    verification:
      - kind: integration
        ref: "tests/test_history_integration.py#TestAnUndecodedRecord"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stop events are rows of their own table and of no other (D-01)"
    requirement: "HIST-02"
    verification:
      - kind: integration
        ref: "tests/test_history_integration.py#TestADecodedRecord::test_a_stop_event_is_a_row_of_the_stop_events_table_and_of_no_other"
        status: pass
    human_judgment: false
  - id: D4
    description: "An empty trigger adds no snapshot, and no two rows share topic id, partition and offset"
    requirement: "HIST-02"
    verification:
      - kind: integration
        ref: "tests/test_history_integration.py#TestTheRows"
        status: pass
    human_judgment: false
  - id: D5
    description: "Each table's columns are its schema's fields then the six archive columns"
    requirement: "HIST-02"
    verification:
      - kind: unit
        ref: "tests/test_history_table_fields.py"
        status: pass
    human_judgment: false
  - id: D6
    description: "The two archive queries run on nonprod beside the live path"
    verification: []
    human_judgment: true
    rationale: "Nothing was deployed; latency and memory with these queries are unmeasured"

duration: 72min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 10: The raw history Summary

**`refinement-processor` now appends every position and stop event, undecodable records included, with its topic id, partition and offset to two Iceberg tables through two streaming queries of its own; shown in the integration suite, not on nonprod.**

## Performance

- **Duration:** 72 min
- **Started:** 2026-12-14T18:58:23Z
- **Completed:** 2026-12-14T20:10:00Z
- **Tasks:** 3 of 3
- **Files modified:** 20

## Task Commits

1. **Task 1: one position to the table (tracer)** - `d6763ba` (feat, test and code together)
2. **Task 2: every record is a row** - `239d7c4` (test), `b5181a8` (feat)
3. **Task 3: stop events** - `2a0c988` (test), `82fcb86` (feat)

The tracer feedback gate passed: the Task 1 `<verify>` commands ran again after its commit (1 passed, 6 contracts kept, mypy clean).

## Failing first

| Task | Run against | Result |
| --- | --- | --- |
| 1 | image of the unchanged source | failed: live records came out, `lake.history.positions` was `TABLE_OR_VIEW_NOT_FOUND` |
| 2 | Task 1's decode | failed: foreign bytes, three bytes, truncated payload, corrupt payload, other schema id |
| 2 | Task 1's decode | passed: Duplicate, Late, missing header, null value, empty trigger, uniqueness, field test |
| 3 | Task 2's image | failed: stop-event case (`stop_events` not found) and the field test (no definition) |

Task 1's first red attempt failed for another reason (the first item under "Found on the way") and was rerun after the fixture was corrected. The `tdd-red-evidence` classifier was not run; the evidence is pytest's output.

## Verification

| Check | Result |
| --- | --- |
| History integration module, final production code | 13 passed (381 s) |
| The other four processor integration modules, `HEAD` | 11 passed (244 s) |
| Unit suite | 93 passed |
| import-linter | 6 kept, 0 broken |
| mypy | no issues, 57 files |
| `sqlfluff` on the two new `.sql` files | passed |
| `mise run gate:fast` (pre-commit hook on each commit) | passed |
| `rg` for `foreachBatch` and for `withWatermark` | no match (exit 1) |
| `rg -c 'history.stop_events'` on the table file | 1 |

The history module's last run preceded one test-only edit (its timeout, 900 s to 600 s, and comment).

## Deviations from the plan

### Auto-fixed

1. **[Rule 3] The table reader goes in on standard input.** `.dockerignore` excludes `**/tests`, so `python -m refinement_processor.tests.history_rows` cannot exist in the image. The file is where the plan puts it and is run as `python - <table>`.
2. **[Rule 3] `run_sql_script` added to `sql_query.py`.** `spark.sql` takes one statement, and the plan's one file holds three.
3. **[Rule 3] The form `sqlfluff` accepts:** `CREATE SCHEMA` (it cannot parse `CREATE NAMESPACE`), and `days(appended_time)` with `noqa: CP01,LT01`; `RF05` on the two property names, `AM04` on `record.*`.
4. **[Rule 2] Corrupt bytes behind a correct header have their own case** (asked by the orchestrator after the security review of `d6763ba`). `d6763ba` alone wrote a null `undecoded_value`; `b5181a8` fixes it, before anything was deployed.

### Changed against the plan

5. `archive_raw_records(decoded, columns)` has a second argument; `fetch_columns` in `iceberg_table.py` supplies it.
6. The test module registers a newer schema version with one added field on the raw and Clean subjects, so every case also shows that a field the table lacks does not stop the archive.

### Outside `files_modified`

`sql_query.py`, `tests/topic.py` (the stop-event topic), the service README and `deferred-items.md`. `spark_session.py` is listed and unchanged: SPIKE-05 said no FAIR pools.

## Review

All three passes were run by the author's own model (claude-sonnet-5-5), with no independent reader.

- **rushmore review.** Fixed: the catalog read moved out of `__main__` into the adapter; `HistoryTable` renamed `HistoryTableEnum` as the entity router asks; a wrong comment about the registry client's cache; the timeout without a measurement (`EP-15`).
- **Warnings left:** `archive_raw_records.py` has no `_service` suffix and `ArchiveRecords`/`WriteHistory` no `Port` suffix (names from the plan, as their siblings); `topic_id`, `latest_schema`, `history_rows` and `archived` do not start with a verb (the first three from the plan); `archive_checkpoint_dir` and `stop_event_topic` are settings nothing overrides (`EP-17`, from the plan); the empty-trigger case publishes a second record as its control, which reads as a second act (`X-03`).
- **review-comments.** 60 comments graded, 8 applied (3 deleted, 5 rewritten), the timeout comment rewritten after them; `verify` exit 0 with none pending.
- **review-tests, Light.** 11 declarations: 10 behaviour, 1 shape (the field test, the table definition's one pin), no mirror or duplicate. Rules 5, 6 and 7 pass. Rules 1 to 4 are partial: the field test reads the `.sql` file, no state-machine map, no case for a value of exactly 5 bytes, and no mutation tool ran. `assert "added_later" not in row` cannot fail by itself; what holds that claim is that the row arrives.

## Found on the way

- **A newer version on the raw subject only stops the live query** (`Cannot find field 'added_later'`). Existing code. In `deferred-items.md`.
- **"Python worker failed to connect back"** ended the live query once, in the first run with an archive query, out of 10 runs of the history module. Cause unknown. In `deferred-items.md`.
- The pre-commit gate stopped two commits: the SeaweedFS image reference was not a literal in the fixture, and the field test's regex read as SQL. Both were changed.

## Do not deploy before 05-11

`mise run nonprod:deploy` deploys the working tree, and `gate:browser` deploys too: from this commit on, either starts the archive queries on nonprod. The one query listener still hears all three, so archive progress can hide a stalled live query, and a stopped archive query fails liveness. Plan 05-11 changes that. This plan needed no deploy and ran none.

## Not verified

- Nothing ran on nonprod. The 2,304 MiB processor and 768 MiB store limits have not been run with these queries.
- The test topics stamp records with `CreateTime`; `appended_time` was checked as the record's Kafka time, not on a `LogAppendTime` topic.
- No restart, replay, two-day catch-up or the 500,000 offset bound was exercised.
- A newer schema that **removes** a field: the query selects every column of the table, so its start would fail. Not tested; 05-16's README text should cover it.
- A history store unreachable at start: `create_history_tables` raises after the live query started. Not tested.

## Notes for later plans

- 05-11: query names are `archive-positions` and `archive-stop-events`; remove the two listener and restart lines under "Limits" in the README when they stop being true.
- 05-13: `Platform.history_rows(table)` also reads metadata tables such as `lake.history.positions.snapshots`.
- `rushmore update` is due at phase close.

## Known Stubs

None.

## User Setup Required

None.

## Self-Check: PASSED

The eight created files exist, and `d6763ba`, `239d7c4`, `b5181a8`, `2a0c988` and `82fcb86` are ancestors of `HEAD`.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-02: open
- WR-06: open
- WR-10: open
- WR-13: open
- WR-19: open
- WR-20: open
- WR-22: open
