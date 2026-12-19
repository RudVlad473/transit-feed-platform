---
phase: quick-261219-mqp
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - scripts/checks/gate.fish
  - .github/workflows/gate.yml
  - docs/engineering-practices/GATE.md
  - docs/engineering-practices/PROD.md
  - docs/engineering-practices/CONSTITUTION.md
  - mise.toml
autonomous: true
# A quick task has no requirement IDs; these label the constraints of the brief (2026-12-19), listed in <context>.
requirements: [PAR-01, PAR-02, PAR-03, PAR-04, PAR-05, PAR-06, PAR-07, PAR-08]

estimate:
  tokens: 150000
  raw_tokens: 150000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "fish scripts/checks/gate.fish --full, with no other argument, prints PASS for the same 66 step names as the --full step of CI run 50500779998, each name once, and its processor integration suite reports 36 passed"
    - "gate.fish --full --part other runs the 49 static steps and 11 suites (60 PASS lines); --part java runs gradle-check, pnpm-install, osv-scanner, trivy-fs and trivy-licences in that order; --part processor-integration runs build-processor-image, then pytest-refinement-processor-integration"
    - "--shard K/N runs shard K of an assignment that holds every file pytest collects with -m integration exactly once; with the measured table, shard 1/3 holds upkeep (4 tests), 2/3 coupling, restart, drop_metrics, session_heap and session_secrets (8 tests), and 3/3 wipe, history, cleaning and newer_schema (24 tests)"
    - "A collected test file that processor_integration_seconds does not list runs in exactly one shard, counted as 120 s, and the output names it; a shard left with no file fails instead of running the whole suite"
    - "gate.yml runs six jobs under the job id gate with fail-fast false, each a single fish scripts/checks/gate.fish command: --full --part other, --full --part java, --images, and --full --part processor-integration --shard 1/3, 2/3 and 3/3"
    - "The publish job is byte-for-byte unchanged (needs gate, its if, its permissions holding the only id-token write, its concurrency and steps), the workflow file is still .github/workflows/gate.yml, and the workflow-level permissions stay contents read"
    - "Nothing is pushed, and the SUMMARY separates what the local runs proved from what only the next push can show"
  artifacts:
    - path: scripts/checks/gate.fish
      provides: "argparse-based --part and --shard, the three part blocks of --full, the measured duration table and the shard function"
      contains: "processor_integration_seconds"
    - path: .github/workflows/gate.yml
      provides: "the gate job as a six-entry matrix with fail-fast false; publish unchanged"
      contains: "fail-fast: false"
    - path: docs/engineering-practices/GATE.md
      provides: "the parts of --full, the shard option, the duration table's upkeep, and the CI job layout"
      contains: "--part"
  key_links:
    - from: .github/workflows/gate.yml
      to: scripts/checks/gate.fish
      via: "each matrix entry runs fish scripts/checks/gate.fish with its args"
      pattern: "gate.fish \\$\\{\\{ matrix.args \\}\\}"
    - from: .github/workflows/gate.yml
      to: .github/workflows/gate.yml
      via: "publish needs gate, so it waits for all six matrix jobs and is skipped when one fails"
      pattern: "needs: gate"
    - from: scripts/checks/gate.fish
      to: services/refinement-processor/pyproject.toml
      via: "the shard function takes its file list from pytest -m integration --collect-only -q run in the service, so pytest's own collection decides what exists"
      pattern: "collect-only"
---

<objective>
Make the push workflow `gate.yml` finish in about a third of its time by running its work as parallel jobs, while every job still runs a `gate.fish` command a developer can run, and a plain `gate.fish --full` still runs everything it runs today.

Purpose: the release run 50384534532 took 34.5 min from push to the end of `publish`, and 20 min of it was the processor's integration suite on one runner. Split into six jobs (the rest of `--full`, Java and the tree scans, the image build and scan, and three shards of the processor suite), the longest job is a shard of about 6 min of tests plus setup, so a run should take about 10 to 12 min. That figure is an estimate from the step times below; only the first push measures it.

Output: `scripts/checks/gate.fish` with `--full --part <part>` and `--shard K/N`; `.github/workflows/gate.yml` with the gate job as a matrix; GATE.md, PROD.md, `mise.toml` and Constitution Section 5 describing them; local commits only, never a push (a push to `main` releases to prod).
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@docs/engineering-practices/GATE.md
@scripts/checks/gate.fish
@.github/workflows/gate.yml

## The brief's constraints (the requirement labels of this plan)

| Label | Constraint (user, 2026-12-19) | Task |
|---|---|---|
| PAR-01 | Separate jobs: processor integration, Java `gradle check`, image build and scan, everything else | 1 |
| PAR-02 | The processor integration suite sharded into three, balanced from measured per-file durations | 1 |
| PAR-03 | `publish` waits for all jobs and keeps its permissions and conditions; the file stays `gate.yml` (release numbering and the signing identity depend on it) | 1 |
| PAR-04 | CI and local runs use the same `gate.fish` commands; a plain local `gate.fish --full` still runs everything | 1, 3 |
| PAR-05 | A test file added later is never silently skipped by the sharding | 1 |
| PAR-06 | No new dependency where a simple way exists | 1 |
| PAR-07 | Each step dependency is accounted for (pnpm-install, the Gradle cache before the Trivy licence scan, images built before tests) | 1, 3 |
| PAR-08 | Commit locally only, never push; state what is verified locally and what is not | 3 |

Scope reading: "everything" for a plain `--full` means the 66 steps `--full` runs today. `--images` stays its own mode, as it is locally today, and becomes its own CI job.

## Measured (planner, 2026-12-19, from `gh run view --log` of the two newest green release runs)

Step times. Run 50384534532 (443cc87, 2026-12-18) unless marked; run 50500779998 (d3afe79, 2026-12-19) in brackets:

| Step | Seconds |
|---|---|
| job setup, checkout to fish install | 37 |
| the 49 static steps (`--fast`) | 91 |
| gradle-check | 242 [189] |
| pytest-hfp-feed-ingest-integration | 92 [75] |
| build-processor-image | 69 [56] |
| pytest-refinement-processor-integration | 1205 [1046] |
| schema-compat | 22 [21] |
| schema-regen (Gradle warm after gradle-check) | 4 |
| pnpm-install, osv-scanner, trivy-fs, trivy-licences | 1, 1, 9, 3 |
| `--images`: build-images, trivy-images | 114, 50 [81, 36] |
| publish job | 68 [165] |

Per-file times of the processor's integration suite. pytest prints no per-file duration in these logs, so each value is the gap between the GitHub timestamps of the line that ends one file and the line that ends the next (pytest ends a file's line when the next file starts); the per-file values add up to pytest's own total in both runs. pytest-randomly shuffles the file order, and the first file of a run also carries that run's first image pulls.

| File, under `src/refinement_processor/tests/integration/` | Tests | 50384534532 | 50500779998 | Table value |
|---|---|---|---|---|
| test_history_upkeep_integration.py | 4 (3 at 443cc87) | 364 | 351 (first file) | 351 |
| test_history_coupling_integration.py | 2 | 220 | 191 | 191 |
| test_history_wipe_integration.py | 3 | 178 | 142 | 142 |
| test_history_integration.py | 13 | 142 | 126 | 126 |
| test_history_restart_integration.py | 2 | 142 (first file) | 105 | 105 |
| test_cleaning_integration.py | 7 | 71 | 55 | 55 |
| test_drop_metrics_integration.py | 2 | 40 | 32 | 32 |
| test_newer_schema_integration.py | 1 | 39 | 30 | 30 |
| test_session_heap_integration.py | 1 | (added in d3afe79) | 8 | 8 |
| test_session_secrets_integration.py | 1 | 8 | 6 | 6 |
| total | 36 | 1204 | 1045 | 1046 |

The table values are run 50500779998's, the run of the current code. `uv --directory services/refinement-processor run pytest -m integration --collect-only -q` on 2026-12-19 collected these 10 files and 36 tests (165 collected, 129 deselected) in 4 s, with no Docker needed.

Greedy longest-first assignment of the table values to 3 shards (each file, longest first, to the shard with the fewest seconds so far, the lowest shard number on a tie), worked by hand as the expected result of Task 1:

| Shard | Files | Tests | Seconds |
|---|---|---|---|
| 1/3 | upkeep | 4 | 351 |
| 2/3 | coupling, restart, drop_metrics, session_heap, session_secrets | 8 | 342 |
| 3/3 | wipe, history, cleaning, newer_schema | 24 | 353 |

With one more file of 120 s added, the same procedure puts it in shard 2/3 and the shards hold 6, 11 and 20 tests (37 in all).

## The 66 step names of `--full` (CI run 50500779998, PASS lines of the `gate.fish --full` step, in order; no name repeats)

Static, 49: no-ignored-source ruff ast-grep sql-files mypy mypy-refinement-processor mypy-transit-testing mypy-event-log-client mypy-service-observability import-linter import-linter-refinement-processor tsc steiger eslint prettier eslint-browser prettier-browser tsc-browser tsc-typescript-config typescript-pins gitleaks uv-lock-workspace uv-lock-hfp-feed-ingest uv-lock-refinement-processor python-floor image-digests workload-operators workload-platform workload-services workload-nonprod-services workload-front workload-prod-flux workload-prod-operators workload-prod-platform workload-prod-jobs workload-prod-services workload-prod-front exposed-services front-proxy-trust service-accounts no-test-mode-in-real-overlays no-ephemeral-kafka-in-prod no-flag-service-in-prod no-prunable-data-in-prod event-log-registry promtool hadolint actionlint trivy-config

Suites and scans, 17: gradle-check pytest-hfp-feed-ingest pytest-refinement-processor pytest-service-observability build-broker-image pytest-hfp-feed-ingest-integration build-processor-image pytest-refinement-processor-integration pytest-feed pnpm-install vitest vite-build schema-regen schema-compat osv-scanner trivy-fs trivy-licences

The parts: `other` = the 49 static steps plus pytest-hfp-feed-ingest, pytest-refinement-processor, pytest-service-observability, build-broker-image, pytest-hfp-feed-ingest-integration, pytest-feed, pnpm-install, vitest, vite-build, schema-regen, schema-compat (60); `java` = gradle-check, pnpm-install, osv-scanner, trivy-fs, trivy-licences (5); `processor-integration` = build-processor-image, pytest-refinement-processor-integration (2). Their union is the 66 names; pnpm-install is in two parts and runs once in a plain `--full`.

## Step dependencies, and where each holds after the split (PAR-07)

| Dependency | Where it holds |
|---|---|
| `gitleaks git` reads the whole history | every job keeps the checkout with `fetch-depth: 0` |
| schema-compat compares with `SCHEMA_BASELINE_REF` | every job keeps the two baseline steps; `other` uses the value |
| the static `pnpm exec` steps need the workspace installed | `other`: pnpm 11 installs it on the first `pnpm exec` (run 50384534532's log shows the install before `PASS tsc`), as today |
| vitest and vite-build need `node_modules` | `other`: pnpm-install before them, as today |
| the ingest's integration tests run `mosquitto:dev` | `other`: build-broker-image before them, as today |
| schema-regen runs `./gradlew -q :console-server:generateAvroJava`, `uv run` and its own `pnpm install` | `other`: every job sets up Java. Gradle starts cold in this job (it took 4 s warm after gradle-check), so expect tens of seconds more |
| trivy-fs and trivy-licences read the Gradle licences from the cache that gradle-check fills (comment in the scans block of `gate.fish`) | `java`: the scans run after gradle-check, in the same job |
| trivy-licences reads the licences of `pnpm-lock.yaml` from `node_modules`, and fails when it reads none | `java`: the scans block runs pnpm-install whenever `other` did not run in the same invocation |
| the processor's integration tests run `refinement-processor:dev` | each shard: build-processor-image before its pytest (each shard builds it, 56 to 69 s) |
| `--images` ran after `--full` in one job | `images`: every Dockerfile copies repository paths only, and `.dockerignore` drops `node_modules`, `build`, `dist`, `.gradle` and `.venv`, so a fresh checkout builds the same images |

## Existing means (GATE.md "Existing tool before script")

GitHub's matrix strategy runs the jobs; pytest's own `--collect-only` lists the files; fish's builtin `argparse` parses the flags (probed on fish 4.2.1, 2026-12-19: long-only specs such as `full`, `-x` mutual exclusion over the mode flags, and `part=`/`shard=` values in both `--part java` and `--part=java` forms all work; an unknown option and a missing value exit 2, an exclusion conflict exits 1); `sort` orders the files. Rejected: pytest-split (a plugin that balances shards from a durations file, but a new dependency, which the brief refuses while a simple way exists), pytest-xdist (a new dependency, and three processor sessions of about 2.5 GB each would share one 4-vCPU runner), a hash or modulo split (no balance). The only new logic is a greedy assignment of about 25 lines inside `gate.fish`. No new script and no new file.

Other facts: `mise run gate:full --part nope` passes the arguments through (`$ fish scripts/checks/gate.fish --full --part nope`, checked 2026-12-19); `main` has no branch protection and no ruleset, so the matrix's check names (`gate (other)` and so on) break no required check; every caller of `gate.fish` (the pre-commit hook, both workflows, the mise tasks) passes one mode flag.

## Multi-source coverage audit

| Source | Item | Covered by |
|---|---|---|
| GOAL | the gate workflow faster through parallel jobs | Tasks 1, 3 |
| REQ | PAR-01 to PAR-07 | Task 1 (all), Task 3 (PAR-04, PAR-07 proof) |
| REQ | PAR-08 | Task 3 |
| CONTEXT | CLAUDE.md: Constitution in context for a CI change; `rushmore update` after a CI change; `rushmore` review and `review-comments` on the diff; `gate:fast` before each commit; the whole gate once at the close | Tasks 1 to 3 |
| RESEARCH | none for a quick task; the measurements above stand in for it | n/a |
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Run --full as three parts and the processor suite as shards, from gate.fish through gate.yml</name>
  <files>scripts/checks/gate.fish, .github/workflows/gate.yml</files>
  <precondition>`docker info` succeeds: the proof below builds `refinement-processor:dev` through the gate's own step.</precondition>
  <reversibility rating="reversible">Reverting the commit restores the single gate job; the workflow file name, its run numbering and the signing identity are untouched.</reversibility>
  <action>
1. Argument parsing in `gate.fish` (PAR-04). Replace the `for argument in $argv` / `switch` loop with fish's builtin `argparse`: the mode flags `fast`, `full`, `images`, `scan`, `remote-images` and `browser`, made mutually exclusive with `-x`, plus `part=` and `shard=`. With no mode flag the mode stays `fast`. Exit 2 and print the usage line in each of these cases: argparse fails (its status is 1 or 2, so test for non-zero); a positional argument is left over; `--part` comes without `--full`; the part is not `other`, `java` or `processor-integration`; `--shard` comes without `--part processor-integration`; the shard is not `K/N` with integers 1 ≤ K ≤ N. Extend the usage line, and the header's usage block, with `--full --part other|java|processor-integration [--shard K/N]`. In the header, change "the push workflow runs it after --full" for `--images` to say that the push workflow runs it as a job of its own. Derive a list of the parts to run. A plain `--full` gives `other java processor-integration`, `--full --part X` gives `X`, and every other mode gives the empty list. The shard defaults to 1/1. fish functions do not see the script's `set -l` variables, so pass the shard number and count into the function as arguments, the way the existing functions take theirs.

2. Part blocks (PAR-01, PAR-04, PAR-07). Replace the single `if test $mode = full` block with blocks guarded by membership in the parts list. Keep every step's name and command unchanged.
   - The static block runs when the mode is `fast` or the parts include `other`. It keeps the same 49 steps in the same order.
   - The `other` block runs pytest-hfp-feed-ingest, pytest-refinement-processor, pytest-service-observability, build-broker-image, pytest-hfp-feed-ingest-integration, pytest-feed, pnpm-install, vitest, vite-build, schema-regen and schema-compat, in today's relative order. That keeps build-broker-image before the ingest's integration tests and pnpm-install before vitest and vite-build. Keep the two existing comments on the image builds.
   - The `java` block runs gradle-check.
   - The `processor-integration` block runs build-processor-image, then the step `pytest-refinement-processor-integration`, which calls the shard function of item 3 with the shard number and count.
   - The scans block runs when the parts include `java` or the mode is `scan`. Its pnpm-install runs whenever the parts do not include `other`. That covers `--scan`, which starts from a checkout, and `--part java` alone, whose trivy-licences reads `node_modules`. In a plain `--full`, the `other` block has already installed the workspace. osv-scanner, trivy-fs and trivy-licences follow, after gradle-check has filled the Gradle cache. Rewrite the block's two comments to say exactly this.
   - The `--images`, `--scan` image, `--remote-images` and `--browser` blocks stay unchanged.
   - The final passed or failed line names the part and the shard when they were given.
   - A plain `--full` then runs the static steps, the `other` suites, gradle-check, the processor image and suite, and the scans: 66 steps, pnpm-install once.

3. Duration table and shard function (PAR-02, PAR-05, PAR-06).
   - Near the other `set -g` lists at the top, add `processor_integration_seconds`: one `path=seconds` item per file, keyed by the path pytest prints relative to `services/refinement-processor` (`src/refinement_processor/tests/integration/<file>`), holding the ten table values of the context.
   - Give the table one comment saying where the values come from: CI run 50500779998 at d3afe79 on 2026-12-19, measured between the timestamps of pytest's per-file lines; the first file of that run, upkeep, also carries the run's first image pulls; a file not listed counts as 120 s, about the mean of 1046 s over 10 files, rounded up. The repository's comment rule allows this: a measured value says what sample it came from, as `project.toml` does.
   - The shard function, called with K and N, does the following in order.
   - (a) Collect with `uv --directory services/refinement-processor run pytest -m integration --collect-only -q`. On a non-zero status, print that output to stderr and return 1. Take the file part of each node id (the text before the first `.py::`, plus `.py`) and make the list unique with `LC_ALL=C sort -u`. If no file is found, say so on stderr and return 1, because a selection that matches nothing fails (Constitution Section 2).
   - (b) Look each collected path up in the table. A missing one is counted as 120 s, and a stderr line names it, says it was counted as 120 s and says to add it to `processor_integration_seconds`. A table entry that pytest did not collect gets a stderr notice naming it and does not fail the run.
   - (c) Assign longest first. Sort the `seconds path` lines by seconds descending, then by path ascending (`LC_ALL=C sort -k1,1nr -k2,2`), and give each file to the shard with the fewest seconds so far, the lowest shard number on a tie. Every shard computes the same assignment from the same collection, so the shards are disjoint and together hold every collected file.
   - (d) Print to stderr one line per file of shard K with its seconds, then the shard's file count and total. A shard K with no file prints why and returns 1, since pytest given no file argument would run the whole suite.
   - (e) Run `uv --directory services/refinement-processor run pytest -m integration` with shard K's files and return its status.
   - A plain `--full` uses 1/1, so the local run goes through this same path and runs every collected file.
   - fish specifics. `string match -rg` returns 1 when nothing matches, so test pytest's status on its own line and never through a pipe. Capture lists as lines, never with `string collect` (the comment above `check_overlay` records why).

4. Workflow `gate.yml` (PAR-01, PAR-03).
   - Keep the job id `gate`, which publish's `needs: gate` names, and give it `name: gate (${{ matrix.label }})`.
   - Add `strategy` with `fail-fast: false`, commented: so that one failing job does not cancel the others and a run reports every failure, as `gate.fish` reports every failing step.
   - Add `matrix.include` with six entries, each a `label` and an `args`: `other` with `--full --part other`; `java` with `--full --part java`; `images` with `--images`; `processor-integration 1/3` with `--full --part processor-integration --shard 1/3`; and the same for 2/3 and 3/3.
   - Replace the two run steps (`gate.fish --full` and `gate.fish --images`) with one step, `fish scripts/checks/gate.fish ${{ matrix.args }}`. The matrix values are literals of this file, so no event data reaches the shell.
   - Keep everything else of the job as it is: `timeout-minutes: 60`, the checkout with `fetch-depth: 0` (gitleaks and the schema baseline in `other` read the history, and the baseline steps, which run in every job, read it too), the two baseline steps, and every setup step. Add no `permissions` key to the job.
   - Leave the `publish` job and the workflow-level `permissions` byte-for-byte as they are.
   - Rewrite the header comment's first paragraph to say that each job runs one `gate.fish` command a developer can run (a part of `--full`, a shard of the processor's integration suite, or `--images`), that a plain `--full` runs every part, and that publish waits for all of them. Keep the do-not-rename paragraph word for word.

5. Commit `scripts/checks/gate.fish` and `.github/workflows/gate.yml` only, with `git commit -- <paths>` (the pre-commit hook runs `gate.fish --fast`; never `--no-verify`, never amend, never push). Suggested message: `ci(gate): run --full as parallel parts and shard the processor suite`, with a body that gives the reason: 34.5 min a release, 20 min of it the processor suite on one runner.
  </action>
  <verify>
    <automated>Run every check from the repository root.
(1) `fish -n scripts/checks/gate.fish` exits 0.
(2) `fish -c 'for a in "--full --part nope" "--fast --part java" "--part java" "--full --shard 1/3" "--full --part java --shard 1/3" "--full --part processor-integration --shard 4/3" "--full --part processor-integration --shard 0/3" "--full --part processor-integration --shard x" "--full --fast" "--full stray"; fish scripts/checks/gate.fish (string split " " -- $a) >/dev/null 2>&1; echo "$status $a"; end'` prints ten lines, each starting with `2`, within a few seconds, so no step ran.
(3) `yq '.jobs.gate.strategy.matrix.include | length' .github/workflows/gate.yml` [HEAD=0 EXPECT==6 @4e20653]. `yq '[.jobs.gate.strategy | select(."fail-fast" == false)] | length' .github/workflows/gate.yml` [HEAD=0 EXPECT==1 @4e20653]. `yq -r '.jobs.gate.steps[].run // ""' .github/workflows/gate.yml | rg -c 'gate\.fish'` [HEAD=2 EXPECT==1 @4e20653]. `yq -r '.jobs.gate.strategy.matrix.include[].args' .github/workflows/gate.yml` prints exactly the six args lines of action item 4. The guards below hold before and after by design. `yq '[.jobs[] | select(.permissions."id-token" == "write")] | length' .github/workflows/gate.yml` [HEAD=1 EXPECT==1 @4e20653 GUARD MUTATION: an id-token write added to the gate job makes it 2]. `yq '[.jobs.gate | select(has("permissions"))] | length' .github/workflows/gate.yml` [HEAD=0 EXPECT==0 @4e20653 GUARD MUTATION: a permissions key on the gate job makes it 1]. For the diffs, write the base file first, as its own command: `git show 4e20653:.github/workflows/gate.yml >build/gate-4e20653.yml` must exit 0. Then `diff -q <(yq '.jobs.publish' build/gate-4e20653.yml) <(yq '.jobs.publish' .github/workflows/gate.yml) >/dev/null; echo $?` prints 0 [HEAD=0 EXPECT==0 @4e20653 GUARD MUTATION: any edit inside publish makes it 1], and so does the same command over `.permissions` [HEAD=0 EXPECT==0 @4e20653 GUARD MUTATION: a changed workflow-level permission makes it 1]. Afterwards `trash-put build/gate-4e20653.yml`.
(4) The partition, through the gate itself, with pytest only collecting (pytest reads `PYTEST_ADDOPTS`). For K in 1 2 3, run `env PYTEST_ADDOPTS=--collect-only fish scripts/checks/gate.fish --full --part processor-integration --shard K/3`. Each run exits 0 with exactly two PASS lines (build-processor-image, pytest-refinement-processor-integration). The `<Module ...>` names in each output equal the context's table: 1/3 test_history_upkeep_integration.py; 2/3 test_history_coupling_integration.py, test_history_restart_integration.py, test_drop_metrics_integration.py, test_session_heap_integration.py and test_session_secrets_integration.py; 3/3 test_history_wipe_integration.py, test_history_integration.py, test_cleaning_integration.py and test_newer_schema_integration.py. pytest's collected counts are 4, 8 and 24, which sum to 36.
(5) A file added later is not skipped. Create `services/refinement-processor/src/refinement_processor/tests/integration/test_unmeasured_probe_integration.py` with one test that asserts `1 + 1 == 2`, and repeat (4). The probe module appears in exactly one shard (2/3, by the context's worked example), that run prints the line naming it as counted at 120 s, and the counts sum to 37. Then `trash-put` the probe, and confirm `git status --porcelain` does not list it.
(6) `mise run gate:fast` passes, which includes actionlint over the new `gate.yml`.</automated>
  </verify>
  <done>Checks (1) to (6) above hold. `gate.fish` takes `--part` and `--shard`, every step of today's `--full` sits in exactly one part, the shard assignment covers every collected file and fails an empty shard, and `gate.yml` runs the six commands as one matrix job with `publish` unchanged. Both files are committed locally, not pushed.</done>
</task>

<task type="auto">
  <name>Task 2: Describe the parts, the shards and the parallel jobs where a reader looks</name>
  <files>docs/engineering-practices/GATE.md, docs/engineering-practices/PROD.md, mise.toml, docs/engineering-practices/CONSTITUTION.md</files>
  <action>
1. `docs/engineering-practices/GATE.md`, section "Gate modes": under the `--full` bullet, add sub-bullets for the parts. `--full --part other` runs the `--fast` checks and every suite except the two below, with the schema checks. `--part java` runs `gradle-check`, then the lockfile and tree scans, which read the Gradle cache it fills, installing the workspace first when `other` did not run. `--part processor-integration` builds `refinement-processor:dev` and runs the processor's integration suite, or with `--shard K/N` the files of shard K of N. Also say how a shard is chosen: every file pytest collects with `-m integration`, assigned longest first by the seconds in `processor_integration_seconds` of `gate.fish` (measured from CI run 50500779998). A file the list lacks still runs, counted as 120 s, and is named in the output. A shard with no file fails. A plain `--full` runs all three parts with the suite unsharded. `mise run gate:full --part java` passes its arguments through to the script. Add one sentence on keeping the list current: when a file is added, or a shard's time drifts from the others' by more than a minute, read the per-file times off a CI log (the timestamps of pytest's per-file lines) and update the list. Section "CI and nonprod": replace "which runs after `gate`" with wording that `publish` runs after every job of `gate` has passed, and add one sentence naming the six jobs: the three parts, `--images`, and the processor shards 1/3 to 3/3, with one failing job not cancelling the others. Section "Existing tool before script": add one line recording that pytest-split was not taken for the sharding, because it is a new dependency and a 25-line assignment in `gate.fish` does the job (user brief 2026-12-19).

2. `docs/engineering-practices/PROD.md`, step 2 of "How a change reaches it" (line 24): replace "the job `gate`, then the job `publish`" with the jobs of `gate`, run side by side, then the job `publish` once all of them have passed. Leave the rest of the line unchanged.

3. `mise.toml`, task `gate:full`: extend its `description` so it says that `--part other|java|processor-integration [--shard K/N]` runs one CI job's share. The `run` line stays unchanged. Parse the file afterwards with `yq -p toml '.tasks."gate:full"' mise.toml`.

4. Constitution: invoke the `rushmore` skill in update mode, as CLAUDE.md requires after a CI change ("A hook, workflow or gate mode is added or changed: update Section 5"). Let it decide what Section 5 needs. Constrain it: Section 5 already points to GATE.md for what each mode runs, so it repeats none of GATE.md's detail and states no rule that `gate.yml` itself defines. Run the skill's outline check.

5. Commit the four documentation paths only, with `git commit -- <paths>`. Suggested message: `docs(gate): describe the parts of --full and the parallel gate jobs`.
  </action>
  <verify>
    <automated>`grep -c -- '--part' docs/engineering-practices/GATE.md` [HEAD=0 EXPECT>=2 @4e20653]. `grep -c 'processor_integration_seconds' docs/engineering-practices/GATE.md` [HEAD=0 EXPECT>=1 @4e20653]. `rg -c '^run = "fish scripts/checks/gate.fish --full"$' mise.toml` [HEAD=1 EXPECT==1 @4e20653 GUARD MUTATION: any edit to the gate:full run line makes it 0]. `yq -p toml -oy '.tasks."gate:full".description' mise.toml` parses and names `--part`. The rushmore outline check reports 0 findings. `mise run gate:fast` passes.</automated>
  </verify>
  <done>GATE.md explains the parts, the shards, the duration list's upkeep and the six CI jobs; PROD.md and the `gate:full` description match; `rushmore update` has run with a clean outline check; the docs are committed locally.</done>
</task>

<task type="auto">
  <name>Task 3: Prove the jobs stand alone and a plain --full still runs everything, then review the diff</name>
  <files>scripts/checks/gate.fish, .github/workflows/gate.yml (only if a run or a review below surfaces a defect)</files>
  <precondition>`docker info` succeeds, about 2.5 GB of memory is free (Constitution Section 2, the processor's integration tests), and no other gate run is in progress on this machine.</precondition>
  <action>
Run the long checks one after another, never two at once, because they share one Docker daemon and the memory. Wait for each run's own completion notification, or use Monitor on an until-loop with a ceiling; do not poll in a sleep loop. Record each run's wall time.

1. Each CI job, from a fresh checkout (PAR-07). Run `git worktree add --detach .worktrees/261219-mqp-cold HEAD`. Inside the worktree, which starts with no `node_modules`, no `.venv` and no `build/`, run three commands one after another.
   - `fish scripts/checks/gate.fish --full --part java`: expect exactly the PASS lines gradle-check, pnpm-install, osv-scanner, trivy-fs and trivy-licences, in that order, and a `trivy-licences: N licences read from pnpm-lock.yaml` line with N above 0. That proves the pnpm-install of the scans block. For the record, read `yq -p json '[.Results[] | select(.Class == "license" and (.Target | test("gradle.lockfile"))) | .Licenses[]] | length' build/trivy-licences.json`. Note that `~/.gradle` is shared and warm here, so this run cannot show a cold Gradle cache.
   - `fish scripts/checks/gate.fish --full --part other`: expect exactly the 60 names of the context's `other` part.
   - `fish scripts/checks/gate.fish --images`: expect build-images and trivy-images.
   - Then remove the worktree with `git worktree remove --force .worktrees/261219-mqp-cold`. If a hook refuses that, `trash-put` the directory and run `git worktree prune`. Confirm `git worktree list` shows the main checkout only. Remove it before item 2 in every case, because `trivy fs .` and `gitleaks dir .` in the main tree would otherwise read it.

2. A plain `--full` in the main checkout (PAR-04). `fish scripts/checks/gate.fish --full` ends with `gate: full passed`. Its PASS names, as a set, equal the 66 literal names of the context, each printed once. The processor suite's summary reads `36 passed`, and its assignment lines show shard 1/1 holding all ten files.

3. If any run fails, find the cause, fix it in `gate.fish` or `gate.yml`, rerun only what failed or what the fix touched (CLAUDE.md, "Which tests to run when"), run `mise run gate:fast`, and commit the fix with `git commit -- <paths>`.

4. Review, as CLAUDE.md "Review" and "Engineering preferences" require.
   - Run the `rushmore` skill in review mode over the commits of this task (`4e20653..HEAD`). Give it the preset path `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`, because this project does not carry the preset itself.
   - Run the `review-comments` skill at diff scope against `4e20653`, because the diff adds and edits comments.
   - `review-tests` does not apply, since the diff touches no test file (the probe of Task 1 was deleted), and rule 4 is not applicable.
   - Fix every BLOCKER and ERROR finding, and apply each review-comments verdict other than `keep`. Each fix gets `mise run gate:fast` and its own commit. A finding whose fix would contradict the brief (the job split, three shards, no new dependency, the unchanged `publish`) is not applied but listed for the user. WARNING findings go in the SUMMARY.

5. Write the SUMMARY (output section) with a table of what was verified locally and what only the next push can show.
   - Verified locally: the argument errors, the partition and the probe, actionlint, the three parts and `--images` from a fresh checkout, the plain `--full` with its 66 names, and the local wall times.
   - Not verified until the push: that GitHub expands the matrix into six parallel jobs with those names; each job's setup and image pulls on a fresh runner; each shard's wall time and the run's total against the 10-to-12-minute estimate; that `publish` waits for all six and is skipped when one fails (documented GitHub behaviour, not exercised here); that Trivy reads the Gradle licences from a cache the `java` job filled on a cold runner; and that the release still gets the version `0.<run_number>.0` and a signature prod accepts (`publish` and the file name are unchanged).
   - Give the user's checks after the push: `gh run view <run-id> --json jobs` lists seven jobs and their times; each shard's log lists its files and the three test counts sum to 36; the `java` job's trivy-fs table lists the licence rows of both `gradle.lockfile` targets. State that nothing was pushed and that the push releases to prod.
  </action>
  <verify>
    <automated>The java part's run in the fresh worktree prints exactly 5 PASS lines in the order given, with a licence count above 0. The other part's run prints exactly the context's 60 names. The `--images` run prints build-images and trivy-images. `git worktree list` shows one entry. `fish scripts/checks/gate.fish --full` prints `gate: full passed`, its sorted unique PASS names equal the context's 66 names with none repeated, and it reports `36 passed`. `git status --porcelain` is empty after the commits. These runs take tens of minutes; the plain `--full` took 31 to 35 min in CI.</automated>
  </verify>
  <done>Each part and `--images` passes from a fresh checkout, the plain `--full` passes with all 66 steps, the review findings are fixed or listed, the throwaway worktree is gone, every change is committed locally, nothing is pushed, and the SUMMARY separates what is verified locally from what only the push can show.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| gate verdict → release | `publish` signs and releases to prod only after the job `gate` passes, so a gate that passes without running a test lets untested code into prod |
| workflow file → runner shell | the matrix `args` are spliced into a `run:` line |
| job permissions → OIDC token | the token whose identity prod admits must stay with `publish` alone |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261219-mqp-01 | Tampering | shard function in `gate.fish` | high | mitigate | The file list is pytest's own collection, each collected file goes to exactly one shard by an assignment every shard computes identically, an unlisted file is counted as 120 s and named, and an empty collection or an empty shard fails; Task 1 checks (4) and (5) prove it, the probe included |
| T-261219-mqp-02 | Elevation of Privilege | `gate.yml` permissions | high | mitigate | The matrix job gets no `permissions` key, the workflow-level `contents: read` stays, and `id-token: write` stays in `publish` only; Task 1 check (3) finds exactly one job holding it and diffs `publish` and the top-level permissions against 4e20653 |
| T-261219-mqp-03 | Tampering | `publish` ordering | high | mitigate | `needs: gate` makes `publish` wait for every matrix job and skips it when one fails, and its `if` keeps the implicit success check; `fail-fast: false` keeps the other jobs running so every failure shows. Local proof is structural only (the `publish` diff); the push shows the real behaviour (listed in the SUMMARY) |
| T-261219-mqp-04 | Tampering | `run: fish scripts/checks/gate.fish ${{ matrix.args }}` | low | accept | The six values are literals in the workflow file; no event field (branch name, PR title) reaches the shell |
| T-261219-mqp-05 | Spoofing | release numbering and signing identity | low | mitigate | The file stays `.github/workflows/gate.yml` and `publish` is unchanged, so `run_number` keeps counting and the signature's subject is the same; the diff check in Task 1 holds `publish` |
| T-261219-mqp-06 | Denial of Service | a hanging shard | low | accept | `timeout-minutes: 60` per job and pytest-timeout's 180 s per test bound it; runner minutes are free for a public repository |
| T-261219-mqp-SC | Tampering | npm/pip/cargo installs | low | accept | This plan installs no package: GitHub's matrix, pytest's collection, fish's `argparse` and `sort` already exist (PAR-06) |
</threat_model>

<verification>
- Task 1's six checks: the argument errors, the workflow structure, the partition per shard against the hand-worked table, the probe file placed in exactly one shard, and `gate:fast`.
- Task 3: each part and `--images` from a fresh checkout, and the plain `--full` with the 66 literal step names and 36 processor tests.
- The reviews CLAUDE.md requires (`rushmore` review, `review-comments`), with findings fixed or listed.
- Not provable locally, stated in the SUMMARY: the parallel run on GitHub, its wall time, and `publish` waiting on all six jobs.
</verification>

<success_criteria>
- `gate.yml` runs six parallel jobs under the job id `gate`, each a `gate.fish` command a developer can run, and `publish` waits for all of them with its permissions, conditions and steps unchanged.
- The processor's integration suite runs in three shards balanced from measured per-file times (351, 342 and 353 s by the table), and no collected file can be left out of every shard.
- A plain local `gate.fish --full` runs the same 66 steps as before.
- No new dependency, no new file, no push. The SUMMARY says what is verified locally and what only the next push shows, with the commands to read the push run.
</success_criteria>

<output>
Create `.planning/quick/261219-mqp-speed-up-gate-workflow-by-parallelizatio/261219-mqp-SUMMARY.md` when done
</output>
