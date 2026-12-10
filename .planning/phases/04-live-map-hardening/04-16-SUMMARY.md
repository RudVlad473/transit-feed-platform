---
phase: 04-live-map-hardening
plan: 16
subsystem: console-client
tags: [accessibility, wcag, focus-visible, webgl2, axe, playwright, mjolnir, maplibre]

requires:
  - phase: 04-live-map-hardening (plan 02)
    provides: "the approved @axe-core/playwright 4.14.1"
  - phase: 04-live-map-hardening (plans 14, 15)
    provides: "the Staleness banner, the header and the browser harness"
provides:
  - "a focus outline that is drawn on all six tab stops"
  - "supportsWebgl2 and the text shown in the map's place without it"
  - "tests/browser/accessibility.spec.ts"
affects: [04-17, 04-18]

actuals:
  tokens: 3300
  tasks: 2
  # Measured by rev-list. Two are this plan's (67ab6dc, 47c3f17); four are another session's todo notes.
  commits: 6
plan_head_before: 23099d17fbce60785feaab344cfa250d97b8ccf7
plan_head_after: 47c3f1713820d188a617b72440feb28c310d3092

tech-stack:
  added: []
  patterns:
    - "A focus test checks that no overflow-hiding ancestor cuts the outline off, not only its computed style"

key-files:
  created:
    - tests/browser/accessibility.spec.ts
    - services/console-client/src/pages/live-vehicles/lib/supports-webgl2.ts
    - services/console-client/src/pages/live-vehicles/lib/supports-webgl2.test.ts
    - services/console-client/src/pages/live-vehicles/ui/map-unavailable.tsx
  modified:
    - services/console-client/src/app/styles.css
    - services/console-client/src/pages/live-vehicles/ui/live-vehicles-page.tsx
    - services/console-client/src/pages/live-vehicles/ui/attribution.tsx

key-decisions:
  - "The map canvas's outline is white and drawn inside, 3px off the edge: outside it is cut off by MapLibre's overflow:hidden, and at the edge it merges with the white page"
  - "The deck events root's outline rule uses !important, because mjolnir.js sets an inline outline:none"

patterns-established: []

# Not marked in REQUIREMENTS.md: plan 18 also carries them, and the items under "Not verified" are open.
requirements-completed: []

coverage:
  - id: D1
    description: "Every tab stop has an outline that is drawn, in DOM order"
    requirement: SERVE-09
    verification:
      - kind: e2e
        ref: "tests/browser/accessibility.spec.ts, the tab stop case, final build"
        status: pass
      - kind: manual_procedural
        ref: "visible Chromium in WSLg, driver-sent keys, 1100 px and 390 px, 2026-12-08"
        status: pass
    human_judgment: true
    rationale: "Judged from screenshots by the executor, in a window inside WSL, not by the user in their own browser"
  - id: D2
    description: "Without WebGL 2 a message stands in the map's place and nothing throws"
    requirement: SERVE-09
    verification:
      - kind: unit
        ref: "lib/supports-webgl2.test.ts"
        status: pass
      - kind: e2e
        ref: "tests/browser/accessibility.spec.ts, the WebGL 2 case, final build"
        status: pass
    human_judgment: false
  - id: D3
    description: "axe reports no violation with the Staleness banner up"
    requirement: VER-10
    verification:
      - kind: e2e
        ref: "tests/browser/accessibility.spec.ts, banner up, final build"
        status: pass
    human_judgment: false
  - id: D4
    description: "axe reports no violation with the Staleness banner down"
    requirement: VER-10
    verification:
      - kind: e2e
        ref: "tests/browser/accessibility.spec.ts, banner down: passed on the build one CSS value before the final one, not on the final build"
        status: fail
    human_judgment: false
  - id: D5
    description: "The manual keyboard pass, by a person"
    requirement: VER-10
    verification:
      - kind: manual_procedural
        ref: "not done by a person; see D1 for what the executor did"
        status: unknown
    human_judgment: true
    rationale: "VER-10 asks for a manual pass; keys sent by a driver are not a person at a keyboard"

duration: 155min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 16: Keyboard focus, WebGL 2 and axe Summary

**All six tab stops now show an outline and a browser without WebGL 2 gets a message instead of a blank map; axe reports no violation, but the banner-down test did not pass on the final build because publishes to the test broker stalled.**

## Performance

- **Duration:** about 155 min, most of it cluster runs on an overloaded machine
- **Completed:** 2026-12-08
- **Tasks:** 2
- **Task commits:** 2

## Task Commits

1. **Task 1: the failing accessibility spec** - `67ab6dc` (test)
2. **Task 2: focus, the WebGL 2 message and the attribution** - `47c3f17` (fix)

## Not verified, and open for the user

1. **The banner-down axe test on the final build.** Six attempts, no pass. Five ended with publishes unacknowledged through the port-forward or no sentinel trail in 60 s. In one the trail came, the banner cleared and axe returned 0 violations, then the test's own after-scan check found the banner up again; the banner is in neither of that scan's `color-contrast` node lists. In the last attempt plan 14's untouched banner test (`feed-quiet.spec.ts`) failed the same way, so the fault is in the test stack as it stood, not in this test alone. The load was under 4 at the start of the later runs and 9 to 21 at their end. The cause was not established.
   - The full 4 of 4 pass was on the build before the last CSS change (`outline-offset` of the focused map canvas, -3px to -6px), which the banner-down test never focuses.
2. **Plan 17 should know** that this test publishes for 40 s and needs the pipeline to deliver within 10 s throughout.
3. **WCAG 2.2.2 (Pause, Stop, Hide).** The trails move continuously and the page has no pause control. Not built (RESEARCH Open Question 3); the user decides.
4. **The plan's flagged prohibition is only partly met.** Staleness and latency are text. The halt state is a ring drawn on the canvas: a shape for a sighted viewer, nothing for a screen reader. Not built.
5. **A person's keyboard pass** in the user's own browser (end-of-phase UAT).

## Before the fix (Task 1)

| Test | Result on the build of plan 15 (two runs) |
| --- | --- |
| tab stops | failed: `deck-events-root` `hasOutline: false`, `isFocusVisible: true` |
| without WebGL 2 | failed: `getByText('WebGL 2')` not found; page error `Failed to create WebGL context: disabled by enterprise policy or commandline switch` |
| axe, banner up | passed: 0 violations, 1 incomplete rule |
| axe, banner down | passed: 0 violations, 1 incomplete rule |

The clipped-outline assertion was added later and seen failing on a build that had only the selector fix: `map canvas` `isOutlineClipped: true`, with a computed outline of `solid 3px`.

## The final build

- 262 Vitest cases, the build and `gate.fish --fast` pass.
- Tab stops, WebGL 2 and banner-up axe passed in three separate runs.

## axe's `incomplete` items, checked by hand

One rule, `color-contrast`, on 12 nodes, because the canvas is behind them. Checked by computing from the CSS colours with the worst backdrop (pure black or white), not by sampling pixels.

| Nodes | Worst ratio | AA needs |
| --- | --- | --- |
| trail label, trail value, six legend entries | 7.87:1 | 4.5:1 |
| attribution paragraph (`Data from`) | 9.49:1 | 4.5:1 |
| three attribution links | 7.22:1 | 4.5:1 |

At the old `bg-surface/50` over black the links were 4.10:1 and the text 4.38:1, while axe reported no violation.

## The keyboard pass in a visible window

Chromium of the Playwright install, headed, in WSLg, renderer `D3D12 (NVIDIA GeForce GTX 1660 Ti)`. This is a window inside WSL, not the user's own browser, and the keys were sent by the driver.

| Step | Result at 1100 px and 390 px |
| --- | --- |
| Tab through the stops, one Shift+Tab step back | the six stops in order; each outline visible |
| arrows, `=`, `-` on both map stops (1100 px only) | pan and zoom; deck.gl's view and the basemap agreed after every key |
| arrows on the slider | 180 to 160 to 170 |
| Enter on the OpenFreeMap link | opened https://openfreemap.org/ |
| trails over 30 s (1100 px only) | they move; no control stops them |
| without WebGL 2 | message and attribution shown, three links reachable, no page error |

Screenshots are in `build/04-16-look/final/` (ignored by git).

- The first and second stops fill the same box. They differ by colour: blue outside for the first, white inside for the second.
- At both widths the first stop's outline touches the bottom of the latency text.
- Without WebGL 2 the latency meter shows dashes (the frame loop that feeds it belongs to the map). The Staleness banner's words, "the map shows the last positions", would still appear with no map; read from the code, not seen.
- WebGL 2 is checked once at load. A context lost later is not handled.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned selector alone drew no outline**
- **Found during:** Task 2, first stack run
- **Issue:** mjolnir.js 3.1.1 sets `element.style.outline = 'none'` on the deck events root (`dist/inputs/key-input.js`).
- **Fix:** a rule with `!important` for that element.
- **Committed in:** `47c3f17`

**2. [Rule 1 - Bug] The map canvas's outline was never visible**
- **Found during:** Task 2, looking in a visible window
- **Issue:** MapLibre's container has `overflow: hidden`; the computed style said `solid 3px` and nothing was drawn. The first correction (white, `outline-offset: -3px`) passed every check and merged with the white page.
- **Fix:** white, `outline-offset: -6px`. The spec now fails on a clipped outline. No automated check holds the colour or the gap to the edge: only looking does.
- **Committed in:** `47c3f17`

**3. [Rule 2 - Missing critical] The attribution would have gone with the map**
- **Issue:** `Attribution` is rendered by `VehicleMap`, and the tile terms require it.
- **Fix:** `MapUnavailable` renders it.
- **Committed in:** `47c3f17`

### Departures from the plan's text

- The WebGL 2 test launches its own browser: Playwright refuses `launchOptions` in a `describe`.
- The banner-down test publishes one report a second for 40 s and checks after the scan that the banner is still down, so a scan cannot silently run with it up.
- The axe result is written to a file, because the list reporter keeps no body of a passing test.
- A check of the painted pixel was tried and dropped: on the software renderer two frames took 16 s and a one-pixel screenshot 39 s.

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 missing critical)
**Impact on plan:** Two style rules more than planned. No new behaviour.

## Issues Encountered

- The machine had full swap throughout. Overload restarted console-server, Kafka, the Schema Registry and the refinement processor; `cluster.fish up` recovered the unresponsive console. No timeout in committed code was raised.
- console-server drops good Clean records while the Schema Registry refuses connections. Pre-existing, logged in `deferred-items.md`.
- The `tests/browser` type check still fails with the 10 earlier Node-type errors, none from the new spec.
- The cluster is paused.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 17 adds the spec to `gate.fish --browser`; see "Not verified" items 1 and 2.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

The four created files and commits `67ab6dc` and `47c3f17` are present. This checks presence only; the open items are under "Not verified".

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-10 `tests/browser/specs/page-load/accessibility.spec.ts:7`: `ATTRIBUTION` is also defined in `cluster-smoke.spec.ts:10`.
