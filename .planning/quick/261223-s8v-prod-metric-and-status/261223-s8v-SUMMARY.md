---
phase: quick-261223-s8v
plan: 01
subsystem: cluster
tags: [prod, prometheus, flux, mise, fish]
requires: []
provides:
  - "mise run prod:status and mise run prod:metric '<query>' [time], both read-only"
  - "inspect/readings.fish shared by both clusters, the kubeconfig context as first argument"
affects: [scripts/cluster, mise.toml, docs/engineering-practices]
key-files:
  created: []
  modified:
    - scripts/cluster/prod.fish
    - scripts/cluster/cluster.fish
    - scripts/cluster/inspect/readings.fish
    - mise.toml
    - docs/engineering-practices/PROD.md
    - docs/engineering-practices/CONSTITUTION.md
    - .planning/todos/completed/2026-12-23-add-read-only-prod-metric-and-status-tasks.md
key-decisions:
  - "prod.fish sources the files that change prod for bootstrap only"
  - "The PROD.md example uses a time relative to today, so it stays inside Prometheus's 7 days"
duration: 12min
completed: 2026-12-24
status: complete
actuals:
  tokens: 4826
  tasks: 2
  commits: 3
commits: 3
plan_head_before: bc23d395c483bc77d387bbd1633151bf21970a9d
plan_head_after: a02d5038694160e08af7d5f1d72500255717b023
---

# Quick 261223-s8v: prod:status and prod:metric Summary

`mise run prod:metric` asks prod's Prometheus one instant query, now or at a past moment, and `mise run prod:status` prints the release Flux pulled, the six stages and every pod. Both only read and take no lock.

## Commits

| Commit | What |
| --- | --- |
| `b65cbff5` | Task 1: `prod:metric`, the readings take their context |
| `420f8b96` | Task 2: `prod:status`, PROD.md, CONSTITUTION.md, the todo closed |
| `a02d5038` | Review fixes to three comments |

`gate:fast` passed after each task and in each pre-commit hook. `gate:full` and the browser specs were not run, as the plan says. Nothing was pushed. Only `get` was run against prod.

## What the checks printed

Task 1:

- `prod:metric 'count(up)'`: `{} 6`
- `vector(time())` at `2026-12-21T08:00:00Z` and at `2026-12-21T10:00:00+02:00`: `{} 1797840000` both
- `vector(time())` at `1797840000.5`: `{} 1797840000.5`
- `yesterday`, `2026-12-21`, an empty time, no argument, three arguments: the usage line, exit 2
- A query that matches nothing: `no series for the query: no_such_series_s8v`, exit 1
- The same at a time: `no series at 2026-12-21T10:00:00+02:00 for the query: no_such_series_s8v`, exit 1
- `count(up`: `Error from server (BadRequest): the server rejected our request for an unknown reason`, exit 1
- `nonprod:metric 'count(up)'` gave `{} 6`, `nonprod:status` listed nonprod's pods, `nonprod:stream 5` printed events, all exit 0
- `bootstrap` against a held lock: `refused: the cluster lock is held (a deploy or a test run)`
- A reading called without a context fails (exit 1) and does not read the current one

Task 2:

- `prod:status` exit 0, with the release, `services` and `prometheus-0`; `nonprod:status` has no `flux-system` line
- `status extra`: usage, exit 2
- Hand-written reads left in PROD.md: 0. CONSTITUTION.md lines naming the tasks: 1
- With a temporary `kubectl` stub failing one read at a time, the other reading still printed and the exit status was 1 (not in the plan; the stub was removed)

## The PROD.md command block, run as written

The block was cut out of PROD.md and run with `bash -e`, exit 0.

`mise run prod:status`:

```text
ocirepository .../release    True   stored artifact for digest '0.32.0@sha256:28baaeff...'
kustomization front          True   Applied revision: 0.32.0@sha256:28baaeff...
kustomization jobs           True   Applied revision: 0.32.0@sha256:28baaeff...
kustomization operators      True   Applied revision: 0.32.0@sha256:28baaeff...
kustomization platform       True   Applied revision: 0.32.0@sha256:28baaeff...
kustomization release        True   Applied revision: 0.32.0@sha256:28baaeff...
kustomization services       Unknown  Reconciliation in progress
(then 26 pods: flux-system 2, hsl-front 1, hsl-platform 21, kube-system 2; 6 of the refinement-processor's 7 are Failed)
```

The table is shortened here. A second read at 13:58:55Z had `services` back to `True` on the same revision.

The example, run on 2026-12-24 (the time came out as `2026-12-23T06:00:00Z`):

```text
{pod="refinement-processor-584b759d99-trc4w"} 1753722880
```

## Deviations from Plan

**1. [Rule 1] Three comments corrected after the comment review** (`a02d5038`). The `readings.fish` header listed subcommands and callers, so it now states what the file holds. Two claims about tool behaviour are now dated, after I tried both: an empty `--context` picked the current context, and an empty `time=` returned the current time.

## Reviews

Both are self-reviews: the executor wrote the code and had no tool for a separate reader.

- `review-comments`: its scan graded **0 units**, because it has no parser for fish or TOML. I graded the diff's comments by hand against the rubric; the findings are the deviation above.
- `rushmore` Mode: Review, against the preset, the project's `X-` rules and CONSTITUTION Section 1. `code-inventory` has no name rules for fish, so names were read by hand. No test file changed. Two minor findings, left as they are because the plan asks for both shapes (neither rule carries a severity; I read them as warnings):
  - `EP-10`: `timeout 30` is now written three times in `readings.fish`.
  - Constitution "Conventions", one function per subcommand: prod's `status` calls two readings and joins their exit status in the entry point, as `close` does in `cluster.fish`.

## Open choice

The time argument is prod's only. `nonprod:metric` still takes the query alone, as the todo asked; adding it there would be a few lines in `cluster.fish`.

## For the coordinator

- STATE.md, Pending Todos: the line `[2026-12-23] [cluster] Add read-only prod:metric and prod:status tasks` (line 638) can go. The todo is now in `completed/`.
- **Prod's processor keeps being evicted.** At 2026-12-24T13:58Z six `refinement-processor` pods were `Failed`, each `Evicted` with `Usage of EmptyDir volume "checkpoint" exceeds the limit "512Mi"`, created between 2026-12-21T15:37Z and 2026-12-23T23:03Z; the seventh, created 2026-12-24T07:25Z, is Running with 1 restart. Phase 06's `deferred-items.md` recorded two on 2026-12-22 with no cause looked for. It is not caused by this item, nothing alerts on it (C-045), and it deserves a todo of its own.

## Known Stubs

None.

## Self-Check: PASSED

- The seven modified files exist, and the todo is gone from `pending/`.
- `b65cbff5`, `420f8b96` and `a02d5038` are the three commits since `bc23d395`.
- The tree holds only the coordinator's `BATCH.json`; the SSH tunnel is closed, as it was at the start.
