---
phase: 05-history-capture
plan: 09
subsystem: infra
tags: [spike, iceberg, seaweedfs, iceberg-rest, spark-streaming, memory, latency, nonprod, k3d]

requires:
  - phase: 05-history-capture
    provides: "05-07: SeaweedFS with the history bucket; 05-08: the Iceberg jars, the catalog settings and the archive claim"
provides:
  - "SPIKE-05's decision rules, committed before the run, every rule's reading and the decisions"
  - "docs/spikes/SPIKE-05-archive.patch: the throwaway archive queries"
  - "Nonprod at an 8 GiB node cap, processor 2304Mi and 4 CPUs, SeaweedFS 768Mi"
affects: [05-10, 05-11, 05-13, 05-14]

# estimateTokens scale: chars/4 of the diff from plan_head_before, .planning excluded.
actuals:
  tokens: 10100
  tasks: 3
  commits: 11
# Two of the eleven are the orchestrator's state commits (0ad74df, 4aea785).
commits: 11
plan_head_before: fc3b1ffa0c4afb307b030353714dcf775b77a1e0
plan_head_after: 70ec1756ea15226cb8581226d28a2de41c16d3af

tech-stack:
  added: []
  patterns:
    - "A new node memory size on the running k3d cluster needs docker update, the k3d meminfo file and a node restart; deploy.fish does all three"

key-files:
  created:
    - docs/spikes/SPIKE-05-archive.patch
  modified:
    - docs/spikes/SPIKE-05-iceberg-seams.md
    - scripts/cluster/lifecycle/deploy.fish
    - deploy/k3d/cluster.yaml
    - deploy/base/refinement-processor/deployment.yaml
    - deploy/base/seaweedfs/deployment.yaml
    - docs/engineering-practices/NONPROD.md
    - docs/adr/tech/0012-local-cluster-k3d.md
    - .planning/phases/05-history-capture/05-14-PLAN.md
    - .planning/phases/05-history-capture/deferred-items.md

key-decisions:
  - "Keep SeaweedFS's built-in Iceberg catalog, not Lakekeeper, and raise its memory limit to 768Mi (user; accepts the miss of rule 2; 768Mi unmeasured)"
  - "Node cap 8 GiB (rule 6, D-04)"
  - "Processor memory 2304Mi (rule 3) and CPU limit 4 (user; rests on one 13-minute window)"
  - "Archive: maxOffsetsPerTrigger 500,000, 1-minute trigger, no FAIR pools"
  - "Upkeep pod: 1Gi requested, 1.5Gi limit, 1 CPU"

# SPIKE-05 and HIST-01 wait for sibling plans (requirements.ready-ids reads both as blocked).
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
    verification:
      - kind: manual_procedural
        ref: "docker inspect 8589934592; node capacity 8589934Ki; page-load 11 of 11, exit 0"
        status: pass
    human_judgment: false
  - id: D5
    description: "The deployed values hold under load"
    verification: []
    human_judgment: true
    rationale: "Not measured: no replay ran after the change, and 768Mi and the 8 GiB cap have had no load run"

duration: about 3h50m including the wait at the checkpoint
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 9: SPIKE-05 under load Summary

**SeaweedFS's built-in Iceberg catalog stays after streaming through two hard kills and the upkeep with no gap or duplicate; nonprod now runs an 8 GiB node, the processor at 2304Mi and 4 CPUs and SeaweedFS at 768Mi, none of it measured under load yet.**

## Performance

- **Started:** 2026-12-14T14:57:06Z
- **Checkpoint:** 2026-12-14T18:17:00Z
- **Completed:** 2026-12-14T18:55:00Z
- **Tasks:** 3 of 3
- **Files modified:** 9

## Task Commits

1. **Task 1: decision rules, then the patched processor on nonprod** - `994b596`, `3f49a23`
2. **Task 2: the measured run** - `2559f92`, `cb9a651`
3. **Task 3: decisions recorded and applied** - `c1a5da1`, `821018e`, `83baec8`, `70ec175`

## Readings against the rules

| # | Rule | Reading | Verdict |
| --- | --- | --- | --- |
| 1 | No failed commit, gap or duplicate | positions 6,611,122 and stop events 110,936, rows = distinct = one unbroken offset range; one append retried after a conflict | Met |
| 2 | SeaweedFS `memory.peak` at most 512 MiB | 537,923,584 bytes, 1 MiB over; no OOM kill, no restart | Missed |
| 3 | Processor has 300 MiB to spare within 3 GiB | peak 1,843,765,248 bytes; 2,304 MiB holds it | Met |
| 4 | Live p95 at most 5.5 s | 5,972 ms (FIFO, 2 CPUs); 8,672 ms (FAIR); 4,282 ms (4 CPUs) | Missed at 2 CPUs |
| 5 | Catch-up within 10 minutes, p95 holds | 56 s; p95 5,220 ms | Met |
| 6 | Node working set at most 90% of 6 GiB | 6,418,927,616 bytes (99.6%); 92.4% before the upkeep | Missed |
| 7 | DuckDB's sets equal Spark's | equal | Met |

## Decisions Made

The user was shown the missed rules and replied "i approve recommended approach" (2026-12-14). The table with the reading under each value is in the record's "Decisions".

- **Catalog:** built-in, SeaweedFS limit 768Mi. Rule 2's written consequence was Lakekeeper; the user's decision overrides it. 768Mi has not been measured.
- **Processor CPU limit 4:** rests on one 13-minute window with no kill, catch-up or upkeep.
- **Node cap 8 GiB** and **processor memory 2304Mi** follow from rules 6 and 3.

## Verification after the change

| Check | Result |
| --- | --- |
| `docker inspect` of the node | `8589934592 8589934592` |
| Node capacity, pods' cgroup | 8,589,934 KiB; 8,796,090,368 bytes (6,597,066,752 before) |
| `mise run gate:fast` | passed, also as the pre-commit hook |
| Processor suite, `uv run pytest` | 91 passed, 11 integration cases deselected and not run (no source changed) |
| `mise run nonprod:deploy` | first run exit 1, second exit 0 (below) |
| `mise run browser:page-load` | 11 passed, exit 0 |
| New processor and SeaweedFS logs | no ERROR line |

Latency, memory under load and the upkeep were not re-measured. The plan does not ask for it.

## Not in the rules, found on the way

- **The live path stalled during the upkeep:** p95 141 s during `expire_snapshots`, about 11 minutes in all. Memory as the cause is not proven. Seen once, at 6 GiB. **Plan 05-14 schedules the upkeep job**, and its Task 2 now starts with measuring it again at 8 GiB.
- **The upkeep is slow at 1 CPU:** 29 minutes, 18 of them compacting 70 million rows.
- **`hfp-feed-ingest` restarts after a burst stops:** logged in `deferred-items.md`.

## Deviations from the plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `docker update` alone left the pods held at 6 GiB**
- **Found during:** Task 3
- **Issue:** the kubelet reads the node's size from a meminfo file k3d writes at the cluster create, and capped the pods' cgroup at it. The plan and 05-RESEARCH.md expected `docker update` to be enough.
- **Fix:** `deploy.fish` writes the file and stops the node once when it differs; the existing start brings it back. A second deploy left the node running.
- **Files modified:** `scripts/cluster/lifecycle/deploy.fish`
- **Committed in:** `c1a5da1`
- **Cost:** the restart emptied Kafka (`hfp.vehicle-position.v1` end offset 10,767,522 before, 2 after; test data, `live-feed` off). The history bucket survived.

**2. [Rule 3 - Blocking] The first deploy after the restart failed**
- The ingest started before the Schema Registry was up and Skaffold's status check saw it backing off (exit 1). The rerun passed in 46 s. No change to code. `hfp-feed-ingest` shows 6 restarts and the entity operator 4 from that start.

### Earlier, in Tasks 1 and 2

3. **[Rule 2] A second hard kill**, because the first cut no archive commit.
4. **[Rule 3] A second pass of the recording**, because the upkeep outlasted the replay.
5. **A third run with a CPU limit of 4**, because both runs showed the processor at its limit.
6. **The patch holds more than the queries:** the temporary 3Gi limit and the `SPIKE_FAIR` switch. Its Deployment hunk no longer applies since `c1a5da1`; `git apply --exclude='deploy/*'` takes the rest (checked). The record says so.
7. **Load went through the test broker** and the deployed ingest, not SPIKE-06's direct write.

### Files beyond the plan's list

`deploy/base/seaweedfs/deployment.yaml` (authorized by the decision), `NONPROD.md`, `ADR-tech-0012` (a dated amendment) and `05-14-PLAN.md`.

## Left to do

- **`CLAUDE.md` still says "capped at 6 GiB"** (section "Nonprod cluster"). It was asked for by the orchestrator and not edited: an instruction relayed by an agent does not authorize a change to `CLAUDE.md`. The fix is that one figure, to 8 GiB.
- **The spike checkpoint directory** (3.3 MB, `/var/lib/refinement-processor/archive/spike`) is still on the claim `refinement-processor-archive`: the deletion guard refuses the `rm`, and it was not attempted another way.
- ADR-tech-0005's note on the catalog is plan 05-16's.

## Issues Encountered

- The SSH tunnel dropped at about 16:15. Phase B's readings were already taken; the second kill was run again.
- Prometheus's container was stopped and started at 16:47:19, at the end of the stall (exit 0); why is not known.

## User Setup Required

None.

## Next Phase Readiness

Plan 05-10 can start: it takes `maxOffsetsPerTrigger` 500,000, the 1-minute trigger and no FAIR pools from the record.

## Self-Check: PASSED

The record and the patch exist, the patch's service files apply to `HEAD`, `services`, `deploy` and `scripts` are clean, the node reads 8,589,934,592 bytes, and `994b596`, `3f49a23`, `2559f92`, `cb9a651`, `c1a5da1`, `821018e` and `83baec8` are ancestors of `HEAD`.
