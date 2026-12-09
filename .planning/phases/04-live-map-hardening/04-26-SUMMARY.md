---
phase: 04-live-map-hardening
plan: 26
subsystem: tooling
tags: [gate, yq, git-ls-files, scripts, check-scripts]
status: complete
# Measured from the ledger at the plan's start (e73cd6a): four work commits; the docs commit holding the state files follows plan_head_after.
commits: 4
plan_head_before: e73cd6a5c4bcdd5fed5379a338783fa02f01bd64
plan_head_after: b311fcfe117e1db360e8f377b9ebbcce568bda02
actuals:
  tokens: 6500   # chars/4 over the files changed (gate.fish +46 lines, five script headers, two table rows, this SUMMARY)
  tasks: 3
  commits: 4
requires:
  - phase: 04-live-map-hardening (plan 36)
    provides: "the trials, the yq expression and the recorded answers Q1 to Q10"
  - phase: 04-live-map-hardening (plan 25)
    provides: "the check scripts without test files, so a swap is proven by recorded runs"
provides:
  - "no-test-mode-in-real-overlays runs one yq expression in gate.fish; check_test_mode.py is deleted"
  - "gate.fish repo_files: the file list the pin and digest checks read; repo_tree.py is deleted"
  - "header notes on check_python_pins.py, check_image_digests.py, generate_python_models.py and check_console_assets.fish naming the existing means tried"
affects: [04-27, 04-28, 04-35]
key-files:
  created: []
  modified:
    - scripts/checks/gate.fish
    - scripts/checks/check_python_pins.py
    - scripts/checks/check_image_digests.py
    - scripts/generate/generate_python_models.py
    - scripts/cluster/deploy/check_console_assets.fish
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
  deleted:
    - scripts/checks/check_test_mode.py
    - scripts/checks/repo_tree.py
key-decisions:
  - "repo_tree.py is replaced by one gate.fish function, repo_files, whose output the two callers take as arguments, so the six-directory exclude list is written once and neither kept script carries a copy"
  - "Every row is decided from 04-36's recorded verdict and the user's recorded answers; none is re-decided here"
---

# Phase 4 Plan 26: Swap the check scripts a pinned tool can replace Summary

One yq expression now runs the no-test-mode gate step and `git ls-files` feeds the pin and digest checks, so two check scripts are deleted; the four scripts that stay carry a header naming what was tried.

## Rows

| Candidate | Outcome | Basis |
|-----------|---------|-------|
| `check_test_mode.py` | **swapped, script deleted** (`7db8a62`) | 04-36: the yq expression holds every rule |
| `repo_tree.py` | **swapped, module deleted** (`99e30fb`) | 04-36: `git ls-files` with six excludes holds the same set |
| `check_python_pins.py` | **kept**, header note (`99e30fb`) | Q3 answered 1 (keep); `uv lock --check` replaces none of its mechanisms |
| `check_image_digests.py` | **kept whole**, header note (`99e30fb`) | ast-grep cannot hold the Dockerfile `FROM` or the `_IMAGES` block scalars; a split check is two places to read |
| `check_event_log_registry.py` | **not touched** | 04-36: rules 7 to 9 are not yq-expressible, so it is plan 04-27's |
| `generate_python_models.py` | **kept**, header note (`8bdf77e`) | the locked library has no command line |
| `check_console_assets.fish` | **kept**, header note (`8bdf77e`) | Q7 answered 2; `PERFORMANCE.md` line 389 is not rewritten; its mise task is plan 04-35's |
| `stages.fish` | not in this plan's files | 04-36: kept, still sourced by `lifecycle/deploy.fish` |

## Proofs

Direction checked first for every swap: the violating input (it must fail), then the clean one (it must pass).

### `check_test_mode` (yq), commands and output

The function was cut out of `scripts/checks/gate.fish` with `sed -n '/^function check_test_mode/,/^end$/p'` and sourced, so the text run is the text committed. `real_overlays` was set to a scratch kustomization under `build/04-26/` (since deleted) that renders `deploy/overlays/services` with `TEST_ENVIRONMENT=true` added to the env of `hfp-feed-ingest`.

```text
violating (scratch render)
$ fish -c 'set -g real_overlays build/04-26/bad; source fn.fish; check_test_mode; echo "exit $status"'
Deployment/hfp-feed-ingest: env sets TEST_ENVIRONMENT
exit 1

clean (the real overlays)
$ fish -c 'set -g real_overlays deploy/overlays/nonprod/1-operators deploy/overlays/nonprod/2-platform deploy/overlays/services; source fn.fish; check_test_mode; echo "exit $status"'
exit 0
```

Rules 04-36 did not run, run here over a second scratch render (a ConfigMap generator key `Test_Environment`, a ConfigMap named `my-mosquitto-thing`, the label `app: mosquitto` on `console-server`, the image `registry.example/eclipse-mosquitto:2.0@sha256:abc` on `refinement-processor`):

```text
ConfigMap/my-mosquitto-thing-4h2mbtbbt6: is named or labelled as the test broker
ConfigMap/probe-mixed-f489c7bfm2: data sets TEST_ENVIRONMENT
Deployment/console-server: is named or labelled as the test broker
Deployment/refinement-processor: runs the test broker's image
exit 1
```

A render holding comments only (a stub `kustomize` function printing `# only a comment`) fails as the script's exit 2 did:

```text
check_test_mode: the render holds no Kubernetes object, so nothing was checked
exit 1
```

A `kind: List` whose item has a lower-case `test_environment` env entry is flagged (`List/<unnamed>: env sets TEST_ENVIRONMENT`, exit 1). The gate then ran: `fish scripts/checks/gate.fish --fast` exit 0, with `PASS no-test-mode-in-real-overlays` among the 35 PASS lines.

### `repo_tree.py` replaced by `repo_files`, with `check_image_digests.py` and `check_python_pins.py`

`repo_files` was cut out of `gate.fish` the same way. Untracked probes were created in the repository root: `zz_probe_image.yaml` (`image: nginx:1.27`), `zz_probe_pins.py` (a PEP 723 block with `requests>=2.0`) and, under `docs/`, a second copy of the image probe that the check must not read.

```text
violating
$ uv run python scripts/checks/check_image_digests.py (repo_files)
zz_probe_image.yaml:8: nginx:1.27 has no @sha256 digest
checked 65 references
exit 1
$ uv run python scripts/checks/check_python_pins.py (repo_files)
zz_probe_pins.py: requests>=2.0 is not pinned as name==version
checked 53 references
exit 1
repo_files matched "zz_probe" twice (the two root probes) and not docs/zz_probe_image.yaml; 454 paths

found nothing (no path argument)
check_image_digests.py   checked 0 references   exit 2
check_python_pins.py     checked 0 references   exit 2

clean (probes moved to the trash, git status showed only the three edited files)
check_image_digests.py   checked 64 references   exit 0
check_python_pins.py     checked 51 references   exit 0
repo_files: 452 paths
```

The clean counts, 64 and 51, equal the counts of the directory walk in the gate run before the swap. The untracked probes were listed, which is the `--others` flag 04-36 said matters for a gate run before `git add`. After `git rm scripts/checks/repo_tree.py`, `rg 'repo_tree|iter_files'` over `scripts/`, `.github/`, `CLAUDE.md`, `docs/engineering-practices/`, `docs/rushmore/`, `services/*/README.md`, `mise.toml` and `sgconfig.yml` exited 1 (no hit). `fish scripts/checks/gate.fish --fast` exit 0 after the swap.

### Task verifications

- After the last edit of Task 2: `fish scripts/checks/check_schema_regen.fish` exit 0 (`check_schema_regen: generated Java and Python match schemas/*.avsc, the TypeScript types match contracts/`), then `fish scripts/checks/gate.fish --fast` exit 0, `gate: fast passed`.
- Each commit also ran the pre-commit hook, which runs `gate.fish --fast`; all four passed.
- Deleted names: `rg` over the Constitution and the router for `check_test_mode` and `repo_tree` exits 1. `check_test_mode` still appears as the name of the `gate.fish` function, which is the step, not the script.

## What `rushmore update` changed

The Constitution's and the router's "Check script" row no longer lists `no-test-mode-in-real-overlays` among the gate steps that run a check script (Constitution in `7db8a62`, router in `b311fcf`). Section 5's sentence about that step names the step, not the script, and is still true, so it is unchanged. `check_image_digests.py` (Section 4) and `check_python_pins.py` stay, so their mentions stay. I applied the update as an edit of the two rows and did not run the rushmore skill's update mode as a whole (see Deviations).

## Deviations from Plan

**1. [Process] Rows 2 to 4 of Task 2 share commits.** The plan says "commit per row". The `repo_tree.py` swap changes the `main()` of `check_python_pins.py` and `check_image_digests.py`, the same files that got their header notes, and partial staging (`git add -p`) is not available here. The three rows are one commit (`99e30fb`); the generator and console-assets notes are another (`8bdf77e`).

**2. [Process] `rushmore update` not run as a skill.** The plan's Task 3 says to run it. No script was deleted that either table names by file, only a step name left a list, so I made the one-row edit, as 04-25 did for its router row. If the skill's update would also find something stale in the Constitution that I did not, it is not found.

**3. [Rule 1 - stale claim] "test-held mirror" removed** from the `check_python_pins.py` header: plan 04-25 deleted the check's tests, so the header's claim that the script is "test-held" was false. The same sentence in the Constitution or `python.md` rules was not touched.

**4. Scope call on `repo_tree.py`.** 04-36 left the swap to this plan's judgement. The plan's truth (a candidate whose tool 04-36's trial showed covering every rule is replaced) decided it. The cost I accepted: both kept scripts now take paths as arguments, so a hand run needs `(repo_files)` from `gate.fish`; run bare they exit 2 with `checked 0 references`.

## Not decided here (left open)

- `check_event_log_registry.py` is plan 04-27's (rules 7 to 9 not expressible in yq).
- The answers behind the keep rows (Q3, Q7) are the orchestrator's recorded answers under the user's standing instruction, not the user's own (04-36). If the user revises Q3 or Q7, `check_python_pins.py` and `check_console_assets.fish` change.
- No tool was installed or pinned.

## Not checked

- The yq expression was not run over the `3-services` overlay on purpose: it carries test mode and is not in `real_overlays`; the step does not read it.
- `kustomize build` output was the only input source; a manifest whose `env` is under a key other than `env` is not looked for, as in the script.
- `repo_files` was not run in a tree with a tracked file deleted from the working tree; the `test -f` filter for that case was written from 04-36's "not tried" note and not exercised.
- The facts quoted in the new header notes are 04-36's trial results; they were not re-run.
- `gate.fish --full` was not run (the plan names `--fast` and the schema regen only).

## Known Stubs

None.

## Threat Flags

None. The threat model's T-04-38 (a replacement that passes vacuously) is met for both swaps: each was seen failing on a violating input, passing on a clean one, and failing when it found nothing. T-04-SC: no package or tool was added.

## Self-Check: PASSED

- FOUND: commits `7db8a62`, `99e30fb`, `8bdf77e`, `b311fcf` (ancestors of HEAD; `git rev-list --count e73cd6a..HEAD` printed 4).
- `scripts/checks/check_test_mode.py` and `scripts/checks/repo_tree.py` are absent from the tree.
- `scripts/checks/gate.fish`, the five edited scripts and the two docs exist; `git status --short` was clean after the last commit.
