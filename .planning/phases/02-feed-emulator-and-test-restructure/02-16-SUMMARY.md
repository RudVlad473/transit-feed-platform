---
phase: 02-feed-emulator-and-test-restructure
plan: 16
subsystem: cluster scripts
tags: [test-mode, fish, kustomize, mosquitto]
status: complete
completed: 2026-12-03
requires:
  - phase: 02-01
    provides: "deploy/overlays/test, deploy/base/mosquitto, the broker_selected startup log"
  - phase: 02-02
    provides: "the finished manifest edits: this command applies the working tree"
provides:
  - "scripts/cluster/run_stack_tests.fish: apply test mode, run a command, restore (D-01)"
  - "scripts/cluster/test_mode.fish: apply_test_overlay, ingest_names_test_broker, wait_for_test_ingest, restore_real_overlay"
  - "publish_test_warmup in scripts/cluster/cluster_state.fish"
affects: [02-05, 02-06, 02-07, 02-15]
tech-stack:
  added: []
  patterns: ["test_mode.fish is sourced, expects the repository root as working directory and writes only to stderr"]
key-files:
  created:
    - scripts/cluster/test_mode.fish
    - scripts/cluster/run_stack_tests.fish
  modified:
    - scripts/cluster/cluster_state.fish
key-decisions:
  - "run_stack_tests.fish does not start the command if INT or TERM arrived during setup; it goes straight to the restore"
  - "run_stack_tests.fish and test_mode.fish run from the repository root, as up_cluster.fish does"
requirements-completed: []
coverage:
  - id: D1
    description: "One command applies the test overlay, runs a command and restores the real overlay"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-16-PLAN.md Task 1, both verify commands (ran-in-test-mode, restored-ok)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A failing command's status is passed on, the deployment logs are written and the live feed is restored"
    requirement: "EMU-02"
    verification:
      - kind: manual_procedural
        ref: "with_cluster.fish -- run_stack_tests.fish -- bash -c 'echo command-ran; exit 3', then the restored check"
        status: pass
    human_judgment: false
  - id: D3
    description: "The broker check refuses an ingest that is not on the test broker, and the command waits for a warm-up report in the event log"
    requirement: "EMU-02"
    verification:
      - kind: manual_procedural
        ref: "ingest_names_test_broker on the live feed (exit 1); 'the test ingest records' in both runs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Restore after INT or TERM, and exit 1 when setup or restore failed"
    requirement: "EMU-02"
    verification: []
    human_judgment: true
    rationale: "None of these paths was run. Plan 02-05 runs the interrupt; no plan names a failing setup or restore."
duration: "9 min"
actuals:
  tokens: 1712
  tasks: 1
  commits: 2
commits: 2
plan_head_before: 5ce87a87ee73411829f5585669af45061e2f52e0
plan_head_after: e84f6e81348e49935b791dca46d45c14147b01b4
---

# Phase 2 Plan 16: the one command of test mode

`run_stack_tests.fish` applies the test overlay, runs a command once the ingest records from the
test broker, and puts the live feed back, also when the command fails.

## Performance

- **Duration:** 9 min
- **Started:** 2026-12-03T17:59:00Z
- **Completed:** 2026-12-03T18:07:58Z
- **Tasks:** 1
- **Files:** 3

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `a26cf82` | feat: the warm-up, `test_mode.fish` and `run_stack_tests.fish` |
| 1 | `e84f6e8` | docs: the header says which paths were tried |

## Evidence

- Verify 1: `ran-in-test-mode`, exit 0, 75 s for the whole run with the cluster open and close.
- Verify 2: `restored-ok`, exit 0. The end offset advanced from the live feed after the restore.
- Failing command: exit 3, 63 s; `build/stack-test-logs/` held the three logs (the ingest's named
  `mosquitto`), then `restored-ok`. The logs were removed afterwards.
- Warm-up: the topic's end offset rose by one in each of the two runs read.
- `ingest_names_test_broker` on the live feed: exit 1, so the gate in front of the command can refuse.
- `grep -c publish_test_warmup scripts/cluster/cluster_state.fish`: 1. `fish --no-execute` passes on
  every script in `scripts/cluster/`.
- Usage: `bogus` and a bare `--` exit 2.
- `gate.fish --fast` exit 0 in 240 s, on the tree of `a26cf82`. `e84f6e8` changes only a comment and
  was not gated.
- The cluster is paused and on the live feed.

No test file was added, so no production line was flipped.

## Not verified

- INT and TERM (plan 02-05), a failing setup and a failing restore.
- The default Playwright command: no `@emulator` spec exists until plan 02-07.
- The re-exec under `mise exec`: `kubectl` and `kustomize` were on `PATH` here.
- `/rushmore review` and `/review-comments` were not run; they are the phase verification step's.

## Decisions Made

- An INT or TERM during setup also stops the command from starting. The plan asked only for the
  handler; without the flag a Ctrl-C absorbed during a wait would be followed by the command.
- The scripts take the repository root as working directory, as `up_cluster.fish` does, so the
  default command and the user's relative paths resolve the same way.

## Deviations from Plan

None - plan executed as written. The failing-command run is an extra check.

## Observed

- The cluster runs images built before plans 02-02 to 02-04 finished: nothing was redeployed here.
  Plan 02-05 deploys. Until then the ingest lacks the test-mode liveness rule of 02-02, so a long
  command with a silent test broker may see it restarted (from research, not observed).
- `strimzi-cluster-operator` showed 11 restarts, the latest 74 s before the reading (plan 02-01 saw
  8). It was not ready after the first unpause. Not investigated.

## Left for later

- EMU-02: plan 02-05 also carries it.
- The Constitution and README do not name the command yet; plan 02-15 records it.

## Known Stubs

None.

## Self-Check

PASSED: the three files exist and `a26cf82` and `e84f6e8` are ancestors of HEAD.
