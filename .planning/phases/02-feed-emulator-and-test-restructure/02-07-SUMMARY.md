---
phase: 02-feed-emulator-and-test-restructure
plan: 07
subsystem: browser end-to-end tests
tags: [playwright, test-mode, kafka, deck.gl, feed-emulator]
status: complete
completed: 2026-12-03
requires:
  - phase: 02-06
    provides: "publish_scenario.py and the scenario format"
  - phase: 02-05
    provides: "run_stack_tests.fish, with_test_broker.fish, leave_test_mode.fish"
provides:
  - "tests/browser/map-trails.ts: readMapTrails, openConsole, waitForTrail"
  - "tests/browser/event-log.ts: readEndOffset, readKeys"
  - "tests/browser/publish-scenario.ts: fresh vehicles, sentinel reports, publishScenario"
  - "two @emulator specs: burst with duplicates, malformed input"
  - "FEED_TEST_MODE; run_stack_tests.fish with no command runs the @emulator specs"
  - "measured seconds of a stack run, for plan 02-08"
affects: [02-08, 02-15]
tech-stack:
  added: []
  patterns:
    - "A two-report sentinel vehicle published last replaces a fixed sleep: once its trail is on the map, earlier messages were processed"
    - "Each run uses new vehicle numbers of operator 9000"
key-files:
  created:
    - tests/browser/map-trails.ts
    - tests/browser/event-log.ts
    - tests/browser/publish-scenario.ts
    - tests/browser/feed-burst.spec.ts
    - tests/browser/feed-malformed.spec.ts
  modified:
    - tests/browser/playwright.config.ts
    - scripts/cluster/run_stack_tests.fish
key-decisions:
  - "The browser tests read the map's trails from the deck instance through React fibers; console-client is unchanged"
  - "The @emulator specs run only when FEED_TEST_MODE is 1, with no retry"
requirements-completed: [EMU-01]
coverage:
  - id: D1
    description: "A burst of ten with duplicates: 6 and 4 records on the event log, one trail per identity, paths of 4 and 3 points"
    requirement: "VER-11"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-burst.spec.ts via scripts/cluster/run_stack_tests.fish (build/02-07-final.log)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Three malformed messages and then one valid report leave one record of the vehicle on the event log"
    requirement: "VER-11"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-malformed.spec.ts via scripts/cluster/run_stack_tests.fish (build/02-07-final.log)"
        status: pass
    human_judgment: false
  - id: D3
    description: "run_stack_tests.fish with no command applies test mode, runs the @emulator specs and restores the live feed"
    requirement: "EMU-01"
    verification:
      - kind: e2e
        ref: "build/02-07-final.log: 2 passed, restored-ok"
        status: pass
    human_judgment: false
  - id: D4
    description: "A plain Playwright run outside test mode leaves the @emulator specs out"
    requirement: "VER-11"
    verification:
      - kind: manual_procedural
        ref: "pnpm --dir tests/browser exec playwright test --list: 14 tests in 2 files, no @emulator; with FEED_TEST_MODE=1 and --grep @emulator: 2"
        status: pass
    human_judgment: false
actuals:
  tokens: 3202
  tasks: 3
  commits: 3
commits: 3
plan_head_before: 15edd0dc6d7bac6bbb6b3e4d40d2b0c1184818a2
plan_head_after: 8e109e0177955d72bf92ea796689f9d842d19c79
duration: "66 min"
---

# Phase 2 Plan 07: the stack, tested from the browser

Two Playwright specs publish to the test broker and assert the result on the event log and, for the
burst, on the map. Both passed through `run_stack_tests.fish`, and each went red on a flipped
production line.

Two executors did this plan. The first made the changes, the flips and two commits, and was stopped
during its last run. The second restored the cluster, repeated that run, committed Task 3 and wrote
this file. Flip details below come from the first executor's logs in `build/` and the edit calls in
its session record.

## Performance

- **Duration:** 66 min wall clock, including the stop between the two executors
- **Started:** 2026-12-03T19:09:40Z
- **Task 3 committed:** by 2026-12-03T20:16:15Z
- **Tasks:** 3
- **Files:** 7

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `675d1b4` | the two observation helpers |
| 2 | `98729ac` | publisher helper, burst spec, `@emulator` exclusion, the runner's default command |
| 3 | `8e109e0` | malformed spec; the event log reader reports stderr |

## Task 1: both observation methods work

Temporary probe spec against the live feed (`build/02-07-probe.log`, then deleted):

- 624 trails read from the page.
- End offset 4886459 to 4898980; 200 keys read.
- Kafka container restarts: 0 before, 0 after. `hsl-dual-0` still showed 0 after the last run.

The React fiber walk reached the deck instance, so the plan's blocking gate was not needed.

## Shown failing

Both flips were made in the working tree, deployed with `up_cluster.fish`, restored and redeployed.

| Test file | Line flipped | Observed |
|---|---|---|
| `feed-burst.spec.ts` | `vehicle-state.ts`, `applyReports`: `&& false` appended to `if (held !== undefined && Date.parse(message.event_time) < Date.parse(held.event_time))` | Red on "trails of A": expected 1, received 2, with event seconds `[215.22, 217.22, 219.22]` and `[217.22, 221.22]` (`build/02-07-burst-flip.log`). Green after the restore |
| `feed-malformed.spec.ts` | `parsing/feed_payload.py` line 82: `return ParseFailure(FailureReason.JSON_DECODE_ERROR)` to `raise` | Red: no trail of the sentinel in 60 s. The ingest had restarted once; its previous log ends in `ValidationError ... EOF while parsing a value`, `input_value=b''`, the first message (`build/02-07-malformed-flip2.log`). Green after the restore |

What the flips did not show:

- Burst: the log record counts held, as expected for a change in the browser. "trails of A" is a
  hard assertion, so "trails of B" and both point counts were never evaluated red.
- Malformed: the spec failed while waiting for the sentinel, before its one-record assertion. That
  assertion has not been seen red. The half payload and the wrong wrapper have no flip of their own.

### Why the burst spec also failed in the first malformed flip run

In `build/02-07-malformed-flip.log` both specs failed. The burst spec failed at its first offset
read (`feed-burst.spec.ts:38`), before it published anything: `kafka-get-offsets.sh` exited 0 with
nothing on stdout. The flipped line only matters for a payload that is not JSON, and the burst spec
had sent none, so the flip did not cause this. The repeat run with the same flipped ingest passed
the burst spec.

**Not established:** why the tool printed nothing. Its stderr was not kept. The run followed a 325 s
deploy on a loaded host, which is a correlation only. The helper now puts stderr in the error, and
the item is in `deferred-items.md`.

## Time of a stack run (for plan 02-08)

`run_stack_tests.fish` alone: apply test mode, both specs, restore. Opening the cluster and
deploying are not included.

| Run | Whole run | Burst | Malformed |
|---|---|---|---|
| `build/02-07-both-green.log` | 108.6 s | 22.9 s | 28.2 s |
| `build/02-07-final.log` (final code) | 173.6 s | 26.5 s | 35.0 s |

Two samples. Under load one spec took far longer: the burst spec passed in 1.9 min during the second
malformed flip run.

## Evidence for the final state

- `build/02-07-final.log`: 2 passed; `restored-ok` (no mosquitto deployment, the ingest names
  `mqtt.hsl.fi`); cluster paused.
- In the same run `up_cluster.fish` reported all four images unchanged since the last import, so the
  node holds what the restored source builds.
- Before that run, `feed_payload.py` in the running ingest pod was identical to the working tree and
  `check_console_assets.fish` matched the served bundle (`build/02-07-resume-state.log`).
- `git diff --exit-code services/console-client services/hfp-feed-ingest/src`: 0.
- `pnpm --dir tests/browser run lint`: 0.
- `mise exec -- fish scripts/checks/gate.fish --fast`: passed, on the tree committed as `8e109e0`.

## Issues Encountered

**The interrupted run left the cluster in test mode.** `build/02-07-malformed-restored.log` shows
both specs green and "paused", but it has no "2 passed", no restore output and no exit line, and
`build/stack-test-logs/hfp-feed-ingest.log` was left empty. On opening the cluster, mosquitto was
still deployed and the ingest was reading it. `leave_test_mode.fish` restored the live feed
(`build/02-07-leave-test-mode.log`), and the run was repeated in full. "Paused" alone does not mean
the live feed is on. Which signal cut the run off is not known; `run_stack_tests.fish` already says
SIGHUP and SIGKILL are not covered.

**Strimzi operator.** Still restarting (27 at the last reading); one rollout wait in a deploy took
293 s of its 300 s limit. Already in `deferred-items.md`.

## Decisions Made

- The two decisions of the frontmatter.
- `requirements-completed` holds EMU-01 only: `requirements.ready-ids` reports VER-11 blocked by a
  sibling plan.

## Deviations from Plan

**1. [Rule 3 - Blocking] The event log reader reports stderr.** Found in Task 3, after the empty
offset read above. `event-log.ts` now keeps both streams of the Kafka tool for its error messages.
Committed in `8e109e0`.

**2. `tests/browser` no longer type-checks.** `tsc6 --noEmit` exited 0 before the helpers and
reports TS2591 with them, because `@types/node` is not installed and this plan installs no package.
ESLint, the gate's step for this project, passes. In `deferred-items.md`.

## Not verified

- `gate.fish --full` and `--scan`.
- `/rushmore review`, `/review-tests` and `/review-comments` were not run by either executor.
- The map assertions read the trails layer's data, not what is drawn on the canvas.

## Left for later

- The Constitution does not know the `@emulator` specs; plan 02-15 (`deferred-items.md`).

## Known Stubs

None.

## Self-Check: PASSED

The seven files exist; `675d1b4`, `98729ac` and `8e109e0` are ancestors of HEAD; no probe spec is
left; the two flipped source trees have no diff.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-04: the `kafka-get-offsets.sh` exit 0 observation (`tests/browser/event-log.ts:18-19`) has no re-checking test and is not marked prose-only.
- EP-13: related timeouts are loose constants in `tests/browser/map-trails.ts:4-5` (02-07) and `tests/browser/feed-properties.spec.ts:22-23` (02-08).
