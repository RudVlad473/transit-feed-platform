---
phase: 02-feed-emulator-and-test-restructure
plan: 15
subsystem: docs
tags: [rushmore, constitution, readme, gate, trivy, playwright, closing-run]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-12
    provides: "the ingest's pipeline layout and import contracts"
  - phase: 02-14
    provides: "console-server's pipeline, model and adapters"
provides:
  - "Constitution, entity router and README as of phase 2"
  - "one recorded run of every closing command, with two failures left open"
affects: [phase 2 verification, supply-chain workflow]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router-polyglot.md
    - README.md
    - .planning/todos/completed/2026-12-03-fold-the-pipes-and-filters-refactor-into-phase-2.md
    - .planning/phases/02-feed-emulator-and-test-restructure/deferred-items.md
    - .planning/WINDOWS.md
key-decisions:
  - "No ignore entry for the three new third-party image findings and no pin change: both are the user's decision"
  - "The failing building-tile case is not changed: narrowing what it counts needs the user and a red run"
requirements-completed: [VER-13, EMU-02]
actuals:
  tokens: 39521
  tasks: 2
  commits: 2
commits: 2
plan_head_before: cbd31a8e2f18ae82f256a9ae0206bca409a63455
plan_head_after: 6fb2547c292837ca6528491a530bdc51c1c5a72b
coverage:
  - id: D1
    description: "The records describe the test overlay, the test layers, the gate modes and the pipeline layouts"
    verification:
      - kind: other
        ref: "02-15-PLAN.md Task 1 verify (records-ok)"
        status: pass
    human_judgment: true
    rationale: "The check looks for six words; whether the text is right needs a reader, and no row was approved one by one"
  - id: D2
    description: "The README documents the stack tests, manual test mode and publishing a scenario"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "run_stack_tests.fish, enter_test_mode.fish, publish_scenario.py, leave_test_mode.fish, each exit 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "The full gate and the images mode pass"
    requirement: "VER-13"
    verification:
      - kind: other
        ref: "gate.fish --full (exit 0), gate.fish --images (exit 0)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The remote image scan passes"
    verification:
      - kind: other
        ref: "gate.fish --remote-images (exit 1)"
        status: fail
    human_judgment: true
    rationale: "Accepting findings or moving a pin is the user's decision"
  - id: D5
    description: "One stack run passes and the cluster is left on the live feed, paused"
    requirement: "EMU-02"
    verification:
      - kind: e2e
        ref: "run_stack_tests.fish second run: 5 passed; broker_selected names mqtt.hsl.fi, no mosquitto object, both nodes paused"
        status: pass
    human_judgment: false
  - id: D6
    description: "The live browser specs pass"
    verification:
      - kind: e2e
        ref: "playwright test: 13 passed, 1 failed (exit 1)"
        status: fail
    human_judgment: true
    rationale: "The failing case appears to count the basemap's requests; the user decides whether to change it"
duration: 108min
---

# Phase 02 Plan 15: closing records and run Summary

**The records now match phase 2. `gate --full`, `gate --images` and a stack run pass; the remote image scan and one live browser case fail and are left open.**

## Performance

- **Duration:** about 108 min (2026-12-04, about 16:53Z to 18:40Z)
- **Tasks:** 2
- **Commits:** 2 (before this SUMMARY)

## Task Commits

1. **Task 1: rushmore update and the README** - `85fec6e`
2. **Task 2: everything once** - `6fb2547` (README step count, deferred items, defect ledger)

## What was run

| Command | Exit | Result | Seconds |
|---|---|---|---|
| Task 1 verify (words in the Constitution and README) | 0 | `records-ok`; `grep -c run_stack_tests README.md` = 1 | not timed |
| `gate.fish --fast`, before `85fec6e` | 0 | 25 steps PASS | 318 |
| `gate.fish --full` | 0 | **40 steps PASS**, 0 FAIL | 527 |
| `gate.fish --images` | 0 | build and `trivy image` PASS | 37 |
| `gate.fish --remote-images` | **1** | 5 images scanned, findings in 3 | 48 |
| `with_cluster.fish -- up_cluster.fish` | 0 | deployed | 270 |
| `with_cluster.fish -- run_stack_tests.fish`, run 1 | **1** | 2 passed, 3 failed | 1191 |
| the same, run 2 | 0 | **5 passed** | 258 |
| `enter_test_mode.fish` | 0 | test mode on | not timed |
| `with_test_broker.fish -- publish_scenario.py burst-with-duplicates.json` | 0 | 10 messages published | not timed |
| `publish_scenario.py ... --dry-run` | 0 | 10 lines | not timed |
| `leave_test_mode.fish` | 0 | live feed, paused | not timed |
| `pnpm --dir tests/browser exec playwright install chromium` | 0 | | not timed |
| `with_cluster.fish -- pnpm --dir tests/browser exec playwright test` | **1** | 13 passed, 1 failed | 1722 |
| the failing case alone, instrumented | 1 | failed again (62 repeats) | about 430 in the case |
| `gate.fish --fast`, before `6fb2547` | 0 | 25 steps PASS | 252 |

Inside `--full`: ingest 237 passed, ingest integration 5, repository checks 241, scenario tests 12, console 158.
Seed replay was run for pytest, jetCheck (`-PpropertySeed`) and Vitest. The `FAST_CHECK_SEED` form was not run here; plan 02-08 ran it.

Logs are in `build/02-15-*.log`; the first stack run's deployment logs are in `build/02-15/run1-logs/`.

## Acceptance criteria

- Task 1: `records-ok` printed, `run_stack_tests` in the README 1 time (1 or more). Met.
- Task 2, "all four commands pass": **not met**. The full gate passed; the images command failed on its second half; the stack command passed on its second run; the live specs failed.
- Task 2, "the cluster ends on the live feed and paused": met. Read after the last run: `"host": "mqtt.hsl.fi"`, `"test_environment": "false"`, no mosquitto object, both nodes paused.
- The six ROADMAP success criteria were not evaluated one by one; that is the phase verification's.

## Left failing

**1. Remote image scan.** `fluent-bit:5.2.1`: CVE-2026-107494 and CVE-2026-124709 (`libssl3t64`, HIGH). `strimzi/kafka` and `strimzi/operator` 1.3.1: CVE-2026-120194 (`json-glib`, HIGH). Each has a distro fix. Each tag still resolves to its pinned digest, and `gh release list` showed nothing newer than Strimzi 1.3.1 or Fluent Bit 5.2.1. Not checked: a rebuilt image under another tag. The weekly `--scan` workflow runs the same step.

**2. The building-tile live case** (`cluster-smoke.spec.ts`, "not requested again"). 63 repeats on both attempts. Instrumented run: the page thread made 34 tile fetches for 34 distinct URLs, and Playwright saw 118 requests for 55 URLs. So the building layer fetched no tile twice in that run and the repeats come from a worker. That the worker is the basemap's is an inference. Why the case passed on 2026-11-29 is not known. The instrumentation was reverted.

**3. The first stack run** failed with no assertion failing: the port-forward to the test broker was lost on a host with full swap (memory pressure full 60%, load 125 at 18:35 in `atop`). Which processes caused it is not established. The Gradle daemon left by `--full` was stopped before the second run.

All three are in `deferred-items.md`; the first two are also open entries 4 and 5 of `.planning/WINDOWS.md`.

## Follow-up: the building-tile case (2026-12-04, after the run above)

The user chose to count only the page's own requests. Failure 2 above is fixed; the table and D6 above stay as the record of the closing run.

**Requester, read this time.** A temporary wrapper on each worker's `fetch` saw every worker fetch under `/planet/` (66 in one run) come from `maplibre-gl-worker-*.js`; none came from the `mvt-worker` scripts. `styles/dark` names `https://tiles.openfreemap.org/planet` today, the building layer's own TileJSON. The spec's comment says the style named `backup_planet`, so an upstream change would explain the pass on 2026-11-29; that is an inference.

**The change** (`cluster-smoke.spec.ts` only):
- The case counts calls of `window.fetch` on the page, not Playwright's request events.
- A wait is quiet only with no tile fetch in flight.
- The pan is one held drag, moved 1000 px a step until a new tile is asked for (7 steps), in place of repeated 14-event drags.
- The long zoom in and zoom out use 300-unit wheel notches; the zoom targets are unchanged. The zoom in now ends at 16.31 (before: 16.43).
- The time limit is 5 min (before: 15), with the measurement beside it.

| Run of the one case (`-g`, `--retries=0`) | Console image | Result | Case time | Host load at the end (1 min) |
|---|---|---|---|---|
| counting changed, steps not shortened | committed source | pass | 8.4 min | not read |
| final steps, with temporary logging | committed source | pass | 1.2 min | 1.5 |
| final spec | `maxCacheSize` line removed | **fail**, 1 tile requested again | 2.1 min | about 11 |
| final spec | source restored, redeployed | pass | 2.0 min | about 7 |

**Where the 8.4 min went:** load and first quiet 9 s, first zoom window 10 s, zoom in 70 s, pan 290 s, zoom out 114 s, waits about 2 s each. Each input event costs a software-rendered frame. The host was busier during that run than during the 1.2 min run, so the whole difference is not from the change.

An earlier try of the shortened pan hung: it left the pointer outside the window, where wheel events zoom nothing. My 590 s limit ended it; the spec now moves the pointer back.

`check_console_assets.fish` matched after the restore. `pnpm --dir tests/browser run lint` exit 0; `gate.fish --fast` exit 0. No other browser spec was run. The cluster is paused on the live feed.

Not run: `rushmore review`, `review-tests` and `review-comments` on this change.

## Deviations from Plan

**1. rushmore update without per-row approval.** The skill's update mode asks the user to approve each new row on what its command shows. This executor cannot ask, so the rows and prose were written from the code and the runs. They are unapproved.

**2. [Rule 1 - stale records] Statements corrected beyond the plan's list**
- The push run was said to compare the schema with itself (`gate.yml` now sets the baseline on push).
- The workflows were said never to have run on GitHub; they have, and the last push's runs failed.
- Mutation tools were said to run as scheduled jobs and coverage to be in place; neither is wired.
- A new Dockerfile was said to be scanned with no edit; it must be added to `build_images.fish`.
- The cluster start was said to build three images.
- Router rows for React files, the TypeScript message type path and console test names were old.
- Commit `85fec6e`.

**3. README.** The "207 s" beside the step count was removed, not re-measured into it. Status now says Phase 2 is in verification.

**4. Table padding.** Both record files had their tables column-padded (rushmore ADR 0010), which makes the diff, and `actuals.tokens`, much larger than the wording changes.

**5. `docs/engineering-practices/CONSTITUTION.md` records a test-image gap** (`console-client:dev` gives `trivy image` nothing to read) and the ArchUnit blind spot over the generated Avro classes, both from earlier plans' findings.

## Issues Encountered

- A memory-pressure sampler of mine busy-looped (`read -t` does not block in this shell) for about 3 min at the start of the second stack run. It was stopped; the run passed. Its log was deleted.
- The Strimzi cluster operator had 13 restarts and was not ready at the final reading (an existing deferred item).
- Another project's containers ran on the host throughout; they were not touched.

## Not done

- `rushmore review`, `review-tests` and `review-comments`: left to the phase verification.
- Nothing was pushed, so no workflow has run any phase 2 commit.

## Known Stubs

None.

## Next Phase Readiness

Phase verification can start. Two failures wait for the user: the image findings and the building-tile case.

## Self-Check: PASSED

Checked after writing: the six modified files exist and commits `85fec6e` and `6fb2547` are ancestors of HEAD. The check is of files and commits, not of the failing commands above.
