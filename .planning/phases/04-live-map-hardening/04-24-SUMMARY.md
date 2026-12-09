---
phase: 04-live-map-hardening
plan: 24
subsystem: tooling
tags: [mise, skaffold, scripts, inventory]

requires:
  - phase: 04-live-map-hardening (plan 23)
    provides: "the tree at 5c61d9f"
provides:
  - "mise task nonprod:deploy: cluster.fish deploy (Skaffold is its services stage) with the pinned tools on PATH"
  - "the inventory of the 34 runnable files under scripts/ and tests/browser/perf/ with class, callers and future mise task, read by plan 04-35's check"
  - "the verdicts of the four one-offs of todo item 4 (all keep), each with its quoted record"
affects: [04-25, 04-35, 04-36]

actuals:
  tokens: 9500
  tasks: 2
  commits: 3
plan_head_before: 5c61d9f7ab98b92d939e00b89f5415adbfce1c4e
plan_head_after: 000df0a2bd927d304fd1536726a97756f47f5218

tech-stack:
  added: []
  patterns:
    - "A mise task is a thin [tasks.\"scope:verb\"] table whose run line calls the script; the logic stays in the script"

key-files:
  created:
    - .planning/phases/04-live-map-hardening/04-24-SUMMARY.md
  modified:
    - mise.toml

key-decisions:
  - "nonprod:deploy runs the whole cluster.fish deploy and not Skaffold alone, as the plan reads the user's 2026-12-08 request; the Skaffold-only reading goes to 04-36 Q10"
  - "All four one-offs of todo item 4 are kept, none deleted, none marked ask"

requirements-completed: []
status: complete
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

## Item 4: the four one-offs

The rule applied: delete when the question is closed and recorded; keep when it waits for the prod environment's live feed or when `PERFORMANCE.md` gives the script as a measuring method and no section says the measurement is done. None of the four is deleted by this plan, and none is marked "ask".

- `scripts/feed/measure_ingest_threads.py`: **keep**. Its question, the ingest's cost per report and the busy-hour check of PQ-12, waits for a live feed that only the prod environment will carry. Records: `docs/engineering-practices/PERFORMANCE.md:576`, under "Where the live measurements can run": "The measurements that need them are the frame time with live motion (`frame-baseline.mjs`, "How to measure"), the ingest's cost per report (`scripts/feed/measure_ingest_threads.py`, which also reads the host's `/proc`, so it runs on the host the cluster runs on), the processor's lag and memory against the target ... and later SPIKE-03, TUNE-01 and ACC-02."; and `.planning/todos/pending/2026-12-09-live-hsl-vehicles-need-the-prod-environment.md:34`: "it measures a lag stall of the ingest and finds the ingest's process in the host's `/proc` (`ingest_pid`), so it runs on the host the cluster runs on, and against a live feed." Its two earlier runs (0.362 and 0.329 ms per report, `PERFORMANCE.md:483`) are recorded as "indicative, one run each (D-07)", not as the closing measurement. It can run nowhere today, since prod does not exist yet.
- `scripts/feed/analyse_report_capture.py`: **keep**. `PERFORMANCE.md:371` gives it as a live step of "How to measure": "Motion that looks staggered is a question about the data before the renderer. Capture the stream (`timeout 45 curl -sN http://127.0.0.1:18473/api/v1/vehicle-positions/stream > /tmp/stream.txt`) and run `scripts/feed/analyse_report_capture.py /tmp/stream.txt`". No section says that measurement is done; line 225 records one use of it (45 s, 64,817 reports, 1,217 vehicles) as a result, not as a closing of the method. It reads any stream capture, so it also works against nonprod's test stream, which carries synthetic reports and not HSL's cadence.
- `scripts/feed/measure_broker_lag.py`: **keep**. The PQ-12 row of `PERFORMANCE.md:304` still holds an open confirmation: "To confirm at a busy hour (07:00 to 09:00 or 15:30 to 17:00 Helsinki), run `scripts/feed/measure_ingest_threads.py` beside `scripts/feed/measure_broker_lag.py`: if the pod's lag grows while the outside client stays under 1 s, cause 1 is confirmed". The todo `2026-11-30-cut-the-ingest-per-message-cost-if-cpu-still-limits.md` agrees: "Whether that is enough at a busy hour is not yet measured (PQ-12 in `PERFORMANCE.md`)." The script alone needs only HSL's public feed, but the comparison needs the ingest pod's lag on a live feed, so it waits for prod with its pair.
- `scripts/feed/capture_hfp_at.fish`: **keep**. Its own question, the recording that SPIKE-02 replayed, is closed and recorded, but the record says the script stays: `docs/spikes/C-019-partitions-and-retention.md:233`: "`scripts/feed/load_recorded_hfp.py` and `scripts/feed/capture_hfp_at.fish` stay. No partition count was applied to any topic." (the same words in `.planning/phases/01-thin-path/01-13-SUMMARY.md:47`). SPIKE-04, a replay load generator against the platform, is still pending in Phase 7 (`.planning/REQUIREMENTS.md:259`), which is what the pair serves. This is the thinnest of the four: SPIKE-04's text does not name the script, and a recording already exists untracked in `data/hfp-vp-0800.jsonl`, so a user who wants fewer scripts could reasonably choose delete here.

## Open points for plan 04-36 and the user

Nothing below is decided here; each carries what happens if nobody decides.

1. **The four kept one-offs have no mise task** (the plan's rule: Task is `none` for a one-off). They stay runnable by path, outside the front door that criterion 8 builds. If given tasks, the names would be `perf:ingest-threads`, `perf:report-capture`, `perf:broker-lag` and `feed:capture-hfp`, and class would change to `entry point`. By default 04-35 creates none of them.
2. **`build:images` and `nonprod:console-assets` are outside the plan's name scheme** (`nonprod`, `gate`, `feed`, `generate`, `server`, `perf`). `build_images.fish` builds on this machine for the gate and by hand, so `nonprod:` is wrong and `gate:images` is taken (it builds and scans). `check_console_assets.fish` compares the cluster's bundle with a local build and no gate or deploy step runs it. By default 04-35 creates both names; `nonprod:console-assets` is moot if Q7 deletes the script.
3. **`server:bootstrap` and `server:harden` take their input over SSH** (`ssh <host> bash -s < scripts/server/bootstrap.sh`), so their tasks need a host argument; the shape is 04-35's to choose.
4. **`frame-baseline.mjs`'s header tells the reader `node perf/frame-baseline.mjs`**, while the Constitution and `PERFORMANCE.md` say `node tests/browser/perf/frame-baseline.mjs` from the repository root. Not touched here; its task in 04-35 would run the second form.

## Deviations from Plan

None. The plan's "What changed" section had one correction: `scripts/checks/tests/` holds 9 files (the plan said 8), at the stated 2,239 lines. No script was deleted or swapped, and no file other than `mise.toml` and this SUMMARY was changed.

## Known Stubs

None.

## Threat Flags

None. The task runs the existing deploy over the existing SSH tunnel, from `mise.toml`'s pinned tools (T-04-35 holds: `mise run` puts the `[tools]` on PATH); nothing was installed (T-04-SC).

## Not checked

- `mise run nonprod:deploy` was run once, against a no-change tree, so the stage table is that of a deploy with warm caches (a changed service takes longer, per 04.1-09's table).
- The tools-on-PATH claim rests on mise's documented behaviour and the deploy succeeding; the run did not compare PATH with and without `mise run`, and `ensure_tools` in `command_line.fish` would have masked a missing pin by re-running under `mise exec`.
- Callers come from a search by file name; a caller that builds a path from parts (as `deploy.fish` does for `stages` and `registry_subjects`) was found only for the four module names searched by hand.

## Self-Check: PASSED

- FOUND: `mise.toml` (one `tasks."nonprod:deploy"`), this SUMMARY, commits `5e46c74`, `70a292e`, `000df0a`.
- The inventory has 34 rows, the same set of paths as `git ls-files`, 6 fields per row, classes 10 / 10 / 8 / 4 / 2.
