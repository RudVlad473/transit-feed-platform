---
phase: 261204-wjt
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - pyproject.toml
  - services/hfp-feed-ingest/pyproject.toml
  - uv.lock
  - services/console-server/src/test/resources/junit-platform.properties
  - services/console-client/vite.config.ts
  - tests/browser/playwright.config.ts
autonomous: true
requirements: []

estimate:
  tokens: 55000
  raw_tokens: 55000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "A pytest case that runs over 180 s fails under both pytest configs (repository root and hfp-feed-ingest) without asking for a limit itself."
    - "A console-server test method over 3 minutes fails, and a console-client Vitest case over 180 s fails."
    - "A browser case with no limit of its own fails at 180 s, and a Playwright run is cut at 15 minutes."
    - "No existing test's own limit changed, and no temporary slow case is left in the tree."
    - "The unit and integration suites pass under the new limits, and the stack run's and live run's Playwright durations are recorded against 15 minutes."
  artifacts:
    - path: "pyproject.toml"
      provides: "180 s limit for scripts/checks/tests and scripts/feed/tests, and pytest-timeout in the dev group"
      contains: "timeout = 180"
    - path: "services/hfp-feed-ingest/pyproject.toml"
      provides: "180 s limit for the ingest's unit and integration tests, and pytest-timeout in the dev group"
      contains: "timeout = 180"
    - path: "services/console-server/src/test/resources/junit-platform.properties"
      provides: "3 minute default for every testable method"
      contains: "junit.jupiter.execution.timeout.testable.method.default"
    - path: "services/console-client/vite.config.ts"
      provides: "180 s Vitest per-case default"
      contains: "testTimeout"
    - path: "tests/browser/playwright.config.ts"
      provides: "180 s per-case default and 15 minute run limit"
      contains: "globalTimeout"
  key_links:
    - from: "pyproject.toml"
      to: "uv.lock"
      via: "pytest-timeout pinned in the root dev group and locked"
    - from: "services/hfp-feed-ingest/pyproject.toml"
      to: "uv.lock"
      via: "the same pin in the ingest's dev group, so its own environment sync installs the plugin"
    - from: "scripts/cluster/run_stack_tests.fish"
      to: "tests/browser/playwright.config.ts"
      via: "the script runs Playwright, so globalTimeout covers the specs only, not test-mode setup or restore"
---

<objective>
Enforce a 3-minute default time limit per test in every runner of this project, and a 15-minute limit on a Playwright run (EP-14, EP-15 of the shared preset named in CLAUDE.md).

Purpose: a case over 3 minutes fails by itself instead of being noticed by hand.

Output: six edited files, one new dev dependency (`pytest-timeout`, approved by the user), no permanent test file. Each limit is shown failing a deliberately slow case, which is then removed.

Installed versions and option names (checked 2026-12-04):
- Playwright 1.65.1: `timeout` (default 30 000 ms) and `globalTimeout` (default 0, off), from the installed types.
- Vitest 5.1.1: `test.testTimeout` (default 5 000 ms), from the installed types.
- JUnit Jupiter 6.1.3: `junit.jupiter.execution.timeout.testable.method.default`, a constant in the installed engine jar.
- pytest 9.2.0 with `pytest-timeout` 2.4.0 (latest on PyPI, not yanked, no listed vulnerability, homepage github.com/pytest-dev/pytest-timeout): ini key `timeout` in seconds; failure text `Timeout (>180.0s) from pytest-timeout.` from the wheel's source. Compatibility with pytest 9.2.0 is not yet run; Task 1 runs it.

What raising a default means:
- Playwright 30 s to 180 s. This loosens exactly three cases in `tests/browser/cluster-smoke.spec.ts` that set no limit: "attribution is visible in full" (measured 9.3 s), "the response headers hold" (21.7 s), "the attribution links are not covered by the map canvas" (25.3 s). Why: the user asked for a 3-minute default; 30 s is the runner's built-in value, not one this project chose, and two of the three ran within 9 s of it. Explicit limits of 90 s and 120 s stay and remain tighter. Per-assertion timeouts do not change.
- Vitest 5 s to 180 s. This loosens every console case (158 cases, 7.9 s for the whole run on 2026-12-04): a hung case now fails after 3 minutes instead of 5 s. Why: the user's instruction. The hook limit (10 s) is not changed.
- pytest and JUnit had no limit, so there the change only tightens. Slowest measured: the ingest's 5 integration cases took 43.5 s together; the slowest console-server method took 5.2 s.

Existing limits above 3 minutes stay as they are (EP-15 does not retrofit untouched limits). All are in `tests/browser`; no pytest, Vitest or JUnit case sets its own limit:
- `feed-properties.spec.ts`, three cases at 600 s: measured 1.5 to 1.7 min, 11 to 22 s, 7 to 8 s.
- `feed-burst.spec.ts` and `feed-malformed.spec.ts` at 240 s: measured 27 to 35 s and 29 to 36 s (1.4 min once, on a starved host).
- `cluster-smoke.spec.ts`, "parsed by the bundled worker" at 300 s: measured 1.6 min, no figure beside it. "not requested again" at 300 s: figure already beside it (1.2 min).

The 15-minute run limit against the measured runs (02-15-SUMMARY.md of phase 02 and the logs in `build/`):
- Stack specs (`run_stack_tests.fish`): Playwright's own total was 2.8 min and 3.3 min on passing runs. The 258 s of the summary includes setup and restore, which the limit does not count. The one failed run on a swapping host took 18.3 min and would now be cut.
- Live specs: the closing run took 28.4 min, of which the 13 passing cases were about 8 min and the then-failing building-tile case, tried twice, the rest. That case now takes 1.2 to 2.0 min alone. The whole live suite has NOT been run since, so "about 10 minutes" is a sum, not a measurement. Task 3 measures it.
- Where a run needs more than 15 min: not on a passing run measured so far, but the live margin is about 5 min and the config retries once. One hung case plus its retry can use that up (the building-tile case failing twice at its 300 s limit adds up to 10 min), and a slow host can too. Then the run is cut and later cases do not run. Do NOT raise the 15 minutes or any per-case limit to get a run through; report it to the user.

What the limits do not cover (state this in the SUMMARY):
- JUnit: lifecycle methods (the container start in `VehiclePositionConsumerIT`) are outside the testable-method key. The default thread mode interrupts the test thread, so a method that ignores the interrupt is failed only when it returns.
- pytest: the limit includes fixture setup and teardown, so the first integration case of a module also pays for container start. On a cold CI runner that includes image pulls; that time is not measured, and nothing is pushed here.

Choices made by the planner (discretion): the pytest limit is the ini key `timeout` in each config, plus `required_plugins` so that a missing plugin fails the run; JUnit keeps its default thread mode; the values are literals in each runner's config.

Not done on purpose: no edit of the Constitution or CLAUDE.md (the runners hold the rule), no test that asserts a config value, no `slowTestThreshold`, no change to hook limits.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md
@pyproject.toml
@services/hfp-feed-ingest/pyproject.toml
@services/console-server/src/test/resources/junit-platform.properties
@services/console-client/vite.config.ts
@tests/browser/playwright.config.ts

General rules for all three tasks:
- Every command runs from the checkout root. Logs go to `build/261204-wjt-*.log` (gitignored); redirect to the file and record the exit status, do not pipe.
- A command that can pass 10 minutes (the Playwright demo, the live run, the fast gate on a slow host) runs in the background; wait for it to finish.
- Run the demos one after another. A demo file is removed only after its run has exited (Playwright re-reads the spec file when it restarts a worker).
- If a demo does not fail with the expected text and value, the limit is not in force: fix the configuration, never the expected text.
- If `services/console-client/node_modules` or `tests/browser/node_modules` is absent, run `pnpm --dir <that directory> install --frozen-lockfile` first.
</context>

<tasks>

<task type="auto">
  <name>Task 1: pytest-timeout and a 180 s limit for both pytest configs, each shown failing a slow case</name>
  <precondition>Docker is running (the ingest's integration tests start containers).</precondition>
  <files>pyproject.toml, services/hfp-feed-ingest/pyproject.toml, uv.lock</files>
  <read_first>pyproject.toml, services/hfp-feed-ingest/pyproject.toml</read_first>
  <action>
Add `pytest-timeout==2.4.0` to the `dev` dependency group of BOTH `pyproject.toml` and `services/hfp-feed-ingest/pyproject.toml`, beside `pytest-socket`. Both are needed: each suite syncs its own group, as `pytest-randomly` and `pytest-socket` already show. Run `uv lock` and check that the `uv.lock` diff adds only this package and its two group references; no other version may move.

In both `[tool.pytest.ini_options]` tables add `timeout = 180`. Then, before adding anything else, run `uv run pytest -p no:timeout scripts/feed/tests` and note what pytest does when the plugin is absent (expected: it passes and only warns that `timeout` is an unknown option, so the suite runs with no limit).

Add `required_plugins = ["pytest-timeout"]` to both tables, with a one-line comment above it stating the behaviour you just observed and the pytest version. Run the same `-p no:timeout` command again: it must now fail naming the missing plugin. If either observation differs from what is written here, report the output instead of adjusting the comment to guess, and do not drop the guard silently.

Do not set `timeout_func_only` (setup and teardown stay inside the limit) and do not set `timeout_method` (the default on Linux fails the one case and carries on).

Demonstrate each config with its configured value, no `--timeout` on the command line:
1. Create `scripts/checks/tests/test_zz_limit_demo.py` with one test that only does `time.sleep(200)`. Run `uv run pytest scripts/checks/tests/test_zz_limit_demo.py`, log to `build/261204-wjt-pytest-root.log`. It must exit non-zero with the plugin's timeout failure after about 180 s, not 200 s. Delete the file.
2. Create `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_zz_limit_demo.py` with the same body. Run `uv --directory services/hfp-feed-ingest run pytest src/hfp_feed_ingest/tests/test_zz_limit_demo.py`, log to `build/261204-wjt-pytest-ingest.log`. Same expectation. Delete the file.

Then run the four real runs: `uv run pytest scripts/checks/tests`, `uv run pytest scripts/feed/tests`, `uv --directory services/hfp-feed-ingest run pytest`, and after `fish scripts/cluster/build_images.fish mosquitto` also `uv --directory services/hfp-feed-ingest run pytest -m integration --durations=5`. Record the slowest integration durations (setup phases included) for the SUMMARY.

Finally run OSV-Scanner over the lockfile: `osv-scanner scan source --config osv-scanner.toml -L uv.lock`.
  </action>
  <verify>
    <automated>uv lock --check && uv run python scripts/checks/check_python_pins.py && uv run pytest scripts/checks/tests scripts/feed/tests && uv --directory services/hfp-feed-ingest run pytest && uv --directory services/hfp-feed-ingest run pytest -m integration</automated>
    <automated>grep -c 'Timeout (>180.0s) from pytest-timeout' build/261204-wjt-pytest-root.log # [HEAD=error:2 EXPECT>=1 @21c5bab]</automated>
    <automated>grep -c 'Timeout (>180.0s) from pytest-timeout' build/261204-wjt-pytest-ingest.log # [HEAD=error:2 EXPECT>=1 @21c5bab]</automated>
    <automated>out=$(git status --porcelain --untracked-files=all) && ! printf '%s\n' "$out" | grep -Eqi 'limit[-_]?demo' # [HEAD=0 EXPECT==0 GUARD MUTATION: leave a demo file in the tree]</automated>
  </verify>
  <done>Both slow cases failed at 180 s with the plugin's message and are deleted; a run without the plugin fails; the four real runs and OSV-Scanner pass; only the two project files and `uv.lock` changed.</done>
</task>

<task type="auto">
  <name>Task 2: 3-minute default in JUnit and Vitest, each shown failing a slow case</name>
  <precondition>Docker is running (console-server's integration test starts Kafka and a Schema Registry).</precondition>
  <files>services/console-server/src/test/resources/junit-platform.properties, services/console-client/vite.config.ts</files>
  <read_first>services/console-server/src/test/resources/junit-platform.properties, services/console-client/vite.config.ts</read_first>
  <action>
In `junit-platform.properties` add the line `junit.jupiter.execution.timeout.testable.method.default = 3 m`. Keep the three existing lines. Set no lifecycle key and no thread-mode key.

In `services/console-client/vite.config.ts` add `testTimeout: 180_000` to the existing `test` block. Set no hook limit and no slow-test threshold. No new config file.

Demonstrate JUnit: create `services/console-server/src/test/java/dev/transitfeed/console/ZzLimitDemoTest.java`, a package-private class with one `@Test` method that only calls `Thread.sleep(200_000)`, with no `@Timeout`. Run `./gradlew :console-server:test --tests 'dev.transitfeed.console.ZzLimitDemoTest' --rerun`, log to `build/261204-wjt-junit-console.log`. The build must fail. Gradle's console shows the exception class without its message, so copy `services/console-server/build/test-results/test/TEST-dev.transitfeed.console.ZzLimitDemoTest.xml` to `build/261204-wjt-junit.xml` before anything else; it must name a timeout of 3 minutes, and the case time must be about 180 s, not 200 s. Delete the Java file.

Demonstrate Vitest: create `services/console-client/src/zz-limit-demo.test.ts` with one case, imported from `vitest`, that only awaits a 200 000 ms timer and passes no limit of its own. Run `pnpm --dir services/console-client exec vitest run src/zz-limit-demo.test.ts`, log to `build/261204-wjt-vitest.log`. It must fail naming 180000 ms. Delete the file.

Then run the real suites once: `./gradlew :console-server:test --rerun` and `pnpm --dir services/console-client run test`.
  </action>
  <verify>
    <automated>./gradlew :console-server:test --rerun && pnpm --dir services/console-client run test</automated>
    <automated>grep -c 'timed out after 3 minutes' build/261204-wjt-junit.xml # [HEAD=error:2 EXPECT>=1 @21c5bab]</automated>
    <automated>grep -c 'Test timed out in 180000ms' build/261204-wjt-vitest.log # [HEAD=error:2 EXPECT>=1 @21c5bab]</automated>
    <automated>out=$(git status --porcelain --untracked-files=all) && ! printf '%s\n' "$out" | grep -Eqi 'limit[-_]?demo' # [HEAD=0 EXPECT==0 GUARD MUTATION: leave a demo file in the tree]</automated>
  </verify>
  <done>Both slow cases failed at 3 minutes and are deleted; both real suites pass; only the properties file and the Vite config changed.</done>
</task>

<task type="auto">
  <name>Task 3: Playwright limits, shown failing, then the stack and live runs measured against them</name>
  <precondition>`fish scripts/cluster/with_cluster.fish -- true` succeeds. If it refuses, recover as CLAUDE.md says (`up_cluster.fish`, then `close_cluster.fish`). The live run also needs HSL's live feed.</precondition>
  <files>tests/browser/playwright.config.ts</files>
  <read_first>tests/browser/playwright.config.ts</read_first>
  <action>
In `tests/browser/playwright.config.ts` add `timeout: 180_000` and `globalTimeout: 900_000` to the object passed to `defineConfig`, at the top level (not under `use` or the project). Change nothing else, and no spec file: every `test.setTimeout` and assertion timeout stays.

Demonstrate both with one run that needs neither a browser nor the cluster. Create `tests/browser/zz-limit-demo.spec.ts` with six cases that request no fixture and set no limit: the first awaits a 200 000 ms timer, the other five await 170 000 ms each. Unlimited that is 1 050 s, so the first must fail at the per-case limit, the next ones pass, and the run limit must cut the fifth or sixth at 900 s. Run `pnpm --dir tests/browser exec playwright test zz-limit-demo --retries=0 --reporter=list` in the background (about 15 min), log to `build/261204-wjt-pw-demo.log`; `--reporter=list` leaves the HTML report alone. Expect a non-zero exit, `Test timeout of 180000ms exceeded` and a line starting `Timed out waiting 900s`.

Delete the demo spec BEFORE any real run: it has no tag, so a plain live run would include it.

Then measure the two real runs, each once, in the background:
- `fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/run_stack_tests.fish`, log to `build/261204-wjt-stack.log` (5 cases).
- `fish scripts/cluster/with_cluster.fish -- pnpm --dir tests/browser exec playwright test`, log to `build/261204-wjt-live.log` (14 cases).

From each log record Playwright's per-case durations and its closing total, and compare the total with 15 min and each case with 3 min. If a run is cut at 900 s, or a case fails at a limit, or a run fails for any other reason: keep the log, report the numbers and the cause as read, and change no limit and no spec. Do not rerun a case that passed 3 minutes in order to get a pass (EP-14). After the stack run confirm its restore succeeded (exit status and no restore-failed message).

Last, run `pnpm --dir tests/browser run lint` and `fish scripts/checks/gate.fish --fast` (log to `build/261204-wjt-gate-fast.log`). The pre-commit hook was not enabled in this checkout at planning time (`core.hooksPath` unset), so the gate does not run by itself.

Keep every `build/261204-wjt-*` file until the verify commands of this task have run; the cleanup step is in the output section.
  </action>
  <verify>
    <automated>pnpm --dir tests/browser run lint && fish scripts/checks/gate.fish --fast</automated>
    <automated>grep -c 'Test timeout of 180000ms exceeded' build/261204-wjt-pw-demo.log # [HEAD=error:2 EXPECT>=1 @21c5bab]</automated>
    <automated>grep -c 'Timed out waiting 900s' build/261204-wjt-pw-demo.log # [HEAD=error:2 EXPECT>=1 @21c5bab]</automated>
    <automated>grep -cE '^ +5 passed' build/261204-wjt-stack.log # [HEAD=error:2 EXPECT==1 @21c5bab]</automated>
    <automated>grep -cE '^ +14 passed' build/261204-wjt-live.log # [HEAD=error:2 EXPECT==1 @21c5bab]</automated>
    <automated>out=$(git status --porcelain --untracked-files=all) && ! printf '%s\n' "$out" | grep -Eqi 'limit[-_]?demo' # [HEAD=0 EXPECT==0 GUARD MUTATION: leave a demo file in the tree]</automated>
  </verify>
  <done>The demo showed both Playwright limits and is deleted; the stack and live runs each finished under 15 min with every case under 3 min, or the SUMMARY says exactly which did not and why, with no limit changed; lint and the fast gate pass.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| PyPI to developer and CI environments | a third-party package is installed and imported by every pytest run |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-wjt-01 | Repudiation | pytest suites running with no limit when the plugin is absent | medium | mitigate | `required_plugins` in both configs; Task 1 shows a run without the plugin failing |
| T-wjt-02 | Denial of service | a stack run cut at 900 s leaving the ingest on the test broker | low | accept | `run_stack_tests.fish` restores after any non-zero command (read in the script; a cut run was not tried); recovery is `leave_test_mode.fish` |
| T-wjt-03 | Denial of service | a leftover slow case adding minutes to later runs | low | mitigate | the demo-file guard in every task's verify |
| T-wjt-SC | Tampering | install of `pytest-timeout` from PyPI | high | mitigate | the user approved this package by name; exact pin; hashes in `uv.lock`; registry facts read 2026-12-04 (pytest-dev project, 2.4.0, not yanked, no listed vulnerability); OSV-Scanner over `uv.lock` |
</threat_model>

<verification>
- Five limits, five demonstrations in their configured values: pytest root, pytest ingest, JUnit, Vitest, and Playwright (per case and per run in one run).
- `git diff --stat` against the base shows only the six files of `files_modified` (plus planning files).
- The project's Review rule (CLAUDE.md) applies to this diff; the SUMMARY says whether it ran.
</verification>

<success_criteria>
- A case over 3 minutes fails in each of the four runners without asking for a limit, and a Playwright run stops at 15 minutes.
- Suites pass under the limits; the stack and live durations are recorded against 15 minutes.
- No temporary case, no new test file, no Constitution or CLAUDE.md edit.
</success_criteria>

<output>
Create `.planning/quick/261204-wjt-test-time-limits/261204-wjt-SUMMARY.md` with `status: complete` in its frontmatter (use another status if a task's done criterion is not met). It holds:
- for each demonstration, the quoted failure line and the observed time;
- what raising the Playwright and Vitest defaults loosened;
- the existing limits above 3 minutes, left untouched, with their measured durations (lowering them is the user's call);
- the stack and live totals and slowest cases against 15 minutes and 3 minutes, and the margin;
- what the limits do not cover, and that no CI run has seen them.

After the verify commands have run and the SUMMARY quotes the lines that matter, move the `build/261204-wjt-*` files to the trash with `trash-put`.
</output>
