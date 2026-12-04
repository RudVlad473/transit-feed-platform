---
phase: 261204-wjt
plan: 01
subsystem: testing
tags: [pytest-timeout, junit, vitest, playwright, time-limits]
status: complete
requires: []
provides:
  - "180 s per-case limit in pytest (root and ingest), JUnit, Vitest and Playwright"
  - "15 minute limit on a Playwright run"
tech-stack:
  added: ["pytest-timeout 2.4.0 (dev group, root and ingest)"]
  patterns: ["per-case default held in each runner's own config"]
key-files:
  created: []
  modified:
    - pyproject.toml
    - services/hfp-feed-ingest/pyproject.toml
    - uv.lock
    - services/console-server/src/test/resources/junit-platform.properties
    - services/console-client/vite.config.ts
    - tests/browser/playwright.config.ts
key-decisions:
  - "required_plugins in both pytest configs: without the plugin pytest 9.2.0 only warns and runs with no limit"
  - "Comments beside the raised Vitest and Playwright limits state a measured duration (EP-15)"
requirements-completed: []
estimate:
  tokens: 55000
actuals:
  tokens: 1447
  tasks: 3
  commits: 3
commits: 3
plan_head_before: 21c5bab791df730f3cf1da356c4f1089faf1b3ce
plan_head_after: 36d9ff35215306b1a788c5ee79c3c333afa0ff11
completed: 2026-12-05
duration: "about 80 min (22:34Z to 23:57Z), most of it waiting on runs"
---

# Quick task 261204-wjt: Test time limits Summary

A test case now fails at 3 minutes in all five runner configs, and a Playwright run is cut at 15 minutes. Each limit was shown failing a slow case, which was then removed.

`actuals.tokens` is characters/4 of the diff `21c5bab..HEAD` (5,786 characters), the lockfile included.

## Commits

| Task | Commit | Content |
| ---- | ------ | ------- |
| 1 | `90ac3e9` | pytest-timeout, `timeout = 180` and `required_plugins` in both pytest configs, `uv.lock` |
| 2 | `f29c2f6` | JUnit `testable.method.default = 3 m`, Vitest `testTimeout: 180_000` |
| 3 | `36d9ff3` | Playwright `timeout: 180_000`, `globalTimeout: 900_000`, the two comments |

`git diff --stat 21c5bab HEAD` shows the six files of the plan and no other.

## The limits shown failing (configured values, no command-line limit)

| Limit | Quoted failure line | Observed |
| ----- | ------------------- | -------- |
| pytest, root (200 s sleep) | `E       Failed: Timeout (>180.0s) from pytest-timeout.` | `1 failed in 180.36s` |
| pytest, ingest (200 s sleep) | `E       Failed: Timeout (>180.0s) from pytest-timeout.` | `1 failed in 180.11s` |
| JUnit (200 s sleep) | `java.util.concurrent.TimeoutException: sleepsPastTheLimit() timed out after 3 minutes` | case time 180.067 s |
| Vitest (200 s timer) | `TestTimeoutError: Test timed out in 180000ms.` | 180,107 ms |
| Playwright, per case | `Test timeout of 180000ms exceeded.` | case 1 failed at 3.0 min |
| Playwright, per run | `Timed out waiting 900s for the test suite to run` | `1 failed, 1 did not run, 4 passed (15.0m)`, exit 1 after 902 s |

All demo files are removed.

Without the plugin, before `required_plugins`: `23 passed, 1 warning`, the warning being `PytestConfigWarning: Unknown config option: timeout`. After it, both configs exit 4 with `ERROR: Missing required plugins: pytest-timeout`.

## Suites under the limits

| Run | Result |
| --- | ------ |
| `scripts/checks/tests` | 241 passed |
| `scripts/feed/tests` | 23 passed |
| ingest unit | 253 passed, 5 deselected |
| ingest integration | 5 passed in 52.56 s. Slowest case: 31.50 s setup (container start) and 16.01 s call |
| `:console-server:test --rerun` | 98 PASSED. Slowest method 17.8 s (`VehicleStreamControllerTest`), against 5.2 s in the planner's figure |
| console Vitest | 158 passed. Slowest case 43 ms |
| `uv lock --check`, Python pin check | pass |
| OSV-Scanner over `uv.lock` | 63 packages, no issues |
| `tests/browser` lint | exit 0 |
| `gate.fish --fast`, before each of the three commits | passed, 25 PASS lines, no FAIL or SKIP line |

The `uv.lock` diff adds only `pytest-timeout` and its group references.

## Playwright runs against 15 minutes and 3 minutes

| Run | Playwright total | Margin to 15 min | Wall time with wrapper | Slowest case |
| --- | ---------------- | ---------------- | ---------------------- | ------------ |
| Stack (`run_stack_tests.fish`) | 5 passed (3.0m) | 12.0 min | 312 s | 1.7 min |
| Live | 14 passed (6.8m) | 8.2 min | 433 s | 1.7 min |

No case reached 3 minutes. Each run was made once. The stack run's restore succeeded (test broker deleted, healthy after 15 s, exit 0).

Stack cases: burst 33.9 s, malformed 22.9 s, properties 1.7 min, 8.2 s, 8.1 s.

Live cases, in run order: 5.7, 11.9, 41.6, 11.7, 13.0, 37.4, 17.6, 15.7, 14.4, 36.2, 40.9 s, 1.7 min, 21.2, 21.8 s.

Both figures are one sample each. Load average was 0.14 at the start of the stack run and 4.98 at the start of the live run, on 4 cores.

**When the run limit would cut a live run:** a hung case with a 300 s limit, tried twice, costs up to 10 min, more than the 8.2 min margin. In the stack run (`--retries=0`) one hung 600 s property fits and two do not. The 15 minutes were not raised.

## What raising the defaults loosened

- Playwright, 30 s to 180 s: the three `cluster-smoke.spec.ts` cases with no limit of their own. "attribution is visible in full" 5.7 s, "the response headers hold" 11.7 s, "the attribution links are not covered by the map canvas" 15.7 s in this run (the planner's figures: 9.3, 21.7, 25.3 s).
- Vitest, 5 s to 180 s: all 158 console cases. A hung case now fails after 3 minutes. The 10 s hook limit is unchanged.
- pytest and JUnit had no limit, so there the change only tightens.

## Existing limits above 3 minutes, left untouched

Lowering them is your call. No spec file was edited.

| Case | Limit | Measured in this task |
| ---- | ----- | --------------------- |
| `feed-properties.spec.ts`, three cases | 600 s | 1.7 min, 8.2 s, 8.1 s |
| `feed-burst.spec.ts` | 240 s | 33.9 s |
| `feed-malformed.spec.ts` | 240 s | 22.9 s |
| `cluster-smoke.spec.ts`, "parsed by the bundled worker" | 300 s | 40.9 s (planner: 1.6 min) |
| `cluster-smoke.spec.ts`, "not requested again" | 300 s | 1.7 min |

## What the limits do not cover

- JUnit: lifecycle methods, such as the container start in `VehiclePositionConsumerIT`, are outside the testable-method key. The default thread mode interrupts the test thread, so a method that ignores the interrupt fails only when it returns.
- pytest: the limit includes fixture setup and teardown, so a module's first integration case also pays for container start. On a cold CI runner that includes image pulls, which were not measured.
- No CI run has seen any of these limits. Nothing was pushed.
- pytest, JUnit and Vitest have no whole-run limit. The plan asked for one on Playwright only. `rushmore audit` asks for a per-case and a per-run limit for each runner, so it would report this.

## Deviations from Plan

**1. [Rule 2, CLAUDE.md-driven] Comments beside the raised limits**
- **Issue:** the plan said to change nothing else, but EP-15 (named by CLAUDE.md) requires a limit above the runner's default to state a measured duration on the spot.
- **Fix:** one comment in `vite.config.ts` and one in `playwright.config.ts`. `review-comments` marked the first wording of each `rewrite` (rule 7, copied values); the rewritten text is `keep`.
- **Commits:** `f29c2f6` (first Vitest wording), `36d9ff3` (rewrite, and the Playwright comment)

**2. [Rule 3] The cluster wrapper refused at the Task 3 precondition**
- **Issue:** `with_cluster.fish -- true` exited 1 after 316 s, "not healthy after 300 s". Load average was 56 and memory pressure `full avg300` about 37%. That the load caused it is an inference.
- **Fix:** the recovery in CLAUDE.md and the plan: `up_cluster.fish` (exit 0, 597 s, it rebuilt the images and redeployed), then `close_cluster.fish`. The next wrapper call was healthy after 44 s.

I also ran `./gradlew --stop` once, before the cluster work, to free memory.

**On "Which tests to run when":** the stack and live runs were made in full, once each, because measuring them is Task 3's deliverable.

## Review

- `rushmore` review: Task 1's diff through the skill, the Task 2 and 3 config lines read against the same rules. No violation found, one note below.
- `review-comments`, diff scope against `21c5bab`: the two TS comments graded and applied (0 pending). The tool has no TOML parser, so the two `required_plugins` comments were graded by hand: keep.
- `review-tests`: not run, the diff holds no test file.
- **Not independent:** I wrote the diff and reviewed it myself; no subagent was spawned, as instructed. No `/code-review` or GSD reviewer ran.

**Open note (EP-04):** the comment above `required_plugins` states how pytest 9.2.0 behaves without the plugin, and no test re-checks it. It was checked by hand in this task.

## Observed, not changed

- After the last unpause, `strimzi-cluster-operator` was 0/1 with 27 restarts, the latest 14 s before the reading. The other pods were 1/1, including `hsl-entity-operator`, which had been 0/1 at the end of the deploy. Not investigated.
- The cluster is paused and on the live feed: no `mosquitto` deployment in the last listing.

## Known Stubs

None.

## Self-Check: PASSED

- The six modified files are in `git diff --stat 21c5bab HEAD`.
- `90ac3e9`, `f29c2f6` and `36d9ff3` are ancestors of HEAD.
- The plan's log greps matched before the logs were trashed: one line each for the pytest, JUnit, Vitest and per-case Playwright failures, two for `Timed out waiting 900s`, one each for `5 passed` and `14 passed`.
- No `limit-demo` file is left in the tree.
