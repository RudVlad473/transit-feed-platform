---
phase: 04-live-map-hardening
plan: 14
subsystem: console-client
tags: [zustand, staleness, cristian-algorithm, role-status, playwright, feed-emulator]

requires:
  - phase: 04-live-map-hardening (plan 11)
    provides: "ingest_time_ms in the backlog frame and GET /api/v1/server-time"
  - phase: 04-live-map-hardening (plans 12, 13)
    provides: "halt rings made only for held Vehicles, and the browser harness"
provides:
  - "the 30 s Vehicle age limit (project.toml vehicle.age_limit_seconds), apart from the 180 s trail"
  - "selectNewestIngestMs: the newest Ingest time of the held position reports"
  - "the server clock offset (useServerClockSync, useServerClockStore) and useStaleness"
  - "the 'Last data N s ago' label and the Staleness banner"
  - "tests/browser/feed-quiet.spec.ts"
affects: [04-17, 04-18]

actuals:
  tokens: 13000
  tasks: 3
  commits: 3
plan_head_before: d6aba559393429200d2dff528ba919150b29d774
plan_head_after: 621de968f1a271ca0d9d0b4c8d118b0a6970ab14

tech-stack:
  added: []
  patterns:
    - "A duration since the page started is held in the browser's clock and moved by the same offset as now"

key-files:
  created:
    - services/console-client/src/pages/live-vehicles/lib/staleness.ts
    - services/console-client/src/pages/live-vehicles/lib/feed-state.ts
    - services/console-client/src/pages/live-vehicles/lib/clock-offset.ts
    - services/console-client/src/pages/live-vehicles/config/clock-sync.ts
    - services/console-client/src/pages/live-vehicles/api/fetch-server-time.ts
    - services/console-client/src/pages/live-vehicles/api/use-server-clock-sync.ts
    - services/console-client/src/pages/live-vehicles/model/server-clock-store.ts
    - services/console-client/src/pages/live-vehicles/model/use-staleness.ts
    - services/console-client/src/pages/live-vehicles/ui/feed-status.tsx
    - services/console-client/src/pages/live-vehicles/ui/staleness-banner.tsx
    - tests/browser/feed-quiet.spec.ts
  modified:
    - project.toml
    - services/console-client/src/entities/vehicle/model/vehicle-backlog.ts
    - services/console-client/src/entities/vehicle/model/vehicle-state.ts
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx

key-decisions:
  - "The page start is when the label and banner mount, moved by the clock offset, not the first clock sample's server time: the empty-state banner goes up also when server-time never answers"
  - "The label and the banner share one hook, model/use-staleness.ts, that reads the clock once a second"

patterns-established: []

# Not marked in REQUIREMENTS.md: plan 18 also carries them.
requirements-completed: []

coverage:
  - id: D1
    description: "A Vehicle leaves 30 s behind the newest Ingest time, also after a connect; a quiet Feed keeps its picture"
    requirement: SERVE-08
    verification:
      - kind: unit
        ref: "entities/vehicle/model/vehicle-store.test.ts, vehicle-backlog.test.ts"
        status: pass
      - kind: e2e
        ref: "tests/browser/feed-quiet.spec.ts, the frozen-report and stopped-Feed cases"
        status: pass
    human_judgment: false
  - id: D2
    description: "Staleness by the server's clock: not stale at 10 s, stale past it, floored and never negative"
    requirement: SERVE-07
    verification:
      - kind: unit
        ref: "lib/staleness.test.ts, lib/clock-offset.test.ts, model/use-staleness.test.ts, model/server-clock-store.test.ts, api/fetch-server-time.test.ts"
        status: pass
      - kind: e2e
        ref: "tests/browser/feed-quiet.spec.ts, the banner case"
        status: pass
    human_judgment: false
  - id: D3
    description: "Placement and readability of the label and banner"
    requirement: SERVE-06
    verification:
      - kind: manual_procedural
        ref: "headed Playwright Chromium in WSLg, D3D12 renderer, 1100 px and 390 px, 2026-12-08"
        status: pass
    human_judgment: true
    rationale: "Judged by eye in a window inside WSL, not in the user's own browser"

duration: 53min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 14: The quiet Feed Summary

**The page now says how old its newest data is and raises a banner past 10 s, and a frozen Vehicle leaves after 30 s while a stopped Feed keeps its picture; it is deployed and the three stack tests pass.**

## Performance

- **Duration:** 53 min
- **Completed:** 2026-12-08T14:49:26Z
- **Tasks:** 3
- **Commits:** 3

## Task Commits

1. **Task 1: the 30 s age limit and the backlog's Ingest time** - `388ef80` (fix)
2. **Task 2: the server's clock and the Staleness rule** - `64b65c5` (feat)
3. **Task 3: the label, the banner and the stack tests** - `621de96` (feat)

## Test direction checked

- **The backlog bug:** `gives a report the Vehicle's newest Ingest time, not the point's Event time` failed against the unfixed `createReport` and passed after.
- **Task 1:** 10 cases failed before the implementation. The cases for "kept at exactly 30 s", "nothing evicted by the browser clock" and "180 s of trail kept" passed before and after; they hold behaviour that must not change.
- **Task 2:** 13 of 22 cases failed against stubs. Six of the rest failed against a mutant of `fetch-server-time.ts` with no status check, no field check and a catch-all.
- **Task 3:** the three `use-staleness` cases failed with the offset's sign flipped.
- **Stack tests:** not run against a build without the feature, so they have not been seen failing for a defect. The frozen-report case first waits for the trail it later expects to be gone.
- 240 Vitest cases pass; build and `gate.fish --fast` pass.

## Stack runs of feed-quiet.spec.ts

| Run | Result |
| --- | --- |
| 1 | 1 passed, 2 failed on the spec's own locator (deviation 1) |
| 2 | 3 passed in 2.1 min |
| 3, after the lint change to the locator, load about 16 on 4 cores | 3 failed: no sentinel trail in 60 s, then the console refused the page; restoring the live feed also timed out |
| 4, after `cluster.fish up` | 3 passed in 2.1 min (31.2, 44.7, 44.6 s) |

Run 4 ran the committed spec. The cause of run 3 was not established: swap was full, and the one console-server log line filter I ran over it showed no error.

## The look, and the paused ingest

Headed Chromium of the Playwright install in WSLg, renderer `D3D12 (NVIDIA GeForce GTX 1660 Ti)`. This is a window inside WSL, not the user's own browser.

- The label sits right of the heading, and under it at 390 px. The banner is white on the dark map, centred under the top controls, clear of the trail slider and the legend at both widths.
- With `hfp-feed-ingest` scaled to 0, the label counted up and the banner appeared at the first reading above 10 s (read about every 3 s); 1398 trail runs stayed unchanged for as long as it was paused. This part was measured in a first window whose map did not draw, because I launched it without GPU arguments; the page's data was unaffected.
- After scaling back, the banner stayed up about 20 s past the first fresh data while the pipeline caught up (readings 8 to 14 s), then went.

## Self-Check: PASSED

The eleven created files and commits `388ef80`, `64b65c5` and `621de96` are present.

## For the UAT and Phase 7

- **The map thins out when data returns.** After a long quiet the first fresh batch evicts every Vehicle not in it, and those return as new trails, as D-08 is worded (RESEARCH Pitfall 6). Seen: 1398 trail runs, then 429, 602, 1251, 1429 over about 10 s.
- **10 s can be crossed on a running feed on this host.** On a caught-up feed, 90 readings one second apart had median 2 s, p90 20 s, max 25 s, with the banner up for 11 of them in one stretch. One sample, headless with software rendering, load high; the stall was not traced.
- **After a cluster resume the banner is up for minutes.** One run read 199 to 318 s. The stream's own Ingest times were 160 to 230 s old and the server clock differed from the host's by 9 ms, so the page was right. The refinement processor had restarted (the pending todo of 2026-12-07).
- The label and banner read the clock once a second, so each can lag the true age by up to 1 s.
- A reconnect whose backlog is empty clears the map, and the label then reads `No data yet`.
- The 30 s and 10 s values remain assumptions from one sample.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `getByRole("status")` matched two elements**
- **Found during:** Task 3, stack run 1
- **Issue:** the trail slider's `<output>` has the status role implicitly.
- **Fix:** the spec filters it out by its text. The product markup is unchanged.
- **Committed in:** `621de96`

**2. [Rule 2 - Missing critical] An empty page could never go stale**
- **Found during:** Task 2
- **Issue:** with the page start taken from the first successful clock sample, a server that never answers gives no start, and a late first answer would restart the 10 s.
- **Fix:** the start is the mount time of the label and banner, moved by the same offset as "now" (`use-staleness.ts`).
- **Committed in:** `621de96`

**3. [Rule 2 - Missing critical] A backlog `ingest_time_ms` beyond the range of a Date would throw**
- **Found during:** Task 1
- **Fix:** it is checked like a point's time, and the Vehicle is skipped.
- **Committed in:** `388ef80`

### Departures from the plan's text

- Added files: `model/use-staleness.ts`, `config/clock-sync.ts`, and tests `fetch-server-time.test.ts`, `server-clock-store.test.ts`, `use-staleness.test.ts`.
- `entities/vehicle/index.ts` exports `selectNewestIngestMs` and `shared/api/index.ts` exports `ServerTime`.
- The two eviction cases written for the 180 s limit were replaced by 30 s ones. The stream test's backlog fixtures gained `ingest_time_ms`, and the "skips a vehicle with ..." cases were rewritten so each still fails on its own field.
- `fetch-server-time.test.ts` stubs `fetch` with real `Response` objects, which `EP-01` (no mocking) may flag.
- Each task has one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 3 auto-fixed (1 bug, 2 missing critical)
**Impact on plan:** No behaviour beyond the plan.

## Issues Encountered

- Stack run 3 and its failed restore, above. The cluster was redeployed, run 4 restored it, and it is paused.
- The page logged one 404, as in plan 12; not traced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Human check (end-of-phase UAT):** the label and banner in the user's own browser.
- Plan 17: the trail slider also has the status role; filter it as `feed-quiet.spec.ts` does.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-01 `services/console-client/src/pages/live-vehicles/api/fetch-server-time.test.ts:7,18,27,53,61`: the global `fetch` is stubbed and `Date.now` is spied on.
- EP-10 `services/console-client/src/pages/live-vehicles/model/use-staleness.ts:9`: `TICK_MS = 1000` is a second definition of the one in `use-vehicle-stream.ts:13`.
