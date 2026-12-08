---
phase: 04-live-map-hardening
plan: 15
subsystem: console-client
tags: [latency, zustand, requestAnimationFrame, playwright, feed-emulator]

requires:
  - phase: 04-live-map-hardening (plan 14)
    provides: "the server clock offset (useServerClockStore) and the header row"
provides:
  - "the latency meter: Event to screen and Received to screen, 60 s averages with the 3 s playback delay stated"
  - "lib/latency-window.ts, the pure window"
  - "selectLastLiveBatch and the LiveReport type in entities/vehicle"
  - "tests/browser/feed-latency.spec.ts"
affects: [04-17, 04-18]

actuals:
  tokens: 7300
  tasks: 2
  commits: 2
plan_head_before: 1c3784fa46882b1d1fa6482fde4febfecdaabe92
plan_head_after: 936e15d897041033aa521cbab401585060c2ab6e

tech-stack:
  added: []
  patterns:
    - "Every live batch is taken from the store subscription, not from the frame tick, so a slow frame loses none"

key-files:
  created:
    - services/console-client/src/pages/live-vehicles/lib/latency-window.ts
    - services/console-client/src/pages/live-vehicles/lib/latency-window.test.ts
    - services/console-client/src/pages/live-vehicles/model/latency-store.ts
    - services/console-client/src/pages/live-vehicles/ui/latency-meter.tsx
    - tests/browser/feed-latency.spec.ts
  modified:
    - services/console-client/src/entities/vehicle/index.ts
    - services/console-client/src/entities/vehicle/model/vehicle-selectors.ts
    - services/console-client/src/entities/vehicle/model/vehicle-state.ts
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/entities/vehicle/model/vehicle-store.test.ts
    - services/console-client/src/pages/live-vehicles/api/use-frame-loop.ts
    - services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx

key-decisions:
  - "A report the playhead reaches before the first clock sample is dropped, not held: counted later it would carry a wait the viewer did not have, and with no sample at all the list would grow without end"
  - "A change of tab visibility also skips the next live batch, which waited in the stream's buffer"

patterns-established: []

# Not marked in REQUIREMENTS.md: plan 18 also carries them.
requirements-completed: []

coverage:
  - id: D1
    description: "A live report counts once, at the first frame the playhead reaches it, with its lateness; 60 s window; dash when empty"
    requirement: SERVE-11
    verification:
      - kind: unit
        ref: "lib/latency-window.test.ts, model/vehicle-store.test.ts (last live batch)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The page shows both values and the 3 s note, fed by the frame loop"
    requirement: SERVE-12
    verification:
      - kind: e2e
        ref: "tests/browser/feed-latency.spec.ts"
        status: pass
      - kind: e2e
        ref: "tests/browser/debug-readout.spec.ts (the frame loop changed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Placement and readability of the meter, and whether the Event to screen figure says what the viewer expects"
    requirement: SERVE-11
    verification:
      - kind: manual_procedural
        ref: "headed Playwright Chromium in WSLg, D3D12 renderer, 1100 px and 390 px, 2026-12-08"
        status: unknown
    human_judgment: true
    rationale: "Seen in a window inside WSL, not in the user's own browser; the open question below is the user's to decide"

duration: 19min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 15: The latency meter Summary

**The header now shows Event to screen and Received to screen as 60 s averages with the 3 s playback delay stated; on the live feed one Vehicle's burst of very old reports can raise the Event figure by many seconds (question below).**

## Performance

- **Duration:** about 19 min
- **Completed:** 2026-12-08T15:09:43Z
- **Tasks:** 2
- **Commits:** 2

## Task Commits

1. **Task 1: the latency window and the store's last live batch** - `5069e31` (feat)
2. **Task 2: the meter, the frame loop and the stack spec** - `936e15d` (feat)

## Checks run

- 260 Vitest cases, the build, ESLint, Prettier and `gate.fish --fast` pass.
- **Test direction:** the 18 first cases (15 window, 3 store) failed against stubs and pass now. The skip-after-reset case failed before that change; its companion (the second batch counts) passed both before and after.
- **Stack:** `cluster.fish up` took 155 s; `feed-latency.spec.ts` passed in test mode (27.7 s) and `debug-readout.spec.ts` passed 2 of 2 on the live feed, both with `--retries=0`.
- `feed-latency.spec.ts` has not been seen failing: it was not run against a build without the meter or without the delay.
- `tests/browser` has its own ESLint run clean on the new spec; its type check was not run (it already fails, as recorded earlier).

## The look on the live feed

Headed Chromium of the Playwright install in WSLg, renderer `D3D12 (NVIDIA GeForce GTX 1660 Ti)`. This is a window inside WSL, not the user's own browser.

- At 1100 px the meter wraps to its own line under the heading; at 390 px it takes two lines. Both are readable. In both, the text sits directly on the map's top edge with no gap.
- Over 70 s, starting seconds after a cluster resume: Event to screen 18.2 to 26.2 s, Received to screen 6.7 to 7.7 s.
- A synthetic `visibilitychange` event gave dashes, then 6.5 to 6.8 s and 4.9 to 5.6 s. This exercises the listener only; a really hidden tab was not tried.
- One 404 was logged, as in plans 12 and 14; not traced.

## For the UAT: what should "Event to screen" cover?

In a separate 90 s recording of the stream after another resume (57,074 live reports, 1,170 Vehicles):

- Vehicle `0040/00626` sent 362 reports in one 15 s span, with Ingest time up to 5,130 s after Event time. That span's mean Event-to-Ingest lag was 93 s with them and 6.3 s without.
- The last four 15 s spans had mean lags of 0.5 to 1.3 s. The three before them, nearer the resume, had 6 to 13 s without that Vehicle.

The meter follows the plan: a report counts when the playhead reaches its Event time, however old. A report older than the 180 s trail is therefore counted although the map never shows it. That this Vehicle explains the 18 to 26 s seen in the browser is likely but was not measured in the same run. One recording, right after a resume, does not say how often such bursts happen.

Choices, none applied:

1. **Keep it.** Every live report counts, as D-10 to D-12 and the plan's prohibition say. One Vehicle can move the figure by tens of seconds.
2. **Count only reports the map can show** (Event time within the 180 s trail). The figure then describes what is seen, and very late reports leave it, which the plan's prohibition forbids as written.
3. **Median instead of average.** One burst hardly moves it; it departs from the word "average" in D-12.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Reports shown before the first clock sample**
- **Found during:** Task 1
- **Issue:** with `recordFrame` called only once an offset exists, those reports stay held, are later counted with a wait that did not happen, and pile up without end if the server time never answers.
- **Fix:** `recordFrame` takes `serverNowMs: number | null` and drops what the playhead reached when it is null.
- **Committed in:** `5069e31`

**2. [Rule 1 - Bug] The stream's buffer survives the visibility reset**
- **Found during:** Task 2, read from `use-vehicle-stream.ts`
- **Issue:** reports wait in the stream hook until its timer runs, which a browser slows in a hidden tab, so the batch after a return would carry the hidden time. Not measured in a browser.
- **Fix:** `reset()` also drops the next batch added. The cost is up to one second of reports after each return.
- **Committed in:** `936e15d`

### Departures from the plan's text

- Live batches are added from the store subscription, not from the frame tick, so a frame longer than a second loses none.
- `LiveReport` and `createLiveReports` are in `vehicle-state.ts`, beside the timeline conversion; `entities/vehicle/index.ts` exports the type and `selectLastLiveBatch`.
- The spec also asserts dashes before any live report, and Event to screen of at least 18 s: its reports are published 15 s after their Event time, because a scenario cannot date a report ahead of its start.
- Each task has one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing critical)
**Impact on plan:** No behaviour beyond the plan's truths.

## Issues Encountered

None in the stack runs. Load was between 2 and 12 on 4 cores and swap was full. The cluster is paused.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Human check (end-of-phase UAT):** the meter in the user's own browser, and the question above.
- Event time is the Vehicle's clock and is not corrected (the plan's flagged assumption).
- Plan 17: the header now holds three paragraphs.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

The five created files and commits `5069e31` and `936e15d` are present.
