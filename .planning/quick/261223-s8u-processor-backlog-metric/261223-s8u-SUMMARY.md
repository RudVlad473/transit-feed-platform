---
phase: quick-261223-s8u
plan: 01
subsystem: infra
tags: [spark-structured-streaming, prometheus, observability, kafka]
status: complete
completed: 2026-12-23
duration: 53min

requires: []
provides:
  - "Prometheus gauge query_offsets_behind_latest{query} for the processor's streaming queries"
  - "Field offsets_behind_latest on the query_progress log line"
affects: [processor-backlog, prometheus, batch-bounds]

actuals:
  tokens: 9660
  tasks: 3
  commits: 7

commits: 7
plan_head_before: 156af2f7907649b2309d65cb22fda7b2b852d60e
plan_head_after: efde50485f5aa2b992f01ea601770d1d1a3adbd6

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/offsets_behind.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/tests/unit/test_offsets_behind.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/tests/unit/conftest.py
  modified:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/query_health.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/progress_log.py
    - services/refinement-processor/src/refinement_processor/__main__.py
    - deploy/base/prometheus/prometheus.yml
    - docs/adr/tech/0018-live-cleaning-pyspark.md

key-decisions:
  - "The figure is the largest maxOffsetsBehindLatest among a batch's sources; a batch without it leaves the gauge as it was"
  - "No series exists before a query's first reading, so a 0 never means 'not read'"
  - "The gauge is recorded before the log line, so a progress the log cannot read still sets it"

requirements-completed: []
---

# Quick 261223-s8u: Processor backlog metric Summary

The processor now exports, per streaming query, how many offsets a batch left waiting in Kafka when it was planned, and Spark's figure was seen above 0 with a real backlog in the integration case and on nonprod.

Nothing was pushed, prod was not touched, and live-feed stayed off.

## Commits

| Commit | What |
| --- | --- |
| a8475811 | Task 1: the gauge, wired into the query listener, with unit and integration cases |
| 56024769 | Task 2: the log field, the Prometheus keep rule, README and diagram |
| 66367bf4 | Task 3: ADR 0018 amendment, PERFORMANCE.md row, todo moved to completed |
| 7fbb6233 | Comment review fixes (three comments) |
| fd3e8fa6 | Code review fixes: class renamed to `OffsetsBehindMetrics`, shared `registry` fixture, timeout constant renamed |
| 801f3f4d | Test fixture renamed to `metrics` |
| efde5048 | Two redundant docstrings removed from the new conftest |

The message of 801f3f4d is wrong in one point: it says it drops the two docstrings, and it does not. efde5048 does. I did not amend.

## Test evidence

RED (before the implementation, all `RED_EVIDENCE_OK`, records under `.gsd/tdd-evidence/261223-s8u/`):
- 4 unit cases against a temporary stub that exported -1: all 4 failed on their assertions.
- The integration backlog case against the image without the change: `assert 0 > 0`.
- The new log case: `KeyError: 'offsets_behind_latest'` (1 failed, 10 passed).

GREEN, on the final code:
- Unit suite: 151 passed.
- The two integration modules, image rebuilt from the tree of fd3e8fa6: 11 passed in 268.95 s. The two later commits change unit test files only.
- `gate:fast` passed in the commit hook of efde5048. `promtool check config --syntax-only` passed in Task 2.

TDD note: one commit per task, as the plan says, so there is no separate `test(...)` RED commit.

## Nonprod confirmation (2026-12-23)

`nonprod:deploy` of 56024769 exited 0. 144,000 test reports were sent to the test broker at 1,200 per second over 120 s, and the processor container got SIGTERM at 20:24:25.250 UTC, during the send (restarts 0 to 1, ready afterwards, no error lines in the new container's log).

`query_offsets_behind_latest{query="live-cleaning"}`, sampled from `/metrics`:

| UTC | Value |
| --- | --- |
| 20:24:14 to 20:24:26 | 0 |
| 20:24:27 to 20:25:38 | no series |
| 20:25:39.391 | 68958 |
| 20:25:42 | 66099 |
| 20:25:46 | 60938 |
| 20:25:48 | 54762 |
| 20:25:52 | 48458 |
| 20:25:56 | 42007 |
| 20:25:58 | 36439 |
| 20:26:04 | 31111 |
| 20:26:09 | 25633 |
| 20:26:12 | 22297 |
| 20:26:14 | 16231 |
| 20:26:17 | 9512 |
| 20:26:19 | 431 |
| 20:26:20.857 | 0 |

- `archive-positions` read 0 throughout (its first batch after the restart read 65,004 rows, within its 500,000 bound). `archive-stop-events` had no series.
- Prometheus: `max_over_time(query_offsets_behind_latest{query="live-cleaning"}[1h]) > 0` gave 60938. Three 15 s scrape samples were above 0; the direct sampler's maximum was 68958.
- Log line of the new container (live-cleaning, shortened): `"window_start": "2026-12-23T20:25:00.599Z", "batches": "9", "first_batch": "7", "last_batch": "15", "input_rows": "82805", "offsets_behind_latest": "31111"`. The archive-positions line has `"offsets_behind_latest": "0"`.

Sum against the send rate, from the checkpoint offsets:

| Point | Planned at (batchTimestampMs) | End offset |
| --- | --- | --- |
| Batch 2, before the sender | | 69562250 |
| Batch 7, planned by the old container | 1798057466036 | 69575819 |
| Batch 8, first one the new container planned | 1798057531837 | 69585819 |
| Batch 21, last | | 69706250 |

- All 144,000 records arrived (69706250 - 69562250).
- Figure 68,958 plus batch 8's own 10,000 is 78,958. 1,200 per second over the 65.801 s between batches 7 and 8 is 78,961.
- The sum starts at batch 8 because batch 7 was replayed by the new container and reported no figure.

## Limits of the figure

- After a restart there was no series for about 71 s, while the new container started and replayed batch 7. A backlog is invisible during that time.
- The gauge keeps its last reading while a batch runs and after a query ends, and it leaves out records that arrived after the batch was planned. The README says so.
- There is no alert. That was out of scope.

## Reviews

The reviews read 156af2f7..7fbb6233. All three were run by me; there was no independent grader.

**Code review (`rushmore`)**, fixed in fd3e8fa6 and 801f3f4d:
- The class name did not end in the Router's role word `Metrics`.
- The diff added another copy of the `registry` fixture in one test folder.
- The timeout constant used "backlog", which names something else in this project.
- One case had two acts written as one block.
- The test fixture name did not match its sibling.

No BLOCKER or ERROR is left open. Warnings and notes left as they are:
- `read_offsets_behind` starts with `read`, which the Router's verb table does not list. Five earlier functions do the same, and the plan chose the name.
- The new listener integration case sits in the flow-named `test_cleaning_integration.py` (X-08), following that module's existing practice.
- The same two-line `registry` fixture also exists in `hfp-feed-ingest` and `service_observability`. Sharing it across services was not done.

**`review-tests` (Full depth)**:
- Rigor: rules 1, 4, 5, 6 and 7 PASS. Rule 2 PARTIAL (the gauge cases are 2 with a figure and 2 without, not 3:1). Rule 3 PARTIAL (no case with several sources). No FAIL.
- Mutation (mutmut 3.10.0, changed functions): 57 killed, 6 survived (4 help-text strings, 1 equivalent, 1 in a line that predates this plan).
- A hand mutant `max` to `min` in `read_offsets_behind` survived. The "largest of the sources" rule has no test, because every query has one source.
- No test holds the order "gauge before log" in `__main__.py`.
- Random order passed with two seeds. Parsimony: 36 cases, 30 behaviour, 6 shape (all from before this plan), no mirror or duplicate. Cost rules C1 to C4 PASS.

**`review-comments`**: five comments needed a change (three rewrites, two deletions). All are applied and `verify` exits 0.

## Deviations from Plan

- **[Review] Files outside the plan's list:** `tests/unit/conftest.py` (new) and `test_drop_metrics.py`, to hold the `registry` fixture once.
- **[Review] Extra commits:** four beyond the three task commits.
- Nonprod runs the build of 56024769. HEAD differs from it in production code only by comments and the class rename; it was not redeployed.

## Known Stubs

None.

## Self-Check: PASSED

- The three created files exist, and HEAD is efde5048 with 7 commits since 156af2f7.
- The integration and unit results above were read from the run output.
- `nonprod:status` shows the processor ready.
- No tracked file of this item is left uncommitted. PLAN.md and this SUMMARY are untracked on purpose.

## For the coordinator

STATE.md, line 342. Replace

> - [Phase 03]: Backlog in load measurements is derived as sent minus consumed: Spark maxOffsetsBehindLatest reads 0 when maxOffsetsPerTrigger is unset

with

> - [Phase 03]: Backlog in load measurements was derived as sent minus consumed while maxOffsetsPerTrigger was unset, where Spark's maxOffsetsBehindLatest reads 0. Both queries set the bound now, so the figure is what the bound left waiting; confirmed on nonprod 2026-12-23 and exported as query_offsets_behind_latest (quick 261223-s8u)
