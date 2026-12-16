---
phase: 05-history-capture
reviewed: 2026-12-16T00:54:06Z
depth: deep
files_reviewed: 30
files_reviewed_list:
  - .trivyignore.yaml
  - deploy/base/console-server/service-metrics.yaml
  - deploy/base/console-server/service.yaml
  - deploy/base/flipt/deployment.yaml
  - deploy/base/flipt/persistentvolumeclaim.yaml
  - deploy/base/flipt/service.yaml
  - deploy/base/hfp-feed-ingest/service-metrics.yaml
  - deploy/base/refinement-processor/cronjob.yaml
  - deploy/base/refinement-processor/service-metrics.yaml
  - deploy/base/seaweedfs/networkpolicy.yaml
  - deploy/base/traefik/deployment.yaml
  - deploy/k3d/cluster.yaml
  - deploy/overlays/nonprod/4-front/middleware.yaml
  - docs/diagrams/system/position-flow.dfd.md
  - docs/engineering-practices/ENGINEERING_PREFERENCES.md
  - docs/engineering-practices/NONPROD.md
  - scripts/server/harden.sh
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumerIT.java
  - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/history_upkeep.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_archive_progress.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_topic_identity.py
  - services/refinement-processor/src/refinement_processor/domain/history_retention.py
  - services/refinement-processor/src/refinement_processor/tests/conftest.py
  - services/refinement-processor/src/refinement_processor/tests/history_snapshots.py
  - services/refinement-processor/src/refinement_processor/tests/test_archive_restart.py
  - services/refinement-processor/src/refinement_processor/tests/test_history_restart_integration.py
  - services/refinement-processor/src/refinement_processor/tests/test_history_upkeep_integration.py
  - services/refinement-processor/src/refinement_processor/tests/test_history_wipe_integration.py
findings:
  critical: 0
  warning: 19
  info: 2
  total: 21
  necessity: 0
  blocker: 0
  error: 0
  fail: 0
  review_comments: 9
status: issues_found
---

# Phase 05: Closing Code Review Report

**Reviewed:** 2026-12-16T00:54:06Z
**Depth:** deep
**Files Reviewed:** 30
**Status:** issues_found

## Summary

Range: `7c2ebed~1..458c4ad` (base `6eb5a23`), `.planning/` left out. Counts: BLOCKER 0, ERROR 0, FAIL 0, WARNING 19 (9 of them `review-comments` rewrites), INFO 2.

**Commits that landed during this review are not covered:** `d9e15e6` and `0ed1caa`, both edits of `docs/diagrams/system/position-flow.dfd.md`. `308aafb` and `d74ed94` touch only `.planning/`.

The new tests do what commit `6e80b61` claims for snapshot expiry and the manifest rewrite: with those statements skipped, the upkeep case fails. I found no broken client behind the new NetworkPolicy and no defect in the production Python, whose changes in this range are docstrings only. The points worth a decision are the one-hour upkeep deadline, which rests on a measurement that leaves out work production does (WR-01), and two comments that are factually wrong (RC-05, RC-08).

**Ran** (on disposable git worktrees, removed afterwards):

- Processor unit suite: 141 passed, 34 deselected; again under `-p randomly` seeds 1, 2, 3: 141 passed each.
- `mutmut 3.10.0` over the changed tests' targets (see the `review-tests` section).
- The upkeep integration case (`test_one_upkeep_run_...`): passed untouched; failed with a hand mutant, as it should. The image `refinement-processor:dev` differs from HEAD only in the docstrings of `history_upkeep.py` and `history_retention.py`.
- `ruff check` and `ruff format --check` over both Python services' `src`: passed. `mypy` over the processor: no issues.

**Not run:** the other two upkeep cases, every other integration test, the ingest suite, Java and TypeScript tests, `lint-imports`, any `gate:` task, any `nonprod:` or `kubectl` command. My baseline integration run was interrupted by me after its first case; I removed the container and network it left.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: the one-hour upkeep deadline is sized from a run that skipped part of the work

**File:** `deploy/base/refinement-processor/cronjob.yaml:24-26`
**Issue:** The comment calls an hour "about twice SPIKE-05's day-sized run (1,781 s)". In that run `expire_snapshots` and `remove_orphan_files` had nothing to delete (`SPIKE-05-iceberg-seams.md`, Upkeep, and line 173: fewer than 100 snapshots), its table lists one run of each procedure, and `delete_expired_days` is not in it. `05-14-SUMMARY.md` says a nonprod day is about 94 million rows against SPIKE-05's 70 million, and that the first run at that size had not happened. A deadline kill is final for that Job (Kubernetes Job semantics, not run here: `backoffLimit` does not restart it). The next night compacts only its own date (`compact_day.sql`), so the killed day is never compacted without a manual `run-upkeep`. `upkeep.py` runs the tables one after the other, so an overrun on `positions` leaves `stop_events` with no retention at all. If every night overruns, expiry never runs and nothing alerts.
**Fix:** read the duration of the first scheduled full-size run and set the deadline from it, or raise it now (for example 3 h still ends a hung run before the next night). Cite that figure in the comment.

### WR-02: `EP-02` neither deploy fix has a repeatable check

**File:** `deploy/base/refinement-processor/cronjob.yaml:26`; `deploy/base/seaweedfs/networkpolicy.yaml:22-28`
**Issue:** Both changes close defects the earlier review reported (WR-03, WR-04 there), and no gate step or test fails if either is removed. `05-VERIFICATION.md` records that both were read on nonprod and that the refusal from other pods is the executor's `nc` record, not reproduced.
**Fix:** a render assertion in the gate (`check_workload_spec.py` or a sibling step): every CronJob with `concurrencyPolicy: Forbid` states `activeDeadlineSeconds`, and the `seaweedfs` policy's ingress has a `from`. Or record that no layer holds it.

### WR-03: nothing holds the orphan-removal step

**File:** `services/refinement-processor/src/refinement_processor/tests/test_history_upkeep_integration.py:221-237`
**Issue:** `observe_tidying` checks the step's log line, the snapshot count and the manifest count. `history_upkeep.py:28-36` writes the log line from the step name whether or not the statement did anything. `remove_orphan_files` runs with Iceberg's default age (3 days), so in a store minutes old it removes nothing, and a mutant that skips only it is indistinguishable here (by reading; not run alone). The test's "tidies both tables" covers two of three tidy statements.
**Fix:** probably no case at this layer can do it, since the file would have to be days old. Say so beside the assertion, or accept it.

### WR-04: `EP-14` the upkeep case takes about ten minutes and this range made it longer

**File:** `.../tests/test_history_upkeep_integration.py:195-205`
**Issue:** my run measured 236.8 s of setup and 345.8 s of call; `05-VERIFICATION.md` records 658 s. `EP-14` says a case over 3 minutes is profiled, then made faster, moved or deleted. The range added 101 commits to each of two tables (92.9 s, `conftest.py:366`) and two reader containers per table.
**Fix:** profile it. Candidates: fewer reader JVMs (one reader script returning files, snapshots, manifests and rows for both tables), or appending the filler commits in one container with the upkeep.

### WR-05: `EP-15` the raised timeout states no measurement

**File:** `.../tests/test_history_upkeep_integration.py:42-44`
**Issue:** `pytest.mark.timeout(1500)` says why, not how long the case takes; the wipe and restart files state measured seconds and a date. The line is older than this range, but the range lengthened the case. The earlier review marked `EP-15` clean for all integration files.
**Fix:** add the measured duration and date to the comment.

### WR-06: a failed write is raised as `HistoryReadError`

**File:** `.../tests/conftest.py:554-555` (class at `:428-429`)
**Issue:** `create_snapshots` raises an exception documented as "The reader could not print the table" when appending commits fails. A red run then points at the reader.
**Fix:** a `HistoryWriteError`, or rename the class to cover both and fix its docstring.

### WR-07: Router, test group names lack the unit

**File:** `.../tests/test_archive_restart.py:107`, `:161`, `:211`
**Issue:** `entity-router.md`, "test group (X-06)", Python `Test<Unit><Group>`. `TestWithNoQuery`, `TestWithAnEndedQuery` and `TestWithARunningQuery` name only the group.
**Fix:** `TestHandleArchiveWithNoQuery`, and likewise for the other two.

### WR-08: `X-07` a third copy of the captured-log reader

**File:** `.../tests/test_archive_restart.py:98-99`
**Issue:** `get_logged` has the same body as `log_lines` in `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_event_log.py:108-109`. `create_progress` (`:60-61`) is also close to `progress` in `test_archive_progress.py:25`.
**Fix:** one shared reader in a shared test package, or a line saying why the copy stays. If the shared package is Phase 05.1's work, add this copy to its list.

### WR-09: Router verbs, `checkpointed`

**File:** `.../adapters/outbound/tests/test_topic_identity.py:23`
**Issue:** a function name starts with a verb. The range rewrote this signature and kept the participle; the earlier review's list of such helpers does not include it.
**Fix:** `create_checkpoint`.

### WR-10: `X-06` `fix now`, the consumer IT is a flat file

**File:** `services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumerIT.java:134-361`
**Issue:** ten cases, at least two groups of two or more (pushed; skipped while the next is pushed), no `@Nested`. The rule applies when a file is next changed; the change here is one comment line, so accepting is reasonable.
**Fix:** group by behaviour, or accept.

## Info

### IN-01: two `create_snapshots` take the same arguments in opposite order

**File:** `.../tests/conftest.py:543` `(tables, count)`; `.../tests/history_snapshots.py:23` `(count, tables)`
**Fix:** use one order.

### IN-02: manifest changes with no Constitution update

**File:** `docs/engineering-practices/CONSTITUTION.md` ("How to Maintain")
**Issue:** "A manifest, overlay or cluster step is added or changed: update Section 6". The deadline and the policy are not recorded there; the executor raised this reading in `261215-sb3-SUMMARY.md`.
**Fix:** the user's call.

---

## Review 1: `review-tests`, Full depth

Depth: **Full**. Mode: **Tagged** (`docs/stack/CONVENTIONS.md:39-46`). Calibration read: `test-rigor-rulebook.md` and `parsimony-rulebook.md` ("Calibration examples"); no golden `IDEAL_VERDICT.md` opened.

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behaviour | PARTIAL | the new `handle_archive` cases read `ArchiveState` fields; same ground as the earlier WR-08, not repeated |
| 2. 3:1 negative to positive | PARTIAL | not counted |
| 3. Boundary values | PASS | for what the range added: exactly one lost offset, 0.1 s before and at both due times, an empty offsets file, two earlier checkpoints |
| 4. Mutation | PARTIAL | unit targets pass; `remove_orphan_files` not held (WR-03) |
| 5. Assertion depth | PARTIAL | WR-03 |
| 6. Independence | PARTIAL | unit: three random orders pass; integration: one case run once |
| 7. Oracle provenance | PASS | the new expected values are literals or spec values (100 is `retain_last`, 1 manifest is SPIKE-05's outcome) |

**Mutation, unit targets.** `mutmut run` from the copy's `services/refinement-processor`, `source_paths=src/refinement_processor`, tests `test_archive_restart.py`, `test_topic_identity.py`, `test_archive_progress.py`. Scope: functions phase 05 wrote that these files reach. Filters: `__main__.x_handle_archive`, `x_record_failure`; `archive_progress.x_skipped_offsets`, `x__read_offsets`, `ArchiveLossListener.__init__`, `.onQueryProgress`; `topic_identity.x_load_earlier_checkpoint`, `x__load_written_time`, `x__load_last_offsets`, `x_build_checkpoint_dir` (each `__mutmut_*`). The copy needed symlinks to `schemas/`, `project.toml` and `deploy/` one level up.

160 mutants, 155 killed, 5 survived.

| Function | Killed | Survived |
| --- | --- | --- |
| `handle_archive` | 41 | 0 |
| `record_failure` | 18 | 0 |
| `skipped_offsets` | 18 | 1 (`<` to `<=`, equivalent) |
| `onQueryProgress` | 27 | 1 (equivalent: a `None` name is not in the map) |
| `_load_written_time` | 5 | 1 (`_6`, accepted by the user) |
| `_load_last_offsets` | 23 | 2 (encoding spelling, ASCII content) |
| `load_earlier_checkpoint`, `_read_offsets`, `build_checkpoint_dir`, `__init__` | 23 | 0 |

`archive_query_name` and `_lake_catalog` were not mutated (accepted). Ingest, Java and TypeScript: not run (accepted); their test changes in this range are comments.

**Mutation, `run_upkeep`** (runs inside the image, so by hand: the mutant mounted over `history_upkeep.py` in the upkeep container). `rewrite_manifests`, `expire_snapshots` and `remove_orphan_files` skipped, log lines kept: the case **failed**, both tables `snapshots` 106 against 100 and `manifests` 2 against 1. The manifest margin is thin (2 against 1) but real. `delete_expired_days` and `compact_day` were not mutated; the case asserts their effects (days kept, one data file).

**Parsimony.** Case pattern `^\s*(def test_|void [a-zA-Z]+_\w+\()`; `parsimony.py` exit 0.

| File | Declarations | B | S | M | D |
| --- | --- | --- | --- | --- | --- |
| `test_archive_progress.py` | 5 | 5 | 0 | 0 | 0 |
| `test_topic_identity.py` | 5 | 5 | 0 | 0 | 0 |
| `test_archive_restart.py` | 8 | 8 | 0 | 0 | 0 |
| `test_history_upkeep_integration.py` | 3 | 3 | 0 | 0 | 0 |
| `test_history_wipe_integration.py` | 3 | 3 | 0 | 0 | 0 |
| `test_history_restart_integration.py` | 2 | 2 | 0 | 0 | 0 |
| `VehicleReportConsumerIT.java` | 10 | 10 | 0 | 0 | 0 |

The two `conftest.py` files and `history_snapshots.py` hold no case. Offenders: none. All 36 judged by reading, 0 verified by a mutation tool in the ledger. Simulation suite: not applicable (the integration cases run real Kafka, Schema Registry and SeaweedFS). Parametrisable groups: none beyond the earlier WR-16.

one behaviour test per case, shape pinned once per document

## Review 2: `rushmore` Mode: Review

Rules: the preset (`EP-01` to `EP-17`) and the project file (`X-01` to `X-07`, Overrides), both read in full. Architecture: Constitution Section 1 and `entity-router.md`. The range adds no production unit and no dependency, so placement and relationships had nothing to judge beyond `history_snapshots.py`, which sits in `tests/` beside `history_rows.py`; the hexagonal preset files were not opened. Cohesion: `conftest.py` and `history_snapshots.py` are not coincidental. `code-inventory files` and `names` ran; shell was read by hand.

BLOCKER: none. ERROR: none. Warnings: WR-02, WR-04, WR-05, WR-07 to WR-10.

Clean: `EP-01` (the new override covers the stand-ins), `EP-05`, `EP-07`, `EP-08`, `EP-09`, `EP-10`, `EP-11`, `EP-12`, `EP-13`, `EP-17`, `X-01`, `X-02`, `X-03` (new cases; the older multi-act cases are already listed), `X-04` (no production comparison added), `X-05`. Not judged: `EP-03`, `EP-04`, `EP-06`, `EP-16`. Mechanical checks seen: `ruff`, `mypy`; `lint-imports` not seen.

## Review 3: `review-comments`, diff scope against `7c2ebed~1`

44 units in scope, 44 graded (`claude-sonnet-5-5`, this reviewer; no subagent tool), 35 keep, **9 rewrite**, 0 delete. `verify` not run: nothing was applied. Several are rule 7 copies that are a matter of strictness; RC-01 and RC-06 keep a count or a port that the earlier review's own replacement text kept, so two graders differ there. RC-05 and RC-08 are wrong as written.

| ID | File:line | Rule | Deciding test | Replacement |
| --- | --- | --- | --- | --- |
| RC-01 | `deploy/base/console-server/service.yaml:1-3` | 7 | copies node port 30080 and 18473 | "Reachable from outside the cluster, with Traefik's (ADR 0009); the gate fails on any other NodePort or LoadBalancer." |
| RC-02 | `deploy/base/flipt/persistentvolumeclaim.yaml:1-3` | 7 | "one boolean flag" goes wrong with a second flag | "...history in a git repository here; the claim is a wide margin over boolean flags and not a measurement..." |
| RC-03 | `deploy/base/seaweedfs/networkpolicy.yaml:1-8` | 1 | the second paragraph repeats the first line and the ingress rule | keep the reason only: "Only those pods hold the store's keys; console-server faces the internet." |
| RC-04 | `.../tests/conftest.py:85` | 7 | "handed over the same way" points at the sibling above | "Handed to the image's Python on standard input, to give tables more snapshots." |
| RC-05 | `.../tests/history_snapshots.py:1-7` | 2 | "a day before the cutoff" is wrong: rows are stamped 2026-12-01, the cutoff of the 2026-12-20 run is 2026-12-14 | "stamped earlier than the cutoff of the upkeep the case runs" |
| RC-06 | `.../tests/test_history_restart_integration.py:1-6` | 7 | "Both cases" is a count | "Each case keeps..." |
| RC-07 | `.../tests/test_archive_restart.py:1-6` | 7 | lists the file's groups | drop the last sentence |
| RC-08 | `.../tests/test_history_upkeep_integration.py:1-7` | 7 | "Each case archives records on several days in each table" is false for the replay case (`:274`: one day, positions only) | drop that sentence; keep the sentence on record times without "on each day" |
| RC-09 | `.../tests/test_history_upkeep_integration.py:52` | 7 | copies `retain_last`'s value | "One past `retain_last` of expire_snapshots.sql, whatever the archive committed." |

---

_Reviewed: 2026-12-16T00:54:06Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
