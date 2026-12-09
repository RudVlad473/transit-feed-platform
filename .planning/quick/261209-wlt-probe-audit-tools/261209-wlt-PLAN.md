---
phase: 261209-wlt
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - scripts/dev/run_logged.fish
  - mise.toml
  - docs/engineering-practices/CONSTITUTION.md
autonomous: true
requirements: []

estimate:
  tokens: 60000
  raw_tokens: 60000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "`mise run dev:logged <log-name> -- <command>` writes the command's whole output to `build/<log-name>.log` and prints only one memory-and-load line before the run, then `exit <status> after <seconds> s, log <path>`, then the log's last 20 lines containing `FAIL` (the log's last 15 lines when the command failed and no line contains `FAIL`), and exits with the command's own status"
    - "`fish scripts/dev/run_logged.fish <log-name> -- <command>` does the same without mise; a missing log name or command, or a log name that would leave `build/` (`../x`), exits 2 with a usage line"
    - "`mise run dev:diagram <file>` renders every mermaid block of the Markdown file to PNG under `build/diagrams/<file name without .md>/` and prints each PNG's absolute path, one per line, as its whole stdout; a parse error exits 1, a file with no mermaid block exits 1, a missing file exits 2"
    - "Both tasks are in a new task class `dev:`, listed by `mise tasks ls`; no line that `mise.toml` had at d13afdc is changed or removed; Constitution Section 1 names the `dev/` scripts group and the `dev:` class"
    - "Each script and task ran for real in a failing case first and then a clean case, and the SUMMARY quotes each run's printed lines and exit status in that order"
  prohibitions:
    - "No edit to `scripts/checks/gate.fish` (plan 04-37 edits it), `tests/browser/`, `shared/base/`, `scripts/cluster/**`, `CLAUDE.md`, or any other file in the `files_modified` of plans 04-33 to 04-37 except the two this plan names and why (`mise.toml` append only, one Constitution Section 1 clause)"
    - "No new package or tool is installed; no test file is added (both tools only drive `merman-cli` or a command, and a failure is visible at once: running them for real is the test)"
  artifacts:
    - path: scripts/dev/run_logged.fish
      provides: "the run-logged helper behind `dev:logged`, at most about 40 lines"
    - path: mise.toml
      provides: "the `dev:logged` and `dev:diagram` task tables, appended after the existing tasks"
      contains: "tasks.\"dev:diagram\""
  key_links:
    - from: mise.toml
      to: scripts/dev/run_logged.fish
      via: "`[tasks.\"dev:logged\"]` runs `fish scripts/dev/run_logged.fish` with the arguments mise appends"
      pattern: "run_logged.fish"
    - from: docs/engineering-practices/CONSTITUTION.md
      to: mise.toml
      via: "Section 1's `scripts/` groups name `dev/` and the `dev:` task class"
      pattern: "dev:"
---

<objective>
Two repository tools that replace hand-typed sequences found by the probe audit of 2026-12-09: `mise run dev:logged
<log-name> -- <command>` in place of `cmd > x.log 2>&1; echo exit; grep FAIL` (258 occurrences: 97 around `gate.fish`,
111 around `cluster.fish`, 105 around browser runs, overlapping), and `mise run dev:diagram <markdown file>` in place of
the mktemp, `merman-cli batch` and awk sequence (60 occurrences).

Purpose: one short command per run, whose output fits a session's context, instead of a three-part shell line rebuilt
every time.
Output: `scripts/dev/run_logged.fish` and its task, the `dev:diagram` task (no script), one Constitution Section 1
clause, and a SUMMARY with each tool's failing and clean runs.
</objective>

## Decisions taken in planning (each checked 2026-12-09 at d13afdc)

**The gate cannot be the fix, so the helper is written.** The brief asked to check first whether
`scripts/checks/gate.fish` already prints, per run, the exit code, elapsed seconds and the last FAIL lines. It prints
`PASS <step>` or `FAIL <step> (exit <status>)` per step (`step`, lines 63-73) and `gate: <mode> failed: <steps>` with
exit 1 at the end (lines 550-554), but no elapsed time and no memory or load line, and it runs only its own steps: the
111 `cluster.fish` and 105 browser occurrences wrap commands the gate does not run (`cluster.fish run -- <spec>`, single
Playwright files). A gate change would cover at most the 97 gate occurrences, and `gate.fish` is in plan 04-37's
`files_modified`. So: one helper, which also wraps gate runs (`mise run dev:logged gate-fast -- fish scripts/checks/gate.fish --fast`).

**`mise.toml` and the Constitution are edited although plans 04-34, 04-35 and 04-37 list them.** The brief asks for mise
tasks (they live in `mise.toml`) and for `rushmore update` (it writes the Constitution), and also says not to touch files
those plans edit. The specific asks win, at the smallest footprint: two tables appended after the last task of
`mise.toml`, no existing line changed, and one clause in Section 1. None of those plans' acceptance counts reads a `dev:`
table (they count `gate:`, `browser:`, `look`, `nonprod:run` and `perf:`), and they run after this plan, reading the file
fresh. Task 1's precondition stops the run if either file holds another session's uncommitted edit. This is the open
decision reported to the user; the alternatives are in the planner's return.

**Task names: a new class `dev:`.** 04-24-SUMMARY's Task column uses `scope:verb` with the scopes `nonprod`, `gate`,
`feed`, `generate`, `server`, `perf`, `build`, and plan 04-37 adds `browser:`. Each scope names what the task acts on
(the cluster, the checks, the test feed). These two act on a working session's own commands and files, and none of
those scopes fits, so they form a new class `dev:` ("tools a working session runs around one command or one file; no
gate step or deploy runs them"): `dev:logged` and `dev:diagram`. Plan 04-35's check reads only the rows the inventory
lists, so two tasks it does not list keep it valid. The helper sits in `scripts/dev/`, because Constitution Section 1
groups `scripts/` by purpose and none of the existing groups fits; the brief's `scripts/run_logged.fish` would be the one
file outside a group.

**`dev:diagram` is a task with no script.** Constitution Section 5 asks for the existing means first, and `merman-cli`
plus a mise task covers it. Observed with merman-cli on this machine: `merman-cli batch <file> --output-dir <dir> -f png`
writes `<stem>-<n>.png` per block into a directory it owns (with `.merman-manifest.json`, `.merman.lock` and a rewritten
copy of the file), removes the PNG of a block that is gone on a rerun, writes its progress lines to stderr, exits 1 on a
parse error naming line and column, 2 on a missing file, and 0 with "No mermaid charts found" for a file with no block;
it reads tilde fences (`~~~mermaid`) as well as backtick fences. A scratch mise config with `usage = 'arg "<file>"'`,
`shell = "fish -c"` and the five-statement `run` of Task 2 behaved as specified: `$usage_file` set, no argument
appended, a file name with a space rendered, exit statuses passed through by `mise run`, and a missing argument refused
by mise ("Missing required arg: <file>", exit 1).

**`dev:logged` gets no usage spec.** Observed with mise 2026.10.3: without one, mise appends the arguments to an inline
`run`, quoted for the shell, and drops the first `--` (`mise run t gate -- fish -c 'echo hi'` reached the command as
`gate fish -c 'echo hi'`). A variadic usage argument would arrive as one shell-quoted string that fish would have to
eval. So the helper accepts `<log-name> [--] <command...>`. mise's own `[task] $ ...` echo goes to stderr, so a task's
stdout is the task's output alone.

**Known limit kept as the brief wrote it:** `build/diagrams/<file name>/` makes two files with one name share a
directory, and this repository has such a pair (`docs/diagrams/system/position-flow.dfd.md` and
`docs/diagrams/domain/position-flow.dfd.md`): the later render replaces the earlier. Earlier sessions avoided it by
naming the directory after the parent folder (`build/diagrams/system/`, `build/diagrams/domain/`, both still in
`build/`). The SUMMARY states this limit.

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/ENGINEERING_PREFERENCES.md
@mise.toml
@scripts/checks/gate.fish
@.planning/phases/04-live-map-hardening/04-24-SUMMARY.md
</context>

<tasks>

<task type="tracer">
  <name>Task 1: `mise run dev:logged <log-name> -- <command>` logs a run and prints its exit status, seconds and FAIL lines</name>
  <files>scripts/dev/run_logged.fish, mise.toml</files>
  <precondition>`git status --porcelain -- mise.toml docs/engineering-practices/CONSTITUTION.md` prints nothing (no other session holds an uncommitted edit to the two shared files); otherwise stop and report.</precondition>
  <read_first>
    - scripts/checks/gate.fish lines 1-16 (shebang, header, `git rev-parse --show-toplevel`), 63-73 (`step`: the `FAIL <step> (exit <status>)` line the helper surfaces) and 550-554 (the closing summary)
    - docs/engineering-practices/CONSTITUTION.md line 18 (Section 1, `scripts/` grouped by purpose) and line 325 (Section 5: existing tool first; the script's header names what was tried)
    - mise.toml from line 37 (the front-door comment and the `nonprod:` tables: description names the usage and the script path)
  </read_first>
  <action>
Write `scripts/dev/run_logged.fish` (`#!/usr/bin/env fish`, at most about 40 lines with the header). The header says what it does, both call forms (`mise run dev:logged <log-name> -- <command>` and `fish scripts/dev/run_logged.fish <log-name> -- <command>`), that mise drops the first `--` so the `--` is optional, and per Constitution Section 5 what was tried: `gate.fish`'s step lines (an exit status per step but no elapsed time, and only its own steps), fish's `time` (elapsed time only), `tee` (the log only), and moreutils' `chronic` (not installed; a new tool needs the user's approval). Behaviour, in order:
- The first argument is the log name. It must match `^[A-Za-z0-9][A-Za-z0-9._-]*$`, so the log cannot land outside `build/` (T-wlt-01). If the second argument is exactly `--`, drop it; the rest is the command. A missing log name, a missing command or a bad log name prints one usage line to stderr and exits 2.
- The log is `<repository root>/build/<log-name>.log`. Get the root with `git rev-parse --show-toplevel` as `gate.fish` does, and create `build/` if it is missing. Run the command from the caller's directory; through mise that directory is the repository root.
- Before the run, print one line to stdout: `free -m`'s `Mem:` row, then `load` and the first three fields of `/proc/loadavg`.
- Run the command as `$cmd` (fish runs a list's first element as the command, as `step` does with `$argv[2..-1]`), with stdout and stderr both going to the log. Keep its status. Measure elapsed time with `date +%s.%N` before and after, and print it with `printf '%.1f'`, because `math --scale 1` drops a trailing `.0` (seen: `2.04` printed as `2`).
- After the run, print `exit <status> after <seconds> s, log <absolute log path>`, then the last 20 log lines that contain `FAIL` (case-sensitive, so the gate's `FAIL <step>` and pytest's or Gradle's `FAILED` both match). If the command failed and no line matched, print one line saying the log has no FAIL line, then the log's last 15 lines. This fallback is a planning choice: Playwright's list reporter marks failures with a cross and `N failed`, never `FAIL`, so the 105 browser runs would otherwise print nothing to act on. Exit with the command's status.
Run `fish -n` on the script.

Append to the end of `mise.toml`, after `[tasks."nonprod:stream"]`, without changing any existing line (plans 04-34, 04-35 and 04-37 edit this file later):
- a comment line naming the class: the `dev:` tasks are tools a working session runs around one command or one file, and no gate step or deploy runs them;
- `[tasks."dev:logged"]` with a description in the style of the `nonprod:` tasks: what it does, `mise run dev:logged <log-name> -- <command>`, and `(scripts/dev/run_logged.fish)`;
- `run = "fish scripts/dev/run_logged.fish"`. Add no usage spec (see "Decisions taken in planning").

Prove it, failing direction first, and record each run's printed lines and exit status in the SUMMARY in the order run:
1. The failing run with FAIL lines (the first verify's `wlt-fail` command).
2. The failing run without FAIL lines (`wlt-nofail`).
3. The two usage errors.
4. The clean run through mise with `sleep 2`, whose seconds give a floor (at least 2.0).
5. The real case, which is also the pre-commit check in CLAUDE.md's table: `mise run dev:logged gate-fast -- fish scripts/checks/gate.fish --fast`.
Each fixture builds its marker text at run time (`string repeat`, `string upper`), so mise's stderr echo of the command line, or the command line itself, can never satisfy a grep. Then `git add -N scripts/dev/run_logged.fish` and `git commit -- scripts/dev/run_logged.fish mise.toml`. The hook runs `gate.fish --fast`; never use `--no-verify`, and do not commit through `gsd-tools query commit`, which kills a commit at 30 s.
  </action>
  <verify>
    <automated>fish -n scripts/dev/run_logged.fish && { fish scripts/dev/run_logged.fish wlt-fail -- fish -c 'echo (string repeat -n 3 z); echo (string upper fail) demo; exit 3' > build/wlt-fail.out; test $? -eq 3; } && grep -q "^Mem:.*load" build/wlt-fail.out && grep -q "^exit 3 after" build/wlt-fail.out && grep -q "FAIL demo" build/wlt-fail.out && grep -q zzz build/wlt-fail.log && ! grep -q zzz build/wlt-fail.out</automated>
    <fails_when>the script does not parse, the exit status is not the command's 3, the memory-and-load line or the summary line is missing, the FAIL line is not printed, or the command's other output is printed instead of only logged</fails_when>
    [VALIDATED: bash -n exit 0; red at d13afdc, where the script does not exist]
    <automated>{ fish scripts/dev/run_logged.fish wlt-nofail -- fish -c 'echo (string repeat -n 2 q)last; exit 4' > build/wlt-nofail.out; test $? -eq 4; } && grep -q qqlast build/wlt-nofail.out && { fish scripts/dev/run_logged.fish > /dev/null 2>&1; test $? -eq 2; } && { fish scripts/dev/run_logged.fish ../wlt -- true > /dev/null 2>&1; test $? -eq 2; } && mise run dev:logged wlt-pass -- sleep 2 > build/wlt-pass.out && grep -Eq "^exit 0 after [2-9]\.[0-9] s" build/wlt-pass.out && test -f build/wlt-pass.log</automated>
    <fails_when>a failed run with no FAIL line shows nothing of the log, a usage error does not exit 2, a log name with `../` is accepted, the task is missing from mise, or the clean run's seconds are under 2.0 or its exit is not 0</fails_when>
    [VALIDATED: bash -n exit 0; red at d13afdc]
  </verify>
  <acceptance_criteria>
    - `grep -c 'tasks."dev:logged"' mise.toml` [HEAD=0 EXPECT>=1 @d13afdc]
    - `grep -c 'run_logged.fish' mise.toml` [HEAD=0 EXPECT>=1 @d13afdc]
    - `scripts/dev/run_logged.fish` has at most 45 lines (`wc -l`; absent at d13afdc).
    - `git diff d13afdc -- mise.toml` shows no removed line: every line it changes starts with `+`.
    - The SUMMARY quotes the five runs in the order run, failing first, with each exit status, and the gate run's printed lines.
  </acceptance_criteria>
  <done>A run of any command is one line to type, its full output sits in `build/<log-name>.log`, and what is printed is the memory and load before it and the exit status, seconds and FAIL lines after it.</done>
</task>

<task type="auto">
  <name>Task 2: `mise run dev:diagram <file>` renders a Markdown file's mermaid blocks to PNGs, and the Constitution names the `dev:` class</name>
  <files>mise.toml, docs/engineering-practices/CONSTITUTION.md</files>
  <read_first>
    - mise.toml as Task 1 left it (the `dev:` comment line and `dev:logged`)
    - docs/engineering-practices/CONSTITUTION.md line 18 (Section 1's `scripts/` groups) and "How to Maintain"
    - `merman-cli batch --help` (input, `-o/--output-dir`, `-f/--format png`)
  </read_first>
  <action>
Append `[tasks."dev:diagram"]` after `dev:logged` in `mise.toml`, again without changing any existing line, with no script (Constitution Section 5: `merman-cli` plus a mise task is the existing means, see "Decisions taken in planning"):
- a description: it renders every mermaid block of a Markdown file to PNG under `build/diagrams/<file name>/` and prints each PNG's path, with `mise run dev:diagram <file>`;
- `usage = 'arg "<file>" help="..."'`, whose help says the path is read from the repository root;
- `shell = "fish -c"`;
- a multi-line literal `run` of about five fish statements:
  1. Set the directory to `build/diagrams/` plus `path basename -E $usage_file`, which drops every directory part, so the output stays under `build/diagrams/` (T-wlt-03).
  2. Run `merman-cli batch $usage_file --output-dir <directory> -f png` and exit with its status if it fails. merman's progress lines go to stderr.
  3. Collect `<directory>/*.png`.
  4. With none, print `dev:diagram: no mermaid block in <file>` to stderr and exit 1, because a render that found nothing proves nothing, as the gate's steps hold.
  5. Print each PNG's absolute path, one per line (`$PWD/` prefixed; the task runs at the repository root).
This exact shape ran in a scratch config during planning; keep to it unless a run shows otherwise, and record any change.

Prove it, failing direction first, recording each command, its stderr's deciding line and its exit status in the SUMMARY in the order run. The first verify writes the two fixtures in `build/` (ignored by git) on every run: `build/wlt-bad.md`, one tilde-fenced mermaid block holding a flowchart whose only edge has an arrow and no target node, and `build/wlt-none.md`, a heading and no block. Then:
- `mise run dev:diagram build/wlt-bad.md` exits 1 with merman's parse error.
- `mise run dev:diagram build/wlt-none.md` exits 1 with the task's own message.
- `mise run dev:diagram build/wlt-missing.md` exits 2.
- `mise run dev:diagram` with no argument is refused by mise.
- The clean case, `mise run dev:diagram docs/diagrams/system/position-flow.dfd.md`, prints one absolute path. Read that PNG and say in one line what it shows, so "rendered" means a diagram was seen and not only that a file exists.
State the shared-directory limit for same-named files in the SUMMARY.

Then the Constitution. Run `rushmore update` with the Skill tool, because a script and two tasks were added. Keep only changes that describe this plan's work. The one rule no tool holds that changed is Section 1's grouping of `scripts/`: add `dev/` to that list. The added text names the `dev:` mise task class (tools a working session runs around one command or one file, which no gate step or deploy runs) and says `run_logged.fish` is the script behind `dev:logged`, while `dev:diagram` is a task over `merman-cli` with no script. Section 1's Command stays `none`, and no other Command or entry-point line changes. What each task does is defined by its description in `mise.toml`; do not repeat it in the Constitution (CLAUDE.md: a tool's config is its definition).

Run `mise run dev:logged gate-fast-2 -- fish scripts/checks/gate.fish --fast`, record its printed lines, and commit with `git commit -- mise.toml docs/engineering-practices/CONSTITUTION.md` (the hook runs the gate; no `--no-verify`). Finally `trash-put` exactly the files this plan's runs created: `build/wlt-*`, `build/diagrams/wlt-bad`, `build/diagrams/wlt-none` and `build/diagrams/position-flow.dfd` (only the ones that exist; never `build/diagrams/system` or `build/diagrams/domain`, which other sessions left). Keep `build/gate-fast.log` and `build/gate-fast-2.log`, because the SUMMARY quotes them.
  </action>
  <verify>
    <automated>mise tasks info dev:diagram > /dev/null && printf '%s\n' '# bad' '' '~~~mermaid' 'flowchart LR' '  a -->' '~~~' > build/wlt-bad.md && printf '%s\n' '# none' > build/wlt-none.md && { mise run dev:diagram build/wlt-bad.md > /dev/null 2> build/wlt-bad.err; test $? -eq 1; } && grep -q "parse error" build/wlt-bad.err && { mise run dev:diagram build/wlt-none.md > /dev/null 2> build/wlt-none.err; test $? -eq 1; } && grep -q "no mermaid block in build/wlt-none.md" build/wlt-none.err && { mise run dev:diagram build/wlt-missing.md > /dev/null 2>&1; test $? -eq 2; } && mise run dev:diagram docs/diagrams/system/position-flow.dfd.md > build/wlt-diagram.out && test "$(wc -l < build/wlt-diagram.out)" -eq 1 && file "$(cat build/wlt-diagram.out)" | grep -q "PNG image"</automated>
    <fails_when>the task is missing, a broken block or a file with no block does not exit 1 with its message, a missing file does not exit 2, or the clean render does not print exactly one path to a PNG file</fails_when>
    [VALIDATED: bash -n exit 0; red at d13afdc, where `mise tasks info dev:diagram` fails first]
    <automated>git diff --name-only d13afdc -- . ':!.planning' > build/wlt-changed.txt && test "$(sort build/wlt-changed.txt | tr '\n' ' ')" = "docs/engineering-practices/CONSTITUTION.md mise.toml scripts/dev/run_logged.fish " && test "$(grep -c 'tasks."dev:' mise.toml)" -ge 2 && test "$(grep -c 'dev:logged' docs/engineering-practices/CONSTITUTION.md)" -ge 1</automated>
    <fails_when>a file outside the three named ones changed (outside `.planning/`), either task table is missing, or the Constitution does not name the class</fails_when>
    [VALIDATED: bash -n exit 0; red at d13afdc, where the diff is empty]
  </verify>
  <acceptance_criteria>
    - `grep -c 'tasks."dev:diagram"' mise.toml` [HEAD=0 EXPECT>=1 @d13afdc]
    - `grep -c 'dev:logged' docs/engineering-practices/CONSTITUTION.md` [HEAD=0 EXPECT>=1 @d13afdc]
    - `grep -c '`dev/`' docs/engineering-practices/CONSTITUTION.md` [HEAD=0 EXPECT>=1 @d13afdc]
    - `git diff d13afdc -- mise.toml` still shows no removed line.
    - The SUMMARY quotes the four failing runs before the clean one, the line describing the rendered PNG, the same-name limit, and the second gate run's printed lines.
  </acceptance_criteria>
  <done>A Markdown file's diagrams are one command away as PNG paths a session can Read, the `dev:` class is recorded where the scripts are grouped, and no test artifact is left in `build/`.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Caller to `run_logged.fish` | The log name argument becomes a file path under `build/`; the command is the caller's own and runs with the caller's rights |
| Caller to `dev:diagram` | The file argument is read by `merman-cli`; its stem names a directory under `build/diagrams/` |
| This plan to plans 04-34, 04-35, 04-37 | Two files those plans also edit (`mise.toml`, the Constitution) |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-wlt-01 | Tampering | `run_logged.fish` log path built from the log name argument | low | mitigate | The log name must match `^[A-Za-z0-9][A-Za-z0-9._-]*$`, so the log is always `build/<log-name>.log`; Task 1's verify runs `../wlt` and requires exit 2 |
| T-wlt-02 | Information disclosure | `build/<log-name>.log` holding a command's whole output | low | accept | `build/` is ignored by git (`.gitignore` line 20); a log holds what the terminal would have shown, like the 200-odd logs already in `build/` |
| T-wlt-03 | Tampering | `dev:diagram` writing into `build/diagrams/<stem>/` | low | accept | `path basename -E` drops every directory part, so the output stays under `build/diagrams/`; merman owns that directory and replaced only its own earlier PNG on a rerun (observed); the caller is the operator of a local tool |
| T-wlt-04 | Tampering | edits to `mise.toml` and the Constitution, which plans 04-34, 04-35 and 04-37 also edit | medium | mitigate | Task 1's precondition stops on an uncommitted edit to either file; `mise.toml` is appended to with no existing line changed (a criterion in both tasks); the Constitution gets one Section 1 clause; none of those plans' counts reads a `dev:` table |
| T-wlt-SC | Tampering | npm/pip/cargo installs | high | mitigate | No package or tool is installed: `merman-cli`, `mise` and `fish` are already on the machine |
</threat_model>

<verification>
- All four automated verifies pass, and `mise tasks ls` lists `dev:diagram` and `dev:logged`.
- `git diff --name-only d13afdc` outside `.planning/` is exactly `scripts/dev/run_logged.fish`, `mise.toml` and `docs/engineering-practices/CONSTITUTION.md`.
- The project's Review rule (CLAUDE.md) applies to this diff: `rushmore` Mode Review, and `review-comments` (diff scope, against d13afdc), because the script's header and the `mise.toml` comment line are comments. No test file is added, so `review-tests` does not apply. The SUMMARY says whether each ran.
</verification>

<success_criteria>
- `mise run dev:logged <log-name> -- <command>` and `mise run dev:diagram <file>` each replace their hand-typed sequence, each proven by real runs failing first and then clean, and nothing outside the three named files changed.
</success_criteria>

<output>
Create `.planning/quick/261209-wlt-probe-audit-tools/261209-wlt-SUMMARY.md` when done
</output>
