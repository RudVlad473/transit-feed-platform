# Idle cluster by default: design

> Paths below are as of 2026-12-03. `scripts/cluster/` was grouped on 2026-12-05: see `docs/engineering-practices/CONSTITUTION.md`, Section 6.

Status: approved 2026-12-03.

## Intent

The local k3d cluster `hsl` stays up with its state, but uses no CPU unless somebody needs it
(UAT, tests, a deploy, a measurement), so that it does not compete with the editor. Agents must be
able to use it without remembering to close it.

## Goals, non-goals, anti-goals

- Goal: closed (both containers paused) is the normal state.
- Goal: one command opens it, runs work against a healthy platform and closes it again.
- Non-goal: freeing memory. A paused node keeps its 2.9 GiB.
- Non-goal: fixing the Zed stutter by itself. Its cause is not confirmed.
- Non-goal: data continuity. Nothing is ingested while closed.
- Anti-goal: an agent testing against a half-awake cluster, or one agent pausing it under another.

## Evidence

One run on 2026-12-03, paused 5 minutes: node CPU 0% (75% before), memory unchanged, console
answered at once, API within 1 s, no pod restart, about 1,380 messages/s afterwards. Not tested:
pauses of hours, Windows sleep, a reboot.

## Approaches

1. Wrapper plus manual open and close, with a shared lock. **Picked**: closing does not depend on
   an agent remembering, and it holds with several users.
2. Open and close scripts plus a written rule. Less code; a failed or forgetful agent leaves the
   cluster running.
3. Approach 1 plus auto-close after idle time. Also covers reboots and forgotten sessions; needs a
   background timer and a definition of idle.

## Behaviour

All scripts are fish, under `scripts/cluster/`, run from the repository root.

| Command | Does |
|---|---|
| `with_cluster.fish -- <command>` | opens, waits until healthy, runs the command, closes; exits with the command's status |
| `open_cluster.fish` | sets a hold, opens, waits until healthy; stays open |
| `close_cluster.fish` | removes the hold, closes unless a wrapper is running |

- The cluster is closed when the last user leaves: no wrapper running and no hold. A wrapper pauses
  even if it found the cluster open, so a state left over from a reboot or a manual `docker unpause`
  is corrected by the next use.
- Users are tracked with `flock` on a file under `<git-common-dir>/hsl-cluster/`, which every
  worktree shares (a per-checkout `build/` would split the locks): a wrapper holds a shared lock
  while its command runs. Opening and pausing are serialised by a second lock. The hold is a marker
  file in the same directory.
- Healthy means the console answers on `127.0.0.1:18473` **and** the end offset of
  `hfp.vehicle-position.v1` advances. Pod status alone is not enough: right after unpause it is the
  status from before the pause. If it is not healthy within a time limit, the wrapper prints the
  pods and warning events, does not run the command, and exits non-zero.
- A cluster that is stopped or absent is not started by the wrapper: it says to run `up_cluster.fish`.
- `up_cluster.fish` unpauses a paused cluster and never pauses. An agent deploys with
  `with_cluster.fish -- fish scripts/cluster/up_cluster.fish`.
- `down_cluster.fish` unpauses before stopping and removes the hold.
- Zed tasks: add "Open stack" and "Close stack"; keep "Start stack" and "Stop stack".

## Documentation

- `CLAUDE.md`: the cluster is normally paused; reach it through `with_cluster.fish`; a hanging
  `kubectl` probably means it is paused. UAT uses open and close.
- `docs/engineering-practices/CONSTITUTION.md`: a short entry on the open and closed states.
- `README.md`: the commands.
- Script headers: details, and what was and was not tested.

## Verification

Run for real against the cluster, with no fakes: a wrapper on a paused cluster; a failing command
(closes, keeps the exit status); two overlapping wrappers (the first to finish does not pause); a
hold with a wrapper; `up_cluster.fish` and `down_cluster.fish` from paused.

## Left to the builder

The health time limit, lock and marker file names, how the shared lock is held in fish, and how
interrupt signals are handled. A killed wrapper may leave the cluster open until the next use.

## Follow-up, outside this work

Compare Zed with the cluster closed and open. If the stutter stays, look at memory next.
