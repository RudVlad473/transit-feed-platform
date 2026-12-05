# Idle Cluster By Default Implementation Plan

> Paths below are as of 2026-12-03. `scripts/cluster/` was grouped on 2026-12-05: see `docs/engineering-practices/CONSTITUTION.md`, Section 6.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the k3d cluster `hsl` paused unless somebody is using it.

**Architecture:** "Closed" is `docker pause` on both node containers. One fish file owns the state and the two locks; thin scripts call it. Users of the cluster hold a shared `flock`; pausing needs it exclusively and no hold marker.

**Tech Stack:** fish 4.2.1, `docker pause`/`unpause`, `flock` (util-linux), curl.

**Spec:** `docs/superpowers/specs/2026-12-03-idle-cluster-by-default-design.md`

## Global Constraints

- Containers: `k3d-hsl-server-0`, `k3d-hsl-serverlb`.
- Scripts are fish, in `scripts/cluster/`, run from the repository root. No `set -e`: check every status.
- Files under `build/` (gitignored): `cluster-users.lock`, `cluster-transition.lock`, `cluster-hold`.
- Healthy: `http://127.0.0.1:18473` answers **and** the end offset of `hfp.vehicle-position.v1` advances. Limit 300 s.
- Verification runs against the real cluster. No fakes and no test files.
- The new scripts need no `mise`: reach Kubernetes with `docker exec k3d-hsl-server-0 kubectl ...`.
- Do not stage `.planning/todos/pending/2026-12-02-hold-the-ingest-layering-rule-with-an-import-linter-contract.md`.

## Review Focus

- Wrapper interrupted (Ctrl-C) or terminated (SIGTERM, as from an agent's tool timeout): the cluster ends paused. Task 2.
- Command with spaces, quotes or its own flags: passed through unchanged. Task 2.
- A long-lived child left behind by the command: it does not keep the users lock (`flock -o`). Task 2.
- A wrapper finishing while `up_cluster.fish` is deploying: no pause mid-deploy. Task 3.
- Docker not answering, or only one container paused: a clear error or a repair, never a false "already closed". Task 1.

---

### Task 1: Cluster state, open and close

**Files:**
- Create: `scripts/cluster/cluster_state.fish` (sourced, not run)
- Create: `scripts/cluster/open_cluster.fish`, `scripts/cluster/close_cluster.fish`

**Interfaces:**
- Produces, all in `cluster_state.fish`:
  - `cluster_state`: prints `open`, `paused`, `mixed`, `stopped` or `absent`; status 1 with a message if Docker does not answer.
  - `open_nodes`: under the transition lock, unpauses whichever containers are paused. For `stopped`/`absent`, status 1 and "run fish scripts/cluster/up_cluster.fish".
  - `wait_healthy`: status 0 when healthy; after 300 s prints pods and warning events, status 1.
  - `close_if_unused`: under the transition lock, if no `build/cluster-hold` and `flock -n -x build/cluster-users.lock` succeeds, pauses the running containers while holding it. Says which of "paused", "held" or "in use" happened; status 0 for all three.
- End offset: `docker exec k3d-hsl-server-0 kubectl -n hsl-platform exec hsl-dual-0 -c kafka -- bin/kafka-get-offsets.sh --bootstrap-server localhost:9092 --topic hfp.vehicle-position.v1`, last `:`-separated field. Two successive readings must increase.
- Lock order: users lock first, then transition lock. The closer only ever tries the users lock without blocking.

- [ ] **Step 1:** Write the three files. `open_cluster.fish`: create `build/cluster-hold`, `open_nodes`, `wait_healthy`. `close_cluster.fish`: remove the hold with `trash-put` if present, else nothing, then `close_if_unused`. (`command rm` is acceptable inside the script for its own marker.)
- [ ] **Step 2:** Run `fish scripts/cluster/close_cluster.fish`, then `docker inspect -f '{{.State.Status}}' k3d-hsl-server-0 k3d-hsl-serverlb`. Expected: `paused` twice. Run close again: status 0.
- [ ] **Step 3:** Run `fish scripts/cluster/open_cluster.fish`. Expected: status 0 after healthy, both `running`, `build/cluster-hold` exists.
- [ ] **Step 4:** `docker pause k3d-hsl-server-0` only, then open. Expected: repaired to both `running`.
- [ ] **Step 5:** Close, and commit the three files: `feat(cluster): open and close the local cluster by pausing it`.

### Task 2: The wrapper

**Files:**
- Create: `scripts/cluster/with_cluster.fish`

**Interfaces:**
- Consumes: Task 1's four functions.
- Produces: `fish scripts/cluster/with_cluster.fish -- <command> [args...]`. Exit status is the command's; 2 for bad usage; 1 if the cluster cannot be opened or is unhealthy (command not run).
- Shape: take the users lock shared with `flock -s -o`, re-running the script inside it to open, check health and run the command; after the lock is released, call `close_if_unused`, on failure and on INT/TERM as well.

- [ ] **Step 1:** Write the script.
- [ ] **Step 2:** From paused: `fish scripts/cluster/with_cluster.fish -- curl -fsS -o /dev/null http://127.0.0.1:18473`. Expected: status 0, then both `paused`.
- [ ] **Step 3:** `... -- fish -c 'exit 7'`. Expected: status 7, paused. `... -- printf '[%s]\n' 'a b' --x`. Expected: `[a b]`, `[--x]`.
- [ ] **Step 4:** Start `... -- sleep 90` in the background, run `... -- true`. Expected: "in use", still `running`; paused after the sleep ends.
- [ ] **Step 5:** With `open_cluster.fish` held, run `... -- true`. Expected: "held", `running`. Close: paused.
- [ ] **Step 6:** `timeout -s TERM 60 fish scripts/cluster/with_cluster.fish -- sleep 300`, then the same with `-s INT`. Expected each: paused afterwards, no `sleep 300` left.
- [ ] **Step 7:** `... -- fish -c 'sleep 120 >/dev/null 2>&1 &'`. Expected: paused although the sleep is still alive.
- [ ] **Step 8:** Commit: `feat(cluster): run a command against an opened cluster and close it after`.

### Task 3: Existing scripts, Zed tasks and docs

**Files:**
- Modify: `scripts/cluster/up_cluster.fish` (stage 3, and the start of the run), `scripts/cluster/down_cluster.fish`, `.zed/tasks.json`, `CLAUDE.md`, `README.md`, `docs/engineering-practices/CONSTITUTION.md` (cluster section near line 260), the spec's Status line

**Interfaces:**
- Consumes: Task 1's `cluster_state`, `open_nodes`; Task 2's command line.

- [ ] **Step 1:** `up_cluster.fish`: hold the users lock shared for the whole run, and call `open_nodes` before the running check when the state is `paused` or `mixed`. It never pauses.
- [ ] **Step 2:** `down_cluster.fish`: unpause before the "already stopped" test, and remove `build/cluster-hold`.
- [ ] **Step 3:** Add Zed tasks "Open stack" and "Close stack"; keep the other two.
- [ ] **Step 4:** `CLAUDE.md`, new section:

```markdown
## Local cluster

The cluster `hsl` is normally paused. Run anything that needs it as `fish scripts/cluster/with_cluster.fish -- <command>`, deploys included; a hanging `kubectl` or console request probably means it is paused. For UAT, `open_cluster.fish` holds it open until `close_cluster.fish`.
```

- [ ] **Step 5:** README gets the three commands. CONSTITUTION gets one paragraph: open/closed states, who may pause, that nothing is ingested while closed. Script headers state what was tested and that long pauses, Windows sleep and reboot were not. Spec status becomes "approved 2026-12-03".
- [ ] **Step 6:** Pause, run `... -- fish scripts/cluster/up_cluster.fish`. Expected: "up in N s", then paused. During a second run, run `... -- true` alongside: "in use".
- [ ] **Step 7:** Pause, run `down_cluster.fish`. Expected: "cluster hsl stopped". Run `... -- true`: status 1 and the `up_cluster.fish` hint. Run `up_cluster.fish`, then `close_cluster.fish`. This restart empties nothing on purpose but takes several minutes.
- [ ] **Step 8:** `fish scripts/checks/gate.fish`. Expected: status 0. Commit: `feat(cluster): teach the cluster scripts, tasks and docs about the paused state`.
