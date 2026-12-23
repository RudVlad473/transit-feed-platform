---
phase: 06-history-in-the-ui
plan: 04
subsystem: database
tags: [adr, duckdb, iceberg, history, project-settings, diagram]

requires:
  - phase: 06-history-in-the-ui
    provides: "06-01: C-046's readings after the rework and the user's decisions of 2026-12-22"
provides:
  - "ADR-tech-0023: the hand-off, the reach, the newest moments, the age limit of a past moment and the reader's numbers"
  - "project.toml: [history] lookahead_seconds, warmup_seconds, gap_seconds, halt_lookback_seconds and [trail] point_spacing_seconds"
  - "position-flow diagram with the history-reader node; PLAN-01's two open notes answered"
affects: [06-07, 06-08, 06-09, 06-10, 06-11, 06-12, 06-13, 06-14]

actuals:
  tokens: 5485
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 1aab7283f2b40b62418dc4b73ca5e61df572269a
plan_head_after: 1b3843c7eba0cf462aee9261c35f4b5c745d3b66

tech-stack:
  added: []
  patterns:
    - "A past moment's reading windows live in project.toml, each with its source"

key-files:
  created:
    - docs/adr/tech/0023-history-read-path.md
  modified:
    - docs/diagrams/system/position-flow.dfd.md
    - docs/diagrams/system/ingest-and-cleaning-rules.md
    - project.toml
    - .planning/REQUIREMENTS.md

key-decisions:
  - "ADR-tech-0023: a DuckDB history reader in refinement-processor's image, its own Deployment, answers past moments; console-server's buffer (270 s) answers the newest ones at one boundary"
  - "ADR-tech-0023: console-server's call to the reader has a connect timeout of 2 s and a read timeout of 30 s, the ADR's own choice and not a reading"
  - "A past picture is not the live one report for report: a 60 s warm-up can keep another repeat of a standing position; the 180 s drop does hold per report"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "ADR-tech-0023 records the hand-off, the reach, the newest moments and the numbers, each traced to C-046 or a decision"
    requirement: PLAN-01
    verification:
      - kind: other
        ref: "grep -c C-046 docs/adr/tech/0023-history-read-path.md (17, at least 5 asked)"
        status: pass
    human_judgment: true
    rationale: "That each number equals its reading was compared by eye; no check compares the ADR with C-046"
  - id: D2
    description: "position-flow diagram shows history-reader and has no open arrow"
    verification:
      - kind: other
        ref: "mise run dev:render-diagram docs/diagrams/system/position-flow.dfd.md (exit 0); grep -c for the open marker prints 0"
        status: pass
    human_judgment: true
    rationale: "Layout was looked at in merman-cli's PNG only; mermaid.js, which GitHub uses, was not rendered"
  - id: D3
    description: "project.toml holds the five reading settings with their sources"
    verification:
      - kind: other
        ref: "grep -c of the five keys prints 5; mise run gate:fast 47 PASS; refinement-processor unit suite 141 passed"
        status: pass
    human_judgment: false
  - id: D4
    description: "PLAN-01's two open notes are answered in place with dated pointers"
    requirement: PLAN-01
    verification: []
    human_judgment: true
    rationale: "Prose in a requirement; no test reads it"

duration: 11min
completed: 2026-12-23
status: complete
---

# Phase 6 Plan 04: History read path decision Summary

**ADR-tech-0023 records, before any query code, that a DuckDB reader in its own Deployment answers past moments and `console-server`'s 270 s buffer the newest ones, with C-046's post-rework numbers.**

`requirements-completed` is copied from the plan as the template asks. PLAN-01 is decided here, not delivered.

## Performance

- **Duration:** about 11 min from the recorded start, which was taken after the first reading
- **Started:** 2026-12-23T13:50:18Z
- **Completed:** 2026-12-23T14:01:26Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- ADR-tech-0023: reader, reading window, age limit of a past moment (one definition for both sources), capacity, reach, gaps, the buffer's coverage rule and the cases that answer 503.
- Five settings in `project.toml`; `point_spacing_seconds` 3 equals `BacklogSettingsRecord`'s default (read, not yet held by a test: plan 06-08).
- The diagram's `?` arrow replaced by the reader and its two arrows; the cleaning-rules note says a past moment uses the same rules.

## Task Commits

1. **Task 1: ADR-tech-0023, the hand-off and its numbers** - `2fb33178` (docs)
2. **Task 2: diagram, cleaning-rules note, project.toml, requirement notes** - `1b3843c7` (docs)

Nothing was pushed.

## Decisions Made

The ADR's decisions are the user's (D-17 to D-20 of 2026-12-21, and those of 2026-12-22) and C-046's. The two timeouts are the ADR's own.

The ADR states four things the plan's action did not spell out, each taken from a later plan or from research: the buffer's Vehicle time can be up to 3 s older than the reader's (06-08); halts are of listed Vehicles only (06-07); a past picture is not the live one report for report (06-RESEARCH.md); the cleaning rule is now written twice (06-09).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The reader node sits inside the Silver group**
- **Found during:** Task 2
- **Issue:** With `historyreader` outside Silver, the arrow from the History storage group moved `history-upkeep` from the right of the lake to above it (seen by rendering HEAD's version beside the new one).
- **Fix:** The node is declared inside Silver, with a comment saying why. The group's title, "Silver: cleaned once", fits a node that cleans again on request only loosely; the title was not changed.
- **Committed in:** `1b3843c7`

**2. [Rule 1 - Bug] Three stale statements in the diagram**
- **Found during:** Task 2
- **Issue:** `console-server` was described as serving "playback" (D-01 has none); the archive arrow said "the processor reads them back" (the live processor reads no row of the history tables, only their columns); the legend still explained `?`.
- **Fix:** "past moments"; the clause and the legend entry removed. The arrow keeps both heads so that the layout does not move.
- **Committed in:** `1b3843c7`

**3. [Rule 1 - Bug] Two points of wording against what is true today**
- **Issue:** The plan's text says the upkeep "now sorts", but plan 06-15 has not run. Removing all three "Open" questions would have dropped that the reader does not fit prod's memory.
- **Fix:** The ADR says the upkeep "has to sort". "Open" keeps one line: the reader does not yet fit prod's memory (C-046 rule 6).
- **Committed in:** `2fb33178`, `1b3843c7`

---

**Total deviations:** 3 (2 Rule 1, 1 Rule 3)
**Impact on plan:** Documents only; no added scope.

## Issues Encountered

- **A prohibition cannot hold as worded.** "The past picture never includes a report the live path would drop" holds for the 180 s rule (D-02), but not report for report: with 60 s of warm-up a windowed clean can keep another repeat of a standing position than the live path kept (06-RESEARCH.md, warm-up table). The ADR says so under Consequences. A verifier should read the prohibition as the 180 s rule, or the user decides otherwise.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- 06-07 and later can cite ADR-tech-0023 and read the five settings.
- `refinement_processor/tests/integration/history_reader.py` already holds a test helper named `HistoryReader`; plan 06-07 adds `refinement_processor/history_reader.py`, a different thing under the same name.
- Still open: C-046 rule 6, so nothing of phase 6 may be pushed.

## Self-Check: PASSED

The five files exist; `2fb33178` and `1b3843c7` are ancestors of HEAD.

---
*Phase: 06-history-in-the-ui*
*Completed: 2026-12-23*
