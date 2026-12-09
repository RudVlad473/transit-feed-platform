---
phase: 04-live-map-hardening
plan: 29
subsystem: tooling
tags: [cluster, fish, mise, kubectl, prometheus, readings]
status: complete
# Measured from the ledger at the plan's start (b4b99c3): two work commits; the docs commit holding the state files follows plan_head_after.
commits: 2
plan_head_before: b4b99c3f9d2953b3278ffd19c61da11bea0f56c7
plan_head_after: aef2cba3f59df01c9bedde3198d3bfb00c18c57f
actuals:
  tokens: 7000   # chars/4 over the realized diff (24,459 chars of git diff b4b99c3..aef2cba) plus this SUMMARY
  tasks: 2
  commits: 2
requires:
  - phase: 04-live-map-hardening (plan 24)
    provides: "the task naming scheme (nonprod:*) and nonprod:deploy"
  - phase: 04-live-map-hardening (plan 36)
    provides: "recorded answers Q1 1 (verbs deploy, run, open, close keep their names) and Q10 1"
provides:
  - "cluster.fish status, metric <query> and stream <seconds>, in scripts/cluster/inspect/readings.fish"
  - "mise tasks nonprod:status, nonprod:metric and nonprod:stream"
  - "PERFORMANCE.md and the Constitution name the commands in place of the hand-written function and curl chain"
affects: [04-35]
key-files:
  created:
    - scripts/cluster/inspect/readings.fish
  modified:
    - scripts/cluster/cluster.fish
    - mise.toml
    - docs/engineering-practices/PERFORMANCE.md
    - docs/engineering-practices/CONSTITUTION.md
  deleted: []
key-decisions:
  - "A pod is compared with the previous status by UID, not by name: a replaced Deployment pod has a new name, so it is reported as `new`, and the old one as `gone`; `replaced` is reported only when a name carries a new UID (a StatefulSet pod)"
  - "The three readings share one sourced file and one dispatch branch in cluster.fish, after the tunnel, with the tunnel's message on stderr so stdout is the reading"
---

# Phase 4 Plan 29: cluster.fish status, metric and stream Summary

Three read-only subcommands of `cluster.fish`, one sourced file (`scripts/cluster/inspect/readings.fish`) and three mise tasks replace the `kubectl` and `curl` chains the sessions rebuilt by hand. None takes the cluster lock or runs a kubectl verb that writes.

## Task 1: `nonprod:status` (tracer)

Commit `c679b11`. `status` lists every pod of every namespace (`kubectl get pods -A`, a jsonpath) with readiness, restarts, state and UID, keeps what it saw in `<git-common-dir>/hsl-cluster/status-readings.tsv` (next to the lock), and after the list names each pod that is `new`, `gone`, `replaced` (same name, new UID) or `restarted` since the previous `status`, or says none changed, or that there is no previous reading.

The deliberate replacement the plan asks for: `fish scripts/cluster/cluster.fish run -- kubectl --context hsl-nonprod -n hsl-platform rollout restart deploy/console-server` on nonprod (a manual test step, not part of the command), then `run -- kubectl ... rollout status deploy/console-server --timeout=240s`, which printed `deployment "console-server" successfully rolled out`. The two readings below are from the final code (the console-server rows; the other ten pods were unchanged and listed identically):

```text
[nonprod:status] first reading (after one earlier status with nothing changed)
hsl-platform/console-server-7ccb895778-qfj99   1/1   0   Running   d5954ab8-aec5-4b4f-807f-1844f2d623f2
since the previous status: no pod was replaced and no restart count grew

[nonprod:status] after the restart and the rollout
hsl-platform/console-server-7ccb895778-qfj99   1/1   0   Terminating   d5954ab8-aec5-4b4f-807f-1844f2d623f2
hsl-platform/console-server-dcbf6d7f6-92jl7    1/1   0   Running       9a18d186-4347-42cd-998c-db5238c44494
since the previous status:
  new: hsl-platform/console-server-dcbf6d7f6-92jl7 (9a18d186-4347-42cd-998c-db5238c44494)
```

The second reading names the replacement console-server pod. The `gone:` line was seen on the reading after (`gone: hsl-platform/console-server-7ccb895778-qfj99 (d5954ab8-...)`), and on the earlier run of the earlier code (`gone: ...-74s9m`). A reading taken immediately after `rollout restart`, before the new pod existed, reported no change (a race of the test, not of the command).

The tracer gate: `<verify>` (`fish -n` on both files and `mise run nonprod:status`, exit 0, twelve pods listed) was run again before Task 2; it passed.

## Task 2: `nonprod:metric`, `nonprod:stream` and the docs

Commit `aef2cba`.

`mise run nonprod:metric 'up'` (exit 0):

```text
{__name__="up",instance="refinement-processor-metrics:8080",job="refinement-processor"} 1
{__name__="up",instance="console-server-metrics:8081",job="console-server"} 1
{__name__="up",instance="hfp-feed-ingest-metrics:8080",job="hfp-feed-ingest"} 1
{__name__="up",instance="localhost:9090",job="prometheus"} 1
{__name__="up",instance="k3d-hsl-server-0",job="cadvisor"} 1
```

`mise run nonprod:stream 15` (exit 0; nonprod is in test mode, so only the backlog frame and heartbeats arrive):

```text
event:vehicle-backlog
data: {"vehicles":[{"operator_id":"9000","vehicle_number":"00000","mode":"bus","ingest_time_ms":1796843498768,"points":[[...]]}],"halts":[]}

:heartbeat

:heartbeat

events received in 15 s: 1
```

Query with spaces: mise passes `mise run nonprod:metric 'sum by (job) (up) + 0'` to the script as one quoted argument (the task echoes `... metric 'sum by (job) (up) + 0'`), and the script printed `{job="..."} 1` for five jobs. Usage and failure paths, each run for real: `metric` with no or two arguments exit 2; `stream` with none, `abc`, `0` or two arguments exit 2; `status extra` exits 2; an unknown subcommand exits 2 with the new usage line; `metric nosuchmetric_xyz` prints `no series for the query` and exits 1; `metric 'sum('` (Prometheus answers 400) prints kubectl's error and exits 1; a stream URL nothing answers on prints `events received in 2 s: 0` and exits 1 (run by sourcing the files with the URL overridden).

No lock: a `cluster.fish run -- sleep 60` held the lock in the background; meanwhile `deploy` was refused (`refused: the cluster lock is held`) and `status`, `metric 'staleness_seconds'` (17.987) and `stream 5` all ran and exited 0.

`PERFORMANCE.md` "Reading the live readings": the `q` function is replaced by `cluster.fish metric '<query>'` and a paragraph on `status` and `stream`; the table of readings and what each means is untouched. The Constitution: Section 6's subcommand list, a sentence group in "Using the cluster" (what each reading does, that they take no lock, their mise tasks), and the two Section 2 pointers that carried the hand-written chains (`curl -N` on the stream, the service-proxy query). `rushmore update` was run (its Step 2: touch only the affected Sections): Section 6 and the Section 2 pointers were the affected text, Section 1 and the "How to Maintain" trigger list already cover a change to the commands of `cluster.fish`, so nothing else changed.

Verification of the plan's `<automated>` chain: `mise run nonprod:metric 'up' && mise run nonprod:stream 15 && fish scripts/checks/gate.fish --fast` finished with `gate: fast passed`. Acceptance greps: `tasks."nonprod:status"` 1, `tasks."nonprod:metric"` 1, `tasks."nonprod:stream"` 1, `cluster.fish metric` in PERFORMANCE.md 1.

## Deviations from Plan

**1. [Rule 1 - Bug] `status` showed a deleted pod as ready.** Found during Task 1's proof: after the rollout the old console-server pod was still listed as `1/1` while terminating. Fix: a STATE column (Terminating, else the pod's phase) from `metadata.deletionTimestamp` and `status.phase`. The plan named readiness, restarts and UID; the column is an addition. Commit `c679b11`.

**2. [Rule 2 - Missing] The Constitution's Section 2 carried two of the hand-written chains.** The plan named Section 6 only; Section 2's "How an agent verifies a change" points at `curl -N` on the stream and at the service-proxy query. Both now name the commands, so no doc carries the chains (the plan's success criterion). Commit `aef2cba`.

**3. Stream output truncation (not in the plan).** A data line longer than 300 characters is cut and marked `... [N characters]`, so the backlog frame of a busy day does not fill the terminal; the count of events still counts every event. Stated in the function's header.

**4. `status` covers every namespace (`-A`), including `kube-system`,** not only `hsl-platform`; the plan said "the cluster's namespaces". Two kube-system pods are listed.

## Not verified

- "Works while a deploy runs" was tested with a `cluster.fish run` holding the same lock, not with a deploy in flight. The two take the lock the same way (`run_holding_cluster_lock`).
- "Works while the cluster is unhealthy" was not tested: the cluster stayed healthy. No reading calls the health wait, by reading the dispatch.
- Not tried: a pod deleted and recreated under the same name (the `replaced:` line), a pod with no container status yet, a kubectl that cannot reach the server (only `timeout 30` and the message exist), a tunnel that is down (`tunnel_open` is reused unchanged).
- The Terminating state was seen once; the `Pending` and `Failed` phases were not.

## Known Stubs

None.

## Threat Flags

None. The register's T-04-43 (a reading that changes the cluster) holds by construction and by run: `get`, `get --raw` and an HTTP GET only, no lock, and the one restart was a manual test step outside the command. T-04-44 (accepted): the readings printed pod names, UIDs and metric values.

## Findings left open

None for the user. WARNING findings of the phase's `/rushmore review` and `/review-tests` do not apply to this plan yet (no tests were added, per the plan).

## Self-Check: PASSED

- FOUND: `scripts/cluster/inspect/readings.fish`, `scripts/cluster/cluster.fish`, `mise.toml`, `docs/engineering-practices/PERFORMANCE.md`, `docs/engineering-practices/CONSTITUTION.md`
- FOUND commits: `c679b11`, `aef2cba` (both ancestors of HEAD)
