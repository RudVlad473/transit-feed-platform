---
phase: 05-history-capture
plan: 03
subsystem: ui
tags: [eventsource, sse, react, attribution, playwright, vitest]

requires:
  - phase: 05-history-capture
    provides: plan 05-02 (wave order only, no code taken from it)
provides:
  - "the page opens a new vehicle stream 3000 ms after EventSource closes for good (a 502, 429 or 503)"
  - "the map credits HSL: 'Vehicles © HSL 2026', linked to HSL's open-data page"
  - "on a phone the mode legend stays clear of the two-row attribution"
affects: [05-06 public URL and proxy, phase-05-verification]

actuals:
  tokens: 4259
  tasks: 2
  commits: 3
plan_head_before: 8f95eb41a0ea919f9650963ce819d3a7f68fe7d0
plan_head_after: 3cecdcee83be5a8fb5ad98f38ee51a5a4b53504d

tech-stack:
  added: []
  patterns:
    - "A stream case that needs a refused connection answers the test server's first request with 502 and advances fake setTimeout"

key-files:
  created: []
  modified:
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts
    - services/console-client/src/entities/vehicle/api/vehicle-stream-settings.ts
    - services/console-client/src/pages/live-vehicles/ui/attribution.tsx
    - services/console-client/src/pages/live-vehicles/ui/vehicle-legend.tsx
    - tests/browser/dsl/console/attribution.ts
    - tests/browser/drivers/console/console-page.ts
    - tests/browser/specs/page-load/accessibility.spec.ts
    - tests/browser/specs/page-load/cluster-smoke.spec.ts
    - docs/stack/CONVENTIONS.md

key-decisions:
  - "The console reopens its vehicle stream 3000 ms after EventSource closes for good; a stream that only drops stays with the browser's own retry"
  - "The map credit reads 'Vehicles © HSL 2026'; below 640 px the mode legend sits higher to clear the two-row attribution"

requirements-completed: [SC-8]

coverage:
  - id: D1
    description: "The stream reopens after a 502 and the next stream's backlog reaches the store"
    requirement: SC-8
    verification:
      - kind: unit
        ref: "use-vehicle-stream.test.ts#opens a new stream and takes its backlog 3000 ms after a 502"
        status: pass
      - kind: manual_procedural
        ref: "Chromium 152 against nonprod: stream answered 502, then 200 about 3 s later"
        status: pass
    human_judgment: false
  - id: D2
    description: "No reopen before 3000 ms, after unmount, or for a stream that only dropped"
    requirement: SC-8
    verification:
      - kind: unit
        ref: "use-vehicle-stream.test.ts, three guard cases"
        status: pass
    human_judgment: false
  - id: D3
    description: "The attribution line carries the HSL credit and link"
    requirement: SC-8
    verification:
      - kind: e2e
        ref: "cluster-smoke.spec.ts#attribution is visible in full"
        status: pass
      - kind: e2e
        ref: "accessibility.spec.ts#every tab stop shows a visible focus outline"
        status: pass
    human_judgment: false
  - id: D4
    description: "On a 390 x 844 phone the two-row attribution does not cover the legend, which now sits higher"
    verification:
      - kind: e2e
        ref: "cluster-smoke.spec.ts#the attribution does not cover the legend"
        status: pass
    human_judgment: true
    rationale: "The boxes are checked mechanically; how the phone screen looks was seen only in an automated browser in WSL, not in the user's own browser."

duration: 93min
completed: 2026-12-13
status: complete
---

# Phase 5 Plan 03: Stream reconnect and HSL credit Summary

**The console now reopens its vehicle stream after a refused answer such as 502, and the map credits HSL.**

## Performance

- **Duration:** 93 min, much of it waiting on a slow host
- **Started:** 2026-12-13T12:28:59Z
- **Completed:** 2026-12-13T14:01:40Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments

- `useVehicleStream` builds its `EventSource` in a local `open()`. When the source reports `error` with `readyState` `CLOSED`, it waits `RECONNECT_MS` (3000) and opens a new one. Unmount clears the wait.
- The attribution line reads "OpenFreeMap © OpenMapTiles Data from OpenStreetMap Vehicles © HSL 2026".
- The page-load project was deployed to nonprod and passes 11 of 11.

## Task Commits

1. **Task 1 (tracer), RED:** `d404a5a` (test)
2. **Task 1 (tracer), GREEN:** `5cde355` (fix)
3. **Task 2:** `3cecdce` (feat)

Tracer gate: the tracer's verify was run again after the commit (35 of 35) and expansion went on.

## RED and GREEN evidence

- **Reopen case, RED:** on the unchanged hook it failed with `expected [] to deeply equal [ '01216' ]`; the other 34 cases passed. `check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`) from a JUnit report. Semantic assessment: the planned assertion failed because no new stream was opened.
  - The TAP report of the same run was rejected as malformed (Vitest prints a multi-line `expected` unindented), so the run was repeated with the JUnit reporter.
  - The committed test file differs from the evidenced one in comments only.
- **Reopen case, GREEN:** 35 of 35 in the file, 281 of 281 in the client suite.
- **Guard cases:** they pass on the old hook by design. With a 2999 ms delay, no `clearTimeout` and no `CLOSED` check applied together, exactly these three failed, each on its own assertion.
- **Phone case, RED then GREEN:** without the legend fix the legend's bottom was 630 px against the attribution's top at 614 px; with it the case passes.

## Verification

| Check | Result |
| ----- | ------ |
| `pnpm --dir services/console-client run test` | 281 passed, 21 files |
| `run build` | passed |
| `mise run gate:fast` and the pre-commit hook on each commit | 35 of 35 steps passed |
| `mise run nonprod:deploy` | exit 0 |
| `mise run browser:page-load` | 11 passed |
| `rg -c 'new EventSource'` on the hook | 1 |
| `rg -n 'RECONNECT_MS'` on the settings | one line |
| `rg -c 'HSL'` on `attribution.tsx` | 2 |

The last page-load run came before Prettier re-wrapped one line of `cluster-smoke.spec.ts`; lint, format and type check passed after it.

### The reconnect in a real browser

The Vitest cases run against the `eventsource` package, so the browser behaviour was checked once by hand in Chromium 152 against nonprod:

- the page's stream got 502 at 2.4 s and 200 at 5.5 s;
- a bare `EventSource` on a second 502 route was requested once and stayed `CLOSED`, so the second request comes from the hook.

No browser spec pins this.

### Page-load failures on the loaded host

The same cases failed several times before passing. Load on this 4-core machine reached 17, with two Java language servers of the editor running.

| Run | Result |
| --- | ------ |
| first | 5 passed, 5 failed (my outer 590 s timeout also cut the error output) |
| second | 8 failed, 2 did not run |
| diagnostic, `--timeout=180000` | 7 passed, 3 failed on fixed waits for the map |
| the 3 failed cases, repository limits | 3 passed |
| whole project, repository limits | 10 passed, later 11 passed twice |

No limit in the repository was changed. This adds to the open decision in STATE.md about browser limits on this machine (plan 04.1-12).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The keyboard case needed the new tab stop**
- **Found during:** Task 2
- **Issue:** `accessibility.spec.ts` lists every tab stop, and a fourth link adds one. The plan did not list the file.
- **Fix:** added "Vehicles © HSL 2026" to `TAB_STOPS`.
- **Committed in:** `3cecdce`

**2. [Rule 1 - Bug] The longer attribution covered the legend on a phone**
- **Found during:** Task 2, screenshots at 1280 and 360 px
- **Issue:** the line wraps to two rows below about 470 px and hid the legend's last entry. D-13 calls the credit the only screen change of the phase; this is a second one that the first forces.
- **Fix:** `max-sm:bottom-12` on the legend, and a case at the design brief's 390 x 844.
- **Files modified:** `vehicle-legend.tsx`, `console-page.ts`, `cluster-smoke.spec.ts`
- **Committed in:** `3cecdce`

**3. [Rule 2 - Missing test boundary] Two hook cases beyond the planned two**
- **Found during:** Task 1
- **Issue:** the planned cases would not fail for a retry with no delay (threat T-05-05) or for a hook that replaces the browser's own retry after a dropped stream.
- **Fix:** added a case for each.
- **Committed in:** `d404a5a`

**4. [Rule 2 - Stale record] `docs/stack/CONVENTIONS.md` quoted the old line**
- **Fix:** it now quotes the new one.
- **Committed in:** `3cecdce`

---

**Total deviations:** 4 (1 bug, 1 blocking, 2 missing).
**Impact on plan:** one layout change the plan did not foresee; the rest is test and record upkeep.

## Review findings

No BLOCKER or ERROR. WARNING findings:

- The new helpers `mountUnanswered` and `mountRefused`, and the page-object methods `readMapTextBox` and `readLegendBox`, start with verbs that are not in the Router's table. They follow `mountHook` and `readMapBox`.
- `X-06` (test grouping) appeared in the working tree, uncommitted, while this plan ran. `use-vehicle-stream.test.ts` is still one flat group, and `cluster-smoke.spec.ts` now has a "console on a phone" group beside the group of default-setup cases. Neither was regrouped.

How each review ran:

- `rushmore review`: by reading, with `code-inventory` for the added names.
- `review-tests`: Light depth, by reading, on the new cases only; no parsimony ledger and no mutation tool. Full depth belongs to phase verification.
- `review-comments`: its scan stopped on untracked editor files, so the diff's comments were graded by hand; three were rewritten or removed before commit.

## Issues Encountered

- The host was slow: early on the disk sat at 100% utilisation, a Vitest worker timed out once before any change, and one lint run took over 10 minutes.
- Another agent's uncommitted `X-06-detail.md` failed `ruff format` and would have made the pre-commit hook refuse the Task 2 commit. The coordinator fixed it. Those files stay uncommitted and are not part of this plan.
- A first TAP-based RED record and the `--timeout` run above are diagnostics, not results.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The page survives a refused stream, which plan 05-06's proxy can produce at every `console-server` restart.
- SC-8 (the public URL) is not complete with this plan.

---
*Phase: 05-history-capture*
*Completed: 2026-12-13*

## Self-Check: PASSED

Commits `d404a5a`, `5cde355` and `3cecdce` are ancestors of `HEAD`; the hook, attribution, test text and this summary exist on disk.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-14: open
