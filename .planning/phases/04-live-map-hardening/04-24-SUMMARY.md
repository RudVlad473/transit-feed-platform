---
phase: 04-live-map-hardening
plan: 24
subsystem: tooling
tags: [mise, skaffold, scripts, inventory]
status: in-progress
---

# Phase 4 Plan 24: The front door's first task and the script inventory Summary

`mise run nonprod:deploy` runs `cluster.fish deploy` (Skaffold is its services stage) with the pinned tools on PATH, and the table below records what each of the 34 runnable scripts is and which mise task it will get.

## Task 1: `nonprod:deploy`

Commit `5e46c74`: `mise.toml` gained one table after `[tools]` and a comment line above it; the commit hook ran `gate.fish --fast` and it passed (`gate: fast passed` in the hook output).

```toml
# The tasks are the front door: every script a person runs gets one, and helpers and gate steps get none.
[tasks."nonprod:deploy"]
description = "Deploy the working tree to nonprod through Skaffold (scripts/cluster/cluster.fish deploy)"
run = "fish scripts/cluster/cluster.fish deploy"
```

`mise trust` was not needed: mise did not ask to trust the changed file.

`mise tasks ls`, the one line (mise 2026.10.3):

```text
nonprod:deploy  Deploy the working tree to nonprod through Skaffold (scripts/cluster/cluster.fish deploy)
```

`mise tasks ls | grep -c nonprod:deploy` printed 1, and `grep -c 'tasks."nonprod:deploy"' mise.toml` printed 1.

`mise run nonprod:deploy` from a clean tree (only `mise.toml` modified, no other plan's edits): **exit status 0**, `deployed in 56 s`, with the deploy's own stage table:

```text
stage durations:
    0 s  preflight
    0 s  tunnel
    3 s  nonprod cluster hsl on netcup-hsl
    7 s  Strimzi operator
    3 s  platform
    5 s  waiting for Kafka, the Schema Registry, Prometheus and Fluent Bit
    7 s  schema registry subjects
   19 s  services: build on netcup-hsl, push, deploy
   11 s  test broker
    1 s  state
deployed in 56 s
console: http://127.0.0.1:18473
```

Skaffold ran as the services stage (`Deployments stabilized in 2.49 seconds`, all four deployments ready) and a test report reached the console stream. The deploy did not hang at stage 9, so the `string match -q` issue known from the 04.1 review did not show here.

## What changed since the todo, checked against the tree

| Plan line | Tree at `5c61d9f` |
|-----------|-------------------|
| 34 runnable files, 4,865 lines | Confirmed: 34 files, 4,865 lines (`wc -l` over `git ls-files scripts tests/browser/perf`, the `.py .fish .sh .mjs` files outside `tests/` folders) |
| `scripts/checks/tests/` is 8 files, 2,239 lines | Lines confirmed (2,239); **9 files, not 8**: six `test_check_*.py`, `test_clean_schema_fields.py`, `conftest.py`, `check_harness.py` |
| Item 2: `up` and `down` gone, `open`/`close` act on the tunnel | Confirmed: `cluster.fish`'s usage line is `deploy \| run -- <command> \| open \| close`; Constitution Section 6: "Nonprod is never paused: there is no command that stops it." |
| Item 3: `test_mode/*` deleted, `lifecycle/` and `deploy/` as described | Confirmed: `scripts/cluster/test_mode` does not exist; `lifecycle/` holds `deploy`, `run`, `state`, `tunnel`; `deploy/` holds `build_images.fish`, `check_console_assets.fish`, `manage_schema_registry.py`, `registry_subjects.fish`, `stages.fish` |
| Item 4: `measure_ingest_threads.py`'s header, `PERFORMANCE.md` names two scripts as methods | Confirmed: the header says it needs a live feed on the host it reads and that nonprod carries none; `PERFORMANCE.md` lines 225, 371 (`analyse_report_capture.py`) and 483, 576 (`measure_ingest_threads.py`) |
| Skaffold-only task would save about 30 s of a 46 s no-change deploy | Consistent: 04.1-09's no-change run 2 was 46.2 s with a 15 s services stage (31 s saved); this run was 56 s with a 19 s services stage (37 s saved) |

## Inventory

Callers are from `rg -l --fixed-strings <file name>` over `scripts/`, `tests/`, `.githooks/`, `.github/`, `.zed/`, `CLAUDE.md` and `docs/engineering-practices/`, plus a search by module name for the files that are imported or sourced (`repo_tree`, `feed_scenario`, `registry_subjects`, `stages`). "tests/" below means `scripts/checks/tests/` for the check scripts, which plan 04-25 deletes. The `Task` column holds the names plan 04-35 creates; `none` means no task. A task named for a file that a later plan deletes is skipped by 04-35's check (it skips a path that no longer exists). Two names go beyond the plan's scheme, `build:images` and `nonprod:console-assets`; see "Open points".

| Path | Class | Callers | Task |
|------|-------|---------|------|
| scripts/checks/check_browser_report.fish | gate step | gate.fish (`--browser`), CONSTITUTION.md, tests/test_check_browser_report.py | none |
| scripts/checks/check_event_log_registry.py | gate step | gate.fish, CONSTITUTION.md, tests/test_check_event_log_registry.py | none |
| scripts/checks/check_image_digests.py | gate step | gate.fish, CONSTITUTION.md, tests/test_check_image_digests.py | none |
| scripts/checks/check_python_pins.py | gate step | gate.fish, CONSTITUTION.md, tests/test_check_python_pins.py | none |
| scripts/checks/check_schema_compat.fish | gate step | gate.fish, CONSTITUTION.md, scripts/checks/schema-compat.compose.yaml | none |
| scripts/checks/check_schema_regen.fish | gate step | gate.fish, CONSTITUTION.md, scripts/generate/generate_python_models.py (header) | none |
| scripts/checks/check_test_mode.py | gate step | gate.fish, tests/test_check_test_mode.py | none |
| scripts/checks/check_workload_spec.py | gate step | gate.fish, CONSTITUTION.md, tests/test_check_workload_spec.py | none |
| scripts/checks/gate.fish | entry point | .githooks/pre-commit, .github/workflows/gate.yml, .github/workflows/supply-chain.yml, CLAUDE.md, CONSTITUTION.md, PERFORMANCE.md, LESSONS_LEARNED.md | gate:fast gate:full gate:images gate:scan gate:remote-images gate:browser |
| scripts/checks/repo_tree.py | helper | imported by scripts/checks/check_python_pins.py and scripts/checks/check_image_digests.py | none |
| scripts/cluster/cluster.fish | entry point | .zed/tasks.json (deploy, open, close), CLAUDE.md, CONSTITUTION.md, PERFORMANCE.md, LESSONS_LEARNED.md, gate.fish (`--browser` deploys), tests/browser/event-log.ts, tests/browser/cluster-smoke.spec.ts, tests/browser/publish-scenario.ts, scripts/feed/publish_scenario.py (header) | nonprod:deploy nonprod:run nonprod:open nonprod:close |
| scripts/cluster/command_line.fish | helper | sourced by scripts/cluster/cluster.fish | none |
| scripts/cluster/deploy/build_images.fish | entry point | gate.fish (steps build-images, build-broker-image, build-processor-image), CONSTITUTION.md; a person runs it by hand for one image (plan 04-23's verify, `build_images.fish refinement-processor`) | build:images |
| scripts/cluster/deploy/check_console_assets.fish | entry point | PERFORMANCE.md, CONSTITUTION.md; no script or gate step runs it | nonprod:console-assets |
| scripts/cluster/deploy/manage_schema_registry.py | helper | scripts/cluster/deploy/registry_subjects.fish, scripts/checks/check_schema_compat.fish, CONSTITUTION.md | none |
| scripts/cluster/deploy/registry_subjects.fish | helper | sourced by scripts/cluster/lifecycle/deploy.fish (its `for part in stages registry_subjects` loop) | none |
| scripts/cluster/deploy/stages.fish | helper | sourced by scripts/cluster/lifecycle/deploy.fish, CONSTITUTION.md | none |
| scripts/cluster/lifecycle/deploy.fish | helper | sourced by scripts/cluster/cluster.fish | none |
| scripts/cluster/lifecycle/run.fish | helper | sourced by scripts/cluster/cluster.fish | none |
| scripts/cluster/lifecycle/state.fish | helper | sourced by scripts/cluster/cluster.fish, lifecycle/deploy.fish, lifecycle/run.fish, lifecycle/tunnel.fish, CONSTITUTION.md | none |
| scripts/cluster/lifecycle/tunnel.fish | helper | sourced by scripts/cluster/cluster.fish, lifecycle/deploy.fish, lifecycle/run.fish | none |
| scripts/feed/analyse_report_capture.py | one-off | PERFORMANCE.md (lines 225, 371), LESSONS_LEARNED.md | none |
| scripts/feed/capture_hfp_at.fish | one-off | none in the searched paths (docs/spikes/C-019-partitions-and-retention.md names it) | none |
| scripts/feed/feed_scenario.py | helper | imported by scripts/feed/publish_scenario.py and scripts/feed/tests/test_feed_scenario.py, CONSTITUTION.md | none |
| scripts/feed/load_recorded_hfp.py | entry point | none in the searched paths (docs/spikes/C-019-partitions-and-retention.md names it) | feed:load-recorded |
| scripts/feed/measure_broker_lag.py | one-off | PERFORMANCE.md (PQ-12 row), scripts/feed/measure_ingest_threads.py (header) | none |
| scripts/feed/measure_ingest_threads.py | one-off | PERFORMANCE.md (lines 483, 576) | none |
| scripts/feed/publish_scenario.py | entry point | tests/browser/publish-scenario.ts, CONSTITUTION.md | feed:publish |
| scripts/feed/sample_hfp.py | entry point | scripts/feed/capture_hfp_at.fish (runs it), PERFORMANCE.md, CONSTITUTION.md | feed:sample |
| scripts/generate/generate_python_models.py | entry point | scripts/checks/check_schema_regen.fish (runs it) | generate:python-models |
| scripts/server/bootstrap.sh | server script | scripts/cluster/lifecycle/deploy.fish (header), CONSTITUTION.md | server:bootstrap |
| scripts/server/harden.sh | server script | scripts/server/bootstrap.sh (header), CONSTITUTION.md | server:harden |
| tests/browser/perf/frame-baseline.mjs | entry point | CONSTITUTION.md, PERFORMANCE.md, LESSONS_LEARNED.md, tests/browser/perf/trace-zoom.mjs | perf:frame-baseline |
| tests/browser/perf/trace-zoom.mjs | entry point | PERFORMANCE.md | perf:trace-zoom |

The table has 34 rows, the 34 files counted above, so no difference needs explaining. Classes: 10 entry points, 10 helpers, 8 gate steps, 4 one-offs, 2 server scripts. Not runnable and so not rows: `scripts/checks/ast-grep/` (5 rules, 5 rule tests), `scripts/checks/schema-compat.compose.yaml` and `scripts/feed/scenarios/burst-with-duplicates.json`.

<!-- gsd:write-continue -->
