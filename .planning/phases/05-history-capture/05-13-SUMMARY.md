---
phase: 05-history-capture
plan: 13
subsystem: database
tags: [pyspark, iceberg, compaction, snapshot-expiry, retention, upkeep]

requires:
  - phase: 05-history-capture
    provides: "05-12: the archive loss log, the restart test and its checkpoint helpers; 05-11: the archive queries and running_processor"
provides:
  - "[history] days = 7 in project.toml (D-02) and load_history_days, a strict typed loader"
  - "expired_before(run_date, kept_days): the retention cutoff as a pure rule of the run date"
  - "python -m refinement_processor.upkeep [--date YYYY-MM-DD]: delete expired days, compact the run date's partition, rewrite manifests, expire snapshots (retain_last 100), remove orphan files, on both history tables"
  - "Platform.run_upkeep, publish_frames with a topic and record times, and the checkpoint fixture and helpers in conftest.py"
affects: [05-14, 05-15, 05-16]

# estimateTokens scale: chars/4 of the diff of this plan's three commits, .planning excluded.
actuals:
  tokens: 10532
  tasks: 3
  # Measured by rev-list. Two of the five are not this plan's: 1ae3147 (docs(roadmap)) and
  # 4f58dcc (docs(prefs)) landed on main while it ran. The plan's own are 6fcb450, afead0f, 92fe979.
  commits: 5
commits: 5
plan_head_before: 25e852a404917628f7ad9cde10d115f4fe527a03
plan_head_after: 92fe979f17587d1f066a365acb9d4aaa264cb2ac

tech-stack:
  added: []
  patterns:
    - "A CALL statement takes its table as a named parameter and builds its where text in the .sql file from timestamp parameters"
    - "A cutoff computed from the run date, never from now, so a rerun for a past date deletes nothing new"
    - "A test publishes records with their own CreateTime and raises the topic's message.timestamp.after.max.ms, so append times fall on chosen days"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/domain/history_retention.py
    - services/refinement-processor/src/refinement_processor/domain/tests/test_history_retention.py
    - services/refinement-processor/src/refinement_processor/upkeep.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/history_upkeep.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/delete_expired_days.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/compact_day.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/rewrite_manifests.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/expire_snapshots.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/remove_orphan_files.sql
    - services/refinement-processor/src/refinement_processor/tests/test_history_upkeep_integration.py
    - services/refinement-processor/src/refinement_processor/tests/test_upkeep_arguments.py
  modified:
    - project.toml
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/tests/test_settings.py
    - services/refinement-processor/src/refinement_processor/log.py
    - services/refinement-processor/src/refinement_processor/tests/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_restart_integration.py

key-decisions:
  - "The upkeep reads the same Settings as the processor, so its container needs KAFKA_BOOTSTRAP_SERVERS and SCHEMA_REGISTRY_URL set even though it uses neither; plan 05-14's Job must carry them"
  - "Compaction rewrites a day with two files or more (min-input-files 2), not Iceberg's default five, so a quiet day also ends as one file"
  - "expire_snapshots takes older_than from current_timestamp() inside the .sql file, so run_upkeep needs no clock argument"

requirements-completed: [HIST-06, HIST-02]

coverage:
  - id: D1
    description: "[history] days = 7 in project.toml and a loader that raises on a missing table, a missing key and a mistyped key"
    requirement: "HIST-06"
    verification:
      - kind: unit
        ref: "tests/test_settings.py#TestLoadHistoryDays"
        status: pass
    human_judgment: false
  - id: D2
    description: "expired_before gives 00:00 UTC of the oldest kept day: 2026-12-14 for a run on 2026-12-20 with 7 days, across a month end, a leap day and a year end; fewer than one kept day raises"
    requirement: "HIST-06"
    verification:
      - kind: unit
        ref: "domain/tests/test_history_retention.py"
        status: pass
    human_judgment: false
  - id: D3
    description: "One upkeep run for 2026-12-20 leaves the 70 records of 2026-12-14 to 2026-12-20 in both tables, removes those of 2026-12-11 to 2026-12-13, and leaves one data file in the run date's partition where there were several"
    requirement: "HIST-06"
    verification:
      - kind: integration
        ref: "tests/test_history_upkeep_integration.py#test_one_upkeep_run_leaves_the_seven_days_up_to_its_date_compacted_in_both_tables"
        status: pass
    human_judgment: false
  - id: D4
    description: "The upkeep run twice for 2026-12-20, then for 2026-12-18, leaves the same (topic id, partition, offset) set as the first run"
    requirement: "HIST-06"
    verification:
      - kind: integration
        ref: "tests/test_history_upkeep_integration.py#test_the_upkeep_run_again_or_for_an_earlier_date_leaves_the_records_the_first_run_left"
        status: pass
    human_judgment: false
  - id: D5
    description: "A batch replayed after an upkeep run between its commit and the restart adds no row (300 offsets, 300 rows)"
    requirement: "HIST-02"
    verification:
      - kind: integration
        ref: "tests/test_history_upkeep_integration.py#test_a_batch_replayed_after_an_upkeep_run_adds_no_row"
        status: pass
    human_judgment: false
  - id: D6
    description: "The upkeep beside the live pipeline, its memory and its effect on the live latency, and a run on nonprod"
    verification: []
    human_judgment: true
    rationale: "Nothing here runs the upkeep beside a streaming load or on nonprod; SPIKE-05 left the live stall during expire_snapshots unexplained and plan 05-14 carries that measurement"

duration: about 1h
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 13: History upkeep Summary

**`python -m refinement_processor.upkeep --date D` keeps seven complete days of both history tables, compacts the run date's partition and expires snapshots with `retain_last => 100`; a rerun for a past date leaves the same records, and a batch replayed after the upkeep adds no row (seen adding 100 with `retain_last => 1`).**

## Performance

- **Duration:** about 1 h (the start was not timed in a shell variable; read from the first commit and the scratch store's creation time)
- **Completed:** 2026-12-15T15:41Z
- **Tasks:** 3 of 3
- **Files changed by this plan's three commits:** 18 (11 created, 7 modified)

## Task Commits

1. **Task 1: the retention rule and `[history] days = 7`** - `6fcb450` (feat)
2. **Task 2: the upkeep, the tracer** - `afead0f` (feat)
3. **Task 3: rerun and replay cases** - `92fe979` (test)

Two other commits stand between `plan_head_before` and `plan_head_after` and are not this plan's: `1ae3147` (roadmap, phase 05.1) and `4f58dcc` (engineering preference X-07).

Tracer feedback gate: the Task 2 integration case passed on the built image, then ran again inside the three-case run on the committed code (3 passed, 762 s) before Task 3 was committed.

## Failing first

| Task | Run against | Result |
| --- | --- | --- |
| 1 | both new test modules, no code | collection errors: no `history_retention` module, no `load_history_days` |
| 1 | with the module and the loader | 21 passed |
| 2 | tracer case, image built before `upkeep` existed | archived three chunks, read `.files`, then failed at the run: `No module named refinement_processor.upkeep` |
| 2 | the same case, image rebuilt | passed (291 s) |
| 3 | scratch: `retain_last => 1` in `expire_snapshots.sql`, image rebuilt, replay case | failed: 400 rows for 300 offsets, 100 more than published, first duplicated offset 100 (the replayed batch) |
| 3 | `retain_last => 100` restored, image rebuilt, replay case and the restart module | passed: 3 passed (405 s) |

The scratch edit was reverted by hand; `rg SCRATCH` over `src/` prints nothing and `expire_snapshots.sql` has no diff against `HEAD`.

**Direction checked, per case:**

- Replay case: fails without the fix (`retain_last => 1`), passes with it. It could only fail that way because every record is stamped 2026-12-20, so the compaction writes a newer snapshot over the run date's partition; with rows dated now, the compaction would have had nothing to rewrite and `retain_last => 1` would have kept the streaming snapshot.
- Kept-days case: only the missing-module direction was checked. No run showed it failing against an upkeep that deletes the wrong days or compacts nothing.
- Rerun case: no unfixed direction was run; it was not shown to fail against, for example, a cutoff taken from the clock.
- `expired_before` and the loader: failed before the code existed (import errors), which says the tests ran, not that they catch a wrong boundary. The month-end, leap-day and year-end rows were not run against a deliberately wrong rule.

## Verification

| Check | Result |
| --- | --- |
| Unit suite | 129 passed, 34 deselected |
| Upkeep integration module | 3 passed (762 s) |
| Restart module and the replay case, on the restored image | 3 passed (405 s) |
| `mypy` | no issues, 70 files |
| import-linter (with `PYTHONPATH=src`) | 6 kept, 0 broken |
| `sqlfluff lint` on `adapters/outbound` | clean |
| `ruff check` and `ruff format --check` | passed |
| `mise run gate:fast` (pre-commit hook) | passed on each commit |
| `rg -n '^days = 7' project.toml` | one line |
| `rg -n 'retain_last => 100'` on `expire_snapshots.sql` | one line |
| `rg -n '__main__ \| upkeep' pyproject.toml` | one line |
| `rg -c 'def test_'` on the upkeep integration module | 3 |

## Deviations from the plan

### Auto-fixed

1. **[Rule 3] `delete_expired_days.sql` carries `-- noqa: disable=all`.** `IDENTIFIER(:table)` runs on Spark 4.1 (one file serves both tables), but sqlfluff's Spark dialect cannot parse it. The `CALL` files already start with that line. A comment that began with the tool's name was read as an inline config statement and warned, so it was reworded.
2. **[Rule 3] The restart module's checkpoint fixture and helpers moved to `conftest.py`.** `checkpoints`, `run_as_processor`, `remove_newest_commit`, `MOUNTED` and `PROCESSOR_UID` were in `test_history_restart_integration.py`; the replay case needs them, and one test module should not import another. The restart module was run after the move (2 passed).
3. **[Rule 3] A test publishes records with CreateTime days ahead of the clock.** Kafka 4.3 refuses a timestamp more than an hour ahead of the broker's clock; the test raises `message.timestamp.after.max.ms` on its own topics. `Platform.publish_frames` takes a topic and record times for this.
4. **[Rule 2] `upkeep.py` raises when `CATALOG_URI` is not set.** Without it the session has no `lake` catalog and the first statement fails with a message that names neither.

### Changed against the plan

5. **Target file size.** The plan says SPIKE-05 recorded the target. It records no setting: its day of 3,209,868,951 bytes came out as 25 files (about 128 MiB each). `compact_day.sql` uses 134,217,728 bytes, RESEARCH Pattern 4's figure, with that result as the only support.
6. **`min-input-files` is 2.** Not in the plan. Iceberg's default of 5 left a partition of two to four files untouched, which would also have left the test's three files per day uncompacted. Seen in a scratch run: a partition of 6 files became 1, one already at 1 was left.
7. **`expire_snapshots` takes `older_than => current_timestamp()` in the SQL file** instead of a value passed in, so `run_upkeep(spark, table, run_date, cutoff)` keeps the signature the plan gave.
8. **A unit test the plan did not list**, `tests/test_upkeep_arguments.py`: the default date ("yesterday in UTC") and a bad date, 6 cases.

### Outside `files_modified`

`log.py` (the `UPKEEP_STEP` event), `tests/conftest.py`, `tests/test_history_restart_integration.py`, `tests/test_upkeep_arguments.py`.

### Which statements run how (Spark 4.1.3, Iceberg 1.12.0, probed against SeaweedFS 4.57)

- `DELETE FROM IDENTIFIER(:table) WHERE appended_time < :cutoff` works with a `datetime` parameter.
- `CALL lake.system.<procedure>(table => :table, ...)` takes the table as a named parameter, and `where => concat(..., date_format(:day_start, ...), ...)` is accepted: a foldable expression over parameters.
- `expire_snapshots(older_than => current_timestamp())` runs.
- A `DELETE` aligned to a day boundary left only content-0 (data) files: it dropped whole partitions.

**Total deviations:** 4 auto-fixed, 4 changed. **Impact:** none on the plan's goal; 5 and 6 are values the plan left to the executor.

## Review

No review skill was run in this plan; the phase verification step runs `/rushmore review`, `/review-tests` at Full depth and `/review-comments`. The new test module and the upkeep code were not mutation-tested, so rule 4 of `review-tests` has no verdict for them. The changed lines of this plan sit in `expired_before`, `load_history_days`, `parse_run_date` and `run_upkeep`.

## Not verified

- The upkeep beside a streaming load. SPIKE-05 saw the live path stall (p95 141 s) during `expire_snapshots` and left the cause unproven; no test here runs the upkeep and a stream of reports together, and none could make two commits overlap on demand (the plan says so). Plan 05-14 carries the measurement.
- That `expire_snapshots` and `remove_orphan_files` remove anything. The tracer's `snapshots <= 100` assertion cannot fail with about a dozen snapshots, and no case counts files in the store. Their effect was shown only as "runs without error" and, for `expire_snapshots`, through the replay case failing when it is too eager.
- That an interrupted upkeep is finished by running it again. The plan holds the rerun case instead of killing a run; the rerun case ran the whole job again, not a half-done one.
- The replay case's batch really being replayed: the duplicates seen with `retain_last => 1` say it was, in that direction only.
- Anything on nonprod, or with more than one partition per topic.
- `rewrite_data_files` on a day larger than a few rows: the test day holds 40 records a table in three small files. SPIKE-05's 3.2 GB day is the only large reading, and it ran with other settings.
- The Spark console progress bar prints into the run's output, in front of a log line (the `expire_snapshots` line of the first table). A reader that takes standard output line by line sees that line start with progress text; standard output and error are separate in a pod, which was not checked.

## Notes for later plans

- 05-14: the Job runs `python -m refinement_processor.upkeep`; it needs the processor's environment (the catalog, the store's keys, and `KAFKA_BOOTSTRAP_SERVERS` and `SCHEMA_REGISTRY_URL`, which `Settings` requires), `project.toml` (in the image at `/app`), the pod values of SPIKE-05 (1 GiB requested, 1.5 GiB limit, 1 CPU) and `concurrencyPolicy: Forbid`. A rerun for a past date needs the date rendered into the Job.
- Files of deleted days leave the store one run later (the kept snapshots still name them), so size the disk for 8 to 9 days.
- `rushmore update` is due at phase close: a new top-level module `upkeep` and its layer in the import contract.

## Known Stubs

None.

## User Setup Required

None.

## Self-Check: PASSED

The created files exist, and `6fcb450`, `afead0f` and `92fe979` are ancestors of `HEAD`.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-06: open
- WR-13: open
- WR-17: open
- WR-20: open
