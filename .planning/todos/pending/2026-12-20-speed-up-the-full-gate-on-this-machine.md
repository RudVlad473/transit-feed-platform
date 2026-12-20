---
created: 2026-12-20T14:35:00Z
title: Speed up the full gate on this machine
area: tooling
severity: minor
files:
  - scripts/checks/gate.fish
  - .github/workflows/gate.yml
  - CLAUDE.md
---

## Problem

User, 2026-12-20: "how come gate still takes so long even tho we've sped it up yesterday?", then "file
that as a todo to, picked after that different todo".

**When: after `2026-12-20-audit-scripts-and-cut-the-code-we-maintain-ourselves.md` is done.**

Commit `ef195df` sped up only the release run on GitHub: `gate.yml` runs the parts of `--full` and
three shards of the processor's integration suite on separate runners. It gives the old release time
as 34.5 minutes, 20 of them that suite. Run locally without `--part`, `--full` runs every part one
after another and the suite unsharded; a run on 2026-12-20 took more than 25 minutes.

## Solution

Measure each part locally first. Options, none tried:

- Run parts side by side here. The machine is small, and one upkeep test has already failed once under
  `gate --full` (`2026-12-19-find-why-the-upkeep-run-test-failed-once-under-gate-full.md`).
- Do not run `--full` locally at a phase's close and rely on the run on GitHub, which would change the
  "Closing a phase" row in `CLAUDE.md` (the user's decision).

## Result, 2026-12-20

Measured 33.2 min; pytest-xdist and side-by-side parts both failed tests and were reverted
(`.planning/quick/261220-gate-speed/SUMMARY.md`). What is left is the second option, the user's to decide.
