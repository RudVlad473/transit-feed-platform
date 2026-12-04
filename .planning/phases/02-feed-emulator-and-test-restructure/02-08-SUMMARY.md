---
phase: 02-feed-emulator-and-test-restructure
plan: 08
subsystem: browser end-to-end tests
tags: [fast-check, property-testing, playwright, test-mode, kafka]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-07
    provides: "publish-scenario.ts, map-trails.ts, event-log.ts and the measured run times"
  - phase: 02-01
    provides: "approval of fast-check 4.11.0 and pure-rand 8.4.2"
provides:
  - "tests/browser/scenario-arbitrary.ts: scenarioArbitrary, createMessages, removeRepeats"
  - "tests/browser/feed-properties.spec.ts: three @emulator properties"
  - "FAST_CHECK_SEED"
affects: [02-15]
tech-stack:
  added: [fast-check 4.11.0 (with pure-rand 8.4.2)]
  patterns:
    - "A drawn scenario holds no identity; each run takes fresh vehicle numbers, so a replayed seed does not collide with the run it replays"
    - "The sentinel is found by a longitude of its own, not by the page's vehicle key"
key-files:
  created:
    - tests/browser/scenario-arbitrary.ts
    - tests/browser/feed-properties.spec.ts
  modified:
    - tests/browser/package.json
    - tests/browser/pnpm-lock.yaml
key-decisions:
  - "numRuns is 5 for each of the three browser properties"
  - "The properties find their sentinel by position, so a defect in the page's vehicle key reaches the assertion instead of ending in the wait"
requirements-completed: [VER-11]
coverage:
  - id: D1
    description: "Generated scenarios keep every copy on the event log"
    requirement: "VER-11"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-properties.spec.ts via scripts/cluster/run_stack_tests.fish (build/02-08-final.log)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Generated scenarios give one trail per identity on the map"
    requirement: "VER-11"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-properties.spec.ts via scripts/cluster/run_stack_tests.fish (build/02-08-final.log)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A generated movement gives the same trail with and without repeats"
    requirement: "VER-11"
    verification:
      - kind: e2e
        ref: "tests/browser/feed-properties.spec.ts via scripts/cluster/run_stack_tests.fish (build/02-08-final.log)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every property prints its seed and FAST_CHECK_SEED draws the same scenarios again"
    requirement: "VER-11"
    verification:
      - kind: e2e
        ref: "build/02-08-flip1.log and build/02-08-flip1-replay.log: identical counterexample"
        status: pass
    human_judgment: false
actuals:
  tokens: 3086
  tasks: 2
  commits: 1
commits: 1
plan_head_before: 9b34d9595a63af89ff451cdfa568224461bb2d94
plan_head_after: 70770c974d6a6199eed8015500a233911e1c417a
duration: "about 50 min"
---

# Phase 2 Plan 08: generated scenarios on the full stack

fast-check draws scenarios and three rules hold for each on the real stack: every copy is on the
event log, the map has one trail per identity, and a movement sent with and without repeats gives
the same trail. All five `@emulator` tests passed, and each property went red on a mutated
production line.

## Performance

- **Duration:** about 50 min. The start time was not recorded; the first log of the plan is from
  12:30Z and the last check ended by 13:14Z on 2026-12-04.
- **Tasks:** 2
- **Files:** 4

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `70770c9` | the generator, the three properties, fast-check |
| 2 | none | showing the properties red changed no file: none needed a rewrite |

## The generator

One to three movements of two to four reports, 2 s and 0.0005 degrees of latitude apart, up to two
repeats per report. Two repeats are placed by construction: one directly after its report, and one
late in the first movement (which therefore has three or four reports) with a newer report after it.

A report and everything sent after it move between movements as one block. So every repeat drawn as
"directly after" is also adjacent in the whole publish order, and another vehicle's message never
sits between a report and what is sent after it.

Throwaway `fc.sample` check, 200 scenarios for each of the seeds 1, 2 and 3, not committed
(`build/02-08-sample.log`):

| Count | Result for each seed |
|---|---|
| holds an adjacent repeat | 200 of 200 |
| holds a late repeat that a newer report follows | 200 of 200 |
| within the bounds (movements, reports, repeats) | 200 of 200 |
| the same values on a second draw | yes |

With seed 1, 92 of the 136 scenarios with two or more movements interleave them.

## Number of runs and durations

`numRuns` is 5. Seconds per test, two full green runs:

| Test | `build/02-08-green-1.log` | `build/02-08-final.log` |
|---|---|---|
| burst (fixed) | 29.8 s | 28.9 s |
| malformed (fixed) | 34.3 s | 36.3 s |
| property: log count | 1.8 min | 1.7 min |
| property: one trail per identity | 8.7 s | 21.7 s |
| property: with and without repeats | 8.1 s | 6.9 s |
| all five | 3.2 min | 3.3 min |

The log property is the slow one: each of its runs reads the end offset twice and the keys once
with Kafka's tools inside the broker pod.

## Shown failing

Each line was mutated in the working tree, deployed with `up_cluster.fish`, run, restored and
redeployed. All three properties ran each time.

| Property in `feed-properties.spec.ts` | Line mutated | Observed on that property | The other two |
|---|---|---|---|
| keep every copy on the event log | `adapters/mqtt_feed.py`, `handle_message`: `on_message(...)` called only when the payload differs from the previous one | red: expected 8 records, received 5 (`build/02-08-flip1.log`) | green |
| one trail per identity | `vehicle-state.ts`, `getVehicleKey`: built from `operator_id` alone | red at `trail keys of the run's identities`: one identity expected, none found (`build/02-08-flip2.log`) | with-and-without red (no trail under the identity), log green |
| same trail with and without repeats | `vehicle-state.ts`, `applyReports`: `&& false` appended to the older-message condition | red at `sent with repeats`: differs from the trail without (`build/02-08-flip3.log`) | one-trail red (the identity listed twice), log green |

Every failure printed its seed and its counterexample. None was shrunk (`Shrunk 0 time(s)`):
`endOnFailure` stops at the first failure, as the plan asked, so the counterexample is the drawn
scenario, 7 to 16 messages long in these runs. To shrink one, replay its seed with `endOnFailure` removed;
that was not tried.

**Replay.** With the first mutant still deployed, `FAST_CHECK_SEED=1092000704` gave the identical
counterexample and the same 8 against 5 (`build/02-08-flip1-replay.log`). On the restored code,
`FAST_CHECK_SEED=1` passed 5 of 5 and each property printed `fast-check seed 1`.

## Evidence for the final state

- `build/02-08-final.log`: 5 passed, exit 0, the cluster paused.
- The plan's restore check printed `restored-ok`: no mosquitto deployment and the ingest log names
  `mqtt.hsl.fi`. No ERROR line in that log. `mqtt_feed.py` in the running pod equals the tree.
- `check_console_assets.fish` matched the served console bundle after the restore of the second
  mutation and again after the third.
- `git diff --exit-code services`: 0.
- `pnpm --dir tests/browser run lint`: 0. OSV scan of `tests/browser/pnpm-lock.yaml`: no issues.
- `mise exec -- fish scripts/checks/gate.fish --fast`: exit 0, on the files committed as `70770c9`.
- `tsc6 --noEmit`: only the known TS2591 for the missing `@types/node`, two of them in the new spec.

## Deviations from Plan

**1. [Rule 3 - Blocking] The sentinel is found by position, not by key.** Plan 07's
`waitForTrail` looks for the sentinel's key. Under the `getVehicleKey` mutation that key does not
exist, so the one-trail property would have gone red in the wait and its assertion would never have
been seen red. The properties publish their own two sentinel reports at a longitude derived from the
sentinel's vehicle number. `map-trails.ts` and `publish-scenario.ts` are unchanged. Commit `70770c9`.

## Issues Encountered

**The cluster was stopped at the start**, so the wrapper refused the first run and nothing was
published. `up_cluster.fish` then `close_cluster.fish` recovered it (452 s). The Kafka pod came back
only after about five minutes; added to the Strimzi item in `deferred-items.md`.

## Decisions Made

The two of the frontmatter.

## Not verified

- `gate.fish --full` and `--scan`.
- `/rushmore review`, `/review-tests` and `/review-comments` were not run by this executor.
- The log property's expected count is the number of messages the scenario sends for an identity, as
  D-03 and D-05 ask. It is derived from the drawn input, which `X-02` warns about for examples; the
  phase's test review may want to rule on it.
- The map assertions read the trails layer's data, not what is drawn on the canvas.
- The empty end-offset read of plan 07 did not recur in these runs; its cause is still unknown.

## Left for later

- The Constitution does not know the `@emulator` specs; plan 02-15 (`deferred-items.md`).

## Known Stubs

None.

## Self-Check: PASSED

The four files and the logs named above exist, `70770c9` is an ancestor of HEAD, no throwaway spec
is left in `tests/browser`, and `services` has no diff.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-13: the movement and repeat limits and the geometry constants (`tests/browser/scenario-arbitrary.ts:13-25`) are loose top-level constants.
- EP-13: related timeouts are loose constants in `tests/browser/map-trails.ts:4-5` (02-07) and `tests/browser/feed-properties.spec.ts:22-23` (02-08).
