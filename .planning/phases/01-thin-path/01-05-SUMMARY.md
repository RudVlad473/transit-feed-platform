---
phase: 01-thin-path
plan: 05
subsystem: tooling
tags: [python, uv, pytest, ci-gates, digests, pins, test-map, k8s-manifests]
requires: [01-01, 01-02]
provides:
  - check_image_digests.py, the PLAT-04 gate (no image reference without @sha256)
  - check_python_pins.py, the PLAT-05 gate (name==version pins, one Python floor)
  - check_test_map.py, the VER-03 gate (co-located test or test-map.json entry)
  - check_workload_spec.py, the PLAT-07 and PLAT-09 manifest gate
  - scripts/ uv project holding the scripts' pinned dependencies and the pytest configuration
affects: [01-14]
tech-stack:
  added: [pyyaml 6.0.4, pytest 9.2.0, pytest-randomly 5.1.0, pytest-socket 0.8.1]
  patterns: [script run as subprocess against tmp_path fixture trees, exit 0/1/2 contract]
key-files:
  created:
    - scripts/pyproject.toml
    - scripts/uv.lock
    - scripts/repo_tree.py
    - scripts/check_image_digests.py
    - scripts/check_python_pins.py
    - scripts/check_test_map.py
    - scripts/check_workload_spec.py
    - scripts/tests/conftest.py
    - scripts/tests/check_harness.py
    - scripts/tests/test_check_image_digests.py
    - scripts/tests/test_check_python_pins.py
    - scripts/tests/test_check_test_map.py
    - scripts/tests/test_check_workload_spec.py
  modified: []
key-decisions:
  - "A reference a script cannot resolve to one literal (FROM ${BASE}, DockerImageName.parse(VAR), unparseable YAML or Python) is a violation, not a pass"
  - "PEP 723 blocks are found from column-0 comment tokens, so fixture text inside a string literal is never read as a block"
  - "Python files are scanned with ast for DockerContainer( calls, so test fixtures that mention the call in a string do not trip the gate"
  - "build-system.requires is not checked by check_python_pins.py (not in the lock); stated in the script header"
requirements-completed: [PLAT-04, PLAT-05, PLAT-07, PLAT-09, VER-03]
duration: 40min
completed: 2026-11-25
status: complete
actuals:
  tokens: 17700
  tasks: 2
  commits: 2
plan_head_before: f5ad8747fc39abdac918ec2d1463bdff2e05615b
plan_head_after: 9f46926a2b424d6d41e6073b58270ca70de708ef
---

# Phase 1 Plan 05: Repository check scripts Summary

Four check scripts (image digests, Python pins, test map, workload spec) with a pinned `scripts/` uv project and 222 subprocess tests, each script exiting 1 on a violating fixture, 2 on an empty scan and 0 on a clean one.

## Tasks

1. `scripts/` uv project, `check_image_digests.py`, `check_python_pins.py`: commit `6b3787d`.
2. `check_test_map.py`, `check_workload_spec.py`: commit `9f46926`.

Both tasks were test-first. Before any script existed all 85 (task 1) and 137 (task 2) tests failed with `<script> does not exist`, raised by the test runner itself, so a missing script cannot be read as the exit code 2 of "scanned too little".

## Exit contract and rules

| Script | Exit 2 when | Counts |
|--------|-------------|--------|
| check_image_digests.py | fewer than `--min-refs` (default 1) | image references |
| check_python_pins.py | fewer than `--min-refs` (default 1) | dependency strings plus one per pyproject or PEP 723 block |
| check_test_map.py | fewer than `--min-modules` (default 1) | modules in the three services |
| check_workload_spec.py | no workload in the input | Deployment, StatefulSet, DaemonSet, Job, CronJob, KafkaNodePool, Kafka |

Violations take precedence: a run with a violation exits 1 even when it also scanned too little.

## Verification

Run in the worktree after the last commit:

- `uv run --project scripts pytest scripts/tests -q`: 222 passed, in randomized order (the run header prints `Using --randomly-seed=` and lists plugins `randomly-5.1.0, socket-0.8.1`).
- `uv lock --check --project scripts`: exit 0.
- `ruff check . && ruff format --check .`: "All checks passed!", 80 files formatted.
- `uv run --project scripts python scripts/check_python_pins.py` on the real repository: `checked 7 references`, exit 0.
- `check_image_digests.py --root <empty dir>`, `check_test_map.py --root <empty dir>`, `check_workload_spec.py < /dev/null`: each exit 2.
- Failing-direction check by mutation, in place and reverted: widening the digest regex to `{1,64}` failed 3 tests (63-hex and 65-hex digests, a Java literal); replacing the requires-python comparison with `False` failed 7 tests; making Job containers need probes failed 2 tests; accepting a `FooTests.java` suffix failed 2 tests. Four mutants, all killed; the other rules were not mutated.
- Not verified: running the scripts from the git hook or CI (plan 01-14 wires them); `check_image_digests.py` and `check_test_map.py` on the real repository exit 2 today because it holds no Dockerfile, manifest or service module yet; `check_workload_spec.py` was not run against a real manifest for the same reason. `check_python_pins.py` was the only script run on the real repository.

Collected cases per script: image digests 46, python pins 39, test map 44, workload spec 93. The positive-to-negative split per script was not counted; every script has at least three failing-direction tests and at least one passing-direction test, and the failing direction dominates.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Shared directory walk in `scripts/repo_tree.py`**
- **Found during:** Task 1
- **Issue:** `check_image_digests.py` and `check_python_pins.py` both skip `.planning`, `docs`, `node_modules`, `.git`, `build`, `.venv`; stating the set twice lets it drift.
- **Fix:** one module `repo_tree.py` (`IGNORED_DIRS`, `iter_files`) imported by both. Scripts run as `python scripts/x.py`, so the sibling import resolves; the test runner therefore does not pass `-I`.
- **Files modified:** scripts/repo_tree.py (new)
- **Commit:** 6b3787d

**2. [Rule 3 - Blocking] Test support files not in the plan's file list**
- **Found during:** Task 1
- **Issue:** four test files need the same subprocess runner and tree writer; `--import-mode=importlib` makes `from conftest import ...` fail.
- **Fix:** `scripts/tests/conftest.py` (fixtures `run_check`, `write_tree`) and `scripts/tests/check_harness.py` (types and `DIGEST`), with `pythonpath = ["tests"]` in `scripts/pyproject.toml`. `run_check` asserts the script file exists.
- **Files modified:** scripts/tests/conftest.py, scripts/tests/check_harness.py, scripts/pyproject.toml
- **Commit:** 6b3787d

### Plan wording not followed

- `types-pyyaml` is approved in the 01-01 package review but not installed: the plan's `pyproject.toml` lists only pytest, pytest-randomly and pytest-socket as dev dependencies, and mypy is not wired until the first service. It joins when `mypy --strict` does.
- The plan's example paths use `--root <tmp_path>`; `check_workload_spec.py` has no `--root` (the plan gives it `--file` and stdin only).

## Decisions beyond the plan text

- A non-literal image argument or an unparseable file is a violation. A later plan that builds a Testcontainers image from a constant will see the gate fail and must inline the literal.
- `uv` resolved the project on CPython 3.14.7 while `ruff.toml` targets py313 and `requires-python` is `>=3.13`; the scripts were not run on 3.13 specifically. Not verified on 3.13.

## Known Stubs

None.

## Threat Flags

None. The scripts read repository files and stdin only; `pytest-socket` (`--disable-socket`) makes a test that opens a socket fail, and no script imports a network module.

## Self-Check: PASSED

- FOUND: scripts/check_image_digests.py, scripts/check_python_pins.py, scripts/check_test_map.py, scripts/check_workload_spec.py, scripts/pyproject.toml, scripts/uv.lock, scripts/repo_tree.py, and the four test files.
- FOUND commits: 6b3787d, 9f46926 (ancestors of HEAD).
