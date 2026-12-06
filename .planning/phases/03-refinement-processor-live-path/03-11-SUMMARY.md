---
phase: 03-refinement-processor-live-path
plan: 11
subsystem: console-client
tags: [zustand, sse, backlog, reconnect, clean-03, d-03, d-04, d-05, d-22]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 07 and 09 (the processor owns the event rules and writes the Clean topic), plan 10 (console-server serves the Clean topic and keeps a report's Event time)
provides:
  - "the browser draws and no longer judges a report: no older-report skip, same-time replacement, repeat suppression, hold, speed break or Event time cap (CLEAN-03)"
  - "store action replaceWithBacklog: a reconnect's backlog replaces the vehicles and trails the browser holds and keeps the timeline origin (D-22)"
affects: [03-12, 03-13, console-client, refinement-processor]
status: complete
plan_head_before: 3a155690dae61b16ee321a1e48c8f0f3c0597772
plan_head_after: 7baa9b400d19b1d061ecbad7c2bf18e885327ef7
actuals:
  tokens: 10756
  tasks: 2
  commits: 2
tech-stack:
  added: []
  patterns:
    - "one private publish() builds the snapshot for both store actions; each action is one Zustand updater set((state) => next), with no get() then set({...})"
key-files:
  created: []
  modified:
    - services/console-client/src/entities/vehicle/model/vehicle-state.ts
    - services/console-client/src/entities/vehicle/model/vehicle-store.ts
    - services/console-client/src/entities/vehicle/model/vehicle-backlog.ts
    - services/console-client/src/entities/vehicle/model/vehicle-store.test.ts
    - services/console-client/src/entities/vehicle/api/create-vehicle-stream.ts
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts
    - services/console-client/src/shared/config/project-settings.ts
    - project.toml
    - services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py
    - scripts/feed/analyse_report_capture.py
  deleted:
    - services/console-client/src/shared/lib/ (equirectangular.ts, its test and index.ts)
key-decisions:
  - "An empty backlog clears the map (the server holds nothing; the next live tick repopulates it), and pending live messages are discarded on an accepted backlog (it is the first event of every connection), as the plan chose under D-22."
  - "replaceWithBacklog keeps firstEventMs: the playhead never runs backwards, so a restarted timeline would leave every trail behind it."
  - "The processor's README gets no list of moved rules (user decision during execution; git history is the record)."
requirements-completed: [CLEAN-03]
duration: "about 38 min wall (start time not recorded, estimated from the first test run), of which a 6.9 min deploy and about 17 min of browser specs"
completed: 2026-12-06
coverage:
  - id: D1
    description: "The browser no longer ignores older reports, replaces same-time points, suppresses repeats, breaks a trail on speed or caps Event time; the gap break, silent-vehicle removal, trail window and point limit stay"
    requirement: CLEAN-03
    verification:
      - kind: unit
        ref: "services/console-client vehicle-store.test.ts: 'joins two reports one second and 0.01 degree of latitude apart into one trail', 'keeps both points of two reports at the same position one second apart', 'places a report whose Event time is a minute after its Ingest time at its Event time' (all three seen failing first)"
        status: pass
      - kind: other
        ref: "test \"$(rg -n \"max_event_ahead_seconds|max_speed_ms|max_repeat_seconds|calculateDistanceMetres\" services/console-client/src | wc -l)\" -eq 0 -> rules-absent"
        status: pass
    human_judgment: false
  - id: D2
    description: "A reconnect's backlog replaces the vehicles and trails, keeps the timeline origin, clears the map when empty, discards waiting messages, and a backlog that does not parse changes nothing"
    requirement: CLEAN-03
    verification:
      - kind: unit
        ref: "vehicle-store.test.ts 'VehicleStore replaceWithBacklog' (4 cases) and use-vehicle-stream.test.ts (4 new cases); 7 of the 8 seen failing first"
        status: pass
    human_judgment: false
  - id: D3
    description: "After a console-server restart the page reconnects, vehicles and trails reappear without lines jumping back along old points, trails keep moving and nothing stays invisible"
    requirement: CLEAN-03
    verification: []
    human_judgment: true
    rationale: "The plan's own human-check: what the map looks like across a reconnect is visual. Not done by the executor; pending for the user."
---

# Phase 3 Plan 11: Move the event logic out of the browser Summary

**The console client no longer applies event rules to reports (the processor does), keeps its view rules, and a reconnect's backlog now replaces the browser's vehicles and trails on the same timeline origin through one new store action, `replaceWithBacklog`.**

## Performance

- **Duration:** about 38 min wall (start not recorded; estimated), of which a 412 s deploy and about 17 min of browser specs
- **Tasks:** 2 of 2 executed; the human-check of Task 2 is pending for the user
- **Files:** 10 modified, 3 deleted, over 2 commits

## Accomplishments

- `vehicle-state.ts` appends a point at a report's Event time and joins it to the previous one when the elapsed time is above 0 and at most `trail.max_gap_seconds`. Removed: the older-report skip, same-time replacement, repeat suppression and hold, the speed clause of the join test, and the minimum with Ingest time. The not-a-number guard stays.
- `shared/lib/` deleted whole (its one user was the speed clause). `max_event_ahead_seconds`, `max_speed_ms` and `max_repeat_seconds` removed from the settings type and from `project.toml` `[trail]`; they live in `[cleaning]`.
- `replaceWithBacklog(reports, nowMs)`: applies the reports to an empty state with the current `firstEventMs`, then evicts silent vehicles and publishes with no arrival times, also for an empty list. `applyBatch` and it share one private `publish()` and each is a single `set((state) => ...)`.
- `create-vehicle-stream.ts`: an accepted backlog empties the pending messages and their arrival times and calls `replaceWithBacklog`. The 1 s pending buffer is unchanged (it is a throttle).

## Task Commits

1. **Task 1: remove the event rules, keep the view rules** - `dabfa29` (refactor)
2. **Task 2: a reconnect's backlog replaces what the browser holds** - `7baa9b4` (feat)

## Tests: seen failing first

- Task 1: the three new cases failed on the old code (3 failed, 56 passed), then passed after the removal. Cases that asserted the removed rules (older report, same time, repeat and hold, cap, speed, same-time replacement) were deleted; the batch case was rewritten to in-order reports with literal expected values.
- Task 2: 7 of the 8 new cases failed before the action existed (`replaceWithBacklog is not a function`, and two stream cases on the old append behaviour). The eighth, "changes nothing and keeps the waiting messages when a backlog does not parse", already held and passes both ways; it pins T-03-26 against a later regression and does not show the fix.
- Mutation check on the origin: setting `firstEventMs: null` in `replaceWithBacklog` fails 2 cases (the origin case and the second-backlog-of-older-points case); restored, all pass.

## Verification

| Command | Result |
| --- | --- |
| `pnpm --dir services/console-client run test` | 12 files, 148 passed |
| `tsc --noEmit`, `run lint`, `run format:check`, `steiger ./src --fail-on-warnings`, `run build` | all exit 0 (checked after Task 1; tsc, lint, format and the suite again after Task 2) |
| `rules-absent` check | printed `rules-absent` |
| `uv --directory services/refinement-processor run pytest -q` | 60 passed, 10 deselected (after the project.toml edit and the comment change in `cleaning_rules.py`) |
| `fish scripts/checks/gate.fish --fast` | passed before each commit (one earlier run failed on `prettier` for `vehicle-store.test.ts`; fixed by formatting) |
| `cluster.fish run -- cluster.fish up` | exit 0, up in 412 s |
| `playwright test cluster-smoke.spec.ts --grep-invert "a building tile already received"` | **not clean: 1 failed, 10 passed (9.4 m), exit 1.** `the map zooms in under the pointer` failed on both attempts (`readMapView` null). Alone, on the same deployed build, it passed (1 passed, 3.3 m) |

The plan's smoke criterion ("any failed case") is therefore not met by the full command. I read the failure as the fiber-tree helper flake that plan 10 also hit in another case, because this plan changes the store and the stream and not the map components; but I did not run the full spec on the commit before the plan, so that is a reading and not a finding. Recorded in `deferred-items.md`.

## Pending for the user

- **Task 2 human-check, not done:** with the cluster held open (`fish scripts/cluster/cluster.fish open`) and the console at http://127.0.0.1:18473, run `mise exec -- kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server`, watch the page reconnect, then `fish scripts/cluster/cluster.fish close`. Expected: vehicles and trails reappear without lines jumping back along old points, trails keep moving, nothing stays invisible.
- The failed-then-passed smoke case above.

## Deviations from Plan

### User-directed

**1. [User instruction] No README section in the processor**
- **Instruction:** during execution the user said not to add "Rules moved out of the browser" or "Rules that stay" to `services/refinement-processor/README.md` (git history is the record) and to drop the two README grep criteria; the `uv ... pytest` criterion still applies.
- **What happened:** I had already written the section when the instruction arrived and reverted it with `git checkout` on that one file before any commit. The README is untouched; nothing in it became false (its one mention of `[trail] max_gap_seconds` still holds). The plan's task-1 README bullets and the two README acceptance greps were not applied. The "a replayed micro-batch can resend reports" note of the plan went with it.
- **Consequence for the plan's must-haves:** the truths "The moved rules are listed in the processor's README" and "The README's rules that stay name console-server's backlog point spacing as a view limit" are intentionally not met, by the user's decision.

**2. [User instruction] Store built on Zustand's updater form, one publish path**
- **Instruction:** one private publish path used by both actions with `set((state) => ...)`, no `set(next, true)`, no redux or immer middleware, keep the 1 s buffer.
- **What happened:** I had not yet written the store action when the instruction arrived, so nothing was redone. The existing `applyBatch` (`get()` then `set({...})`) was rewritten to the updater form as part of it; its documented behaviour is unchanged (empty batch returns the same state object, so the store does not notify).

### Auto-fixed

**3. [Rule 1 - Bug] Two comments named things this plan removed**
- **Found during:** Task 1, `rg` for the removed names.
- **Issue:** `cleaning_rules.py` pointed at `services/console-client/src/shared/lib/equirectangular.ts` (deleted), and `scripts/feed/analyse_report_capture.py` named `[trail] max_repeat_seconds` (removed from `[trail]`).
- **Fix:** both comments reworded to say where the value lives now. No code changed in either file.
- **Files modified:** `services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py`, `scripts/feed/analyse_report_capture.py`
- **Commit:** `dabfa29`

**Total deviations:** 1 auto-fixed (comments), 2 user-directed. **Impact:** none on behaviour.

## Not touched, worth a look

- `docs/engineering-practices/PERFORMANCE.md` (the 2026-11-30 row) and `LESSONS_LEARNED.md` still say the repeat rule lives in `withPoint` in `vehicle-state.ts` and in `trail.max_repeat_seconds` under `[trail]`. Both are dated records of what was done then; I left them as they are.
- `gate.fish --fast` and `/review-tests`, `/rushmore review`, `/review-comments` at phase level were not run by this plan; they belong to the phase verification step.

## Known Stubs

None.

## Threat Flags

None. T-03-26 (a malformed backlog wiping the map) is mitigated and held by a case: only an accepted backlog replaces. T-03-27 (unbounded trail growth without repeat suppression) is mitigated: the window and point limits stay and their cases ("keeps at most the newest maxPoints points", the window cases) pass. T-03-SC: no package installed.

## Next Phase Readiness

Ready for 03-12, with the Task 2 human-check and the flaky smoke case open as above.

## Self-Check: PASSED

- Files: `vehicle-store.ts` contains `replaceWithBacklog`; `shared/lib/` is absent; `project.toml` `[trail]` has no `max_event_ahead_seconds`, `max_speed_ms` or `max_repeat_seconds`.
- Commits: `dabfa29` and `7baa9b4` are ancestors of HEAD.
