---
phase: 02-feed-emulator-and-test-restructure
plan: 05
subsystem: cluster scripts
tags: [test-mode, fish, flock, port-forward, mosquitto]
status: complete
completed: 2026-12-03
requires:
  - phase: 02-02
    provides: "no idle restart in test mode (HealthState idle_ends_liveness)"
  - phase: 02-04
    provides: "the ingest bounds, deployed here for the first time"
  - phase: 02-16
    provides: "run_stack_tests.fish, test_mode.fish, publish_test_warmup"
provides:
  - "ingest_in_test_mode and a test-mode-aware wait_healthy"
  - "cluster-test-mode.lock and run_holding_test_mode_lock"
  - "scripts/cluster/enter_test_mode.fish, leave_test_mode.fish, with_test_broker.fish"
  - "up_cluster.fish deletes the test broker, so a deploy ends on the live feed"
affects: [02-06, 02-07, 02-15]
tech-stack:
  added: []
  patterns:
    - "A script that may swap the broker restarts itself under run_holding_test_mode_lock with --inside"
key-files:
  created:
    - scripts/cluster/enter_test_mode.fish
    - scripts/cluster/leave_test_mode.fish
    - scripts/cluster/with_test_broker.fish
  modified:
    - scripts/cluster/cluster_state.fish
    - scripts/cluster/up_cluster.fish
    - scripts/cluster/test_mode.fish
    - scripts/cluster/run_stack_tests.fish
    - .planning/phases/02-feed-emulator-and-test-restructure/deferred-items.md
key-decisions:
  - "up_cluster.fish holds the test-mode lock for its whole run, so a test run cannot start during a deploy"
  - "leave_test_mode.fish unpauses and holds the cluster itself before the restore, so it works on a closed cluster"
  - "When a restore fails, enter and leave keep the cluster held open and print the recovery commands"
requirements-completed: []
coverage:
  - id: D1
    description: "A cluster in test mode is reported healthy"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-05-PLAN.md Task 2 verify 2 (healthy-in-test-mode, 11 s, offset advanced by the one warm-up)"
        status: pass
    human_judgment: false
  - id: D2
    description: "enter_test_mode.fish leaves test mode on with the cluster held; leave_test_mode.fish restores the live feed"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-05-PLAN.md Task 2 verify 1 and 5 (leave instructions, restored-ok)"
        status: pass
    human_judgment: false
  - id: D3
    description: "An idle ingest in test mode is not restarted over 300 s"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-05-PLAN.md Task 2 verify 3 (idle-not-restarted, same pod, 0 restarts)"
        status: pass
    human_judgment: false
  - id: D4
    description: "with_test_broker.fish forwards 127.0.0.1:18883 for one command only"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-05-PLAN.md Task 2 verify 4 (forward-ok); a publish through it reached the event log"
        status: pass
    human_judgment: false
  - id: D5
    description: "A failing or interrupted test run restores the live feed"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-05-PLAN.md Task 3 verify 1 to 3 (failure-propagated, interrupted-in-test-mode, restored-ok)"
        status: pass
    human_judgment: false
  - id: D6
    description: "A held test-mode lock refuses a run and a deploy"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "02-05-PLAN.md Task 3 verify 4 (lock-refused); enter and leave also refused"
        status: pass
    human_judgment: false
  - id: D7
    description: "A deploy over test mode removes the broker, and leave works from a paused cluster"
    requirement: "EMU-02"
    verification:
      - kind: manual_procedural
        ref: "enter, close, with_cluster -- up_cluster.fish, restored-ok; enter, close, leave_test_mode.fish, restored-ok"
        status: pass
    human_judgment: false
  - id: D8
    description: "Exit status and recovery when the setup fails by itself or the restore fails"
    requirement: "EMU-02"
    verification: []
    human_judgment: true
    rationale: "Neither path was run; no plan check names them."
duration: "42 min"
actuals:
  tokens: 3630
  tasks: 3
  commits: 5  # measured over the range; 3 are this plan's, see Commits
commits: 5
plan_head_before: 3c19abc7957e51e1714731899e0b9a3840e1b84f
plan_head_after: e1d43b50cf70d298b68a908c399c506aaf1f2f63
---

# Phase 2 Plan 05: test mode that the cluster tooling knows about

The tooling now reports a cluster in test mode healthy, a second user of the broker is refused, two
commands enter and leave manual test mode, and a port-forward reaches the test broker for one
command. The cluster was redeployed with the ingest of plans 02-02 and 02-04.

## Performance

- **Duration:** 42 min
- **Started:** 2026-12-03T18:10:58Z
- **Completed:** 2026-12-03T18:52:26Z (last code commit)
- **Tasks:** 3
- **Files:** 8

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `503c031` | feat: health and deploy know about test mode |
| 2 | `48d665c` | feat: enter, leave, the port-forward, the lock in `run_stack_tests.fish` |
| 3 | `e1d43b5` | docs: the headers say which paths were tried |

The measured range `3c19abc..e1d43b5` also holds `8f34687` and `d0dd129`. They are not this plan's:
they appeared on `main` while the first deploy ran, and each touches only the todo
`2026-12-03-group-and-rename-cluster-scripts-and-overlays.md`. They were left as they are.

## Evidence

All on the real cluster.

- Deploy: `up in 549 s` (420 s image builds). The new ingest logged `mqtt.hsl.fi`; no line matched
  `error|traceback` in its log, nor ` ERROR |Exception` in console-server's.
- Task 2: the five checks gave the leave instructions, `healthy-in-test-mode`,
  `idle-not-restarted`, `forward-ok` and `restored-ok`. During the 300 s the end offset did not move
  past the warm-up of the opening health check.
- Task 3: `failure-propagated` (code 3), `restored-ok`, `interrupted-in-test-mode` (code 130),
  `restored-ok`, `lock-refused` (run=1, deploy=1). No code change was needed to pass them.
- Beyond the plan, each followed by `restored-ok` where test mode had been on:
  - TERM during the command of `run_stack_tests.fish`: code 143.
  - INT during its setup: the command did not run, code 1.
  - INT during the setup of `enter_test_mode.fish`: code 1, cluster paused, no hold.
  - `leave_test_mode.fish` from a paused cluster without the wrapper.
  - A deploy over test mode.
  - `with_test_broker.fish`: a publish (CONNACK, PUBACK, end offset +1), a failing command (7), INT
    during the command (130, no listener, no `kubectl` left), a taken port and no test broker (both
    refused).
- `grep -c ingest_in_test_mode scripts/cluster/cluster_state.fish`: 2.
- Usage errors of the four commands exit 2.
- `gate.fish --fast` exit 0, run by hand on the tree of `e1d43b5`.

No test file was added, so no production line was flipped.

## Not verified

- A setup that fails by itself, a failing restore, a second signal during a restore.
- TERM on `enter_test_mode.fish`, `leave_test_mode.fish` and `with_test_broker.fish`; INT on
  `leave_test_mode.fish`.
- That the old liveness rule would have restarted the idle pod: the 300 s check ran only on the new
  image, and plan 02-02's wiring line was not reverted to see it fail.
- The default Playwright command (no `@emulator` spec until plan 02-07) and the re-exec under
  `mise exec`.
- `gate.fish --full` and `--scan`. `/rushmore review`, `/review-tests` and `/review-comments` were
  not run by this executor.

## Decisions Made

- The three decisions of the frontmatter.
- `requirements-completed` stays empty, as in plans 02-02 and 02-16: `requirements.ready-ids` reports
  EMU-02 and VER-11 blocked by sibling plans.

## Deviations from Plan

**1. [Rule 2 - Missing critical] The deploy holds the lock.** The plan asked `up_cluster.fish` to
refuse while the lock is held. A check alone would let a test run start during the deploy.

**2. [Rule 2 - Missing critical] `leave_test_mode.fish` opens before it restores.** On a closed
cluster `kubectl` would hang. It sets the hold, unpauses, restores, then closes.

**3. A failed restore does not close the cluster.** The plan said "on failure restore and close" for
enter; that holds when the restore works.

**4. Shared functions.** `run_holding_test_mode_lock` in `cluster_state.fish`; `delete_test_broker`
and `restore_in_own_session` in `test_mode.fish`, which Task 1 therefore also changed.
`up_cluster.fish` now sources `test_mode.fish`.

**5. The lock's flock status is 213, not 75.** `run_stack_tests.fish` passes its command's status
through, and 75 is a status a command may return.

## Observed

- The cluster is paused, on the live feed, with no hold.
- `strimzi-cluster-operator`: 11 restarts after plan 02-16, 13 after the first deploy, 16 at the last
  reading. In the second deploy its rollout took 154 s. Cause not established; in
  `deferred-items.md`. `hsl-entity-operator` went from 5 to 6.
- The first health wait took 127 s; the later ones read took 11 to 15 s. None reached the 300 s
  limit. Available memory was about 5.1 to 5.5 GB at the readings.

## Left for later

- The Constitution (Section 6) does not name the test-mode lock or the new commands; plan 02-15
  records them.
- `down_cluster.fish` does not take the test-mode lock: it was not in the plan, and its users lock
  does not cover `enter_test_mode.fish` or `leave_test_mode.fish` run without the wrapper.

## Known Stubs

None.

## Self-Check: PASSED

The three created files and this SUMMARY exist; `503c031`, `48d665c` and `e1d43b5` are ancestors of
HEAD.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-10: the test broker port 18883 is defined twice, in `scripts/feed/publish_scenario.py:33` (02-06) and `scripts/cluster/with_test_broker.fish:25` (02-05).
