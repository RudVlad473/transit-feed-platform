---
phase: 05-history-capture
plan: 09
subsystem: infra
tags: [spike, iceberg, seaweedfs, iceberg-rest, spark-streaming, memory, latency, nonprod]

requires:
  - phase: 05-history-capture
    provides: "05-07: SeaweedFS with the history bucket; 05-08: the Iceberg jars, the catalog settings and the archive claim"
provides:
  - "SPIKE-05's decision rules, committed before the run, and every rule's reading"
  - "docs/spikes/SPIKE-05-archive.patch: the throwaway archive queries, recoverable with git apply"
affects: [05-10, 05-11, 05-13]

# estimateTokens scale: chars/4 of the diff from plan_head_before, .planning excluded.
actuals:
  tokens: 6600
  tasks: 2
  commits: 4
commits: 4
plan_head_before: fc3b1ffa0c4afb307b030353714dcf775b77a1e0
plan_head_after: cb9a651ae545a1f633e329e3f794b47793c5cc5c

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - docs/spikes/SPIKE-05-archive.patch
  modified:
    - docs/spikes/SPIKE-05-iceberg-seams.md
    - .planning/phases/05-history-capture/deferred-items.md

key-decisions: []

# None is complete while the plan's decision checkpoint is open (plan: SPIKE-05, HIST-01).
requirements-completed: []

coverage:
  - id: D1
    description: "Decision rules committed before any reading under load"
    requirement: "SPIKE-05"
    verification:
      - kind: other
        ref: "git log: 994b596 precedes every measured reading"
        status: pass
    human_judgment: false
  - id: D2
    description: "The patched processor commits an archive batch on nonprod that DuckDB reads"
    requirement: "SPIKE-05"
    verification:
      - kind: manual_procedural
        ref: "DuckDB 1.5.6 at 2026-12-14T15:06:48Z: 294,270 positions, 5,655 stop events, rows equal distinct keys"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every decision rule has its reading, taken under nonprod's load"
    requirement: "SPIKE-05"
    verification:
      - kind: manual_procedural
        ref: "docs/spikes/SPIKE-05-iceberg-seams.md, sections Setup and Result"
        status: pass
    human_judgment: false
  - id: D4
    description: "The decisions are recorded and applied"
    requirement: "SPIKE-05"
    verification: []
    human_judgment: true
    rationale: "Task 3 is a blocking decision checkpoint: rules 2, 4 and 6 are missed"

status: in-progress
---

# Phase 5 Plan 9: SPIKE-05 under load Summary

**The built-in catalog took the archive's streaming commits through two hard kills and the upkeep with no gap or duplicate; SeaweedFS memory, live latency and node memory missed their rules, and Task 3 waits for the user.**

## Performance

- **Started:** 2026-12-14T14:57:06Z
- **Stopped at the checkpoint:** 2026-12-14T18:17:00Z
- **Tasks:** 2 of 3
- **Files modified:** 3

## Task Commits

1. **Task 1: decision rules, then the patched processor on nonprod** - `994b596`, `3f49a23`
2. **Task 2: the measured run** - `2559f92`, `cb9a651`
3. **Task 3: decisions** - open, nothing applied

## Readings against the rules

| # | Rule | Reading | Verdict |
| --- | --- | --- | --- |
| 1 | No failed commit, gap or duplicate | positions 6,611,122 and stop events 110,936, rows = distinct = one unbroken offset range; one append retried after a conflict | Met |
| 2 | SeaweedFS `memory.peak` at most 512 MiB | 537,923,584 bytes, 1 MiB over; no OOM kill, no restart; working set up to 535,953,408 of 536,870,912 | Missed |
| 3 | Processor has 300 MiB to spare within 3 GiB | peak 1,843,765,248 bytes; 2,304 MiB holds it, 2 GiB is 10 MB short | Met |
| 4 | Live p95 at most 5.5 s | 5,972 ms (FIFO, 2 CPUs); 8,672 ms (FAIR); 4,282 ms (4 CPUs) | Missed at 2 CPUs |
| 5 | Catch-up within 10 minutes, p95 holds | 56 s; p95 5,220 ms | Met |
| 6 | Node working set at most 90% of 6 GiB | 6,418,927,616 bytes (99.6%); 92.4% before the upkeep | Missed: cap 8 GiB |
| 7 | DuckDB's sets equal Spark's | equal | Met |

First archive commit: 294,269 positions in 31 s; DuckDB read 294,270 positions after the second.

Page-load project after the deploy that put the committed tree back: exit status 0, 11 passed. It is due again after Task 3's deploy.

## Not in the rules, found on the way

- **The live path stalled during the upkeep:** p95 141 s during `expire_snapshots`, about 11 minutes in all. The node had about 60 MB of file cache left when it began; memory as the cause is not proven. Seen once. Not measured at 8 GiB.
- **The processor is CPU-bound at its limit:** 1.92 of 2 CPUs, throttled 333 s in 14 minutes. At a limit of 4 it used 2.18 and was throttled 0.3 s.
- **The upkeep is slow at 1 CPU:** 29 minutes, 18 of them compacting 70 million rows; its memory peak was 1,230,970,880 bytes of 1.5 GiB.
- **`hfp-feed-ingest` restarts after a burst stops:** logged in `deferred-items.md`.

## Deviations from the plan

1. **[Rule 2] A second hard kill.** The first (15:39:06) landed just after the minute's archive commits, so it cut no commit. A second at 16:17:02 cut positions batch 48, which was run again.
2. **[Rule 3] A second pass of the recording.** The upkeep outlasted the replay; without it no streaming commit would have met the upkeep's.
3. **A third run, not in the plan:** 13 minutes with a CPU limit of 4, because both runs showed the processor at its limit.
4. **The patch holds more than the queries:** the temporary 3Gi limit in the Deployment and the `SPIKE_FAIR` switch, so `git diff` was taken over `deploy/base/refinement-processor` too.
5. **Load went through the test broker** and the deployed ingest, not SPIKE-06's direct write, whose script no longer fits the ingest.
6. **Not removed:** the spike checkpoint directory (3.3 MB) on `refinement-processor-archive`. Deleting it needs `rm` in the pod, which the deletion guard refuses; it was not attempted another way. The three spike tables, `seam` included, are dropped.

## Issues Encountered

- The SSH tunnel dropped at about 16:15. Phase B's readings were already taken; the second kill was run again.
- Prometheus's container was stopped and started at 16:47:19, at the end of the stall (exit 0); why is not known.

## For the continuation (Task 3)

Nothing is applied. The answer decides Q1 and Q2 of the checkpoint; rule 6 already fixes the cap at 8 GiB. Readings the Decisions section rests on:

- Cap: `8589934592 8589934592` and `--memory 8g --memory-swap 8g` in `deploy.fish`, `serversMemory: 8g` in `deploy/k3d/cluster.yaml` (rule 6).
- Processor memory request and limit: 2,304Mi (rule 3). CPU limit per Q2.
- `maxOffsetsPerTrigger` 500,000 and a 1-minute trigger: the 500,000-row catch-up batch took 36 s and the archive was level in 56 s (rule 5).
- No FAIR pools: they read worse (rule 4).
- Upkeep pod: 1Gi requested, 1.5Gi limit (peak 1.15 GiB), 1 CPU as measured.
- SeaweedFS limit per Q1; `deploy/base/seaweedfs/` is outside the plan's `files_modified`.
- Then `mise run nonprod:deploy`, the node's limit read with `docker inspect`, and `mise run browser:page-load`.

The harness and raw readings are in `build/spike-05/` (gitignored); trash it when the plan closes.

## Next Phase Readiness

Plan 05-10 should not start before Task 3 is answered.

## Self-Check: PASSED

The record and the patch exist, the patch applies to the committed tree, `services/refinement-processor` and `deploy` are clean, and `994b596`, `3f49a23`, `2559f92` and `cb9a651` are ancestors of `HEAD`.
