---
phase: quick-261212-qlm
plan: 01
---

# Quick plan 261212-qlm: Constitution to the rushmore fixed outline

Planner and executor steps were done by one agent; no planner or executor subagent was spawned.

Baseline: `check_outline.py` reports 190 findings on a 372-line, 93,933-byte Constitution.
Rows: 29 differ from the Router and 3 are absent from it.

## Tasks

1. Merge the naming rows into `docs/rushmore/entity-router-polyglot.md`: keep the stricter
   wording per cell, check each Enforcement claim against its config, add the 3 absent rows.
2. Rewrite the Constitution to the outline: one rule per bullet, Command blocks unchanged.
   Detail and decision history move to `LAYOUT.md`, `TESTING.md`, `SECURITY.md`, `GATE.md`
   and `NONPROD.md` in `docs/engineering-practices/`, each linked from its Section.
3. Repoint the three places that name moved content (two ESLint comments, `PERFORMANCE.md`).

## Verify

- `check_outline.py` reports 0 findings.
- Every Command block is byte-equal to `HEAD`.
- Every code span of the old file is present in the new files.
- A second pass by a fresh reader compares old against new.
- The pre-commit hook passes on the commit.
