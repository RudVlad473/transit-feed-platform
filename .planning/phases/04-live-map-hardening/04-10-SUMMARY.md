---
phase: 04-live-map-hardening
plan: 10
subsystem: docs
tags: [mermaid, merman, requirements, glossary, conventions, librdkafka]

requires:
  - phase: 04-live-map-hardening
    provides: the ingest's outcomes and dead-letter topic (04-05), the stop-event log (04-08, 04-20) and console-server reading it (04-19)
provides:
  - "docs/diagrams/system/ingest-and-cleaning-rules.md: one decision list from the Feed to the Clean log (D-13)"
  - requirement, roadmap, glossary and conventions text that matches the Phase 4 decisions
  - the ingest producer todo closed with its findings
affects: [04-12 halt ring, 04-15 latency meter, 04-16 accessibility, 04-18 phase verification]

actuals:
  tokens: 8115
  tasks: 2
  commits: 2
plan_head_before: 4f8a97401ce6c194570ce1d857858fff79ff89c8
plan_head_after: 0eef1e47106ba966d7cd4467a5c01ccaf2b30fc0

tech-stack:
  added: []
  patterns:
    - "In a merman flowchart, tell outcome kinds apart by node shape: a classDef colour is applied to the label text too"

key-files:
  created:
    - docs/diagrams/system/ingest-and-cleaning-rules.md
  modified:
    - docs/diagrams/system/position-flow.dfd.md
    - CONTEXT.md
    - docs/stack/CONVENTIONS.md
    - .planning/REQUIREMENTS.md
    - .planning/ROADMAP.md
    - .planning/phases/04-live-map-hardening/04-CONTEXT.md
    - .planning/todos/completed/2026-11-29-make-the-ingest-producer-recover-after-a-kafka-broker-restar.md

key-decisions:
  - "The texts state five Rejected reasons, not the plan's six: a Delay beyond 7,200 s has been Accepted with its Delay unknown since 75331c6"
  - "The ingest producer todo is closed with no code change: the failure did not reproduce in the research probes and the liveness restart stays the recovery"
  - "The two questions left open by 04-08 and 04-20 (ubus and robot modes, late trains in the dead-letter topic) were answered by the user in c3c9295 and 75331c6"

requirements-completed: [ING-02, ING-04]

coverage:
  - id: D1
    description: "Rule diagram of every outcome of a message from the Feed to the Clean log, its order and thresholds read from the code"
    requirement: "ING-04"
    verification:
      - kind: other
        ref: "merman-cli batch docs/diagrams/system/ingest-and-cleaning-rules.md -f png, PNG read"
        status: pass
    human_judgment: true
    rationale: "D-13 asks that it reads as an ordered decision list and not a funnel, which is judged by eye"
  - id: D2
    description: "System diagram shows hfp.dlq.v1 and hfp.stop-event.v1 as built and links the rule diagram"
    verification:
      - kind: other
        ref: "merman-cli render read; grep hfp.stop-event.v1 = 2, NOT BUILT lines = 2"
        status: pass
    human_judgment: false
  - id: D3
    description: "ING-02, ING-04, SERVE-10 to SERVE-12, Phase 4 criterion 1, the glossary and the conventions match the decisions"
    requirement: "ING-02"
    verification:
      - kind: other
        ref: "the plan's four grep and file checks for Task 2"
        status: pass
    human_judgment: true
    rationale: "The greps show only that old wording is gone and a term exists, not that the new sentences say what was decided"
  - id: D4
    description: "Producer todo completed with the probe table, librdkafka issue 5430 and the no-code decision"
    verification:
      - kind: other
        ref: "test -e on the pending and completed paths"
        status: pass
    human_judgment: false

duration: 7min
completed: 2026-12-08
status: complete
---

# Phase 4 Plan 10: Rule diagram and project text Summary

**One Mermaid decision list now shows every outcome of a Feed message up to the Clean log, and the requirements, glossary and conventions say what the ingest does**

## Performance

- **Duration:** about 7 min
- **Started:** 2026-12-07T23:29Z
- **Completed:** 2026-12-07T23:36Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- `ingest-and-cleaning-rules.md`: Ignored, Rejected (five reasons), the stop-event log without cleaning, and the cleaning's first-match list with its keep exits and the five drop reasons. Read at commit `a6330da`.
- `position-flow.dfd.md`: dead-letter topic built, stop-event topic from the ingest to `console-server`, link to the rule diagram.
- Both files were rendered with merman-cli and the PNGs read; the renders were then removed.
- Requirement, roadmap, glossary and conventions text updated; producer todo closed.
- `fish scripts/checks/gate.fish --fast` passed before each task commit. No test suite was run: no code changed.

## Task Commits

1. **Task 1: rule diagram** - `70fdcc3` (docs)
2. **Task 2: project text and todo** - `0eef1e4` (docs)

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Five Rejected reasons and Ignored modes instead of the plan's text**
- **Found during:** Tasks 1 and 2
- **Issue:** The plan predates `c3c9295` and `75331c6`: it names six reasons, a Delay rejection and only event types as Ignored.
- **Fix:** Diagram and texts follow the code and the user's decisions; a dated note was added under D-03 in `04-CONTEXT.md` (not in the plan's file list).
- **Committed in:** `70fdcc3`, `0eef1e4`

**2. [Rule 1 - Bug] The system diagram said the feed is read over MQTT with TLS**
- **Found during:** Task 1
- **Issue:** The deployment sets `MQTT_PORT=1883` and the ingest sets up no TLS.
- **Fix:** The edge now says `[MQTT]`.
- **Committed in:** `70fdcc3`

**3. [Rule 1 - Bug] Other stale lines in CONVENTIONS.md**
- **Found during:** Task 2
- **Issue:** Besides the two named lines, it still named `delay_out_of_bounds`, an `EventType` without `ARS`, and a CI job for the browser tests (against D-15).
- **Fix:** Those lines were corrected, and `StopPayload` was named beside `FeedPayload`.
- **Committed in:** `0eef1e4`

---

**Total deviations:** 3 auto-fixed (3 bugs in text).
**Impact on plan:** No code changed.

## Issues Encountered

- Another session worked in the same tree during the plan: it restored the uncommitted edit of `VehiclePositionConsumer.java` and committed `b26cb58` and `4f8a974` (two todos). Neither is part of this plan; the commit count above starts after them.
- merman applied `classDef` colours to the label text, which made it unreadable; node shapes are used instead.

## Left as it was

Seen while reading, outside this plan's files:

- `.planning/PROJECT.md` (the ADR-domain-0002 line) still says 14 event types, eleven Ignored.
- SERVE-05 and `docs/adr/tech/0010-console-frontend-and-map-stack.md` still say the vehicles are also shown as a text table.
- The glossary's **Halt** is the decided term (D-05). `console-server` ends a halt only on `dep` or the Vehicle's silence; the 20 m end belongs to plan 04-12.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 04-11.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-08*

## Self-Check: PASSED

The created diagram and the completed todo exist; `70fdcc3` and `0eef1e4` are ancestors of HEAD.
