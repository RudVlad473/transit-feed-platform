---
phase: quick-261215-sb3
plan: 01
subsystem: testing
tags: [pytest, mutmut, iceberg, kubernetes, networkpolicy, cronjob, refinement-processor]
requires:
  - phase: 05-history-capture
    provides: the review (05-REVIEW.md) whose three review-tests FAILs and two findings this closes
provides:
  - unit cases that fail on a one-offset loss, on the wrong newest-of-several checkpoint, on an empty offsets file, and on each turn of the archive supervision
  - an upkeep integration case whose snapshot, manifest and step assertions can fail
  - activeDeadlineSeconds 3600 on the history-upkeep Job template
  - SeaweedFS ports 8333 and 8181 limited to the processor's and the upkeep's pods (manifest only, not deployed)
affects: [phase 05.1, nonprod deploy]
requirements: [CR-01, CR-02, CR-03, WR-03, WR-04, WR-09]
actuals:
  tokens: 8151
  tasks: 3
  commits: 4
plan_head_before: 6eb5a230ef67c6c8d9ac135b27c35d0a02d85bc9
plan_head_after: 7c91a4ea404feefaf2405caf29cc6a7f764eabfb
tech-stack:
  added: []
  patterns: [a StreamingQuery subclass as the stand-in for the started query, a script handed to the image's Python on stdin to append filler snapshots]
key-files:
  created:
    - services/refinement-processor/src/refinement_processor/tests/history_snapshots.py
  modified:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_archive_progress.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_topic_identity.py
    - services/refinement-processor/src/refinement_processor/tests/test_archive_restart.py
    - services/refinement-processor/src/refinement_processor/tests/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/test_history_upkeep_integration.py
    - docs/engineering-practices/ENGINEERING_PREFERENCES.md
    - docs/engineering-practices/NONPROD.md
    - deploy/base/refinement-processor/cronjob.yaml
    - deploy/base/seaweedfs/networkpolicy.yaml
key-decisions:
  - "An EP-01 override line for test_archive_restart.py, written by the executor because no handle_archive test is possible without a stand-in for the started query (spike evidence below); it awaits the user's confirmation."
  - "Case grouping in test_archive_restart.py by X-06 question 1, the state the query is in at the turn."
duration: about 4 h of wall time, of which the integration runs took about 17 min
completed: 2026-12-15
status: complete
---

# Phase quick-261215-sb3 Plan 01: Close the phase 05 review FAILs and two findings Summary

One sentence: the processor's unit cases now fail on a one-offset loss, on the wrong newest checkpoint, on an empty offsets file and on every branch of `handle_archive`; the upkeep integration case now fails on an image that drops the three tidy steps; the upkeep Job ends after an hour; and SeaweedFS's S3 and catalog ports are limited to the processor's and upkeep's pods in the manifest. Nothing was deployed.

## Commits

| Commit | What | Paths |
| --- | --- | --- |
| `7c2ebed` | unit cases for the one-offset loss, newest of two checkpoints, empty offsets file, every `handle_archive` turn; EP-01 override line | `test_archive_progress.py`, `test_topic_identity.py`, `test_archive_restart.py`, `ENGINEERING_PREFERENCES.md` |
| `6e80b61` | the upkeep case with failable snapshot, manifest and step assertions | `conftest.py`, `history_snapshots.py`, `test_history_upkeep_integration.py` |
| `e588a39` | `activeDeadlineSeconds: 3600`, SeaweedFS ingress `from`, NONPROD.md | `cronjob.yaml`, `networkpolicy.yaml`, `NONPROD.md` |
| `7c91a4e` | Router verbs for the new test helpers (not in the plan, see Deviations) | `test_archive_restart.py`, `history_snapshots.py` |

The SUMMARY and the STATE.md quick-tasks row are committed after these. `.planning/state.json` was not touched, staged or committed; it shows the same ` M` it showed before the plan.

## 1. Failing-first evidence

Mutants were applied by Edit only in disposable copies (`review_copy.fish create`, a git worktree of HEAD plus the uncommitted tests), run against the named case with `-p no:randomly`, then the one file reverted with `git checkout -- <file>` inside the copy and the case run again. The direction of every row is: fails on the mutant, passes on the real code.

| Case (file) | Mutant (edit) | Failing line seen | Passing run |
| --- | --- | --- | --- |
| `test_a_batch_that_skipped_offsets_is_logged_with_its_table_and_count[exactly one offset was trimmed]` (`test_archive_progress.py`) | A: `skipped_offsets`, `lost > 0` to `lost > 1` | FAILED with `JSONDecodeError: Expecting value` (the batch logged nothing); 1 failed, 1 passed | 10 passed |
| `test_of_two_earlier_checkpoints_the_one_whose_offsets_were_written_last_is_answered` (`test_topic_identity.py`) | B1: `max(others, key=_load_written_time)` to `max(others)` | `At index 0 diff: 'q7/Zf+3kRk2mPs1vQnT8dA' != 'Aa1+Bb2/Cc3dDd4eEe5fFg'` | 1 passed |
| same case | B2: `"offsets"` to `"XXoffsetsXX"` in `_load_written_time` | the same diff | 1 passed |
| `test_the_earlier_ids_checkpoint_is_answered_with_its_last_offsets[an offsets file with no lines]` | C: `lines[-1] if lines else "unknown"` to `lines[-1]` | FAILED `IndexError: list index out of range` | 3 passed |
| `TestWithNoQuery` (2 cases) | H1: `clock() >= next_start` to `>` | 2 failed (`[at the time its start is due]` and the raising start) | 3 passed |
| `test_a_start_that_raises_is_logged_and_tried_again_5_seconds_later` | H2: `record_failure(...)` in the start's `except` to `pass` | FAILED (log list empty) | 3 passed |
| the two ended-query rows and the raising start | H3: `LogEvent.ARCHIVE_QUERY_FAILED` to `TOPIC_RECREATED` in `record_failure` | 3 failed | 11 passed |
| `test_a_topic_with_a_new_id_has_its_query_stopped_and_cleared` | H4: `archive.query = None` after a changed id to `pass` | FAILED | 4 passed |
| `test_an_id_that_cannot_be_read_is_logged_and_the_query_keeps_running` | H5: the id check's `log_event(TOPIC_ID_CHECK_FAILED, ...)` to `pass` | FAILED | 4 passed |
| both ended-query rows | H6: `lastProgress is not None` to `is None` | 2 failed | 2 passed |
| `TestWithARunningQuery` boundary row and two more | H7: `clock() >= next_id_check` to `>` | 3 failed | 4 passed |
| `test_a_topic_with_a_new_id_has_its_query_stopped_and_cleared` | H8: `archive.query.stop()` removed | FAILED (`stopped` stays False) | 4 passed |
| `test_one_upkeep_run_compacts_the_seven_days_up_to_its_date_and_tidies_both_tables` | D: `run_upkeep`'s steps tuple cut to `delete_expired_days` and `compact_day`, image `refinement-processor:dev` built from the copy | `1 failed in 506.73s`, at the observation comparison (below) | rebuilt from the main tree (the image's source names `rewrite_manifests` and `remove_orphan_files`): `1 passed in 512.30s` |

Mutant D, pytest's diff (truncated by pytest at `-vv` off; both tables show the same):

```
E       AssertionError: assert {'lake.histor...anifests': 2}} == {'lake.histor...anifests': 1}}
E         {'lake.history.stop_events': {'steps': ['delete_expired_days', 'compact_day'], 'snapshots': 106, 'manifests': 2}} != {'lake.history.stop_events': {'steps': ['delete_expired_days', 'compact_day', 'rewrite_manifests', 'expire_snapshots', 'remove_orphan_files'], 'snapshots': 100, 'manifests': 1}}
```

The manifests field did move under mutant D (2 against the expected 1), so the manifest assertion can fail; the preconditions (more than 100 snapshots, more than one manifest) held on both images. `remove_orphan_files` is asserted only by its `upkeep_step` line: the procedure's default keeps files younger than three days, so a removed orphan cannot be asserted in a case.

Not run singly, covered by the cases and by the mutmut run below: the start's success branch (`next_id_check` 135.0 row) and the backoff doubling (the two existing `record_failure` cases and the 80 s and 10 s ended-query rows).

The `handle_archive` cases use a `StreamingQueryStub` that subclasses pyspark's `StreamingQuery`; its progress is a real `StreamingQueryProgress` and its failure a real `StreamingQueryException`. The stand-ins are the `start`, `fetch_topic_id` and `clock` functions and the stub's four members (see Deviations, item 1).

## 2. Mutation

mutmut 3.10.0 in each disposable copy, Python 3.14.7, configured in the copy's `pyproject.toml` only (`source_paths`, `do_not_mutate`, `pytest_add_cli_args_test_selection` of the review's 8 unit files; key names checked against the 3.10.0 documentation), one run over the six functions with `python -m mutmut run "<module>.x_<function>__mutmut_*"`. The baseline (copy A, HEAD) equals the review's counts in every row.

| Function | Before: killed / survived / no tests | Review's counts | After: killed / survived / no tests |
| --- | --- | --- | --- |
| `skipped_offsets` | 17 / 2 / 0 | 17 / 2 / 0 | 18 / 1 / 0 |
| `load_earlier_checkpoint` | 16 / 2 / 0 | 16 / 2 / 0 | 18 / 0 / 0 |
| `_load_written_time` | 2 / 4 / 0 | 2 / 4 / 0 | 5 / 1 / 0 |
| `_load_last_offsets` | 20 / 5 / 0 | 20 / 5 / 0 | 23 / 2 / 0 |
| `handle_archive` | 0 / 0 / 41 | 0 / 0 / 41 | 41 / 0 / 0 |
| `record_failure` | 12 / 6 / 0 | 12 / 6 / 0 | 18 / 0 / 0 |

After the helper renames of `7c91a4e` mutmut was rerun over `handle_archive` and `record_failure` only (the other four functions' tests did not change): 41 and 18 killed.

Remaining survivors, each read with `mutmut show`:

- `skipped_offsets__mutmut_11`, `last < first` to `<=`: equivalent (equal offsets give 0 lost either way).
- `_load_written_time__mutmut_6`, `offsets if offsets.is_dir() else checkpoint` made `... or True`: **real**. It differs only for a checkpoint directory with no `offsets/` directory, where the mutant raises `FileNotFoundError`; no case builds one (`checkpointed` always creates `offsets/`). Left: it is not in `handle_archive` or `record_failure`, which are the functions the plan said to close further. One small case would kill it.
- `_load_last_offsets__mutmut_11` (`encoding=None`) and `_19` (`encoding="UTF-8"`): equivalent for the ASCII text of the cases.
- `load_earlier_checkpoint`: all 18 killed, including the mutants that make the `max` key constant; those depend on the filesystem's directory listing order, which the case does not control, so a different filesystem could let one survive.

Parts of the review's CR-01 not touched, with its disposition: `_lake_catalog` (47 survivors of 56; the success branch's 12 catalog keys are held only by integration cases, not run), `archive_query_name` (6 with no tests), and the ingest, Java and TypeScript mutation runs, which the review left undecided. The review's disposition for CR-01 was to fix the three real boundary gaps and accept the rest.

## 3. Tests run and not run

Run:

- the three changed unit files alone (28 passed at the first run; `test_archive_restart.py` 11, `test_archive_progress.py` 10, `test_topic_identity.py` 7);
- the processor unit suite: 141 passed, 34 deselected (129 before), in pytest's default random order, at commits 1a, 1b and 1c;
- single cases against the mutants above, in copies, with `-p no:randomly`;
- two mutmut runs over the six functions and one over two;
- the changed integration case twice: on the mutant D image (failed, as wanted) and on the real image (passed, 512.30 s; inside it `create_snapshots` took 92.9 s and `run_upkeep` 38.9 s, read from temporary timing prints that were removed). The module's `timeout(1500)` and `UPKEEP_TIMEOUT_SECONDS` (300) were kept: they cover what was measured. `SNAPSHOTS_TIMEOUT_SECONDS` was set to 300 after the measurement; the case was **not rerun** after the constant moved from its first value of 900 to 300;
- `mypy src/refinement_processor`, `ruff check`, `ruff format --check`; `mise run gate:fast` passed before commits 1a, 1b (the tree then held the Task 2 manifest edits as well) and 1c, and the pre-commit hook ran it again on each commit.

Not run:

- every other processor integration case: the other two cases of the upkeep file, and the coupling, wipe, history, restart, cleaning, drop-metrics, newer-schema and session-secrets cases. The coupling and wipe cases call `fetch_logged_events`, which was refactored into `parse_logged_events` plus a call; that extraction was checked by mypy only;
- the `history_snapshots.py` rename `append_snapshots` to `create_snapshots` (commit `7c91a4e`) came after the integration run: it was checked by ruff and mypy, and the script itself was not run again;
- the ingest, Java, TypeScript and browser suites; `gate:full`; PIT, Stryker and the ingest's mutmut;
- any cluster command, any `nonprod:` task, any deploy. Browser specs need `nonprod:deploy` and no Playwright project reads the history store.

## 4. Deploy

Render diff of the five overlays with kustomize v5.8.3 (`diff -ru` of the render before and after; two renders before the edit were identical, so the diff comes from the change). `1-operators.yaml` and `4-front.yaml` are identical.

```
2-platform.yaml  (NetworkPolicy seaweedfs)
   ingress:
-  - ports:
+  - from:
+    - podSelector:
+        matchLabels:
+          app.kubernetes.io/name: refinement-processor
+    - podSelector:
+        matchLabels:
+          app.kubernetes.io/name: history-upkeep
+    ports:
3-services.yaml and services.yaml  (CronJob history-upkeep, jobTemplate.spec)
+      activeDeadlineSeconds: 3600
       backoffLimit: 1
```

Clients of SeaweedFS's 8333 and 8181, read from the manifests: the `refinement-processor` Deployment (label `app.kubernetes.io/name: refinement-processor`, through `CATALOG_URI` and `S3_ENDPOINT` of `refinement-processor-config`); the CronJob `history-upkeep`'s Job pods (label `history-upkeep`); and the rerun Jobs of `scripts/cluster/lifecycle/upkeep.fish`, which copy `.spec.jobTemplate.spec`, so they carry the same label and now the same deadline (its 1800 s wait still runs out first). Not a client: the kubelet's `tcpSocket` probes of the SeaweedFS pod, which come from its node and which Kubernetes says a policy cannot block; and `deploy.fish`'s `weed shell` on the pod's loopback. All are in `hsl-platform`, so a bare `podSelector` selects them.

Constitution: Sections 4 and 6 read for a statement the change contradicts; none found (Section 4 names no network policy; Section 6 names the CronJob by purpose only), so the Constitution was not edited. One thing for the user: its "How to Maintain" list says "A manifest, overlay or cluster step is added or changed: update Section 6". I read that as meaning a new manifest, overlay or step, and did not edit; say so if it should be read the other way.

`NONPROD.md` now says the S3 and catalog ports are open to the processor's and the upkeep's pods only, and that a run still going after an hour is ended. **Nothing was deployed or applied**; no cluster access was used.

## 5. For the user, after the go-ahead to deploy (`mise run nonprod:deploy`)

Checks this task could not run:

1. SeaweedFS rolls out ready. Its kubelet probes on 8181 and 8333 are node traffic, which Kubernetes says a policy cannot block, but k3s's controller is the one enforcing it, so this is the first real test of that.
2. The processor's archive keeps committing with no `archive_query_failed` in its log.
3. `mise run nonprod:run-upkeep <yesterday>` completes.
4. A TCP connect to `seaweedfs:8333` and `seaweedfs:8181` from a pod without those labels (the Mosquitto pod, as SPIKE-05's port check did) now fails.
5. WR-04's other half, a read-only SeaweedFS identity, which the review left to the user, is still open.

Run on 2026-12-16 after `mise run nonprod:deploy` of commit `55a7572`, on the user's go-ahead. All four passed:

1. SeaweedFS did not restart on the deploy (only its policy changed), so it was restarted with `kubectl rollout restart`: ready, 0 restarts, no ERROR in its log.
2. One new positions data file appeared after `feed:publish` of `burst-with-duplicates.json`; the processor log holds no `archive_query_failed` and no `offsets_lost`.
3. `mise run nonprod:run-upkeep 2026-12-14` exited 0, all five steps on both tables.
4. From the Mosquitto pod, `nc -z` to `seaweedfs` 8333, 8181 and 9333 exits 1, while the same `nc` reaches `hsl-kafka-bootstrap:9092`; from the processor pod 8333 and 8181 connect.

## Review warnings

The closing review of 2026-12-16 (`05-REVIEW-closing.md`, in the phase 05 directory) found no BLOCKER, ERROR or FAIL.
Its nine comment rewrites are applied. Open warnings, their text there: WR-01 (the upkeep deadline is sized from a run
that expired nothing), WR-02 to WR-10.

## Deviations from Plan

**1. [Rule 2 / CLAUDE.md adjacent: user to confirm] The EP-01 override line.** The plan adds one `EP-01` line to `ENGINEERING_PREFERENCES.md`, which the user did not name; the instruction was to write the `handle_archive` tests without forbidden stand-ins if that was possible. I tried. Spike, run in the processor's environment and deleted afterwards: a real local Spark 4.1.3 streaming query (rate source into the memory sink) works, but (a) starting a session took 12.9 s for the script, and it needs sockets, which the unit tier forbids (`--disable-socket`), and no unit case starts a JVM; (b) a stopped query reports `exception()` as None, so the failure text that `handle_archive` logs cannot be produced by a stopped query, and a failing query's text is a Java stack trace with no stable literal; (c) `lastProgress` of a freshly started query is None until a batch races in. The `start`, `fetch_topic_id` and `clock` arguments are plain functions, and the repository already records an override for each such use (`fixed_clock`, recorders, callbacks). So the cases pass functions of their own and a `StreamingQueryStub`, and I added the override line (scope: `test_archive_restart.py` only) saying so. The line's source reads "the override line itself is the executor's and awaits the user's confirmation". **The user should confirm or reject it.** If rejected, the cases in `test_archive_restart.py` have no basis and the line and the three classes go together.

**2. [Rule 1 - naming] A fifth commit.** My first helper names in `test_archive_restart.py` (`clock_at`, `starting`, `reading`, `logged`, `failing_to_start`, `a_batch_of_progress`) and `append_snapshots` did not open with a Router verb, the defect the review lists as WR-20; commit `7c91a4e` renames them (`create_*`, `get_logged`, `create_snapshots`) and passes the raised error in from the test, so the logged literal sits beside it. mutmut was rerun over the two affected functions afterwards.

**3. [Rule 3 - tooling] mutmut in the copies.** The uv workspace's virtual environment is at the repository root, so `mutmut==3.10.0` went into `<copy>/.venv`, not `<copy>/services/refinement-processor/.venv`; never into a lockfile. mutmut copies sources into `mutants/`, one directory deeper, so the processor's `conftest.py` found `REPO_ROOT` one level too high and the first stats run failed; the fix was a symlink `<copy>/services/schemas` to `../schemas` in the disposable copies only.

**4. [Scope note] Real survivor left.** `_load_written_time__mutmut_6` (section 2).

**5. Plan wording, not a change.** Task 1's last step says `gate:fast` before commit 1b; it ran once with the Task 2 manifest edits already in the tree, then again in each commit's hook.

## Known Stubs

None. The `StreamingQueryStub` is a test stand-in, covered by deviation 1, not a stub in shipped code.

## Threat Flags

None beyond the plan's threat model. T-sb3-01 and T-sb3-02 are mitigated in the manifests (not deployed); T-sb3-03 depends on the post-deploy checks of section 5; T-sb3-04 held: mutants lived only in copies, and `git diff --exit-code HEAD` over `__main__.py`, `archive_progress.py`, `topic_identity.py` and `history_upkeep.py` exited 0 after the mutation runs and again at the end; the image was rebuilt from the main tree and checked (the upkeep source in it names all five steps).

## 6. The other warnings

All 44 WARNING IDs of `05-REVIEW.md`, with status after this task. "Not fixed" carries the review's own disposition.

| ID | Status |
| --- | --- |
| WR-01 | not fixed; review: fix (ingest `stop_feed` has no deadline) |
| WR-02 | not fixed; review: user decision (archive start inside the supervising loop) |
| WR-03 | fixed (Task 2: `activeDeadlineSeconds: 3600`), not deployed |
| WR-04 | NetworkPolicy half fixed (Task 2), not deployed; the read-only identity half is open for the user |
| WR-05 | not fixed; review: fix (gate `;` check is a substring test) |
| WR-06 | not fixed; review: user decision (`appended_time` and `LogAppendTime`) |
| WR-07 | not fixed; review: user decision on the cap (Java registry backoff) |
| WR-08 | review: accept; stands (the two `record_failure` cases are unchanged; the new cases hold the behaviour behind `handle_archive`) |
| WR-09 | fixed (Task 1: a unit case per branch of `handle_archive`; the EP-01 line is awaiting confirmation, deviation 1) |
| WR-10 | not fixed; review: fix when one flakes |
| WR-11 | not fixed; review: fix (Java registry failures hand-built) |
| WR-12 | not fixed; review: fix (negative with no ordering) |
| WR-13 | not fixed; review: ask the user (X-03, several acts in integration cases) |
| WR-14 | not fixed; review: fix. The files it names (ingest `test_health.py`, the TypeScript stream test) were not touched. `test_archive_restart.py` is now grouped by X-06 question 1 |
| WR-15 | not fixed; review: Phase 05.1. The processor side now has one `parse_logged_events` used by `fetch_logged_events` and by the upkeep case; the ingest's `FeedSwitchDriver.logged` is the other copy |
| WR-16 | not fixed; review: fix. `test_archive_progress.py` was changed by this task, the two "logs nothing" cases (lines 79 and 86 at the review) were left; the user can bring them in |
| WR-17 | not fixed; review: user decision (upkeep step order in an adapter) |
| WR-18 | not fixed; review: Phase 05.1 (supervision policy in `__main__.py`) |
| WR-19 | not fixed; review: user decision (use case module names) |
| WR-20 | not fixed; review: the five production names now, test helpers when their file is next changed. This task changed `conftest.py`, `test_history_upkeep_integration.py` and `test_archive_restart.py`; the noun-named helpers there (`frames`, `topic_id_in`, `noon_ms`, `stamps`, `records_per_day`, `data_files_of_day`, `snapshots_of`, `records_of`) stay. The new helpers open with verbs |
| WR-21 | not fixed; review: fix (ingest flag timeout beside its user) |
| WR-22 | not fixed; review: fix `idle_ends_liveness`, accept `archive_trigger_interval` with a comment |
| RC-01 | not fixed; review-comments verdict: rewrite (`.trivyignore.yaml` planning token) |
| RC-02 | not fixed; rewrite (console-server metrics Service comment) |
| RC-03 | not fixed; rewrite (console-server Service comment) |
| RC-04 | not fixed; rewrite (Flipt deployment comment) |
| RC-05 | not fixed; rewrite (Flipt claim comment) |
| RC-06 | not fixed; rewrite (Flipt Service comment) |
| RC-07 | not fixed; rewrite (ingest metrics Service comment) |
| RC-08 | not fixed; rewrite (processor metrics Service comment) |
| RC-09 | not fixed; rewrite (Traefik deployment comment) |
| RC-10 | not fixed; rewrite (`deploy/k3d/cluster.yaml` header) |
| RC-11 | not fixed; rewrite (Traefik middleware comment) |
| RC-12 | not fixed; rewrite (`scripts/server/harden.sh` header) |
| RC-13 | not fixed; rewrite (Java IT comment) |
| RC-14 | not fixed; rewrite (ingest `__main__.py` docstring) |
| RC-15 | not fixed; rewrite (ingest conftest `noqa` reason) |
| RC-16 | not fixed; rewrite (`history_upkeep.py` docstring "five statements"; a production file this task left byte-identical) |
| RC-17 | not fixed; rewrite (`history_retention.py` planning token) |
| RC-18 | not fixed; rewrite (processor `conftest.py` header). The file was changed by this task, its header was not |
| RC-19 | not fixed; rewrite (restart integration test header) |
| RC-20 | not fixed; rewrite. The upkeep integration file was changed by this task, its module docstring was left alone as the plan said |
| RC-21 | not fixed; rewrite. Same file, same decision |
| RC-22 | not fixed; rewrite (wipe integration test header) |

Names whose file this task changed and whose rule says "when the file is next changed": WR-14 and X-06 (here only `test_archive_restart.py`, already grouped), WR-16, the test helpers of WR-20, RC-18, RC-20 and RC-21. The user can decide whether to bring them in.

INFO IN-01 to IN-05 of the review: not fixed (IN-02 the review accepts; the others are the review's open notes: the client's fixed reconnect delay, planning tokens in files the comment scan cannot parse, the PROXY protocol range, and the missing fail-first evidence for `b7cd499`).

`.planning/state.json` was not touched by this task.

## Self-Check: PASSED

- `history_snapshots.py` found; the four task commits `7c2ebed`, `6e80b61`, `e588a39`, `7c91a4e` are ancestors of HEAD; `git worktree list` shows only the main checkout; no `review-tests.*` directory is left under `build/`.
- `rg -c` gates: `<= 100` in the upkeep test 0 (HEAD 1); `EP-01` in the preferences 15 (HEAD 14); `test_archive_restart.py` in the preferences 1 (HEAD 0); `activeDeadlineSeconds: 3600` 1 (HEAD 0); the two podSelector labels in the policy 2 (HEAD 0); `open inside the cluster only` in NONPROD.md 0 (HEAD 1).
