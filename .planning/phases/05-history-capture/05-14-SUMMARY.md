---
phase: 05-history-capture
plan: 14
subsystem: infra
tags: [kubernetes, cronjob, iceberg, nonprod, hardening, upkeep]

requires:
  - phase: 05-history-capture
    provides: "05-13: python -m refinement_processor.upkeep and its retention rule; 05-10 to 05-12: the archive queries that fill lake.history.positions and stop_events"
provides:
  - "STOP_EVENT_TOPIC in the processor's config map"
  - "CronJob history-upkeep: 02:30 UTC, concurrencyPolicy Forbid, restartPolicy Never, hardened like every workload"
  - "mise run nonprod:run-upkeep <YYYY-MM-DD> (cluster.fish run-upkeep): a Job rendered from the CronJob with --date, under the cluster lock"
  - "Readings of the archive on nonprod: every scenario report with its offset and source, live and test rows, a restart without gap or duplicate, the upkeep beside live load at 8 GiB"
affects: [05-15, 05-16]

# estimateTokens scale: chars/4 of the diff of this plan's three commits, .planning excluded.
actuals:
  tokens: 4150
  tasks: 3
  commits: 3
commits: 3
plan_head_before: ae082de8f943a0eb3039a0cdee3c26aae30e6c0a
plan_head_after: 889e3fcc4a833e0c506ee6ba110a9cfdf1070fde

tech-stack:
  added: []
  patterns:
    - "A CronJob is hardened by targets at spec.jobTemplate.spec.template.spec in each of the component's three replacement sources"
    - "A rerun renders the CronJob's job template into a Job and appends the argument, because kubectl create job --from cannot change arguments"

key-files:
  created:
    - deploy/base/refinement-processor/cronjob.yaml
    - scripts/cluster/lifecycle/upkeep.fish
  modified:
    - deploy/base/refinement-processor/kustomization.yaml
    - deploy/components/hardened-workload/baseline/kustomization.yaml
    - deploy/overlays/nonprod/3-services/kustomization.yaml
    - scripts/cluster/cluster.fish
    - mise.toml

key-decisions:
  - "The upkeep CronJob keeps SPIKE-05's pod values: 250m and 1 CPU, 1Gi and 1.5Gi; the readings below did not call for a change"
  - "The rerun leaves its Job for 7 days (ttlSecondsAfterFinished 604800) so its log can be read after the run"

requirements-completed: [HIST-02, HIST-06, HIST-05]

coverage:
  - id: D1
    description: "Every report of burst-with-duplicates (10, three of them repeats) is a row of lake.history.positions with its own offset (5 to 14) and feed_source test, read by DuckDB through a port-forward"
    requirement: "HIST-02"
    verification:
      - kind: manual
        ref: "DuckDB read of lake.history.positions at 2026-12-15 15:46:08 UTC, table below"
        status: pass
    human_judgment: false
  - id: D2
    description: "With live-feed on, feed_source live rows are in both tables; after it is turned off new rows are test"
    requirement: "HIST-02"
    verification:
      - kind: manual
        ref: "DuckDB reads of 15:51:39 and 15:52:17 UTC, table below"
        status: pass
    human_judgment: false
  - id: D3
    description: "A restart of the processor under live load leaves the archived offsets of both tables without gap or duplicate"
    requirement: "HIST-05"
    verification:
      - kind: manual
        ref: "DuckDB gap query before (15:58:08) and after (16:01:19) the rollout restart at 15:58:14, and at 16:42:41"
        status: pass
    human_judgment: false
  - id: D4
    description: "CronJob history-upkeep renders with uid 10001, a read-only root and no service account token, and a Job made from it completed with both tables' log lines"
    requirement: "HIST-06"
    verification:
      - kind: command
        ref: "kustomize build deploy/overlays/nonprod/3-services | yq (acceptance), kubectl create job --from=cronjob/history-upkeep upkeep-check"
        status: pass
    human_judgment: false
  - id: D5
    description: "nonprod:run-upkeep 2026-12-14 run three times leaves the same rows; a malformed date and today are refused with status 2; a second run while one runs is refused"
    requirement: "HIST-06"
    verification:
      - kind: manual
        ref: "fixedset.sql read before and after runs 1 and 2; refusals read from the task's exit status"
        status: pass
    human_judgment: false
  - id: D6
    description: "The upkeep does not stall the live path at the 8 GiB cap with a day-sized partition"
    requirement: "HIST-06"
    verification: []
    human_judgment: true
    rationale: "Measured on a partition of about 1.2 million rows, not a day's 70 million: the stall SPIKE-05 saw came during expire_snapshots after 17 minutes of compaction on a 3.2 GB day. Not read at that size."

duration: about 1h10m
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 14: The history on nonprod Summary

**The archive runs on nonprod and holds every report with its offset and source; the upkeep is a hardened nightly CronJob that `mise run nonprod:run-upkeep <date>` reruns for a past day with the same result. The upkeep beside live load at 8 GiB did not stall the live path, but it ran on a partition far smaller than a day.**

## Performance

- **Duration:** about 1 h 10 min (15:41 to about 16:50 UTC; the start was not timed in a shell variable)
- **Tasks:** 3 of 3
- **Files changed by this plan's three commits:** 7 (2 created, 5 modified)

## Task Commits

1. **Task 1 (tracer): the archive on nonprod** - `2e2df5f` (feat): `STOP_EVENT_TOPIC=hfp.stop-event.v1` in the config-map literals
2. **Task 2: the CronJob and its hardening** - `864a2bd` (feat)
3. **Task 3: `nonprod:run-upkeep`** - `889e3fc` (feat)

## Readings on nonprod (all times UTC, 2026-12-15, read with DuckDB through a port-forward of `svc/seaweedfs`)

### Task 1: the scenario, the flip, the restart

| Reading | Time | Result |
| --- | --- | --- |
| Rows before the scenario | 15:44:36 / 15:45:14 | positions 3, then 4 (a deploy warm-up); stop_events 0 |
| `burst-with-duplicates.json` published | 15:45:19 to 15:45:34 | `published 10 messages` |
| Rows of vehicles 00101 and 00102, `feed_source test` | 15:46:08 | **10 read, 10 expected** (the file holds 7 reports and 3 repeats: a1, a2 and b2 sent twice); offsets 5 to 14, each its own, three of them the duplicates |
| `live-feed` on | 15:46:26 to 15:51:49 | the ingest named `mqtt.hsl.fi` at about 15:46:40 |
| Live rows after 5 minutes | 15:51:39 | positions `live` 390,639; stop_events `live` 7,564 |
| `live-feed` off, scenario published again | 15:51:49, 15:51:59 | 10 more rows; new rows `test` again (positions `test` 23 at 15:52:17, 26 at 16:42:41) |
| Gap query, whole run | 16:42:41 | positions 4,257,434 rows = 4,257,434 distinct offsets, 0 to 4,257,433; stop_events 82,109 = 82,109, 0 to 82,108; gap 0, duplicates 0 in both |

The restart: `kubectl rollout restart deploy/refinement-processor` at 15:58:14 (ready 15:59:03) with `live-feed` on, so the archive was mid-stream. Before it (15:58:08) positions held offsets 0 to 734,207 with no gap; after it (16:01:19) 0 to 981,620, 981,621 rows for 981,621 distinct offsets, stop_events 19,195 for 19,195. No `ERROR`, `offsets_lost` or failed commit in the processor's log of the 15 minutes after.

Working sets, sampled every 15 to 17 s from 15:55 to 16:45 (169 samples in the live window):

| Scope | At the hour (16:42) | Largest in the window | SPIKE-05, largest under load / with upkeep |
| --- | --- | --- | --- |
| Node container | 5,785,042,944 | 6,476,603,392 (75.4% of 8 GiB, at 16:16 during a rerun) | 5,956,050,944 / 6,418,927,616 at a 6 GiB cap |
| Processor | 1,862,860,800 | 1,872,650,240 (77.5% of its 2,304 MiB limit) | 1,553,416,192 / 1,620,635,648 |
| SeaweedFS | 547,237,888 | 682,962,944 (84.8% of its 768 MiB limit) | 531,726,336 / 473,333,760 |

Node memory pressure (`psi some` and `full`, avg10) read 0.00 in every sample. No OOM kill was looked for in the node's counter; no pod restarted. The node's low of 3.6 GB at 15:58 is the processor restart.

### Task 2: the measurement before the schedule

The upkeep ran once as a one-off pod (the rendered CronJob's pod, 250m and 1 CPU, 1Gi and 1.5Gi) beside the live feed, 16:01:59 to 16:03:59, for `--date 2026-12-15`, the day being written (about 1.2 to 1.7 million rows in the day by then, versus 70 million in SPIKE-05):

| Reading | Value |
| --- | --- |
| Live p95 of `ingest_to_console_seconds`, 1-minute windows, before (15:55 to 15:58) | 2.9 to 4.9 s |
| The same during the upkeep | 2.9 to 3.9 s (largest 3.94) |
| The same, every window 16:05 to 16:42 | 2.8 to 4.6 s |
| Node largest working set during it | 6,261,710,848 (72.9% of the cap) |
| Upkeep pod largest sampled working set | 877,625,344 (1.5 GiB limit) |
| Steps, positions: delete, compact, manifests, expire, orphans | 10.7, 34.2, 8.4, 9.1, 9.5 s |
| Failed commits, processor or upkeep | none seen |

The only p95 above 10 s in the whole window (21 to 29 s, 15:59:12 to 16:00:01) is the catch-up after my processor restart, 15 s after a rollout and before any upkeep.

**What this does not show.** SPIKE-05's stall came in `expire_snapshots` after 17 minutes of `rewrite_data_files` on a 3.2 GB day; here compaction took 34 s on a few tens of megabytes, so the node saw none of the memory the large compaction used, and `expire_snapshots` found fewer than 100 snapshots and expired none, as before. The reading says the upkeep and the live path coexist at this size on 8 GiB; it does not say the stall is gone at a day's size. Nonprod's feed is about 1,100 reports/s, so a day is about 94 million rows; the first scheduled run (02:30 UTC) will be the first at that size, on a cluster in test mode where nobody reads the live path. Recorded in `.planning/WINDOWS.md` as `unrun-verify`.

The Job the CronJob made (`kubectl create job --from=cronjob/history-upkeep upkeep-check`, default date 2026-12-14) completed in 84 s with the two tables' five log lines each (`delete_expired_days`, `compact_day`, `rewrite_manifests`, `expire_snapshots`, `remove_orphan_files`); its pod ran as uid 10001 with a read-only root and no token.

### Task 3: the reruns

Rows with offsets up to 1,729,945 (positions) and 33,866 (stop_events), a set that does not change while the feed flows, read before and after each run for `2026-12-14`:

| Read | positions rows / distinct offsets / sum | stop_events rows / distinct / sum | rows before 2026-12-15 |
| --- | --- | --- | --- |
| Before (16:11:12) | 1,729,946 / 1,729,946 / 1,496,355,716,485 | 33,867 / 33,867 / 573,469,911 | positions 3, stop_events 0 |
| After run 1 (16:13:15) | identical | identical | identical |
| After run 2 (16:14:53) | identical | identical | identical |

A third run overlapped a second request: that one was refused (`refused: the cluster lock is held`, status 1). Refusals, each with a message that names the reason: `2026-13-01` (not a date) and `2026-12-15` (today) read with exit status 2 after the fix; `tomorrow` and `2026-12-16` read with status 2 before it, on code the fix did not touch; `2026-02-30` printed the "not a date" message after the fix and its status was not read.

Acceptance and verification: `fish -n` on both scripts and `mise tasks ls` list the task; `mise run gate:fast` passed on each of the three commits (hook); `mise run browser:page-load` 11 passed (live-feed off) at 16:43; the render check printed `10001`; `rg -c jobTemplate` on the hardened component prints 3.

## Failing first

The one bug found was in `check_upkeep_date`. A violating run (`2026-13-01`) before the fix: `date -d` printed nothing, the unquoted substitution left `test` without an operand, fish printed `test: Missing argument` and a trace, and the task still exited 2 (the failing `if` branch), with the message for the wrong reason ("not before today"). After quoting the substitution: the same input prints "is not a date written as YYYY-MM-DD" and exits 2. Status alone does not tell the two apart; the message does. No test file holds it (the plan verifies this script against the cluster, and a refusal's text is not a thing the plan asked a test to hold). The second fault, a `yq` tag expression that failed with `'|' expects 2 args`, was found by the first real run, and fixed by `env()`; the run after it completed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Empty `date -d` output left `test` without an operand**
- **Found during:** Task 3, the first violating run
- **Fix:** the substitution is quoted (`"$(date -u -d $day +%F 2>/dev/null)"`) in `scripts/cluster/lifecycle/upkeep.fish`; it was never committed in the broken form
- **Verification:** the refusals above; commit `889e3fc`

**2. [Rule 1 - Bug] The `ttlSecondsAfterFinished` expression did not parse in `yq`**
- **Found during:** Task 3, the first real run (it stopped before creating a Job)
- **Fix:** `env(UPKEEP_TTL)` instead of a `tag` assignment; the manifest printed `ttlSecondsAfterFinished: 604800` and the run completed. Commit `889e3fc`

### Changed against the plan

3. **The flag was turned on and off through the flag service's API, not its page.** `kubectl replace --raw` on the same resource the page writes, with the revision it read. Same flag, same effect (read back `true` and `false`; the ingest named `mqtt.hsl.fi`). Nothing in the repository holds this; the call was a throwaway script in `build/`.
4. **`cronjob.yaml` was written before the measurement, not after.** It stayed out of the commit and of the cluster until the measurement showed no stall, so nothing was scheduled before it. The measurement used a Job rendered from it.
5. **The upkeep measurement ran for today's partition on a small day**, see above. There was no finished day of live data to compact; the plan's stop condition (the live path stalls) did not trigger, so no checkpoint was returned.
6. **Task 1's two readings five minutes apart are not growth readings.** Nonprod in test mode takes no data between runs, so the rows grew only from deploy warm-ups (3, 4) and the scenario; growth is shown by the live window instead.
7. **The tracer's `<human-check>` was not turned into a checkpoint.** It asks for the SUMMARY's DuckDB readings, which are above and numeric; the orchestrator's end-of-phase review reads them. The automated verify passed (deploy exit 0, `published 10 messages`).
8. **The hour reading is a sample of the live window, not an idle reading one hour after the deploy.** Live-feed stayed on from 15:54:51 to 16:42:39 so the figures are under load.

**Total deviations:** 2 auto-fixed, 6 changed. **Impact:** none on the plan's goal except 5, which leaves the upkeep's behaviour at a day's size unread.

## Which Job runs what

`nonprod:run-upkeep` reads the CronJob from the cluster (`kubectl get -o yaml`), so it needs `nonprod:deploy` to have created it, and it carries the CronJob's labels and image. The Job is named `history-upkeep-rerun-<date>-<epoch seconds>`; three exist now and expire in 7 days. The one-off pods of the measurement and of the check were deleted.

## Review

No review skill was run in this plan; the phase verification runs `/rushmore review`, `/review-tests` and `/review-comments`. No test file was added or changed (rule 4 of `review-tests` has nothing here). `rushmore update` is still due at phase close (05-13's note), and the new `run-upkeep` subcommand and the CronJob targets belong in what it reads.

## Not verified

- The upkeep at a day's size beside the live path at 8 GiB (above).
- That `expire_snapshots` and `remove_orphan_files` remove anything on nonprod: fewer than 100 snapshots existed.
- Reruns for a day with more than a few rows: nonprod held 3 rows before today, so "the same rows" was shown mostly for today's rows with offsets up to a fixed number, which the runs for 12-14 leave alone by design (cutoff 12-08), not for a day they compact.
- That a scheduled run fires at 02:30 UTC: the schedule, time zone and policy were read back from the CronJob, the first run is tonight's.
- A rerun's behaviour on INT or TERM, a Job that fails, a missing CronJob.
- Disk growth of the store under the real feed: not read (about 4.3 million rows in 56 minutes).
- The Spark progress bar prints into the Job's log in front of the first step line of the first table; `grep '"event"'` skips it.

## Known Stubs

None.

## Threat Flags

None. The CronJob's pod carries the component's baseline (T-05-38), the date refusal and the lock answer T-05-39 and T-05-40, and nothing was installed (T-05-SC).

## User Setup Required

None.

## Self-Check: PASSED

`deploy/base/refinement-processor/cronjob.yaml` and `scripts/cluster/lifecycle/upkeep.fish` exist; `2e2df5f`, `864a2bd` and `889e3fc` are ancestors of `HEAD`; `commits: 3` is the `rev-list` count from the ledger.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-03: fixed in quick 261215-sb3
- WR-04: NetworkPolicy half fixed in quick 261215-sb3; the read-only identity is open
