---
created: 2026-12-06T00:00:00.000Z
title: Give the scripts one front door through mise tasks
area: tooling
severity: maintainability
files:
  - mise.toml
  - scripts/cluster/cluster.fish
  - scripts/cluster/test_mode.fish
  - scripts/checks/gate.fish
  - scripts/cluster/deploy/build_images.fish
  - scripts/feed
  - scripts/generate/generate_python_models.py
  - docs/engineering-practices/CONSTITUTION.md
  - CLAUDE.md
---

## Problem

The user (2026-12-06): "how many scripts we have in scripts folder and it feels like there's too much going
on that's hard to keep track of", and "we dont have a single mise command and we handle everything through
manual scripts". Measured that day: 36 scripts outside tests, about 4,950 lines; `mise.toml` has only
`[tools]`. About 8 to 10 are entry points a person runs; the rest are helpers an entry point sources
(`cluster/lifecycle/*`, `cluster/deploy/*`, `cluster/test_mode/*`) or gate steps (`checks/check_*.py`),
and nothing tells the two apart. The cluster verbs also confuse: `up`/`down` (create or redeploy / stop)
and `open`/`close` (unpause and hold / drop the hold and pause) sound alike but act on different layers.

## Solution

Decided 2026-12-06 (option 1): do it right after phase 3, so the phase's plans finish against the layout
they were written for, and the spike scripts are already gone (D-25).

1. Each entry point becomes a mise task (a file task under `mise-tasks/` with `#MISE description=`, or a
   thin `[tasks.x]` calling the script), so `mise tasks ls` lists everything runnable with the pinned tools
   on PATH. Logic stays in the scripts; no rewrite into TOML.
2. Rename the cluster verbs to say what they do. The user asked for pause/unpause: `open` becomes
   `unpause` (unpause and hold it awake) and `close` becomes `pause`. Pick names for `up` and `down` in
   the same spirit (for example `create`/`deploy` and `stop`) and confirm with the user. Repoint every
   caller and doc (`CLAUDE.md` "Local cluster", plans, tests/browser, the Constitution), then `rg` the old
   verbs until no hit remains.
3. Separate entry points from internals: helpers move under a `lib/` (or stay nested under their entry
   point) so the top of `scripts/` shows only what runs.
4. Delete finished one-off scripts after checking that each one's question is closed and recorded:
   candidates `feed/measure_ingest_threads.py`, `feed/analyse_report_capture.py`,
   `feed/measure_broker_lag.py`, `feed/capture_hfp_at.fish`.
5. `rushmore update`: entry points are mise tasks, and a new runnable script gets a task.
