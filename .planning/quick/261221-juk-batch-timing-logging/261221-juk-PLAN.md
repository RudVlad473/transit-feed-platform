---
phase: quick-261221-juk
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - services/refinement-processor/src/refinement_processor/log.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py
  - services/refinement-processor/src/refinement_processor/__main__.py
  - services/refinement-processor/pyproject.toml
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py
  - services/refinement-processor/README.md
autonomous: true
# A quick task has no requirement IDs; these label the constraints of the user's brief (2026-12-21), listed in <context>.
requirements: [JUK-01, JUK-02, JUK-03, JUK-04, JUK-05, JUK-06]

estimate:
  tokens: 130000
  raw_tokens: 130000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "For each streaming query, by its name, the processor writes one `query_progress` line per window of batches, not one per batch: a window opens at a batch's trigger time and is written when the query's first batch at least 60 s later arrives (a batch 59.999 s later writes nothing, one 60.000 s later writes the line of the batches before it) (JUK-01)"
    - "A line holds the window's start, uptime_seconds, batches, first and last batch id, input_rows summed, the mean ms per batch of each durationMs phase Spark 4.1.3 reports (latestOffset, getBatch, queryPlanning, addBatch, walCommit, commitOffsets, triggerExecution) and the slowest batch's triggerExecution; a phase no batch of the window reported is left out, and one some batches reported counts 0 for the others (JUK-01)"
    - "A window with state operators adds state_commit_ms (mean of commitTimeMs), state_rows and state_memory_bytes (numRowsTotal and memoryUsedBytes at the last batch), the RocksDB commit latencies and files and bytes copied (means) and the SST file size and pinned blocks memory (last batch), each summed over the batch's operators; a window with none (the archive queries) has no state field (JUK-02)"
    - "Every query's progress reaches the log through the existing QueryHealthListener, handed over after the live query's drop counts and health are updated, so a progress the log cannot read still leaves the processor ready (JUK-03, JUK-04)"
    - "No query definition, trigger, sink, metric or alert changes: kafka_stream.py, iceberg_table.py, drop_metrics.py, application/ and deploy/ are untouched (JUK-04)"
    - "The task's commits change only the files in files_modified; services/refinement-processor/Dockerfile and .planning/debug/ are neither edited nor committed; nothing is pushed or deployed and no server is touched (JUK-06)"
  artifacts:
    - path: services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
      provides: "QueryProgressLog: per-query windows of batch progress, written once a minute as one query_progress line"
      contains: "class QueryProgressLog"
    - path: services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py
      provides: "Unit cases for when a window is written and what its line holds, with literal expected values"
    - path: services/refinement-processor/src/refinement_processor/log.py
      provides: "The event name"
      contains: "QUERY_PROGRESS = \"query_progress\""
  key_links:
    - from: services/refinement-processor/src/refinement_processor/__main__.py
      to: services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
      via: "QueryProgressLog(utc_now()).record passed as QueryHealthListener's third argument, the one listener registered with spark.streams.addListener that sees every query"
    - from: services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py
      to: services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
      via: "onQueryProgress calls the injected record_progress(event.progress) for every query; no import between the two (the independence contract forbids it)"
    - from: services/refinement-processor/pyproject.toml
      to: services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
      via: "the module is listed in the import-linter contract `adapters are independent`"
---

<objective>
Log, about once a minute for each of the refinement processor's streaming queries (`live-cleaning`,
`archive-positions`, `archive-stop-events`), where its batches' time went and how much state it holds, so a
slow-down with uptime can be read from the stored logs. Purpose: prod's processor falls behind the weekday feed
and its batch time grows with process uptime
(`.planning/todos/pending/2026-12-21-prod-processor-falls-behind-the-feed-on-a-weekday.md`); today only the total
batch time ("but spent N ms") is visible, not which phase grows.

Output: one new outbound adapter module that aggregates each query's progress events over a minute and writes one
structured line per query per minute, handed every query's progress by the existing `QueryHealthListener`; its unit
tests; the README's account of it. Then the project's reviews of the diff. No deploy, no push.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@docs/engineering-practices/CONSTITUTION.md
@services/refinement-processor/README.md
@services/refinement-processor/pyproject.toml
@services/refinement-processor/src/refinement_processor/log.py
@services/refinement-processor/src/refinement_processor/__main__.py
@services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py
@services/refinement-processor/src/refinement_processor/adapters/outbound/archive_progress.py
@services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py
@services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py
@services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_archive_progress.py
@.planning/todos/pending/2026-12-21-prod-processor-falls-behind-the-feed-on-a-weekday.md

Brief constraints (user, 2026-12-21), labelled for the `requirements` field:
- JUK-01: about once a minute for each streaming query, log where a batch's time goes, from each progress event's `durationMs` by phase (reading offsets, planning, adding the batch, WAL and offset commits, state store commit) and `numInputRows`; aggregate over the minute, never a line per batch.
- JUK-02: log the state held, from `stateOperators`: `numRowsTotal`, `memoryUsedBytes` and the RocksDB custom metrics worth keeping.
- JUK-03: follow the service's structured logging (`log_event` from `service_observability.log_line`, a `LogEvent` member in `log.py`, every field a string) and its layering (hexagonal, the import contracts in `pyproject.toml`); reuse the existing listener, no parallel mechanism.
- JUK-04: no new metrics or alerts (left for later); no behaviour change to the queries.
- JUK-05: tests follow the project's test rules (CLAUDE.md "Test tasks", X-02, X-03, X-06, X-07, X-08); unit-level where the logic is (the aggregation); no cluster.
- JUK-06: one plan, one or two tasks. A debugger agent is experimenting on nonprod and in this working tree: `services/refinement-processor/Dockerfile` holds its uncommitted experiment and `.planning/debug/processor-falls-behind-feed.md` is its untracked file; leave both alone and never commit them. No deploy, no push (a push to `main` releases to prod), nothing that touches a server or cluster (no `mise run nonprod:*` or `prod:*`, no ssh, kubectl or flux). Commit only the touched paths, on `main`.

Decisions taken at planning (Claude's discretion, within the brief):
- Listener: `QueryHealthListener` (`query_health.py`) is the one existing listener that receives every query's progress (it filters to the live query itself; `ArchiveLossListener` reads archive queries only), so it hands each progress on. It takes the log as an injected callable, as it already takes `DropMetrics.record`, because the import contract `adapters are independent` forbids `query_health` importing another adapter. A third listener would add a second py4j round trip per event: the debugger measured the two Python listeners at about 0.4 s of CPU per batch (`.planning/debug/processor-falls-behind-feed.md`, read-only).
- Order: the live query's drop counts and health are updated first and the progress is handed to the log last, so an exception in the log can never keep the processor's readiness or liveness from being updated (JUK-04).
- Window clock: a window is timed by each progress's own `timestamp` (the batch's trigger time as Spark prints it, ISO 8601 with `Z`, which `datetime.fromisoformat` reads on Python 3.13), not by a wall clock, so no clock is injected and the tests use literal times. Consequence, to state in the README: a window is written when the query's next batch after the minute arrives, so an idle query's last window waits for its next batch and the window open at a stop is not written.
- Aggregation: per-batch quantities (every `durationMs` phase, `commitTimeMs`, RocksDB latencies and copies) are logged as the mean per batch over the window, formatted with one decimal as `history_upkeep.py` formats its `seconds`; counts, ids, maxima and state sizes as whole numbers. Sizes held by the state store (`numRowsTotal`, `memoryUsedBytes`, SST size, pinned blocks) are the window's last batch's, since they are levels, not costs. Uptime is whole seconds from the log's creation in `main()` (just after the Spark session starts) to the window's start, so the slow-down can be read against process uptime without joining `processor_started`.
- Names verified at planning against the installed `pyspark==4.1.3` jar `spark-sql_2.13-4.1.3.jar` (strings of the streaming classes): `durationMs` keys `latestOffset`, `getBatch`, `queryPlanning`, `addBatch`, `walCommit`, `commitOffsets`, `triggerExecution`; RocksDB custom metrics `rocksdbCommitCheckpointLatency`, `rocksdbCommitFlushLatency`, `rocksdbCommitCompactLatency`, `rocksdbCommitFileSyncLatencyMs`, `rocksdbFilesCopied`, `rocksdbBytesCopied`, `rocksdbSstFileSize`, `rocksdbPinnedBlocksMemoryUsage`. Not verified: that the live query's `transformWithStateInPySparkExec` operator reports these custom metrics at run time (that needs a running query, which the brief keeps out of scope); a name it does not report is left out of the line rather than logged as 0, so a miss shows as an absent field.
- Kept RocksDB metrics, and why: the four commit latencies split `commitTimeMs`; files and bytes copied are the per-batch checkpoint writes, which the debugger links to the JVM's per-file subprocess cost; SST size and pinned blocks are the state's disk and native-memory size. Left out: get and put counts and latencies (inside `addBatch`), compaction totals, column-family counts, load and replay latencies (paid at start, not per batch).
- pyspark facts the code relies on (read from `pyspark/sql/streaming/listener.py` 4.1.3): production events are built by `fromJObject`, every field an int or str; `fromJson`, which the tests use, gives `durationMs` `{}` and `customMetrics` `{}` when absent and `numInputRows` `None` when absent, so the test JSON always carries `numInputRows`. Spark calls one listener's callbacks one at a time, so the log's state needs no lock.

Baselines measured at planning (HEAD 6585089e): `uv --directory services/refinement-processor run pytest -q`: 129 passed, 35 deselected, 1.4 s. `mypy src/refinement_processor`: no issues in 73 files. `lint-imports`: 6 kept, 0 broken. `ruff check` and `ruff format --check` over `adapters/outbound`: clean. `hadolint services/refinement-processor/Dockerfile` with the debugger's edit: exit 0. The gate (`gate.fish --fast`, also the pre-commit hook) lints the working tree's Dockerfiles, the debugger's edit included.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Every query's progress, through the listener, into one query_progress line per minute</name>
  <files>services/refinement-processor/src/refinement_processor/log.py, services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py, services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py, services/refinement-processor/src/refinement_processor/__main__.py, services/refinement-processor/pyproject.toml, services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py, services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py, services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py, services/refinement-processor/README.md</files>
  <precondition>`git status --porcelain --` over the nine files of this task prints nothing (no uncommitted change from the debugger agent in them); if it prints anything, stop and report BLOCKED without editing.</precondition>
  <behavior>
    The cases below go in `test_query_progress.py` (new, X-08: one test file for `query_progress.py`), each built from pyspark's own `QueryProgressEvent.fromJson(progress_json(...)).progress`, with the log created as `QueryProgressLog(datetime(2026, 12, 21, 12, 0, tzinfo=UTC))` and the output read with `capsys` and `json.loads`, as `test_archive_progress.py` does. Expected values are the literals below (X-02), computed by hand, never from the input. Two groups (X-06, principle: behaviour), each case arrange, act, assert (X-03):

    Group `TestQueryProgressLogWindows` (when a line is written):
    - W1: batches of `live-cleaning` at 2026-12-21T12:10:00.000Z and 12:10:59.999Z write nothing (output is empty).
    - W2: a batch at 12:11:00.000Z after one at 12:10:00.000Z (id 7) writes exactly one line, whose `batches` is "1" and `first_batch` and `last_batch` are "7": the closing batch is not in it.
    - W3: after batches at 12:10:00.000Z (id 7) and 12:11:00.000Z (id 8), with the output cleared, a batch at 12:12:00.000Z writes a line whose `window_start` is "2026-12-21T12:11:00.000Z" and `first_batch` is "8": the closing batch opened the next window.
    - W4: `live-cleaning` at 12:10:00.000Z and `archive-positions` at 12:10:30.000Z, then `live-cleaning` at 12:11:00.000Z writes exactly one line, `query` "live-cleaning" with `batches` "1": queries do not share a window, and the archive's own window is not written.

    Group `TestQueryProgressLogLine` (what a line holds), each asserting the whole parsed line with `==`:
    - L1, a live window with state. Batch 7 at 2026-12-21T12:10:00.000Z: numInputRows 10000; durationMs latestOffset 4, getBatch 1, queryPlanning 40, addBatch 3000, walCommit 60, commitOffsets 50, triggerExecution 3200; one state operator with commitTimeMs 400, numRowsTotal 1500, memoryUsedBytes 9000000, customMetrics rocksdbCommitCheckpointLatency 100, rocksdbCommitFlushLatency 30, rocksdbCommitCompactLatency 0, rocksdbCommitFileSyncLatencyMs 200, rocksdbFilesCopied 4, rocksdbBytesCopied 40000, rocksdbSstFileSize 500000, rocksdbPinnedBlocksMemoryUsage 70000. Batch 8 at 12:10:30.000Z: numInputRows 8000; latestOffset 5, getBatch 2, queryPlanning 41, addBatch 4001, walCommit 70, commitOffsets 52, triggerExecution 4300; operator commitTimeMs 600, numRowsTotal 1600, memoryUsedBytes 9500000, customMetrics 120, 31, 0, 260, 6, 60000, 520000, 72000 in the same order. Act: batch 9 at 12:11:00.000Z. Expected line: event "query_progress", query "live-cleaning", window_start "2026-12-21T12:10:00.000Z", uptime_seconds "600", batches "2", first_batch "7", last_batch "8", input_rows "18000", latest_offset_ms "4.5", get_batch_ms "1.5", query_planning_ms "40.5", add_batch_ms "3500.5", wal_commit_ms "65.0", commit_offsets_ms "51.0", trigger_execution_ms "3750.0", max_trigger_execution_ms "4300", state_commit_ms "500.0", state_rows "1600", state_memory_bytes "9500000", rocksdb_commit_checkpoint_ms "110.0", rocksdb_commit_flush_ms "30.5", rocksdb_commit_compact_ms "0.0", rocksdb_commit_file_sync_ms "230.0", rocksdb_files_copied "5.0", rocksdb_bytes_copied "50000.0", rocksdb_sst_file_bytes "520000", rocksdb_pinned_blocks_bytes "72000".
    - L2, an archive window without state. Batch 41 of `archive-positions` at 12:10:00.000Z: numInputRows 3000; latestOffset 3, getBatch 0, queryPlanning 20, addBatch 7000, walCommit 50, commitOffsets 40, triggerExecution 7200; no state operator. Act: batch 42 at 12:11:00.000Z. Expected: event "query_progress", query "archive-positions", window_start "2026-12-21T12:10:00.000Z", uptime_seconds "600", batches "1", first_batch "41", last_batch "41", input_rows "3000", latest_offset_ms "3.0", get_batch_ms "0.0", query_planning_ms "20.0", add_batch_ms "7000.0", wal_commit_ms "50.0", commit_offsets_ms "40.0", trigger_execution_ms "7200.0", max_trigger_execution_ms "7200", and no other field.
    - L3, phases reported by some batches only. Batch 1 of `live-cleaning` at 12:10:00.000Z with durationMs latestOffset 2, triggerExecution 10; batch 2 at 12:10:30.000Z with latestOffset 4, walCommit 70, triggerExecution 100; numInputRows 0 each, no state operator. Act: batch 3 at 12:11:00.000Z. Expected: event "query_progress", query "live-cleaning", window_start "2026-12-21T12:10:00.000Z", uptime_seconds "600", batches "2", first_batch "1", last_batch "2", input_rows "0", latest_offset_ms "3.0", wal_commit_ms "35.0", trigger_execution_ms "55.0", max_trigger_execution_ms "100", and no other field.
    - L4, a batch's state operators are added together. Batch 7 of `live-cleaning` at 12:10:00.000Z, numInputRows 0, durationMs triggerExecution 10, and two operators: commitTimeMs 100, numRowsTotal 10, memoryUsedBytes 1000, customMetrics rocksdbSstFileSize 300; and commitTimeMs 50, numRowsTotal 5, memoryUsedBytes 500, customMetrics rocksdbSstFileSize 200, rocksdbFilesCopied 2. Act: batch 8 at 12:11:00.000Z. Expected: event "query_progress", query "live-cleaning", window_start "2026-12-21T12:10:00.000Z", uptime_seconds "600", batches "1", first_batch "7", last_batch "7", input_rows "0", trigger_execution_ms "10.0", max_trigger_execution_ms "10", state_commit_ms "150.0", state_rows "15", state_memory_bytes "1500", rocksdb_sst_file_bytes "500", rocksdb_files_copied "2.0", and no other field.

    In `test_query_health.py`, two cases:
    - In `TestQueryHealthListenerArchiveQuery`: after one `archive-positions` progress at the default time 2026-12-06T12:00:00.000Z, with the output cleared, a second at 2026-12-06T12:01:00.000Z writes one line whose `event` is "query_progress" and `query` is "archive-positions" (the archive's progress reaches the log, so the hand-off is not behind the live-query filter).
    - In `TestQueryHealthListenerLiveQuery`: a live progress whose `timestamp` is "not a time" makes `onQueryProgress` raise `ValueError` (from the log), and the processor is ready afterwards (health was updated before the hand-off).
  </behavior>
  <action>
Write the tests above first and run them: they must fail (the module does not exist; the listener takes two arguments). Then implement until they pass.

1. `log.py`: add the member `QUERY_PROGRESS` with value `query_progress` to `LogEvent` (JUK-03).

2. New `adapters/outbound/query_progress.py` (JUK-01, JUK-02, JUK-03). A module docstring in the style of `archive_progress.py`: plain sentences saying what is logged, when a window is written (by the batches' own trigger times, so an idle query's last window waits for its next batch), and why (a slow-down with uptime is read from which phase grows). Contents:
   - The window length as a private module constant of one minute (`timedelta`).
   - Three private module mappings from Spark's key to the log field, each Spark key written once and read only by lookup (X-04: no string literal at a use site): the `durationMs` phases (`latestOffset` to `latest_offset_ms`, `getBatch` to `get_batch_ms`, `queryPlanning` to `query_planning_ms`, `addBatch` to `add_batch_ms`, `walCommit` to `wal_commit_ms`, `commitOffsets` to `commit_offsets_ms`, `triggerExecution` to `trigger_execution_ms`); the RocksDB custom metrics logged as a mean per batch (`rocksdbCommitCheckpointLatency` to `rocksdb_commit_checkpoint_ms`, `rocksdbCommitFlushLatency` to `rocksdb_commit_flush_ms`, `rocksdbCommitCompactLatency` to `rocksdb_commit_compact_ms`, `rocksdbCommitFileSyncLatencyMs` to `rocksdb_commit_file_sync_ms`, `rocksdbFilesCopied` to `rocksdb_files_copied`, `rocksdbBytesCopied` to `rocksdb_bytes_copied`); and those logged at the window's last batch (`rocksdbSstFileSize` to `rocksdb_sst_file_bytes`, `rocksdbPinnedBlocksMemoryUsage` to `rocksdb_pinned_blocks_bytes`). Names as verified in context.
   - A private dataclass for one query's open window that holds its data and the behaviour on it (EP-12): the window's start as Spark printed it and as a parsed `datetime`, first and last batch id, batch count, input rows, a dict of per-batch totals by log field, the largest `triggerExecution`, and a dict of last-batch levels by log field. Its `add(progress)` counts the batch and sets the last id; adds `numInputRows`; for each mapped phase present in `durationMs` adds it to that field's total, and keeps the largest `triggerExecution`; when `stateOperators` is not empty, adds the sum of the operators' `commitTimeMs` to `state_commit_ms`, sets `state_rows` and `state_memory_bytes` to the sums of `numRowsTotal` and `memoryUsedBytes`, and for each mapped RocksDB metric that at least one operator reports, adds (per-batch kind) or sets (last-batch kind) the sum over the operators that report it. A total is created only when some batch reports its key, so a phase or metric no batch reported never appears, and one missing from some batches counts 0 for them because the mean divides by every batch. Its fields method takes the log's start time and returns the line's fields as strings: `window_start`, `uptime_seconds` (whole seconds from the log's start to the window's start), `batches`, `first_batch`, `last_batch`, `input_rows`, each total as the mean per batch with one decimal, `max_trigger_execution_ms` when `triggerExecution` was reported, and each level as a whole number.
   - The public class `QueryProgressLog`, constructed with the time it starts (a `datetime`), holding the open windows in a dict keyed by `str(progress.name)` (as `query_health.py` already logs `str(event.name)`; every query this processor starts is named). Its `record(progress: StreamingQueryProgress)` parses the progress's `timestamp` with `datetime.fromisoformat`; if the query has an open window and this batch's time is at least the window length after the window's start, writes `log_event(LogEvent.QUERY_PROGRESS, query=..., **fields)` and drops that window; then opens a window with this batch if none is open, and adds the batch to it. Strict mypy: `customMetrics` is an untyped `dict`, so convert its values with `int`. No lock (Spark calls a listener's callbacks one at a time).

3. `query_health.py` (JUK-03, JUK-04): `QueryHealthListener.__init__` takes a third argument `record_progress: Callable[[StreamingQueryProgress], None]` (import `StreamingQueryProgress` from `pyspark.sql.streaming.listener`). Restructure `onQueryProgress` so the live query's `record_observed` and `health.progressed()` run first, exactly as today, and `record_progress(event.progress)` runs last for every query, the live and the archive ones. Update the module docstring by one sentence: every query's progress is then handed to the function that logs it. Nothing else in the listener changes.

4. `__main__.py`: import `QueryProgressLog` and pass `QueryProgressLog(utc_now()).record` as the listener's third argument in the existing `spark.streams.addListener(QueryHealthListener(...))` call. No other change; the queries, their triggers and sinks are untouched (JUK-04).

5. `pyproject.toml`: add `refinement_processor.adapters.outbound.query_progress` to the `modules` list of the contract `adapters are independent`, in alphabetical place after `query_health`.

6. Tests (JUK-05). Extend the shared helper `adapters/outbound/tests/progress_json.py` rather than writing a second one (X-07): `progress_json` gains keyword parameters `timestamp` (default its current literal), `batch_id` (default 0), `input_rows` (default 0, written as `numInputRows`), `duration_ms` (default none, written as `durationMs` `{}`) and `state_operators` (default empty); add `state_operator_json` beside `source_json`, keyword-only `commit_ms`, `rows`, `memory_bytes`, `custom_metrics`, filling the other keys `StateOperatorProgress.fromJson` requires (`operatorName` `transformWithStateInPySparkExec`, `numRowsUpdated`, `numRowsRemoved`, `allUpdatesTimeMs`, `allRemovalsTimeMs`, `numRowsDroppedByWatermark` 0, `numShufflePartitions` and `numStateStoreInstances` 2). Existing callers keep their behaviour. Write `test_query_progress.py` per the behavior block. In `test_query_health.py`: the `listener` fixture passes `QueryProgressLog(datetime(2026, 12, 6, 11, 0, tzinfo=UTC)).record` (the real log; EP-01 forbids a mock); the module's `progress` helper gains a `timestamp` parameter before `**observed`, defaulting to `TIMESTAMP`; add the two cases of the behavior block to the existing classes. Existing cases stay as they are: a single progress opens a window and writes nothing.

7. `README.md` (the service's account of itself): in Layout, rewrite the `query_health` bullet so it stays true (it is a query listener, not the only one; it hands every query's progress to `query_progress`) and add `query_progress` to the outbound list. Add one short section after "Health and metrics", in the README's plain style, saying: once a minute per query the processor logs `query_progress`; the `*_ms` fields are means per batch over the window, `max_trigger_execution_ms` the slowest batch, the state fields only for a query with state, sizes at the window's last batch; `uptime_seconds` counts from the processor's start; a quantity no batch reported is left out; a window is written with the first batch after its minute, so an idle query's last window waits and the one open at a stop is lost. No new metric or alert (JUK-04).

8. Check and commit (JUK-06). Run the verify block. Then `git diff --cached --name-only` must print nothing (stage nothing else); run `git add -N` on the two new files, then commit only this task's nine paths: `git commit -m "feat(quick-261221-juk): log each query's batch time by phase and its state once a minute, so a slow-down with uptime can be read from the stored logs" -- <the nine paths>`. The pre-commit hook runs `gate.fish --fast`; read its output. If the gate fails only at a step that reads `services/refinement-processor/Dockerfile` (the debugger's uncommitted experiment), do not edit, stage, restore or stash that file and do not bypass the hook: stop and report BLOCKED with the step's output. Never `--no-verify`, never amend, never push, never deploy.
  </action>
  <verify>
    <automated>uv --directory services/refinement-processor run pytest src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py src/refinement_processor/adapters/outbound/tests/unit/test_archive_progress.py -q</automated>
    <automated>uv --directory services/refinement-processor run pytest -q && uv --directory services/refinement-processor run mypy src/refinement_processor && uv --directory services/refinement-processor run env PYTHONPATH=src:../../shared/libs/event-log/python/src:../../shared/libs/observability/python/src:../../shared/libs/container-fixtures/python/src lint-imports --no-cache && uv run ruff check services/refinement-processor && uv run ruff format --check services/refinement-processor</automated>
    <automated>test "$(grep -v '^#' services/refinement-processor/pyproject.toml | grep -c 'refinement_processor.adapters.outbound.query_progress')" -eq 1 && test "$(grep -c 'QUERY_PROGRESS = "query_progress"' services/refinement-processor/src/refinement_processor/log.py)" -eq 1 && test "$(grep -c 'query_progress' services/refinement-processor/README.md)" -ge 2 && echo OK</automated>
    <automated>mise run gate:fast</automated>
  </verify>
  <acceptance_criteria>
    - Red first: before the implementation, the new and changed test cases fail (import error or wrong arity); record the failing run in the SUMMARY.
    - The three test files pass; the processor's unit suite passes with 8 to 12 more cases than the 129 at HEAD [HEAD=129 EXPECT>=137]; mypy reports no issues; lint-imports prints `Contracts: 6 kept, 0 broken`; ruff check and format pass.
    - The contract entry count is 1 [HEAD=0 EXPECT==1]; the `LogEvent` member count is 1 [HEAD=0 EXPECT==1]; `query_progress` appears in the README at least twice, Layout and the new section [HEAD=0 EXPECT>=2].
    - `mise run gate:fast` passes, and so does the pre-commit hook on the commit.
    - The commit holds the nine paths and no other.
  </acceptance_criteria>
  <done>Every query's progress reaches QueryProgressLog through QueryHealthListener after the live query's health update; one query_progress line per query per minute holds the phase means, input rows, slowest batch and, for a stateful query, the state fields; the tests pin the window boundary and the line's content with literals; the nine paths are committed alone with the gate passing.</done>
</task>

<task type="auto">
  <name>Task 2: Review the diff, apply what the reviews find, and record what was and was not checked</name>
  <files>services/refinement-processor/src/refinement_processor/log.py, services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py, services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py, services/refinement-processor/src/refinement_processor/__main__.py, services/refinement-processor/pyproject.toml, services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py, services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py, services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py, services/refinement-processor/README.md</files>
  <action>
Per project CLAUDE.md § Review, over Task 1's commit (and later fix commits of this task), at most two subagents at a time (CLAUDE.md § Subagent concurrency):
- `rushmore` Mode: Review, given both `docs/engineering-practices/ENGINEERING_PREFERENCES.md` and the preset path `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md` (this project carries no copy). Ask it to judge in particular the three private mappings in `query_progress.py` against X-04 and X-05 (the planning call: one translation table per kind, private to the one module that reads it), and the third constructor argument of `QueryHealthListener`.
- `review-tests` at Full depth (`--depth full`, mutation on a disposable copy) over `test_query_progress.py`, `test_query_health.py` and the helper `progress_json.py`. Its brief quotes CLAUDE.md § "Test tasks" word for word. Mutate only the functions whose lines this task changed: the methods of `QueryProgressLog` and of its window dataclass, `QueryHealthListener.__init__` and `QueryHealthListener.onQueryProgress`.
- `review-comments` at diff scope, against Task 1's parent commit, since the diff adds docstrings and README prose.

Apply each rushmore BLOCKER or ERROR, each review-tests FAIL, and each review-comments verdict other than `keep`, or, where applying one would break a JUK constraint, leave it and list it for the user. Rerun Task 1's verify block after any change and commit fixes the same way as Task 1: only paths among the nine, staged nothing else, with the scope `quick-261221-juk` in the message (`fix(quick-261221-juk): ...` or `test(quick-261221-juk): ...`); never amend, never push. List rushmore WARNING findings in the SUMMARY.

Then write the SUMMARY (see output). It records, without rounding up what was checked:
- The red run and the green run of Task 1, and each review's verdicts with what was applied.
- Not run, and why: the processor's integration suite and browser specs (no query, image or console change; JUK-05 keeps the cluster out); any run of the log against a real Spark query, so whether `transformWithStateInPySparkExec` reports the RocksDB custom metrics, and the real cost on the listener thread, are unmeasured (a missing metric shows as an absent field); the log volume (estimated at 3 lines a minute, a few MB a day, not measured).
- How to read it once deployed: stored lines of container `refinement-processor` whose JSON `event` is `query_progress`, by `query`, plotting `trigger_execution_ms` and each phase against `uptime_seconds`.
- The push note: nothing was pushed or deployed; a push to `main` releases to prod by itself (CLAUDE.md § Prod cluster) and needs the user's word; the debugger's Dockerfile edit and `.planning/debug/` file were left as found.
  </action>
  <verify>
    <automated>G=$(git log --format= --name-only -E --grep='\(quick-261221-juk\)' -- . ':(exclude).planning') && L=$(printf '%s\n' "$G" | sed '/^$/d' | sort -u) && test -n "$L" && test -z "$(printf '%s\n' "$L" | grep -vxF -e services/refinement-processor/src/refinement_processor/log.py -e services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py -e services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py -e services/refinement-processor/src/refinement_processor/__main__.py -e services/refinement-processor/pyproject.toml -e services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py -e services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py -e services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py -e services/refinement-processor/README.md)" && test -z "$(git branch -r --contains HEAD)" && git diff --quiet HEAD -- services/refinement-processor/src services/refinement-processor/pyproject.toml services/refinement-processor/README.md && echo OK</automated>
    <automated>uv --directory services/refinement-processor run pytest -q && mise run gate:fast</automated>
  </verify>
  <acceptance_criteria>
    - The commits whose message carries `(quick-261221-juk)` change, outside `.planning/`, only the nine planned paths, and at least one such commit exists [HEAD: no such commit, so the check stops at `test -n "$L"`; EXPECT: OK].
    - No remote branch contains HEAD; the task's source paths have no uncommitted change; `services/refinement-processor/Dockerfile` is in none of the task's commits.
    - Every rushmore BLOCKER or ERROR, every review-tests FAIL and every review-comments verdict other than `keep` is applied, or listed in the SUMMARY for the user to accept.
    - The unit suite and `mise run gate:fast` pass after the last fix.
  </acceptance_criteria>
  <done>The diff has been reviewed by rushmore, review-tests at Full depth and review-comments, their findings applied or listed, and the SUMMARY states what was checked, what was not and why, how to read the lines, and that nothing was pushed or deployed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Spark JVM -> Python listener | progress events cross py4j into `QueryHealthListener`, which also drives the processor's health probes |
| processor stdout -> stored logs | each `query_progress` line goes to fluent-bit's size-capped store, read by people diagnosing the cluster |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-juk-01 | Denial of service | `QueryHealthListener.onQueryProgress` health update | high | mitigate | the live query's `health.progressed()` and drop counts run before the hand-off to the log, so an exception in the log cannot stop readiness or liveness (which would restart the pod); pinned by the `test_query_health.py` case whose unreadable timestamp raises and leaves the processor ready |
| T-juk-02 | Tampering | log line fields | low | accept | every field goes through `log_event`, whose `json.dumps` escapes quotes and newlines, so a query name cannot forge a second line; the names are the processor's own constants |
| T-juk-03 | Denial of service | memory of open windows | low | accept | one window per query name, three names; a window is replaced each minute |
| T-juk-04 | Denial of service | fluent-bit's size-capped store | low | accept | 3 lines a minute, estimated at a few MB a day against the 21 x 100 MB rotation; not measured, the SUMMARY says so |
| T-juk-05 | Denial of service | CPU of the listener thread | low | accept | dict arithmetic over a progress pyspark has already built, against about 0.4 s of CPU per batch the listeners already cost; not measured |
| T-juk-06 | Information disclosure | `query_progress` lines | low | accept | they hold times, counts and sizes, no record content, key or address |
| T-juk-SC | Tampering | npm/pip/cargo installs | high | accept | no package is installed and no lockfile changes |
</threat_model>

<verification>
- Task 1's verify passes: the three listener test files, the whole unit suite, mypy, lint-imports (6 kept), ruff, the count gates and `mise run gate:fast`.
- Task 2's verify passes: the task's commits touch only the nine paths, nothing is pushed, the source paths are clean, and the suite and gate still pass after the review fixes.
- No command in the run touched a server, the nonprod or prod cluster, or Flipt (JUK-06): no `mise run nonprod:*` or `prod:*`, no ssh, kubectl or flux, no image build.
- `services/refinement-processor/Dockerfile` and `.planning/debug/processor-falls-behind-feed.md` are as the debugger left them: never edited, staged, stashed or committed by this task.
</verification>

<success_criteria>
- Once deployed, the stored logs hold one `query_progress` line per query per minute, from which the growth of each batch phase and of the state store can be read against `uptime_seconds`.
- The behaviour of the queries, the health probes and the metrics is unchanged.
- The aggregation is pinned by unit tests with literal expectations; the reviews ran and their findings are applied or listed.
- Only the nine paths are committed; nothing is pushed or deployed.
</success_criteria>

<output>
Create `.planning/quick/261221-juk-batch-timing-logging/261221-juk-SUMMARY.md` when done, with `status: complete` in its frontmatter. Include:
- The commit(s).
- The red and green runs of Task 1, the suite count, and the gate result.
- Each review's verdicts, what was applied, and the WARNINGs and unapplied findings listed for the user.
- The not-run list with reasons, how to read the lines once deployed, and the push note.
</output>
