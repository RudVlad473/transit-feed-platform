---
phase: 01-thin-path
plan: 14
subsystem: infra
tags: [fish, git-hooks, github-actions, actionlint, hadolint, gitleaks, mise]
requires:
  - phase: 01-thin-path
    provides: the individual checks (plans 01-04, 01-05, 01-07, 01-09, 01-10, 01-11) and the end-to-end test (01-12)
provides:
  - scripts/checks/gate.fish with --fast, --full and --e2e
  - .githooks/pre-commit that runs the fast gate and skips .planning/-only commits
  - .github/workflows/gate.yml and thin-path-e2e.yml, hash-pinned, contents: read
affects: [01-15, 01-16, 01-17, every later commit in the repository]
actuals:
  tokens: 2300
  tasks: 2
  commits: 2
plan_head_before: 0d7d9414b552f7c416823754ac95bea60189d244
plan_head_after: 6aa362554895556a8f6bab6a31b1f40297ccdb68
tech-stack:
  added: [ruff 0.16.8 and gitleaks 8.30.1 pinned in mise.toml (both already used locally)]
  patterns: [one gate script, one PASS or FAIL line per step, exit 1 after running every step]
key-files:
  created:
    - scripts/checks/gate.fish
    - .githooks/pre-commit
    - .github/workflows/gate.yml
    - .github/workflows/thin-path-e2e.yml
  modified:
    - mise.toml
    - services/console-server/Dockerfile
key-decisions:
  - "The pin-gate negative step passes only when the 4.4.0 build fails with the pin's own message, so a broken build cannot satisfy it"
  - "--e2e runs only the end-to-end steps; it does not repeat the static ones that the gate job already runs"
requirements-completed: [PLAT-04, PLAT-05, PLAT-06, VER-03, VER-06]
duration: 40min
completed: 2026-11-26
status: complete
---

# Phase 1 Plan 14: Gate, pre-commit hook and CI workflows Summary

One fish gate runs every Phase 1 check (12 static steps, 8 more with --full, 2 with --e2e), a pre-commit hook calls its fast half, and two hash-pinned `contents: read` workflows run `--full` and `--e2e`; the full gate passes locally in 207 s, and nothing has run on GitHub.

## What was built

- `scripts/checks/gate.fish`: runs each step, prints `PASS name` or `FAIL name (exit N)`, and exits 1 at the end when any step failed, so one run lists every failure.
  - Fast steps, in order: ruff, mypy, gitleaks (history and tree), `uv lock --check` (twice), python-pins, image-digests, test-map, workload spec and kubeconform for both overlays, hadolint over every Dockerfile, actionlint over the workflow files.
  - Full adds: `gradle-check`, `pin-gate-rejects-4.4.0`, both pytest runs, `pnpm-install`, vitest, vite-build, `schema-regen`.
  - E2e: `build-images`, then `./gradlew :tests:e2e:test`.
  - A scan that finds nothing fails: no Dockerfile or no workflow file is an error, not a pass.
- `.githooks/pre-commit`: exits 0 when every staged path starts with `.planning/`, otherwise runs `gate.fish --fast`.
- Two workflows, each with the mise, uv, pnpm, Node 24 and Temurin 21 setup, `sudo apt-get install -y fish`, then the gate command.

## Verification run

Full gate, `fish scripts/checks/gate.fish --full`, wall time 207 s, exit 0, 20 PASS lines:
ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, hadolint, actionlint, gradle-check, pin-gate-rejects-4.4.0, pytest-hfp-feed-ingest (199 passed), pytest-checks (225 passed), pnpm-install, vitest (69 passed), vite-build, schema-regen.

Fast gate before the scratch file: exit 0, 12 PASS (about 80 s, the first run created the venv).

Failing direction, task 1: `scratch/Dockerfile` with `FROM alpine:3.20` (no digest) gave `scratch/Dockerfile:1: alpine:3.20 has no @sha256 digest`, `FAIL image-digests (exit 1)`, `gate: fast failed: image-digests`, exit 1, every other step PASS. After `trash-put scratch` the fast gate passed again (run by the hook, below).

`actionlint .github/workflows/gate.yml .github/workflows/thin-path-e2e.yml` exits 0. Each file has `permissions: contents: read` at the top and nothing else; all 12 `uses:` lines are `owner/repo@<40 hex> # vX.Y.Z` (the pnpm tag is annotated and was dereferenced to its commit).

## Test-task rule: lines flipped

This plan adds no test file; the gate is the new production code. Failing direction shown by two flips:

- `scripts/checks/gate.fish` input: `scratch/Dockerfile` with an unpinned `FROM` turns `image-digests` red (above).
- `services/console-server/build.gradle.kts`, `val pinned = "4.3.2"` flipped to `"4.4.0"`: `gate.fish --full` printed `FAIL gradle-check` and `FAIL pin-gate-rejects-4.4.0`, exit 1 (the second because the build then accepted 4.4.0). Restored to `"4.3.2"`, full gate green; the working tree matched the commit afterwards.

The other violations named by must_haves (an unpinned Python dependency, a missing test-map entry, a stale generated file, a ruff or mypy finding, a leaked secret, a workload without resources or probes) were not provoked through the gate. Each is held by its own check's unit tests from earlier plans; the gate only calls them.

## Deviations from Plan

**1. [Rule 3 - Blocking] `core.hooksPath` was not set.**
The harness refused `git config core.hooksPath .githooks` (it writes the checkout's shared config) and `git -c core.hooksPath=...`. The hook was run by hand before each code commit instead: `fish ./.githooks/pre-commit` with the files staged, which ran the fast gate and passed both times. Its skip path was run once with only `.planning/phases/01-thin-path/hook-probe.txt` staged: no output, no gate, exit 0 (probe removed). That git itself invokes the hook through `core.hooksPath` is NOT verified. A fresh clone, and this one, must run `git config core.hooksPath .githooks` once.

**2. [Rule 3 - Blocking] `ruff` and `gitleaks` added to `mise.toml`.**
The gate calls both, and the runner has neither; the mise action installs only what `mise.toml` pins. Versions are the Constitution's (ruff 0.16.8, gitleaks 8.30.1); `mise ls-remote` lists both. Not installed through mise on the runner here.

**3. [Rule 1 - Bug] hadolint DL3059 in `services/console-server/Dockerfile`.**
Two consecutive `RUN` instructions (the settings file, then bootJar). Merged into one `RUN ... && ./gradlew ...`. `docker build` of the image succeeded afterwards (legacy builder; probe image removed). No `.hadolint.yaml` was needed.

**4. [Plan wording] pnpm.** `pnpm/action-setup` (reads `packageManager` from `services/console-client/package.json`) is used with `actions/setup-node`, since `setup-node` alone does not install pnpm.

**5. [Plan wording] Workspace lock.** There is one `uv.lock` for the workspace, so `uv lock --check` for `scripts` and for `hfp-feed-ingest` check the same file; both steps are kept as written.

**6. Order of work.** The workflow files were written before the task 1 commit so the `actionlint` step had files to lint; they were committed in task 2. The task 1 commit alone would fail its own `actionlint` step.

## Not verified

- The workflows have not run on GitHub: no remote exists (DEFAULTS C-039). The local `gate.fish --full` run is their stand-in; runner-only parts (apt `fish`, the mise action installing ruff and gitleaks, pnpm and Node setup, Docker for e2e) are untested.
- `gate.fish --e2e` was not run; the Docker build of the console-server image was.
- The hook through `core.hooksPath` (deviation 1).

## Known Stubs

None.

## Threat Flags

None beyond the plan's register: T-01-35 is mitigated (top-level `contents: read`, every action hash-pinned, `persist-credentials: false`); the workflows read no secret.

## Commits

- 7941226 feat(01-14): gate script and pre-commit hook
- 6aa3625 feat(01-14): workflows, ruff and gitleaks pins, Dockerfile RUN merge

## Self-Check: PASSED

Files found: scripts/checks/gate.fish, .githooks/pre-commit, .github/workflows/gate.yml, .github/workflows/thin-path-e2e.yml. Commits 7941226 and 6aa3625 are ancestors of HEAD.
