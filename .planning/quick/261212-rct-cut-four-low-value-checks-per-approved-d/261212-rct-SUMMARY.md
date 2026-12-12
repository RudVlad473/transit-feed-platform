---
phase: quick-261212-rct
plan: 01
subsystem: infra
tags: [gate, fish, ast-grep, yq, rushmore]

requires: []
provides:
  - "gate step python-floor in scripts/checks/gate.fish, replacing the Python pin script"
  - "design cuts A to D applied, with their live mentions removed"
affects: [gate, python-dependencies]

actuals:
  tokens: 9713     # chars/4 over `git diff 55df5c7 9c01993`, deletions included
  tasks: 3
  commits: 3       # measured: git rev-list --count 55df5c7..HEAD
commits: 3
plan_head_before: 55df5c7cbdf83a21b03d2f12b6740d84d6e521db
plan_head_after: 9c01993f2254d4ca178c42252e983d258321da3b

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - scripts/checks/gate.fish
    - pyproject.toml
    - services/hfp-feed-ingest/pyproject.toml
    - services/refinement-processor/pyproject.toml
    - sgconfig.yml
    - mise.toml
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/PERFORMANCE.md
    - docs/rushmore/entity-router-polyglot.md
  deleted:
    - scripts/checks/check_python_pins.py
    - scripts/checks/ast-grep/rule-tests/ (5 files)
    - scripts/cluster/deploy/check_console_assets.fish

key-decisions:
  - "The Task 1 clean-tree precondition was unmet as written; the orchestrator (not the user) directed to proceed with the untracked editor files left in place"

requirements-completed: [CUT-A, CUT-B, CUT-C, CUT-D]

duration: 16min
completed: 2026-12-12
status: complete
---

# Quick task 261212-rct Summary

**The four cuts of the approved design are in: a short gate step `python-floor` replaces the Python pin script, and the console-asset check, the Kafka pin-gate step and the ast-grep rule tests are gone.**

## Commits

| Task | Commit | Message |
|---|---|---|
| 1 (cut A) | `989d5be` | refactor(gate): check only the Python floor, drop the pin script |
| 2 (cuts C, D) | `f0b2b7a` | refactor(gate): drop the Kafka pin-gate step and the ast-grep rule tests |
| 3 (cut B, mentions) | `9c01993` | docs: remove the console-asset check and the last mentions of the cut checks |

All three are on `main`, each passed the pre-commit hook (`gate.fish --fast`), none pushed. 44 lines added, 398 removed.

## python-floor proof

Trial 1, untracked `scripts/checks/python-floor-trial/pyproject.toml` with `requires-python = ">=3.12"` (trashed afterwards):

```
check_python_floor: scripts/checks/python-floor-trial/pyproject.toml: requires-python >=3.12, expected >=3.13
FAIL python-floor (exit 1)
gate: fast failed: python-floor
```

Trial 2, the PEP 723 block of `scripts/feed/sample_hfp.py` set to `>=3.12` (restored; `git diff` empty afterwards):

```
check_python_floor: scripts/feed/sample_hfp.py: requires-python >=3.12, expected >=3.13
FAIL python-floor (exit 1)
gate: fast failed: python-floor
```

Clean tree:

```
PASS python-floor
gate: fast passed
```

The function was also run on its own over scratch inputs in the ignored `build/` folder (trashed afterwards), with `repo_files` stubbed:

| Input | Exit |
|---|---|
| matching pyproject.toml and PEP 723 block | 0 |
| no file at all | 2 |
| pyproject.toml without `requires-python` | 1 (`null`) |
| PEP 723 block without `requires-python` | 1 (`null`) |
| pyproject.toml yq cannot parse | 1 |
| `target-version = "3.13"` | 1 |

One limit: a `.py` file that `grep` cannot read is skipped, not failed.

## Verification

The three plan verify lines each exit 0, including the removed-name sweep (0 hits outside `.planning/` and the design spec) and the outline check (0 findings).

Those final runs were over a working tree that also held another process's uncommitted edits (below).

Not run: `gate.fish --full` and browser specs, per the plan. The rushmore review and review-comments of the diff are the quick workflow's own step and were not run here.

## rushmore update

Run for the four cuts. Nothing to write beyond the plan's own edits: the Section 3 Command and the Section 6 bullet were already updated, Section 5 and How to Maintain name nothing that was removed, and `python-floor` is enforced by the gate so it gets no bullet.

## Deviations from plan

**1. Precondition unmet at the start of Task 1.** `git status --porcelain -- . ':!.planning'` listed untracked editor files. I stopped with a checkpoint before any edit. The orchestrator, not the user, directed to proceed and leave them, on the user's standing rule that unrelated pending changes are left and named. The plan's `git status` checks are read as covering everything except them.

The files, not deleted, ignored or committed:

- `.project`, `.settings/`
- `services/console-server/`: `.classpath`, `.factorypath`, `.project`, `.settings/`, `bin/`

They appear to come from the Java language server Zed runs on this project (timing and the Buildship comment in `.project`; an inference).

No other deviations.

## Concurrent edits in this checkout (not mine, left alone)

After the Task 3 commit, uncommitted changes to tracked files appeared that move the sqlfluff config into `pyproject.toml`:

- `.sqlfluff` (deleted)
- `pyproject.toml`
- `scripts/checks/gate.fish`
- `docs/engineering-practices/GATE.md`
- `docs/rushmore/tooling-proposals.md`

None of it is in the three commits (checked with `git log -p` over them). Two of the files are ones this task also edited, so whoever commits those edits is committing on top of `9c01993`.

## Deliberately untouched

- The `kafkaClientsVersion` Gradle property (`services/console-server/build.gradle.kts` 45-46): the removed step was its only command-line user.
- The root `pyproject.toml` comment on `target-version`, which names no removed file.
- `docs/stack/CONVENTIONS.md` lines 7 and 8.
- `.github/workflows/`, `.zed/tasks.json`: no hit.

## Open items (not applied)

1. **No tool now holds `name==version` for Python dependencies.** `docs/stack/CONVENTIONS.md` line 8 still says `uv lock --check` in CI enforces it, and the deleted script's header recorded that it does not once the lock is regenerated (measured 2026-12-09, not re-measured here). The loss itself is accepted by the design; the sentence is what is wrong. Options: correct that line, and add a review-only bullet to Constitution Section 4 Dependencies. Neither was done, as the plan limits the update to Sections 3, 5 and 6.
2. **The editor files are not ignored**, so any later plan with a clean-tree precondition will stop on them while Zed is open.

## Known stubs

None.

`STATE.md` and `ROADMAP.md` were not touched, and this SUMMARY is not committed, per the task constraints.

## Self-Check: PASSED

Commits `989d5be`, `f0b2b7a` and `9c01993` are ancestors of `HEAD`; the removed files, the rule-test folder and both scratch folders are absent. At this last check the other process's edits were staged but not yet committed.
