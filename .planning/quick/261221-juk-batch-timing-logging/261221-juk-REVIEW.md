---
phase: quick-261221-juk
reviewed: 2026-12-21T13:48:37Z
depth: standard
files_reviewed: 9
files_reviewed_list:
  - services/refinement-processor/README.md
  - services/refinement-processor/pyproject.toml
  - services/refinement-processor/src/refinement_processor/__main__.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/progress_json.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py
  - services/refinement-processor/src/refinement_processor/log.py
findings:
  critical: 0
  warning: 3
  info: 5
  total: 8
  necessity: 0
status: issues_found
---

# Quick 261221-juk: Code Review Report

**Diff:** `6585089e..52d64bea`
**Depth:** standard (the test review ran at full depth)
**Status:** issues_found

## Summary

I found nothing that changes the queries or the pod's health, and no memory growth. The three warnings
are about whether the log can be read correctly, which is its whole purpose: the archive queries'
window width depends on millisecond jitter, the state-store times are summed over partitions without
saying so, and two "slowest" and "last batch" promises are not held by any test.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The archive queries' windows are one or two batches wide, decided by millisecond jitter

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py:132`
**Issue:** The window closes when a batch is at least 60 s after its start. Both archive queries
trigger every 1 minute (`settings.py`, `ARCHIVE_MICRO_BATCH`), so consecutive trigger stamps are 60 s
apart plus or minus a few milliseconds. When the closing batch's offset past the minute is smaller
than the opening batch's, the gap is under 60 s and the window takes a second batch. A local Spark
4.1.3 run with a 1-minute trigger stamped `13:45:00.001` and then `13:46:00.000`, a gap of 59,999 ms.
A window opened at the first would not close at the second.

The effect on the log: an archive line arrives every 1 or 2 minutes, not about once a minute, and its
`input_rows` (a sum) doubles at random. A reader plotting it against uptime sees swings that are not
in the system. The means stay correct and `batches` shows the width. How often it happens on the
cluster is not measured.

**Fix:** close on the clock minute instead of an elapsed duration. This also removes the `_WINDOW`
tunable (IN-05).

```python
def _minute(moment: datetime) -> datetime:
    return moment.replace(second=0, microsecond=0)

# in record()
if window is not None and _minute(triggered_at) > _minute(window.started_at):
```

Add a case that fails on the current code: batches at `12:10:00.001Z` and `12:11:00.000Z` write a
line. The README's "at least a minute after its start" and the module docstring change with it.

### WR-02: `state_commit_ms` and the `rocksdb_*_ms` fields are summed task time, and nothing says so

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py:92`,
`services/refinement-processor/README.md:200`
**Issue:** Spark adds these over the state store's partitions (two here), which run side by side, so
they are not wall time and cannot be compared with `add_batch_ms`, which contains the commit. The
README calls every `*_ms` field a mean per batch beside the wall-clock phases. In the local run, the
summed commit time was larger than `addBatch` in 56 of 160 live batches. One logged window read
`state_commit_ms` 335.3 against `add_batch_ms` 336.8, which looks as if the whole batch were commit.
The summing is observed for `state_commit_ms`; for the `rocksdb_*_ms` fields it is inferred from
Spark aggregating state metrics the same way.

**Fix:** say it in the README, beside the means:

```markdown
- `state_commit_ms` and the `rocksdb_*_ms` fields are task time summed over the shuffle
  partitions, so they can exceed `add_batch_ms`, which contains them.
```

### WR-03: No test holds "the slowest batch" or "the window's last batch"

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_progress.py:92`,
for `query_progress.py:84`, `:93-94` and `:102`
**Issue:** In the only multi-batch case with state, every value rises from the first batch to the
second, so "last" and "maximum" give the same result. Each of these changes, applied by hand in a
disposable copy, left all 19 cases of the two test files passing:

| Change | Result |
| --- | --- |
| `max_trigger_execution` is the last batch's value, not the maximum | survived |
| `state_rows` is the window's maximum, not the last batch's | survived |
| `state_memory_bytes` is the window's maximum, not the last batch's | survived |
| SST size and pinned blocks are the window's maximum, not the last batch's | survived |

mutmut does not generate these mutants, so its 2 survivors did not show the gap.

**Fix:** in that case make the second batch lower than the first: `triggerExecution` 3000, `rows`
1400, `memory_bytes` 8500000, `rocksdbSstFileSize` 480000, `rocksdbPinnedBlocksMemoryUsage` 68000.
Expect `trigger_execution_ms` "3100.0", `max_trigger_execution_ms` "3200", and the second batch's
four levels. I did not run this changed case.

## Info

### IN-01: A window carries over an archive query's restart

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py:131-138`
**Issue:** Windows are keyed by query name, which a restarted archive keeps (`__main__.handle_archive`,
first backoff 5 s). One line can then mix the failed run with the new one. After a topic is created
again the new checkpoint starts at batch 0, so `first_batch` can exceed `last_batch`. From reading the
code; not exercised.
**Fix:** keep `progress.runId` on `_Window` and, when it differs, write the old window and open one.

### IN-02: The no-lock claim is a dated tool claim with no test (EP-04)

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py:125`
**Issue:** `EP-04` wants such a claim held by a test or marked prose-only. The claim held in the local
run: all 164 progress events of two queries arrived on one thread.
**Fix:** mark it prose-only, or hold it with a test in the integration tier.

### IN-03: `query_health` now hands every query's progress to the log

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/query_health.py:28-51`
**Issue:** The module already held health and drop counts; it now also fans every query's progress
out, so its name and `QueryHealthListener` no longer say what it does (`EP-12`).
**Fix:** rename by concept (for example `query_listener`) when the file is next changed. A third
listener is not suggested: it would add a second py4j round trip per event.

### IN-04: Handing to the log before the drop counts goes unnoticed

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/tests/unit/test_query_health.py:112`
**Issue:** The case holds health ahead of the log, not the drop counts. Moving `_record_observed`
after `_record_progress` leaves all cases passing, and a log failure would then lose the batch's
counts.
**Fix:** give the unreadable-timestamp progress observed rows and assert the counter as well.

### IN-05: Rule warnings already in the SUMMARY stand

**File:** `services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py:19-44`
**Issue:** `EP-10` (`_WINDOW` beside its user while `settings.py` holds the periods), `X-05` (three
translation tables in one module), `X-07` (three `progress` helpers: `test_query_progress.py:21`,
`test_query_health.py:39`, `test_archive_progress.py:25`) and the Router's verb and role words. They
were reported and left, for the plan's reasons. I did not re-check the Router findings.
**Fix:** WR-01's fix removes the `EP-10` one.

## What was asked about

| Question | Result | Evidence |
| --- | --- | --- |
| Query behaviour | unchanged | the diff touches no query, trigger or sink; `__main__.py` adds one listener argument |
| Pod health | unaffected | the log is called after `health.progressed()`, and by reading, the unreadable-timestamp case would fail if it were called first |
| Cost on the listener thread | small | about 15 us per `record`, harness included, with 38 custom metrics; no added py4j call, since every property read is a dict lookup (`pyspark/sql/streaming/listener.py`) |
| Memory growth | none found | retained bytes changed by -96 over 100,000 records of one query; one window per query name, three names, and no progress object is kept |
| Thread safety | no defect | one thread for all 164 events in the local run |
| Would the tests fail | partly | window boundaries, per-query windows and health ordering are held; WR-03 and IN-04 are not |
| Metric and phase names | match Spark 4.1.3 | the local run reported the 7 phases and all 8 RocksDB metrics the code reads; the SUMMARY had the metrics as unverified |

## rushmore (Mode: Review)

Rules read: the preset (`EP-01` to `EP-17`), the project's rules and overrides, Constitution Sections 1
and 5. Placement and dependencies are sound: the new module is an outbound adapter, is listed in the
independence contract and reaches the listener as an injected callable. No coincidental cohesion.
Findings are IN-02, IN-03 and IN-05; no BLOCKER or ERROR. Not read: the hexagonal preset and the
Router in full. No mechanical check was run: mypy, ruff and import-linter results are the SUMMARY's,
not mine.

## review-tests

Depth: full. Mode: tagged (`docs/stack/CONVENTIONS.md`). Calibration: `strong-suite/IDEAL_VERDICT.md`
and the parsimony rulebook's examples.

Ran in a disposable worktree, since removed: the unit suite (139 passed, 35 deselected), the two test
files three times with `pytest-randomly==4.0.1` (19 passed each), `mutmut==3.10.0` over
`query_health.py` and `query_progress.py` (152 mutants, 150 killed; survivors
`QueryHealthListener.__init__` mutant 4 and `_Window.add` mutant 21, in the two functions the SUMMARY
names; I did not view their diffs), and five hand-written mutants (all survived: WR-03 and IN-04).

| Rigor rule | Verdict | Detail |
| --- | --- | --- |
| 1 black-box | PASS | cases read log lines, health and counters |
| 2 negative ratio | PARTIAL | not 3:1; the tagged constraint counts ingest outcomes this layer does not have |
| 3 boundaries | PASS | 59.999 s and 60.000 s |
| 4 mutation | FAIL | WR-03 |
| 5 assertion depth | PASS | |
| 6 determinism | PASS | random-order runs above |
| 7 oracle provenance | PASS | literals |

Parsimony, pattern `^\s*def test_`, judged by reading, `parsimony.py` exits 0:

| File | B | S | M | D |
| --- | --- | --- | --- | --- |
| `test_query_progress.py` | 4 | 4 | 0 | 0 |
| `test_query_health.py` | 8 | 2 | 0 | 0 |

S cases, each broken by an added log field: `test_query_health.py:120` and `:184` (the one pin each of
`query_terminated` and `query_started`); `test_query_progress.py:92` (the shape pin to keep), `:194`,
`:238` and `:273` (further whole-line pins of `query_progress`, which the plan asked for). Simulation
suite: not applicable. Parametrisable groups: none. Corrective rule: one behaviour test per case, shape
pinned once per document.

Cost pass: C3 and C4 PASS; C1, C2 and C5 NOT APPLICABLE.

## review-comments

Diff scope against `6585089e`, graded by claude-sonnet-5-5, the reviewer itself. All 11 comment units
in the reviewed files: `keep`. The scan also listed the debugger's Dockerfile comment, then
uncommitted, which is outside this review. Verdicts were not recorded in the skill's ledger.

## Limits of the evidence

The Spark observations come from a local `local[2]` run with a rate source in place of Kafka, a
minimal stateful operator, and Python 3.14 (the image has 3.13). I stopped it after about 2.5 minutes
(160 live and 4 archive batches), short of the 400 s it was set for. The integration suite, browser
specs and cluster were not used. Nothing was edited in the repository besides this report, and nothing
was committed or pushed.

---

_Reviewed: 2026-12-21T13:48:37Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
