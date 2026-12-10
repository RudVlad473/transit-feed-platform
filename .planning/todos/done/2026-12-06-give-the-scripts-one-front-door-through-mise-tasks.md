---
created: 2026-12-06T00:00:00.000Z
title: Give the scripts one front door through mise tasks
area: tooling
severity: maintainability
files:
  - mise.toml
  - scripts/cluster/cluster.fish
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

Rescheduled 2026-12-08 (user: "add it in phase 4 since it isnt finished yet"): Phase 4 success criterion 8,
planned when Phase 4 resumes after 04.1. The user added: "we should also probably add a command for
skaffold", so one task deploys to nonprod through Skaffold. 04.1 changes the cluster scripts and verbs, so
re-read items 2 to 4 and the replacement list against the tree before planning.

1. Each entry point becomes a mise task (a file task under `mise-tasks/` with `#MISE description=`, or a
   thin `[tasks.x]` calling the script), so `mise tasks ls` lists everything runnable with the pinned tools
   on PATH. Logic stays in the scripts; no rewrite into TOML.
2. Rename the cluster verbs to say what they do. The user asked for pause/unpause: `open` becomes
   `unpause` (unpause and hold it awake) and `close` becomes `pause`. Pick names for `up` and `down` in
   the same spirit (for example `create`/`deploy` and `stop`) and confirm with the user. Repoint every
   caller and doc (`CLAUDE.md` "Local cluster", plans, tests/browser, the Constitution), then `rg` the old
   verbs until no hit remains.
3. Separate entry points from internals: helpers sit in the folder of their concern beside their entry
   point (Constitution Section 6 forbids a `lib`, `utils`, `common` or `helpers` folder), so what runs
   is told apart by being a mise task, not by its folder.
4. Delete finished one-off scripts after checking that each one's question is closed and recorded:
   candidates `feed/measure_ingest_threads.py`, `feed/analyse_report_capture.py`,
   `feed/measure_broker_lag.py`, `feed/capture_hfp_at.fish`.
5. Delete every test of a check script. The user (2026-12-06): "we also need to delete all the tests,
   testing checks is stupid". A check is itself the test of the repository; it is proven by running it
   once over a violating and a clean input when it is written or changed, not by a suite kept green
   forever. Delete `scripts/checks/tests/` whole (`test_check_*.py`, `test_clean_schema_fields.py`,
   `conftest.py`, `check_harness.py`; about 1,870 lines on 2026-12-06), the gate step `pytest-checks`
   in `gate.fish`, `scripts/checks/tests` from `testpaths` and `pythonpath` in the root
   `pyproject.toml`, the `pytest scripts/checks/tests` line in Constitution Section 2, and the "tested in
   `scripts/checks/tests/test_check_<what>.py`" clause of the Check script row in Section 1. Open
   question for the user when this starts: `test_clean_schema_fields.py` guards that the Clean schema
   keeps the raw schema's fields, a schema contract rather than a check script, so confirm it goes too.
   `scripts/feed/tests/test_feed_scenario.py` stays: the feed emulator's scenario parser is product
   logic, not a check.
6. `rushmore update`: entry points are mise tasks, a new runnable script gets a task, and a check script
   gets no test file (Section 1 row and Section 2 Command).

Added 2026-12-08 (user: "add"), from an audit of nine sessions' throwaway commands: one command that reads the
running stack, with `status` (pods, restarts, a before-and-after comparison of pod UIDs), `metric <query>`
(Prometheus) and `stream <seconds>` (the live SSE stream), in place of hand-written `kubectl` and `curl` chains.
Check first what an existing tool already does (code is a liability).

## Scripts an existing tool may replace

The user (2026-12-06): "is there a way to simplify it to not have the script at all?" Candidates judged
from each script's header only; each needs a trial (the tool run over one bad and one good input) before
the script goes, and a new tool needs the user's approval:

- `checks/repo_tree.py` (16 lines): `git ls-files` lists the files outside ignored paths.
- `checks/check_workload_spec.py` (166): resources, probes and credentials in manifests are built-in
  checks of kube-linter (or Polaris, or conftest with a policy).
- `checks/check_test_mode.py` (80): one `yq` expression over the rendered overlay in `gate.fish`
  (yq is already pinned).
- `checks/check_event_log_registry.py` (242): possibly `yq` plus `jq`, or a conftest policy; read it
  first, it may carry rules a query cannot.
- `checks/check_image_digests.py` (217): an ast-grep rule (pinned since plan 05) for Dockerfiles and
  YAML; the Testcontainers literals in Java may still need code.
- `checks/check_python_pins.py` (210): ask first whether the `name==version` policy is still wanted,
  since `uv.lock` with `uv lock --check` already pins every version.
- `cluster/deploy/manage_schema_registry.py` (302), `registry_subjects.fish`,
  `checks/check_schema_compat.fish`: a Schema Registry Gradle or Maven plugin registers subjects and
  tests compatibility, and Gradle is already in the repo.
- `generate/generate_python_models.py` (87): check whether dataclasses-avroschema's own CLI does it.
- `checks/gate.fish` (398): its steps as mise tasks, with `gate:fast` and `gate:full` depending on
  them, which mise runs in parallel; the hook then calls `mise run gate:fast`.
- `cluster/deploy/stages.fish` (53) and `check_console_assets.fish` (62): drop if no longer needed.
- Kept, nothing replaces them: the pause and hold machinery (`lifecycle/state.fish`, `hold.fish`;
  k3d has stop and start but no pause), the feed emulator (`feed_scenario.py`, `publish_scenario.py`),
  `load_recorded_hfp.py`.

## Closed 2026-12-10 (plans 04-24, 04-36, 04-25 to 04-29 and 04-35)

Phase 4 success criterion 8. The answers the plans acted on (04-36's Q1 to Q10) were recorded by the
orchestrator under the user's instruction of 2026-12-09 to continue without asking. They are not the user's
own answers and can be revised.

- **04-24:** `mise run nonprod:deploy` is the first task and the Skaffold command the user asked for; the
  inventory of the 34 runnable files, each with its class and its future task.
- **04-36:** each replacement candidate was tried with an existing tool, and the questions were answered.
- **04-25:** item 5. `scripts/checks/tests/` and the gate step `pytest-checks` are gone; the Clean schema test
  moved into refinement-processor's unit tests.
- **04-26:** `check_test_mode.py` became a `yq` expression in `gate.fish`, and `repo_tree.py` a function there
  (`repo_files`).
- **04-27 and 04-28:** no new tool was approved, so the scripts that could have used one stay, each with a
  header note naming what was considered.
- **04-29:** `nonprod:status`, `nonprod:metric` and `nonprod:stream` read the running stack.
- **04-35:** items 1, 3 and 6. A task for every other entry point in the inventory (the gate's six modes among
  them), the Zed tasks on `mise run`, and the docs and the Constitution naming the tasks.

Left open or not done, with the reason:

- **`CLAUDE.md` still names the scripts by path** ("Nonprod cluster", the visible-window paragraph and the
  test table): 04-35's executor does not edit that file on an agent's instruction. The commands there still
  work. The replacement text is in `04-35-SUMMARY.md` for the user to apply.
- Item 2, renaming the cluster verbs: not done (Q1). `up` and `down` are gone, nonprod is never paused, and
  `open` and `close` act on the tunnel only.
- Item 4: the four one-offs are kept and have no task, run by path. `measure_ingest_threads.py` and
  `measure_broker_lag.py` wait for a live feed in prod, `analyse_report_capture.py` is a measuring method in
  `PERFORMANCE.md`, and `capture_hfp_at.fish` stays for SPIKE-04 (04-24).
- The gate's steps are not mise tasks and the hook does not call mise (Q5, Q9): a default `mise run` stops at
  the first failure, and no speed gain was measured.
- Not replaced: `check_workload_spec.py`, `check_event_log_registry.py` and the schema registry scripts (no
  tool approved), `check_image_digests.py` (ast-grep cannot read a Dockerfile), `check_python_pins.py`
  (`uv lock --check` misses most of what it checks), `generate_python_models.py` (the locked library has no
  command line), `check_console_assets.fish` (kept for a deploy that did not run) and `stages.fish` (still
  sourced by the deploy).
- `server:harden` and `server:bootstrap` have never been run as tasks: they change a server.
