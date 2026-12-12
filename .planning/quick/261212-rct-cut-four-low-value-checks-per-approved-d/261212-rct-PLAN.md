---
phase: quick-261212-rct
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - scripts/checks/gate.fish
  - scripts/checks/check_python_pins.py
  - pyproject.toml
  - services/hfp-feed-ingest/pyproject.toml
  - services/refinement-processor/pyproject.toml
  - sgconfig.yml
  - scripts/checks/ast-grep/rule-tests/no-sql-condition-string-test.yml
  - scripts/checks/ast-grep/rule-tests/no-sql-entry-point-test.yml
  - scripts/checks/ast-grep/rule-tests/no-sql-text-test.yml
  - scripts/checks/ast-grep/rule-tests/no-stream-io-in-core-test.yml
  - scripts/checks/ast-grep/rule-tests/use-case-starts-no-query-test.yml
  - scripts/cluster/deploy/check_console_assets.fish
  - mise.toml
  - docs/engineering-practices/CONSTITUTION.md
  - docs/engineering-practices/PERFORMANCE.md
  - docs/rushmore/entity-router-polyglot.md
autonomous: true
# The design has no requirement IDs; these are its cut letters (docs/superpowers/specs/2026-12-12-cut-low-value-checks-design.md).
requirements: [CUT-A, CUT-B, CUT-C, CUT-D]

estimate:
  tokens: 70000
  raw_tokens: 70000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "gate.fish --fast runs a step python-floor that passes on the clean tree"
    - "python-floor fails when a pyproject.toml's [project] requires-python, or a PEP 723 script block's requires-python, differs from >=3.NN derived from [tool.ruff] target-version py3NN in the root pyproject.toml"
    - "python-floor fails when it finds no pyproject.toml and no PEP 723 block, when target-version is not py3NN, and when yq cannot read a file"
    - "The Python pin script, the console-asset check with its mise task, the Kafka pin-gate step with its function, and the ast-grep rule tests with their sgconfig entry and gate call are gone"
    - "verifyKafkaClients still runs, through :console-server:check in the gate step gradle-check; ast-grep scan still runs in the gate step sql-strings"
    - "No mention of a removed file, step or task remains outside .planning/ and the design spec"
    - "rushmore update has run and the Constitution's outline check reports 0 findings"
  artifacts:
    - path: scripts/checks/gate.fish
      provides: "check_python_floor function and its --fast step"
      contains: "step python-floor check_python_floor"
    - path: sgconfig.yml
      provides: "ast-grep config with ruleDirs only"
      contains: "ruleDirs:"
    - path: docs/engineering-practices/CONSTITUTION.md
      provides: "Section 3 Command running ast-grep scan alone; Section 6 without the console-asset bullet"
      contains: "ast-grep scan"
  key_links:
    - from: .githooks/pre-commit
      to: scripts/checks/gate.fish
      via: "fish scripts/checks/gate.fish --fast runs the python-floor step before every commit"
      pattern: "gate.fish --fast"
    - from: scripts/checks/gate.fish
      to: pyproject.toml
      via: "check_python_floor reads .tool.ruff.\"target-version\" with yq -p toml"
      pattern: "target-version"
    - from: scripts/checks/gate.fish
      to: services/console-server/build.gradle.kts
      via: "step gradle-check runs :console-server:check, which dependsOn verifyKafkaClients"
      pattern: "gradle-check"
---

<objective>
Carry out cuts A to D of the approved design `docs/superpowers/specs/2026-12-12-cut-low-value-checks-design.md` exactly, and nothing else: replace the Python pin script with a short gate step `python-floor` (A), delete the console-asset check and its task (B), delete the Kafka pin-gate step (C), delete the ast-grep rule tests (D), remove every live mention of what was removed, and run `rushmore update`.

Purpose: less custom code to keep track of (the design's Intent). The design's decisions are locked; its "Not changed" list (image digest, event log and workload checks, the Schema Registry scripts, the model generator, the gate's stall report) is not touched.

Output: a smaller `scripts/checks/gate.fish` with one new step, five deleted files plus a deleted rule-test folder, updated docs, three commits on `main`, and `261212-rct-SUMMARY.md` holding the python-floor trial outputs.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/superpowers/specs/2026-12-12-cut-low-value-checks-design.md
@docs/engineering-practices/CONSTITUTION.md
@scripts/checks/gate.fish

## Edit scope, from a live search made 2026-12-12 (the only places this plan may edit)

Search: `git grep --untracked -n -I -E` over the nine removed names (the two Python pin names, the two console-asset names, the pin-gate function and step, the rule-test folder, the sgconfig test key, the ast-grep test command), excluding `.planning/` and the design spec itself (the design is the decision record that orders the cut). It returned 21 lines:

| File | Lines | Task |
|---|---|---|
| `scripts/checks/gate.fish` | 551 (step line) | 1 |
| `pyproject.toml`, `services/hfp-feed-ingest/pyproject.toml`, `services/refinement-processor/pyproject.toml` | 9, 9, 10 (the three "holds the mirror" comments) | 1 |
| `scripts/checks/gate.fish` | 298, 302, 307, 569 (pin-gate function and step), 461 (`ast-grep test` call) | 2 |
| `sgconfig.yml` | 11, 12 (test config key and entry) | 2 |
| `docs/engineering-practices/CONSTITUTION.md` | 205 (Section 3 Command) | 2 |
| `docs/engineering-practices/CONSTITUTION.md` | 348 (Section 6 bullet) | 3 |
| `docs/engineering-practices/PERFORMANCE.md` | 409 | 3 |
| `mise.toml` | 54 to 56 (the task table) | 3 |
| `scripts/cluster/deploy/check_console_assets.fish` | 18 (the file is deleted) | 3 |
| `docs/rushmore/entity-router-polyglot.md` | 116, 144, 145 | 3 |

Also in scope without a name hit: the header comments of the deleted gate function (gate.fish 295 to 297) and of `check_sql_strings` (452 to 454), the whole of `scripts/checks/check_python_pins.py`, and the five files under `scripts/checks/ast-grep/rule-tests/`. No `.pyc` of the pin script exists in `scripts/checks/__pycache__/`.

Deliberately untouched (the design says nothing else changes; listed for the SUMMARY): the `kafkaClientsVersion` Gradle property in `services/console-server/build.gradle.kts` 45 to 46, whose only command-line user was the removed step; the root `pyproject.toml` comment at 41 to 42, which names no removed file; `docs/stack/CONVENTIONS.md` lines 7 and 8, whose enforcement text names the Gradle task and `uv lock --check`, both kept; `.github/workflows/`, `.zed/tasks.json` and `docs/engineering-practices/GATE.md`, which have no hit.

## Facts measured for this plan (2026-12-12)

- `yq` 4.54.1 (pinned in `mise.toml`, already used by `check_typescript_pins`) reads all three `pyproject.toml` files and all four PEP 723 blocks: each `requires-python` reads `>=3.13`, and root `[tool.ruff] target-version` reads `py313`. Without `-oy`, `yq -p toml` prints a WARN line on stderr about its default output format.
- The four PEP 723 scripts: `scripts/cluster/deploy/schema_registry.py`, `scripts/feed/publish_scenario.py`, `scripts/feed/sample_hfp.py`, `scripts/generate/generate_python_models.py`.
- The only lock is the workspace `uv.lock`. Several `--fast` steps run `uv run`, which can rewrite that lock when a workspace member's `pyproject.toml` changes, so the pyproject.toml trial below uses an untracked file outside the workspace, never a member's file.
- `services/console-server/build.gradle.kts` 228 to 229: `tasks.named("check")` dependsOn `verifyKafkaClients`, so the gate step `gradle-check` keeps running it after cut C.
- `ast-grep scan` (0.45.3) exits 0 on the tree; `fish -n scripts/checks/gate.fish` exits 0; rushmore `check_outline.py` reports 0 findings on the Constitution.

## Commit rules for every task

The pre-commit hook runs `fish scripts/checks/gate.fish --fast` over the whole tree, so each task's commit must leave the tree passing it. Never use `--no-verify`. Commit on `main` only the paths the task touched (`git rm` stages a deletion; then `git commit -m "<conventional message saying why>" -- <paths>`). A step the task did not touch that fails is a fault this plan did not cause: stop and report it, do not fix it.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Cut A end to end: the python-floor step replaces the pin script, proven failing twice and passing once</name>
  <files>scripts/checks/gate.fish, scripts/checks/check_python_pins.py, pyproject.toml, services/hfp-feed-ingest/pyproject.toml, services/refinement-processor/pyproject.toml</files>
  <precondition>`git status --porcelain -- . ':!.planning'` prints nothing (the tree outside .planning/ is clean before the first edit).</precondition>
  <action>
Per design cut A, add a fish function `check_python_floor` to `scripts/checks/gate.fish`, placed beside `check_typescript_pins` (the other short pin-shaped check, whose `set -l value (yq ...); or return 1` pattern it follows). No new tool, no new file, no test file (design constraint). Behaviour:

1. The floor: read `.tool.ruff."target-version"` from the root `pyproject.toml` with `yq -p toml -oy -r`. It must match `py3` followed by digits; otherwise print `check_python_floor: pyproject.toml tool.ruff target-version <value> is not of the form py3NN` to stderr and return 1. The expected value is `>=3.` followed by those digits (`py313` gives `>=3.13`).
2. The files: take them from the existing `repo_files` function (the same list the `image-digests` step reads, so `.planning/`, `docs/`, `build/`, `.venv/` and `node_modules/` are skipped). Check each path whose basename is `pyproject.toml`, and each `*.py` path that holds a line exactly `# /// script`.
3. A pyproject.toml's value is `.project."requires-python"` read with `yq -p toml -oy -r`. A PEP 723 block's value is read from the lines between `# /// script` and the next line exactly `# ///`, each with its leading `#` and at most one following space removed (PEP 723's rule), piped to `yq -p toml -oy -r '."requires-python"'`. A missing key reads as `null`, which differs from the floor and so fails; that is the intended reading of "every requires-python in each pyproject.toml and each PEP 723 block equals the floor".
4. A yq failure on any file returns 1 (fail closed). Each value that differs prints `check_python_floor: <path>: requires-python <value>, expected <floor>` to stderr; after checking every file, return 1 if any differed.
5. When no pyproject.toml and no PEP 723 block was found, print `check_python_floor: no pyproject.toml and no PEP 723 block found, so nothing was checked` and return 2, as `check_sql_files` does (design constraint: it fails when it finds no requires-python).
6. Paths go to yq and grep as fish list elements only, never through `eval` or spliced into a yq expression (T-261212-rct-01). fish `printf` takes no `--`.

The header comment is two or three lines in the file's style: what the step holds (every Python floor mirrors the one in `[tool.ruff]`) and what it deliberately does not check (a dependency's specifier form, and a pyproject.toml with dependencies but no lock; the design's accepted loss). The existing means were weighed in the design (Approaches); `uv lock --check` stays as three gate steps and never reads a PEP 723 block.

In the `--fast` block, replace the Python pin step line (551) with `step python-floor check_python_floor` at the same position. Delete `scripts/checks/check_python_pins.py` with `git rm`. In the three pyproject.toml comments that name the deleted script (root line 9, hfp-feed-ingest line 9, refinement-processor line 10), replace the script path with the gate step, so each ends `the gate step python-floor holds the mirror.` (design constraint). Change nothing else in those files.

Then prove the step (design constraint; the Router's Check-script row records such proof in the SUMMARY, no test file):
- Trial 1, wrong floor in a pyproject.toml: create the untracked `scripts/checks/python-floor-trial/pyproject.toml` holding a `[project]` table with a name and `requires-python = ">=3.12"`. Run `fish scripts/checks/gate.fish --fast` and keep its `FAIL python-floor` line and the stderr line naming the trial file. Other steps' results in a trial run are not read.
- Trial 2, wrong floor in a PEP 723 block: `trash-put` the trial folder, then use Edit to change the `requires-python` line of the block in `scripts/feed/sample_hfp.py` from `>=3.13` to `>=3.12` (a script is in no lock, so `uv run` cannot rewrite anything). Run the fast gate, keep the same two lines, then Edit the value back to `>=3.13`; `git diff --exit-code -- scripts/feed/sample_hfp.py` must then print nothing.
- Clean run: with no trial left, run the fast gate and keep the `PASS python-floor` line and `gate: fast passed`.
- Before committing, `git status --porcelain` lists only this task's five paths: no trial folder, no `uv.lock` change.

Commit the five paths (the hook reruns the fast gate). Suggested message: `refactor(gate): check only the Python floor, drop the pin script` with a body naming design cut A.
  </action>
  <verify>
    <automated>fish -n scripts/checks/gate.fish && test ! -e scripts/checks/check_python_pins.py && test ! -e scripts/checks/python-floor-trial && { git grep -q -E 'check_python_pins|python-pins' -- scripts/checks/gate.fish pyproject.toml services/hfp-feed-ingest/pyproject.toml services/refinement-processor/pyproject.toml; test $? -eq 1; } && grep -q 'gate step python-floor holds the mirror' pyproject.toml && grep -q 'gate step python-floor holds the mirror' services/hfp-feed-ingest/pyproject.toml && grep -q 'gate step python-floor holds the mirror' services/refinement-processor/pyproject.toml && grep -qx '    step python-floor check_python_floor' scripts/checks/gate.fish && git diff --quiet HEAD -- uv.lock scripts/feed/sample_hfp.py && out="$(fish scripts/checks/gate.fish --fast 2>&1)" && printf '%s\n' "$out" | grep -qx 'PASS python-floor' && printf '%s\n' "$out" | grep -qx 'gate: fast passed'</automated>
    <!-- Baselines: removed-name lines in those four files [HEAD=4 EXPECT==0]; the step comment in each of the three pyproject.toml files [HEAD=absent EXPECT==present]; the python-floor step line [HEAD=absent EXPECT==present]; the pin script [HEAD=present EXPECT==absent]. The gate run is inside the && chain, so a failing fast gate fails the line. -->
  </verify>
  <done>The fast gate prints `PASS python-floor` and `gate: fast passed` on the clean tree; the SUMMARY quotes, for trial 1 and trial 2, the `FAIL python-floor (exit 1)` line and the stderr line naming the wrong file and value; the pin script is deleted; the three comments name the gate step; the commit of the five paths passed the hook.</done>
</task>

<task type="auto">
  <name>Task 2: Cuts C and D: drop the Kafka pin-gate step and the ast-grep rule tests</name>
  <files>scripts/checks/gate.fish, sgconfig.yml, scripts/checks/ast-grep/rule-tests/, docs/engineering-practices/CONSTITUTION.md</files>
  <action>
Cut C (design): in `scripts/checks/gate.fish` delete the function that runs `verifyKafkaClients` with `-PkafkaClientsVersion=4.4.0` together with its three-line header comment (lines 295 to 310), and its `--full` step line (569). Keep `step gradle-check ./gradlew :console-server:check`, which still runs `verifyKafkaClients` through `check` (design: `verifyKafkaClients` stays in the Gradle build). Do not edit `services/console-server/build.gradle.kts`.

Cut D (design): in `check_sql_strings` delete the call that runs the rule tests before the scan (line 461), so the function keeps its no-Python-file guard and ends with `ast-grep scan`. In its header comment (452 to 454) drop the final clause about the rules being exercised before the scan, keeping the sentence on what the rules refuse and the no-file failure. In `sgconfig.yml` delete the test-config key and its one `testDir` entry (lines 11 and 12); the header comment and `ruleDirs` stay. Delete the folder `scripts/checks/ast-grep/rule-tests/` (five `.yml` files) with `git rm -r`. In `docs/engineering-practices/CONSTITUTION.md` Section 3's Command block, line 205 becomes `ast-grep scan` alone; nothing else in the Constitution changes in this task.

Run `ast-grep scan` once to confirm the config still loads, then commit the four paths (the hook reruns the fast gate). Suggested message: `refactor(gate): drop the Kafka pin-gate step and the ast-grep rule tests` with a body naming design cuts C and D and their accepted losses.
  </action>
  <verify>
    <automated>fish -n scripts/checks/gate.fish && test ! -e scripts/checks/ast-grep/rule-tests && { git ls-files --error-unmatch scripts/checks/ast-grep/rule-tests > /dev/null 2>&1; test $? -eq 1; } && { git grep -q -E 'check_pin_gate_fails|pin-gate-rejects|rule-tests|testConfigs|ast-grep test' -- scripts/checks/gate.fish sgconfig.yml docs/engineering-practices/CONSTITUTION.md; test $? -eq 1; } && { grep -q 'tested first' scripts/checks/gate.fish; test $? -eq 1; } && grep -qx 'ast-grep scan' docs/engineering-practices/CONSTITUTION.md && grep -qx '    step gradle-check ./gradlew :console-server:check' scripts/checks/gate.fish && ast-grep scan > /dev/null && out="$(fish scripts/checks/gate.fish --fast 2>&1)" && printf '%s\n' "$out" | grep -qx 'PASS sql-strings' && printf '%s\n' "$out" | grep -qx 'gate: fast passed'</automated>
    <!-- Baselines: removed-name lines in the three files [HEAD=8 EXPECT==0]; tracked rule-test files [HEAD=5 EXPECT==0]; the old clause in gate.fish [HEAD=1 EXPECT==0]; a bare `ast-grep scan` Command line [HEAD=absent EXPECT==present]; the gradle-check step line [HEAD=present EXPECT==present @55df5c7 GUARD MUTATION: deleting the gradle-check step line along with the pin-gate step turns it red] (retention: verifyKafkaClients keeps running only through it). -->
  </verify>
  <done>The pin-gate function and step, the rule-test call, the sgconfig test entry and the rule-test folder are gone; `gradle-check` and `ast-grep scan` remain; the fast gate passes with `PASS sql-strings`; the commit of the four paths passed the hook.</done>
</task>

<task type="auto">
  <name>Task 3: Cut B, the remaining mentions, rushmore update and the final sweep</name>
  <files>scripts/cluster/deploy/check_console_assets.fish, mise.toml, docs/engineering-practices/CONSTITUTION.md, docs/engineering-practices/PERFORMANCE.md, docs/rushmore/entity-router-polyglot.md</files>
  <action>
Cut B (design): `git rm scripts/cluster/deploy/check_console_assets.fish`. In `mise.toml` delete the whole `nonprod:` console-asset task table (lines 54 to 56) and the blank line after it, so one blank line still separates `nonprod:close` from `nonprod:status`. In `docs/engineering-practices/CONSTITUTION.md` Section 6 Steps, delete the bullet at line 348 that runs the console-asset task. In `docs/engineering-practices/PERFORMANCE.md` lines 408 to 409, end the sentence at "uncommitted edits included." and delete the rest of it (the clause naming the removed task and the tunnel it opens).

Cut A's Router mentions, in `docs/rushmore/entity-router-polyglot.md`. Keep every edited cell at its current byte width by padding with trailing spaces, so the table's pipes stay aligned:
- Row "Tool pin file", Enforcement cell (line 116): becomes `none — review-only`; the clause naming the deleted script goes, since nothing checks Python pins now.
- Row "Check script", Enforcement cell (line 144): remove the Python pin step and its following comma and space from the list of `--fast` steps. python-floor is an inline gate step, not a check script, so it is not added.
- Row "Script", Naming cell (line 145): remove the second example, the deleted pin script, with its leading comma and space, leaving `(`feed/sample_hfp.py`)`.

Then the design's sweep: run the full-tree search from the verify line below; it must return 0 lines. A hit is a live mention this plan missed: fix it in place if it only names a removed thing, otherwise stop and report it.

Then `rushmore update` (design constraint; CLAUDE.md requires it after a gate change): invoke the `rushmore` skill with `update` and this repository, naming the trigger as the four cuts (gate steps `python-pins` and the Kafka pin-gate removed, `python-floor` added to `--fast`, `ast-grep test` removed from `sql-strings`, task and script for the console assets removed). It touches only the Sections these change (3, 5, 6) and How to Maintain if its triggers changed. Apply only what follows from the four cuts; anything else it proposes goes to the SUMMARY as an open item, not into the file (the design is locked). Then run rushmore's outline check on the Constitution: 0 findings.

Commit the five paths plus any file rushmore update edited (the hook reruns the fast gate). Suggested message: `docs: remove the console-asset check and the last mentions of the cut checks` with a body naming design cut B and the rushmore update.
  </action>
  <verify>
    <automated>test ! -e scripts/cluster/deploy/check_console_assets.fish && { git grep --untracked -q -I -E 'check_python_pins|python-pins|check_console_assets|check-console-assets|check_pin_gate_fails|pin-gate-rejects|rule-tests|testConfigs|ast-grep test' -- ':!.planning' ':!docs/superpowers/specs/2026-12-12-cut-low-value-checks-design.md'; test $? -eq 1; } && grep -q 'uncommitted edits included\.$' docs/engineering-practices/PERFORMANCE.md && test "$(LC_ALL=C awk -F'|' '$2 ~ /^ Tool pin file +$/ {print length($5)}' docs/rushmore/entity-router-polyglot.md)" = 134 && test "$(LC_ALL=C awk -F'|' '$2 ~ /^ Check script +$/ {print length($5)}' docs/rushmore/entity-router-polyglot.md)" = 199 && test "$(LC_ALL=C awk -F'|' '$2 ~ /^ Script +$/ {print length($4)}' docs/rushmore/entity-router-polyglot.md)" = 543 && python3 "$HOME/dev/custom-ai-skills/skills/rushmore/scripts/check_outline.py" docs/engineering-practices/CONSTITUTION.md | grep -qx '0 findings' && fish scripts/checks/gate.fish --fast > /dev/null 2>&1</automated>
    <!-- Baselines: full-tree removed-name lines [HEAD=21 EXPECT==0]; the PERFORMANCE sentence end [HEAD=absent EXPECT==present]; the three cell byte widths are 134, 199 and 543 at HEAD and stay so (retention: the edit keeps the pipes aligned); outline findings [HEAD=0 EXPECT==0 @55df5c7 GUARD MUTATION: a rushmore update edit that adds a bullet outside its Section's outline turns it red] (retention after rushmore update). The outline script is the rushmore skill's own, outside this repository. The last command is the whole fast gate, judged by its exit status. -->
  </verify>
  <done>The console-asset script and its task are gone; the full-tree sweep returns 0 lines; the three Router cells keep their widths; rushmore update has run with only cut-driven edits applied and the outline check reports 0 findings; the commit passed the hook.</done>
</task>

</tasks>

<!-- planner-discipline-allow: check_python_pins|python-pins -->
<!-- planner-discipline-allow: check_pin_gate_fails|pin-gate-rejects|rule-tests|testConfigs|ast-grep test -->
<!-- planner-discipline-allow: check_python_pins|python-pins|check_console_assets|check-console-assets|check_pin_gate_fails|pin-gate-rejects|rule-tests|testConfigs|ast-grep test -->

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| repository files → gate | `check_python_floor` reads `pyproject.toml` files and PEP 723 blocks of the working tree, untracked files included; their content is data to the gate |
| gate verdict → commit | the pre-commit hook lets a commit through only when `gate.fish --fast` passes, so a gate that passes without checking lets a bad change in |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261212-rct-01 | Tampering | `check_python_floor` file handling | low | mitigate | Paths reach yq and grep only as fish list arguments, never through `eval` or spliced into a yq expression; the yq expressions are fixed literals (Task 1, item 6) |
| T-261212-rct-02 | Denial of service (fail-open gate) | `python-floor` step | medium | mitigate | Returns non-zero when no file is found (2), when `target-version` is not `py3NN`, when yq cannot read a file, and on a missing `requires-python` (reads `null`); proven by two failing trials and one clean run (Task 1) |
| T-261212-rct-03 | Tampering (supply chain) | Python dependency specifiers | medium | accept | Design cut A's accepted loss: a `>=` dependency, or a pyproject.toml with dependencies and no lock, goes unnoticed. `uv lock --check` (three `--fast` steps) and OSV-Scanner and `trivy fs` in `--full` stay |
| T-261212-rct-04 | Tampering | console-server `kafka-clients` pin | low | accept | Design cut C's accepted loss: a `verifyKafkaClients` that stops checking goes unnoticed; the task itself still runs in `gradle-check` |
| T-261212-rct-05 | Tampering | ast-grep SQL-in-string rules | low | accept | Design cut D's accepted loss: a rule that stops matching passes silently; `ast-grep scan` still runs every rule in `sql-strings` |
| T-261212-rct-06 | Tampering | console bundle served by nonprod | low | accept | Design cut B's accepted loss: no command shows an old bundle after a failed or skipped deploy; nonprod is test mode only and serves no public user |
| T-261212-rct-SC | Tampering | npm/pip/cargo installs | low | accept | No package is installed or added by this plan, so the package-legitimacy gate has nothing to check |
</threat_model>

<verification>
- Each task's automated line passes, and each commit passed the pre-commit hook (`gate.fish --fast` over the whole tree).
- After Task 3: the full-tree sweep for the removed names returns 0 lines outside `.planning/` and the design spec; `git status --porcelain -- . ':!.planning'` prints nothing.
- Per CLAUDE.md's "Which tests to run when", no browser spec runs: the console client, console server and deploy are unchanged. No `--full` run is needed for a quick task whose `--full` change is one deleted step; the next phase close runs everything once.
- Reviews (rushmore review of the diff, review-comments because comments change) are the quick workflow's own step through `agent_skills`, not tasks of this plan.
</verification>

<success_criteria>
- python-floor holds the Python floor in every pyproject.toml and PEP 723 block, fails closed, and its two failing trials and clean pass are quoted in the SUMMARY.
- The four cuts are made exactly as the design's table states; nothing in its "Not changed" list is touched.
- No live mention of a removed file, step or task remains outside `.planning/` and the design spec.
- `rushmore update` ran; the Constitution's outline check reports 0 findings.
- Three commits on `main`, each passing the hook; the SUMMARY lists the deliberately untouched items from the context section and any proposal rushmore made that was not applied.
</success_criteria>

<output>
Create `.planning/quick/261212-rct-cut-four-low-value-checks-per-approved-d/261212-rct-SUMMARY.md` when done
</output>
