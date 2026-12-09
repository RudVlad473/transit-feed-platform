---
phase: 261209-wlt
plan: 01
subsystem: dev-tooling
tags: [fish, mise, merman-cli, logging, diagrams]

requires: []
provides:
  - "`mise run dev:logged <log-name> -- <command>`: whole output to build/<log-name>.log, one memory-and-load line, then exit status, seconds and FAIL lines"
  - "`mise run dev:diagram <file>`: every mermaid block of a Markdown file as PNG under build/diagrams/<file name>/, one absolute path per line"
  - "the `dev:` task class and the `scripts/dev/` group, recorded in Constitution Section 1"
affects: [plans 04-34, 04-35, 04-37 (they also edit mise.toml and the Constitution; none reads a dev: table)]

actuals:
  tokens: 900          # chars/4 over the diff: 1731 (script) + about 1500 (mise.toml additions) + about 330 (Constitution clause)
  tasks: 2
  commits: 3           # MEASURED ebb829f..429f8da; 2 are this plan's task commits, 1 (7e1895c, docs(04-34)) is another session's, see Notes
plan_head_before: ebb829f02e302d835c3d21a82e38855babb0b8ff
plan_head_after: 429f8da46f0ed88feb005b426799a677ea888230

tech-stack:
  added: []
  patterns: ["a mise task over an existing CLI with no script (dev:diagram); a fish helper only where the task needs logic (dev:logged)"]

key-files:
  created: [scripts/dev/run_logged.fish]
  modified: [mise.toml, docs/engineering-practices/CONSTITUTION.md]

key-decisions:
  - "Orchestrator's answers to the planner's three questions, taken under the user's standing instruction to continue without asking (2026-12-09), not the user's own: Q1 option 1 (mise.toml appended to with no existing line changed, one Constitution clause, precondition checked), Q2 option 1 (task class `dev:`, helper in scripts/dev/), Q3 option 1 (diagram folder named by file name as specified)"

requirements-completed: []
status: complete
---

# Phase 261209-wlt Plan 01: Probe-audit tools Summary

`mise run dev:logged` replaces the hand-typed `cmd > x.log 2>&1; echo exit; grep FAIL` line with one command, and `mise run dev:diagram` replaces the mktemp, `merman-cli batch` and awk sequence; each was run for real, failing cases first.

## What was built

- `scripts/dev/run_logged.fish` (41 lines): the log name must match `^[A-Za-z0-9][A-Za-z0-9._-]*$`; an optional `--` is dropped; the log is `<repo root>/build/<log-name>.log`; before the run it prints the `Mem:` row and `load` with the first three `/proc/loadavg` fields; after it, `exit <status> after <seconds> s, log <path>`, then the last 20 lines containing `FAIL`, or, for a failed run with none, a notice and the log's last 15 lines. It exits with the command's own status.
- `mise.toml`: a `dev:` comment line, `[tasks."dev:logged"]` (`run = "fish scripts/dev/run_logged.fish"`, no usage spec) and `[tasks."dev:diagram"]` (usage `arg "<file>"`, `shell = "fish -c"`, a seven-line `run` over `merman-cli batch ... -f png`), all appended after `nonprod:stream`. `git diff d13afdc -- mise.toml` has no removed line (0 counted).
- `docs/engineering-practices/CONSTITUTION.md` Section 1: `dev/` added to the `scripts/` groups, with the `dev:` task class and which tool is a script and which a task. Section 1's Command stays `none`; no other Command or entry-point line changed. `rushmore update` was run as the skill; its `update.md` says to touch only the affected Section, and "How to Maintain" needed no new trigger.

## Proof runs (failing direction first)

The first verify of Task 1 and the validation notes in the plan record the pre-change red (the script and tasks do not exist at d13afdc). Runs, in the order run:

**dev:logged**

1. Failing with a FAIL line: `fish scripts/dev/run_logged.fish wlt-fail -- fish -c 'echo (string repeat -n 3 z); echo (string upper fail) demo; exit 3'`
   ```
   Mem: 8940 4271 654 143 4360 4668 load 0.04 0.39 1.93
   exit 3 after 0.0 s, log /home/andre/dev/transit-feed-platform/build/wlt-fail.log
   FAIL demo
   ```
   status 3. The `zzz` line is in the log and not on stdout (verify 1 passed).
2. Failing with no FAIL line (`wlt-nofail`, `exit 4`):
   ```
   Mem: 8940 4272 653 143 4360 4668 load 0.04 0.39 1.93
   exit 4 after 0.0 s, log .../build/wlt-nofail.log
   no FAIL line in the log; its last 15 lines:
   qqlast
   ```
   status 4.
3. Usage errors: no arguments, `../wlt -- true`, and a log name with no command each printed `usage: run_logged.fish <log-name> [--] <command...>   (log-name: letters, digits, . _ -)` to stderr and exited 2. No `wlt.log` appeared outside `build/`.
4. Clean run through mise: `mise run dev:logged wlt-pass -- sleep 2`
   ```
   [dev:logged] $ fish scripts/dev/run_logged.fish wlt-pass sleep 2
   Mem: 8940 4333 592 143 4360 4607 load 0.04 0.38 1.92
   exit 0 after 2.0 s, log /home/andre/dev/transit-feed-platform/build/wlt-pass.log
   ```
   status 0; the seconds meet the 2.0 floor. Both automated verifies of Task 1 printed PASS.
5. Real case, `mise run dev:logged gate-fast -- fish scripts/checks/gate.fish --fast`:
   ```
   [dev:logged] $ fish scripts/dev/run_logged.fish gate-fast fish scripts/checks/gate.fish --fast
   Mem: 8940 4288 637 143 4360 4651 load 0.03 0.37 1.90
   exit 0 after 60.6 s, log /home/andre/dev/transit-feed-platform/build/gate-fast.log
   ```
   status 0, no FAIL line, so none printed.

The second gate run (`gate-fast-2`, before the Task 2 commit):
```
[dev:logged] $ fish scripts/dev/run_logged.fish gate-fast-2 fish scripts/checks/gate.fish --fast
Mem: 8940 4338 1015 143 3932 4602 load 1.45 1.21 1.97
exit 0 after 56.7 s, log /home/andre/dev/transit-feed-platform/build/gate-fast-2.log
```
Both commits also ran the gate through the pre-commit hook (`gate: fast passed`).

**dev:diagram** (fixtures `build/wlt-bad.md` with one tilde-fenced `flowchart LR` block whose only edge has no target, and `build/wlt-none.md` with a heading only)

1. `mise run dev:diagram build/wlt-bad.md`: stdout empty, exit 1; stderr's deciding line `Markdown chart 1 at line 3, column 1: Diagram parse error (flowchart-v2): unexpected end of input; expected node identifier, edge label`.
2. `mise run dev:diagram build/wlt-none.md`: stdout empty, exit 1; deciding line `dev:diagram: no mermaid block in build/wlt-none.md` (merman itself exited 0 with "No mermaid charts found in Markdown input").
3. `mise run dev:diagram build/wlt-missing.md`: exit 2; `Input file "build/wlt-missing.md" doesn't exist`.
4. `mise run dev:diagram` with no argument: refused by mise, exit 1, `Missing required arg: <file>`.
5. Clean: `mise run dev:diagram docs/diagrams/system/position-flow.dfd.md` printed one line on stdout, `/home/andre/dev/transit-feed-platform/build/diagrams/position-flow.dfd/position-flow.dfd-1.png`, exit 0 (merman's progress lines went to stderr). The PNG was read: it is the system data-flow diagram, with the HSL broker and the test broker feeding `hfp-feed-ingest`, the Kafka logs and the refinement processor leading to `console-server` and the browser, and the Prometheus and Fluent Bit telemetry group on the right. The automated verify (`file` reports a PNG image, exactly one line) printed PASS.
6. Scope verify: `git diff --name-only d13afdc -- . ':!.planning'` is exactly the three named files; `grep -c 'tasks."dev:' mise.toml` is 2; `dev:logged` appears in the Constitution; `` `dev/` `` appears once; `mise tasks ls` lists both tasks.

Directions: the failing cases were run before the clean ones as listed. The pre-change red (script and tasks absent at d13afdc) is the plan's own validation, not re-run by me against a checkout of d13afdc.

## Known limit (Q3)

`dev:diagram` names the output folder by the file name without `.md`, so two files with one name share a folder and the later render replaces the earlier. This repository has such a pair: `docs/diagrams/system/position-flow.dfd.md` and `docs/diagrams/domain/position-flow.dfd.md` both render into `build/diagrams/position-flow.dfd/`. Earlier sessions used `build/diagrams/system/` and `build/diagrams/domain/` (both still in `build/`, untouched).

## Deviations from Plan

None - plan executed as written. Two observations that changed nothing:
- `dev:logged` prints `0.0 s` for an instant command; the `sleep 2` run is the floor check the plan asked for.
- mise echoes only the first line of `dev:diagram`'s multi-line `run` to stderr.

## Notes

- Commit count: the measured `commits: 3` includes `7e1895c docs(04-34): plan the move of the browser perf scripts into drivers/perf`, made by another session between my two task commits. It touches neither `mise.toml` nor the Constitution. This plan's own task commits are `52676ad` and `429f8da`; the plan file itself is `ebb829f` (made before the ledger base).
- The precondition (no uncommitted edit to `mise.toml` or the Constitution) held at the start: the status check printed nothing.
- An unrelated modified `04-34-PLAN.md` appeared in the working tree during the run; it was left alone and was committed by its own session.
- Not run by me: `rushmore` Mode: Review and `review-comments` (diff scope, against d13afdc), which the plan's verification section lists for this diff (the script's header and the `mise.toml` comment line are comments). `review-tests` does not apply: no test file was added. They are left to the phase or quick-task review step.
- Cleanup: the plan's `build/wlt-*` files, `build/diagrams/wlt-*` and `build/diagrams/position-flow.dfd` were moved to the trash; `build/gate-fast.log` and `build/gate-fast-2.log` are kept, as quoted above.

## Known Stubs

None.

## Threat Flags

None: no new endpoint, auth path or trust boundary beyond the plan's register (T-wlt-01 mitigated by the log-name pattern and proven by the `../wlt` run; T-wlt-04 held by the precondition and the append-only `mise.toml` diff).

## Open decisions for the user

None left open. The three planner questions were answered by the orchestrator (see key-decisions); the user may reverse any of them (task class name, script folder, diagram folder naming).
