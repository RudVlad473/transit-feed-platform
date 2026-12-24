---
phase: quick-261223-s8x
plan: 01
subsystem: observability
tags: [prometheus, node-exporter, oom]
requires:
  - phase: quick-261223-s8u
    provides: the earlier edits of prometheus.yml and of PERFORMANCE.md's table
provides:
  - node_vmstat_oom_kill in both clusters' Prometheus (nonprod now, prod after the next release)
  - three documented queries for how many, when and which container
affects: [prod release]
key-files:
  modified:
    - deploy/base/node-exporter/deployment.yaml
    - deploy/base/prometheus/prometheus.yml
    - docs/engineering-practices/PERFORMANCE.md
    - docs/engineering-practices/TIME_SYNC.md
    - .planning/todos/completed/2026-12-23-make-oom-kills-visible-in-prometheus.md
key-decisions:
  - "The kernel's counter counts 'Killed process' lines, not distinct processes: a whole-container kill counts the first chosen process twice, and the documents say so"
commits: 3
plan_head_before: e865d7907890a3dd40e4a023c0a8f1e66bda8406
plan_head_after: 41d3e1b6
completed: 2026-12-24
status: complete
---

# Quick 261223-s8x: OOM kills in Prometheus Summary

Prometheus on nonprod now keeps `node_vmstat_oom_kill`, one real kill raised it from 7 to 11, and PERFORMANCE.md gives
the queries for how many, when and which container.

## Commits

- `8f1dd662` feat: vmstat collector, the name in the keep list, why cAdvisor's counter is not kept
- `973c8792` docs: PERFORMANCE.md, TIME_SYNC.md, the todo closed
- `41d3e1b6` docs: the comment review's three rewrites in the two manifests (comments only)

Nothing was pushed, prod was not changed, `live-feed` stayed off.

## One thing that differs from the plan

The plan expected a rise of 3 ("Killed process" lines, one per process). The rise was 4, and the kernel's log has 4
lines, naming 3 processes: `tail` is listed twice.

The plan's stop condition compares the rise with the number of `Killed process` lines, and 4 equals 4, so I went on.
Its done line "the rise equals the number of processes the kernel's log names" does not hold as written (4 against 3).

- Kernel source, `mm/oom_kill.c` at v6.12.122 (the server's kernel): `oom_kill_process` kills the chosen victim, and
  with `memory.oom.group` set it then kills every task of the group, the victim included. Each call adds 1.
- All four kill events since the server booted on 12-18 show one line more than distinct processes. The earlier three
  held 7 lines, which is the counter's value before the test.
- So a container of one process (prod's SeaweedFS) counts 2 per kill. The table row and the scrape config say this.

## The test kill

Time: **2026-12-24T15:49:32Z** (Unix 1798127372). Prod's Prometheus will count from a value that includes this kill.

Counter: 7 at 15:48:15Z, 11 at 15:51:05Z, still 11 at 16:02Z.

Pod's last state: `reason=OOMKilled finishedAt=2026-12-24T15:49:32Z restarts=1`. The pod was deleted and is gone.

Kernel log (`journalctl -k --utc`, cut at the end):

```text
Dec 24 15:49:32 kernel: tail invoked oom-killer: gfp_mask=0xcc0(GFP_KERNEL), order=0, oom_score_adj=999
Dec 24 15:49:32 kernel: oom-kill:constraint=CONSTRAINT_MEMCG,...,task_memcg=/system.slice/docker-4e6e...scope/kubepods/burstable/pod6b225d71-...
Dec 24 15:49:32 kernel: Memory cgroup out of memory: Killed process 3600645 (tail) total-vm:33408kB, anon-rss:32100kB
Dec 24 15:49:32 kernel: Memory cgroup out of memory: Killed process 3590143 (sh) total-vm:1352kB, anon-rss:40kB
Dec 24 15:49:32 kernel: Memory cgroup out of memory: Killed process 3590161 (sleep) total-vm:1344kB, anon-rss:28kB
Dec 24 15:49:32 kernel: Memory cgroup out of memory: Killed process 3600645 (tail) total-vm:33408kB, anon-rss:32100kB
```

cAdvisor's `container_oom_events_total`, read from the kubelet every 5 s from the pod's creation to 60 s after the
restart: 57 to 59 series, **0 above 0** in every reading, the `oom-check` container's series among them. That it stays 0
because of the k3d cgroup path is the planner's source reading; the measurement here is the zero and the path.

## The queries, as documented

Run on nonprod with `mise run nonprod:metric`.

| Query | Output |
| --- | --- |
| `increase(node_vmstat_oom_kill[1d])` | 4.15 at 15:55Z, 4.06 at 15:56Z |
| `max_over_time(timestamp(node_vmstat_oom_kill > min_over_time(node_vmstat_oom_kill[2m]))[7d:1m])` | 1798127460 (15:51:00Z, 88 s after the kill) |
| the containers query with `T` = 1798127460 | the four rows below, the same at 15:55Z and 16:02Z |

| Container listed | Highest sampled bytes | Why it is listed |
| --- | --- | --- |
| `oom-check` (killed instance) | 5,914,624 | the kill |
| `oom-check` (restarted instance) | 5,881,856 | the pod was deleted afterwards |
| `node-exporter`, old pod | 13,983,744 | replaced by the deploy |
| `prometheus`, old instance | 72,785,920 | replaced by the deploy |

Also run: the containers query with `T` = now listed the running containers, and the time query narrowed to `[2m:1m]`,
with no kill in that window, returned no series.

## Memory cost

| Container | Limit | After, highest in 10 min | Before (plan's context, 7 days) |
| --- | --- | --- | --- |
| `node-exporter` | 32 MiB | 19,890,176 B, 59% | 51% on nonprod, 63% in prod |
| `prometheus` | 512 MiB | 74,932,224 B, 14% | not in the plan; its 7-day high on nonprod was 164,925,440 B |

Prometheus was 15 minutes old at the last reading, so its figure is not comparable with a 7-day high. The job
`node-exporter` keeps 4 samples a scrape; `prometheus_tsdb_head_series` read 1543, which includes replaced pods' series.
No request or limit changed.

## Deviations from Plan

**1. [Rule 1 - Bug in the planned wording] The count is one higher than the processes.** See above. The documents and
comments say what was measured, not "once for each process".

**2. [Rule 1] "Nothing listed" means more than the plan said.** The `cadvisor` job keeps `hsl-platform` only, so a kill
in `hsl-front` or `kube-system` lists nothing too. PERFORMANCE.md says so.

**3. Added to PERFORMANCE.md:** the listed memory is a 15 s sample. The test kill's container read 5.9 MB against a
32 MiB limit, so a fast fill does not show in this column.

## Checks

- Task 1: the collector argument 1 match; `promtool check config` passes and the regex 1 match;
  `increase(node_vmstat_oom_kill[1h]) > 2` returned 4.28; 3 `node_timex_*` series; `oom-check` gone.
- Task 2: `node_vmstat_oom_kill` 2 lines in PERFORMANCE.md; `collector alone` 0 in TIME_SYNC.md; todo moved;
  `build/261223-s8x` removed.
- `mise run gate:fast` passed before and at each commit. `gate.fish --full` was not run (already red on
  CVE-2026-118028). No test and no browser spec, as the plan says.
- Nonprod runs the manifests of the first deploy. The later edits are comments only and were not redeployed.

## Reviews

I wrote the diff and reviewed it myself; no independent reader saw it.

- `rushmore` review of `e865d790..973c8792`: 0 findings across EP-01 to EP-17, X-01 to X-08 and the stated architecture.
  Most test rules had no touched file in scope. `code-inventory` has no name rules for YAML, so that was read by hand.
- `review-comments`, same range: 3 comments, all `rewrite` (two named a count, one reading had no version or date).
  All applied in `41d3e1b6`, and the rewritten three graded `keep`.

## Open choice for you

A series that names the killed container directly would need kube-state-metrics (its last terminated reason per
container): a new workload with memory of its own while prod is short of it, and a new image to approve. It was not
taken, because the containers query answers from series already kept.

## Known Stubs

None.

## For the coordinator

- STATE.md, Pending Todos (line 639): the line "[observability] Make OOM kills visible in Prometheus" can go.
- Decision to record: `node_vmstat_oom_kill` counts "Killed process" lines, one more than the processes of a killed
  container.
- While I ran, `.planning/STATE.md` became modified and
  `.planning/todos/pending/2026-12-24-trial-ansible-for-the-servers-setup-scripts.md` appeared. Neither is mine; both are
  left as they were, with `BATCH.json`.

## Self-Check: PASSED

The three commits are ancestors of HEAD and the six files named above exist.
