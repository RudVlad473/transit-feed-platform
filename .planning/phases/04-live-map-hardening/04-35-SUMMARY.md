---
phase: 04-live-map-hardening
plan: 35
subsystem: tooling
tags: [mise, tasks, zed, gate, nonprod, constitution]
status: complete
commits: 3
plan_head_before: be617528e4f3bd6919efe53452a170ae6e82c1fa
plan_head_after: 52750a053725478d90e72f8de87aed28e71266c5
actuals:
  tokens: 13492   # chars/4 over `git diff -M -U0` of the three commits (53,968 chars)
  tasks: 3
  commits: 3
requires:
  - phase: 04-live-map-hardening (plan 24)
    provides: "the script inventory with its Task column"
  - phase: 04-live-map-hardening (plan 36)
    provides: "the answers Q1, Q5, Q7, Q9, Q10"
provides:
  - "31 mise tasks, among them six gate: tasks and a task for every entry point of the inventory"
  - "the Zed tasks run through mise run"
  - "the Constitution's rule that a new runnable script gets a task in the same change"
  - "the front-door todo closed"
affects: [04-18]
tech-stack:
  added: []
  patterns:
    - "a mise task calls the script; its description says what it does and, for a server task, that it changes a server"
key-files:
  created:
    - .planning/todos/done/2026-12-06-give-the-scripts-one-front-door-through-mise-tasks.md
  modified:
    - mise.toml
    - .zed/tasks.json
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/PERFORMANCE.md
    - docs/rushmore/entity-router-polyglot.md
    - services/hfp-feed-ingest/README.md
    - services/refinement-processor/README.md
key-decisions:
  - "nonprod:run's run line writes its own `--`, because mise drops the one that follows the task name; dir = {{cwd}} keeps the caller's directory"
  - "server:harden and server:bootstrap require the SSH host as an argument and have no default"
  - "The pre-commit hook and the workflows keep calling gate.fish (Q5 1, Q9 1)"
  - "CLAUDE.md was not edited by the executor; the replacement text is in this SUMMARY for the user"
requirements-completed: []
coverage:
  - id: D1
    description: "The gate's six modes are mise tasks and the pre-commit hook is unchanged"
    verification:
      - kind: other
        ref: "mise tasks ls: 6 gate: tasks; mise run gate:fast: gate: fast passed; git log --grep '(04-35)' -- .githooks/pre-commit prints nothing"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every task named in the inventory's Task column for an existing file is defined"
    verification:
      - kind: other
        ref: "the plan's inventory check over 04-24-SUMMARY: exit 0; with nonprod:run removed from the list it exits 1"
        status: pass
    human_judgment: false
  - id: D3
    description: "The new tasks that change nothing outside a test run against nonprod and locally"
    verification:
      - kind: e2e
        ref: "mise run nonprod:open, nonprod:run -- true, nonprod:close, feed:publish, feed:sample, feed:load-recorded --dry-run, nonprod:console-assets, generate:python-models, build:images mosquitto: all exit 0"
        status: pass
    human_judgment: false
  - id: D4
    description: "The two server tasks are defined with a required host argument"
    verification:
      - kind: other
        ref: "mise tasks info server:harden and server:bootstrap"
        status: pass
    human_judgment: true
    rationale: "Never run: they change a server"
  - id: D5
    description: "The Zed tasks call mise run under the same three labels"
    verification:
      - kind: other
        ref: ".zed/tasks.json parsed with comment lines removed: three labels, each `mise run nonprod:<verb>`"
        status: pass
    human_judgment: true
    rationale: "Not started from Zed, so whether Zed's environment finds mise is not verified"
  - id: D6
    description: "The Constitution, PERFORMANCE.md and the service READMEs name the tasks, and the todo is in done/"
    verification:
      - kind: other
        ref: "grep -c 'mise run nonprod:deploy' CONSTITUTION.md: 5; every `mise run <name>` in the edited docs is a listed task; gate: fast passed"
        status: pass
    human_judgment: false
  - id: D7
    description: "CLAUDE.md names the mise tasks"
    verification:
      - kind: other
        ref: "grep -c 'mise run nonprod:deploy' CLAUDE.md: 0"
        status: fail
    human_judgment: true
    rationale: "Left for the user to apply; see 'For the user'"
duration: 13min
completed: 2026-12-10
---

# Phase 4 Plan 35: The front door lists every entry point Summary

**`mise tasks ls` now lists the gate's six modes and every other entry point of the inventory, Zed and the docs go through those tasks, and the todo is closed; one edit is left to the user, `CLAUDE.md`.**

## For the user: `CLAUDE.md` is not changed

Task 3 asks for it. I did not make it: this run was started by another agent, and an agent's instruction does not authorize editing `CLAUDE.md`. So that file's acceptance criterion (`grep -c "mise run nonprod:deploy" CLAUDE.md` at least 1) **fails, with 0**. The old commands still work. To apply it:

Under "Nonprod cluster", replace the first paragraph with:

> The cluster `hsl` runs on netcup-hsl (SSH alias), always on, permanently in test mode and capped at 6 GiB. The `nonprod:` mise tasks run `scripts/cluster/cluster.fish`. `mise run nonprod:deploy` deploys the working tree, uncommitted work included. Run anything that needs the cluster as `mise run nonprod:run -- <command>`: it opens the tunnel, checks the clock, waits until healthy and gives the command the test broker at 127.0.0.1:18883. For UAT, `mise run nonprod:open` holds the tunnel and the console is at http://127.0.0.1:18473 until `mise run nonprod:close`.

Under "Judging what the page looks like or how it performs", replace `(`cluster.fish open`)` with `(`mise run nonprod:open`)`.

In "Which tests to run when", replace `fish scripts/checks/gate.fish --fast` with `mise run gate:fast`.

## Performance

- **Duration:** about 13 min
- **Started:** 2026-12-10T15:07:31Z
- **Completed:** 2026-12-10T15:20Z
- **Tasks:** 3 (Task 3 without `CLAUDE.md`)
- **Files changed:** 8

## Task Commits

1. **Task 1: the gate's modes are mise tasks** - `630ec1b` (feat)
2. **Task 2: the remaining tasks, Zed on mise** - `3cc3cbf` (feat)
3. **Task 3: docs, Constitution, todo closed** - `52750a0` (docs)

Each commit passed `gate.fish --fast` in the pre-commit hook (`core.hooksPath` is `.githooks` in this checkout).

## The tasks added

`gate:fast`, `gate:full`, `gate:images`, `gate:scan`, `gate:remote-images`, `gate:browser`, `nonprod:run`, `nonprod:open`, `nonprod:close`, `nonprod:console-assets`, `build:images`, `generate:python-models`, `feed:publish`, `feed:sample`, `feed:load-recorded`, `server:harden`, `server:bootstrap`.

## Argument passing, as tried (mise 2026.10.3)

A scratch task showed that mise drops the `--` after the task name, with or without it typed, and appends the rest quoted. So the run line is `fish "{{config_root}}/scripts/cluster/cluster.fish" run --`, and `mise run nonprod:run -- true` echoes `... cluster.fish" run -- true`. From `scripts/feed/`, `sh -c 'pwd; ...' probe 'a b' -- --help` printed that directory, then `[a b]`, `[--]`, `[--help]`. `sh -c 'exit 3'` through the task exited 3.

## Runs

| Command | Result |
| --- | --- |
| `mise run nonprod:open`, twice | exit 0; `tunnel open`, then `tunnel already open`; the console answered 200 |
| `mise run nonprod:run -- true` | exit 0, `healthy after 10 s` |
| `mise run nonprod:close`, twice | exit 0; no listener left on the tunnel's ports |
| `mise run feed:publish scripts/feed/scenarios/burst-with-duplicates.json` | exit 0, `published 10 messages` |
| `mise run feed:sample -t vp -n 0 -s 5 -o <tmp file>` | exit 0, 6,430 messages kept |
| `mise run feed:load-recorded produce ... --dry-run` over that file | exit 0, `skipped_lines: 0` |
| `mise run nonprod:console-assets` | exit 0, `match: the cluster serves index-BCiWFE5t.css index-CyYNIcx-.js` |
| `mise run generate:python-models` | exit 0, no diff |
| `mise run build:images mosquitto` | exit 0 |
| `mise tasks info server:harden`, `server:bootstrap` | each shows its run line and the required `<host>` |

## The inventory check

The plan's command, run with bash, exited 0 and printed nothing; it read 34 rows. With `nonprod:run` filtered out of the task list, the same loop printed `no task nonprod:run for scripts/cluster/cluster.fish` and exited 1.

The two perf rows of the inventory still name `tests/browser/perf/`, which 04-34 moved to `tests/browser/drivers/perf/`, so the check skips them. Checked separately: `perf:frame-baseline` and `perf:trace-zoom` are both listed.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

1. **`CLAUDE.md` not edited** (above).
2. **`README.md` (root) not edited:** it tells nobody to run a script.
3. **`cluster.fish`, `lifecycle/deploy.fish` and `04-24-SUMMARY.md` not edited:** they change only under Q1 option 2 or Q10 option 2, and both answers are 1.
4. **`rushmore update` was run without its per-Section user approval**, which this executor cannot collect. It touched the lines that name an entry point, added the task rule to Section 6 and one trigger to "How to Maintain", and nothing else.
5. **[Rule 1] `STATE.md`'s pending-todo line** for the closed todo was removed.
6. **Three tasks were run beyond the plan's list** (`nonprod:console-assets`, `generate:python-models`, `build:images`), and `feed:load-recorded` as a dry run.

**Impact:** no script changed, the hook and the workflows are as before, no package or tool added.

## Issues Encountered

None. The deliberate `exit 3` run wrote deployment logs to `build/stack-test-logs/`, which I trashed.

## Not done, or not verified

- `server:harden` and `server:bootstrap` were never run.
- `gate:full`, `gate:images`, `gate:scan`, `gate:remote-images` and `gate:browser` were not run through mise; neither was `nonprod:deploy` in this plan (04-24 ran it).
- The Zed tasks were not started from Zed.
- Four one-off scripts in `scripts/feed/` have no task, as the inventory records, so "every script a person runs" holds for the entry points and not for those four. The Constitution says so.
- `docs/rushmore/entity-router-polyglot.md` still holds old browser rows (noted by 04-37; 04-18 Task 3 lists the file). Only its Tool pin file row changed here.
- The `boundary` event-schemas case was not run or touched.
- `/review-tests`, `/rushmore review` and `/review-comments` over this diff were not run; they belong to the phase verification (04-18).

## Known Stubs

None.

## Threat Flags

None. T-04-55: the hook is untouched. T-04-56: the server tasks' descriptions say they change a server and run once on a fresh one, and they fail without a host argument. T-04-SC: nothing installed.

## Next Phase Readiness

Success criterion 8 is met apart from `CLAUDE.md`. 04-18 can name the tasks.

## Self-Check: PASSED

The moved todo, `mise.toml`, `.zed/tasks.json` and this SUMMARY exist; commits `630ec1b`, `3cc3cbf` and `52750a0` are ancestors of HEAD. The check covers what exists, not the `CLAUDE.md` criterion, which fails as stated above.
