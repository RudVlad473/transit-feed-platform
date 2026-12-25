---
phase: 06-history-in-the-ui
plan: 15
subsystem: database
tags: [iceberg, spark, compaction, sort, seaweedfs, kubernetes, cronjob]

requires:
  - phase: 06-history-in-the-ui (plan 01)
    provides: "C-046's reworked compaction: sort by ingest_time, 4 MiB row groups, zstd shuffle"
provides:
  - "The history upkeep sorts each compacted day by ingest_time in one file group, with 4 MiB row groups and a zstd shuffle"
  - "history-upkeep's /tmp volume at 12Gi, measured on a day of 83.7 million positions"
  - "PROD.md's read-only check of the upkeep, and the known limits of a failed run"
affects: [06-07, 06-12, 06-14, history reader]

actuals:
  tokens: 5964
  tasks: 3
  commits: 4
commits: 4
plan_head_before: 03cb582b2fd47210da5d35b97edafc63bc5dfc07
plan_head_after: 6b0df88ea7f04ef776bf6bca11cb7cdee62bc791

tech-stack:
  added: []
  patterns:
    - "Session options of one job are passed to create_session, not set for every session"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/set_row_group_size.sql
  modified:
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/compact_day.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/upkeep.py
    - services/refinement-processor/src/refinement_processor/spark_session.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/upkeep.py
    - services/refinement-processor/src/refinement_processor/tests/integration/test_history_upkeep_integration.py
    - deploy/base/refinement-processor/cronjob.yaml
    - scripts/cluster/lifecycle/upkeep.fish
    - docs/spikes/C-046-history-read-path.md
    - docs/engineering-practices/PROD.md
    - docs/engineering-practices/NONPROD.md
    - services/refinement-processor/README.md

key-decisions:
  - "history-upkeep's /tmp stays at 12Gi: the rule applied to the largest reading (du, 4,400,652,288 bytes) gives it; the kubelet's lower reading alone would have given 8Gi"
  - "PROD.md states the kubelet's volume figure as a lower bound"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "A compacted day is sorted by ingest_time, its tables carry 4 MiB row groups"
    requirement: PLAN-01
    verification:
      - kind: integration
        ref: "services/refinement-processor/src/refinement_processor/tests/integration/test_history_upkeep_integration.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "The deployed upkeep runs every step for both tables with the 12Gi volume and the longer wait"
    requirement: PLAN-01
    verification:
      - kind: manual_procedural
        ref: "mise run nonprod:run-upkeep 2026-12-22 (job history-upkeep-rerun-2026-12-22-1798036315 Complete)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The sort's /tmp, memory and time on a day of prod's row count, recorded in C-046"
    requirement: PLAN-01
    verification:
      - kind: other
        ref: "docs/spikes/C-046-history-read-path.md, The upkeep's sort at prod's row count"
        status: pass
    human_judgment: false

duration: 140min
completed: 2026-12-23
status: complete
---

# Phase 6 Plan 15: The sorted compaction Summary

**The upkeep now sorts each day it compacts by ingest time, and on a day of 83.7 million positions under the job's limits it finished in 2,107 s with `/tmp` peaking at 4.4 GB, so the 12Gi volume holds.**

The measurement's record is [C-046](../../../docs/spikes/C-046-history-read-path.md), "The upkeep's sort at prod's row count". Nothing was pushed, and prod was neither read nor written.

## Performance

- **Duration:** about 2h 20m
- **Started:** 2026-12-23T14:03:15Z
- **Completed:** 2026-12-23T16:21Z
- **Tasks:** 3 of 3
- **Files modified:** 13 in the four task commits

## Task Commits

1. **Task 1: the sort, row groups and zstd** - `a1a6148f` (test, red), `6e70442e` (feat, green)
2. **Task 2: volume, wait limit and docs** - `251f2f7d` (feat)
3. **Task 3: the record at prod's row count** - `6b0df88e` (docs)

## Task 1: red and green

- Red, on the unsorted statement: the extended case failed on the order assertion (1 failed), reading `[28, 29, 30, 28, 29, 30, 37, 38, 39, 40]` seconds where `[28, 28, 29, 29, 30, 30, 37, 38, 39, 40]` was expected. `check tdd-red-evidence` answered `RED_EVIDENCE_OK`. The record-count and one-file assertions before it passed.
- Green: the integration file, 3 passed in 455.75 s; unit suite 141 passed, 36 deselected; `mise run gate:fast` passed.
- The plan's four grep and `test -e` criteria passed.

## Task 2: nonprod

The overlay renders `sizeLimit: 12Gi`, `mise run nonprod:deploy` succeeded, and `mise run nonprod:run-upkeep 2026-12-22` completed with no error in the processor's log. Its `upkeep_step` seconds:

| Step | `lake.history.positions` | `lake.history.stop_events` |
| --- | --- | --- |
| `delete_expired_days` | 8.6 | 0.4 |
| `set_row_group_size` | 0.5 | 0.2 |
| `compact_day` | 1.4 | 0.1 |
| `rewrite_manifests` | 9.6 | 0.1 |
| `expire_snapshots` | 30.6 | 16.2 |
| `remove_orphan_files` | 28.5 | 22.7 |

**This rerun sorted nothing of nonprod's own rows.** `compact_day` took 1.4 s and 0.1 s, so 2026-12-22 had already been compacted, unsorted, before the deploy. The first sorted real day on nonprod is the next nightly run's, which was not observed.

The plan's greps passed (wait limit; `stats/summary` in PROD.md), and `git log origin/main..HEAD` lists this plan's commits.

## Task 3: readings

The day was built from nonprod's **live rows** of 2026-12-20 and 2026-12-21, not from a capture: 83,728,796 positions and 1,670,825 stop events.

| Reading | Value |
| --- | --- |
| Largest `/tmp` (du in the pod) | 4,400,652,288 bytes, 52.6 a row |
| Positions, all six steps | 2,030.0 s (`compact_day` 1,990.8 s) |
| Stop events, all six steps | 76.7 s (`compact_day` 63.0 s) |
| `memory.peak` | 1,612,410,880 bytes |
| Working set | pod 1,359,622,144; node 6,249,803,776 (stop line 7,730,941,132) |
| OOM kills | 0 in the pod; none new on the node |
| Limit from the rule | 12 GiB |

No stop condition fired. After the sort: positions 16 files with no overlapping ingest-time ranges, stop events 1 file.

`write.parquet.row-group-size-bytes` read back:

```
lake.upkeep_trial.positions row-group-size-bytes = 4194304
lake.upkeep_trial.stop_events row-group-size-bytes = 4194304
lake.history.positions row-group-size-bytes = 4194304
lake.history.stop_events row-group-size-bytes = 4194304
```

Read back after tear-down: the catalog's namespaces `['history']`; every one of the 2,221 objects in the `history` bucket under the two real tables' directories; the trial pod deleted; no sampler process on the server; no port-forward or container here; the tunnel closed.

Plan verify: the new C-046 section counts 1, the prod render reads `12Gi`, `mise run gate:fast` and `mise run nonprod:deploy` passed.

## Decisions Made

- The volume stays at 12Gi. The rule takes the largest `/tmp` reading; `du`'s gives 12 GiB, while the kubelet's alone would have given 8 GiB with 25 MB to spare.

## Deviations from Plan

**1. [Rule 3 - Blocking] The source files were copied whole before the live rows were selected**
- **Found during:** Task 3
- **Issue:** Spark reading nonprod's data files through `kubectl port-forward` stalled the forward, and `aws s3 cp` stalled it once too.
- **Fix:** copy the 15 data files of the two days' current snapshots, at lower concurrency and with a retry on a new forward, then select the live rows locally. The row counts match C-046's inventory.
- **Files modified:** none tracked

**2. The built day differs from the plan's in file count**
- 1,260 files a table, not 1,440: neither source day has a report at the hours that landed on 21:00 to 23:59. It also has one commit an hour, not one a minute, so `expire_snapshots` and orphan removal were not loaded as a real day loads them.

**3. [Rule 1] Two more comments of `cronjob.yaml` carry the new readings**
- The deadline's and the memory limit's comments cited the earlier run; they now cite this one.

**4. PROD.md's check corrected, as the plan provides**
- The kubelet listed the volume but read 80,789,504 bytes under the peak.

**5. A meaningless trailer in commit `6b0df88e`**
- Its message ends with `Claude-Session: n/a`, which I added and which refers to nothing. It was not amended.

## Issues Encountered

None beyond the deviations.

## Not verified

- Prod. Its first sorted night is read by PROD.md's check (plan 06-14).
- Expiry and orphan removal after a day of one-minute commits, a Job's deadline and retry, and the server's load during the run.

## Known Stubs

None.

## Left on disk

- The throwaway scripts and the raw sample logs were in `build/06-upkeep/` (gitignored), moved to the trash at the phase close (2026-12-25). The 3.0 GB of copied rows were moved to the trash, which is not emptied automatically.
- Nonprod runs this plan's commits, and both `lake.history` tables carry the 4 MiB row-group property.

## Self-Check: PASSED

`set_row_group_size.sql`, the C-046 record and this file exist; `a1a6148f`, `6e70442e`, `251f2f7d` and `6b0df88e` are ancestors of HEAD.

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md`:

- **WR-05 (`EP-10`):** `cluster_upkeep_wait_limit` sits in `scripts/cluster/lifecycle/upkeep.fish`, beside its user.
- **WR-06 (`EP-08`):** the lint switch of `set_row_group_size.sql` carries no reason, on its line or elsewhere in the file.
