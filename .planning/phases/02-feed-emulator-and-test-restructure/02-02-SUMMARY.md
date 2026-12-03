---
phase: 02-feed-emulator-and-test-restructure
plan: 02
subsystem: ingest, repository checks
tags: [test-mode, liveness, kustomize, gate]
status: complete
completed: 2026-12-03
requires:
  - phase: 02-01
    provides: "Settings.test_environment, deploy/base/mosquitto, deploy/overlays/test"
provides:
  - "HealthState(..., idle_ends_liveness=...)"
  - "scripts/checks/check_test_mode.py and gate step no-test-mode-in-real-overlays"
  - "gate step workload-test; trivy config, ServiceAccount and exposed-services checks cover the test overlay"
affects: [02-05, 02-16]
tech-stack:
  added: []
  patterns: ["gate.fish names the real overlays once (real_overlays); scan_overlays is that list plus the test overlay"]
key-files:
  created:
    - scripts/checks/check_test_mode.py
    - scripts/checks/tests/test_check_test_mode.py
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/health.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_health.py
    - scripts/checks/gate.fish
    - .trivyignore.yaml
key-decisions:
  - "check_test_mode.py matches TEST_ENVIRONMENT whatever its case, because the ingest reads it that way"
requirements-completed: []
metrics:
  duration: "20 min"
  tasks: 3
  files: 7
actuals:
  tokens: 4329
  tasks: 3
  commits: 5
commits: 5
plan_head_before: 25139e6184eb21520050a587ef2542abf71fa4ab
plan_head_after: dceee9ba7f30ad911988fa7ffc0cd8c312b895cb
---

# Phase 2 Plan 02: test mode safe to leave on and unable to ship unnoticed

A quiet ingest in test mode is no longer failed by its liveness check, the test overlay is under the
static checks, and the fast gate fails a real overlay that carries test mode.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `0bf66ef` | test: the two liveness cases |
| 1 | `887f627` | feat: `idle_ends_liveness`, wired in `__main__` |
| 2 | `6454822` | chore: the test overlay in the gate and in the KSV-01010 entry |
| 3 | `fea8fce` | test: the checker's cases |
| 3 | `dceee9b` | feat: `check_test_mode.py` and its gate step |

## Evidence

- Ingest tests 216 passed; mypy clean. Repository check tests 238 passed.
- `gate.fish --fast` passed twice (before the commits of tasks 1 and 2, and before those of task 3).
  The first run took 200 s.
- Task 3 commands on the committed tree: 11 passed, `real-overlays-clean` (49 objects),
  `test-overlay-detected`.
- Not run: `gate.fish --full`, `--scan` and `--remote-images`. Nothing was run on the cluster; both
  k3d containers were paused at the end, and the absence of a mosquitto deployment was not re-read
  (this plan applied nothing).
- The wiring line in `__main__` has no unit test; plan 02-05 proves it on the cluster.

## Shown failing

Production lines flipped, each restored afterwards.

`test_health.py`:

- `self._idle_ends_liveness and ...` negated: the quiet-feed case red, with seven default-mode cases.
- The delivery wait made conditional on `self._idle_ends_liveness`: the undelivered-message case red.

`test_check_test_mode.py`, in `check_test_mode.py`:

| Flipped | Red |
|---|---|
| ConfigMap `TEST_ENVIRONMENT` condition replaced by `False` | `config-map-key`, `lower-case-key` |
| `name.upper()` to `name` | `lower-case-key` |
| env entry read by `value`, not `name` | `env-entry` |
| name/label condition to `BROKER == name` | `broker-name`, `broker-label` |
| `repository_name(image)` to `image` | `built-broker-image`, `official-broker-image` |
| `return 2` to `return 0` | the three no-object cases |
| `return 1 if violations else 0` to `return 1` | the clean render |

The gate:

- mosquitto Service set to `type: NodePort`: `FAIL exposed-services`, naming
  `console-server mosquitto` for the test pair. Restored; `PASS` in the next run.
- `TEST_ENVIRONMENT=true` added to the base ingest literals: the plan's second verify command exited
  1, and the gate printed `FAIL no-test-mode-in-real-overlays`. Restored; `git diff deploy/` empty.

## TDD Gate Compliance

- Task 1 RED: both new cases first failed on `TypeError` (no such argument), which is not valid RED.
  With a signature-only stub, the quiet-feed case failed on `assert state.is_live()`:
  `RED_EVIDENCE_OK`. The undelivered-message case passes under the stub, since the delivery wait is
  existing behaviour; its flip above is what shows it can fail.
- Task 3 RED: with a stub that exits 0, `config-map-key` failed on the exit code:
  `RED_EVIDENCE_OK` (10 of 11 failed, each on its exit code assertion).
- In both, the `test(02-02)` commit precedes the `feat(02-02)` commit.

## Deviations from Plan

**1. [Rule 2 - Missing critical] The setting is matched whatever its case.** pydantic-settings reads
environment names case-insensitively: a run with `test_environment=true` selected
`('mosquitto', 1883)`. An exact match would have let that spelling through. Covered by the
`lower-case-key` case. Commits `fea8fce`, `dceee9b`.

**2. Overlay lists in `gate.fish`.** `real_overlays` holds the three real overlays and
`scan_overlays` adds the test overlay; `check_service_accounts` now loops over `scan_overlays`
instead of repeating the list.

**3. Commit order.** Task 1 was committed after task 2's gate run, so that each code commit followed
a passing gate.

## Left for later

- EMU-02 stays Pending: plans 02-05 and 02-16 also carry it.
- The check reads renders only. It does not see a variable set on the running cluster by hand, or a
  test overlay applied and not restored; the `broker_selected` startup log is what shows those.
- The Constitution does not name the `test` overlay (Section 1, Kustomize directory row) or the new
  gate step. `CLAUDE.md` asks for `rushmore update` before the phase ships.

## Known Stubs

None.

## Self-Check

PASSED: the three created files exist and the five task commits are ancestors of HEAD.
