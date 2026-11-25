---
phase: 01-thin-path
plan: 02
subsystem: tooling
tags: [mise, ruff, k3d, kubectl, kustomize, gradle, kubeconform, hadolint, actionlint]
requires: []
provides:
  - exact version pins for the seven command line tools Phase 1 needs (mise.toml)
  - the repository's one ruff configuration (ruff.toml)
  - Constitution Section 3 Command green on the whole repository
affects: [01-05, 01-07, 01-08]
tech-stack:
  added: [mise tool pins, ruff config]
  patterns: [python floor stated once as ruff target-version, mirrored by inline requires-python]
key-files:
  created: [mise.toml, ruff.toml]
  modified: [scripts/sample_hfp.py]
key-decisions:
  - "kubectl 1.36.6: within one minor of k3d 5.9.0's default k3s (v1.35.5) and inside Strimzi 1.3.1's Kubernetes 1.32 to 1.37"
  - "gradle 9.9.2: Spring Boot 4.2 Gradle plugin docs say Gradle 8.14 or later, or 9.x; release notes name no range, so newest 9.x"
  - "line-length 100: the 88 default fails sample_hfp.py format; the discrepancy report left it open"
  - "no S603/S607 ignore: no script in the repository calls subprocess"
requirements-completed: [PLAT-01, VER-02]
duration: 25min
completed: 2026-11-25
status: complete
actuals:
  tokens: 4000
  tasks: 2
  commits: 2
plan_head_before: 83211af51aea66f7eeee3d477439f22d895ac668
plan_head_after: 3294245d8ab7e63070528d17aee40b37bf43acc2
---

# Phase 1 Plan 02: Tool pins and ruff Section 3 gate Summary

Seven CLI tools pinned exactly in `mise.toml` and installed, plus a `ruff.toml` that makes `ruff check . && ruff format --check .` exit 0 with `sample_hfp.py` cleaned and still reading the live feed.

## Resolved tool versions (T-01-02)

| Tool | Pinned | Reported by `mise exec` |
|------|--------|-------------------------|
| k3d | 5.9.0 | v5.9.0 (default k3s v1.35.5-k3s1) |
| kubectl | 1.36.6 | Client v1.36.6 |
| kustomize | 5.8.3 | v5.8.3 |
| gradle | 9.9.2 | 9.9.2 |
| kubeconform | 0.8.0 | v0.8.0 |
| hadolint | 2.15.1 | 2.15.1 |
| actionlint | 1.7.12 | 1.7.12 |

Docker answers: `docker info` server 29.1.3.

## Tasks

1. Pin and install the seven tools: commit `8871a3a`. `mise trust` and `mise install` succeeded; all seven run.
2. `ruff.toml` and `sample_hfp.py` cleanup: commit `3294245`. `ruff check .` prints "All checks passed!", `ruff format --check .` exits 0.

## Verification

- Task 1 automated command: all seven tools printed versions; `docker info` exit 0.
- `ruff check . && ruff format --check .` exit 0 (run in the worktree root).
- `uv run scripts/sample_hfp.py -t vp -n 1 -s 5` printed a line starting `{"topic"` (live HSL feed, 5 s, VP kept 1). The `-o file` mode also wrote a `{"topic"` line and exited 0, which covers the `with` rewrite.
- Not verified: mise's checksum verification for the aqua backend (as the threat model states). The mise output showed "verifying checksum" for hadolint only in the tail I read.

## Deviations from Plan

None in behaviour. Notes:

- The first SIM115 fix attempt carried a `noqa: SIM115`; ruff reported it unused (RUF100), so it was removed. The conditional expression as the `with` item satisfies SIM115 as is.
- `ruff format` rewrapped the long argparse lines in `sample_hfp.py`, as the plan ordered ("do not hand-wrap"). The diff is larger than the SIM115 fix alone for that reason.

## Follow-ups (not done, outside this plan's files)

- `docs/engineering-practices/CONSTITUTION.md` Section 3 still says ruff has "no config file", the 88-column default and that the Command fails on `sample_hfp.py`; all three are now false. The Constitution's own update rules ask for `rushmore update` after `sample_hfp.py` is fixed, and CLAUDE.md asks for it before shipping a phase that changed lint config. The file is not in this plan's `files_modified`, so it was left for the orchestrator or a later plan.
- kubectl 1.36 fits k3s 1.35 to 1.37; plan 01-08 must pick a k3s image in that window or move the kubectl pin.
- `ruff format --check` reported "68 files already formatted" while `--show-files` lists 2; the larger count is unexplained and was not investigated.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

- `mise.toml`, `ruff.toml`, `scripts/sample_hfp.py` present; `git ls-files --error-unmatch mise.toml` succeeds.
- Commits `8871a3a` and `3294245` are ancestors of HEAD.
