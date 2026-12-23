---
phase: 06-history-in-the-ui
plan: 01
subsystem: database
tags: [duckdb, iceberg, spike, measurement, history]

requires: []
provides:
  - "C-046: the read path of D-17 to D-20 measured on nonprod, reworked and measured again, with the reader's settings and the user's decisions"
affects: [06-04, 06-07, 06-08, 06-09, 06-11, 06-12, 06-14, sorted compaction]

actuals:
  tokens: 11725
  tasks: 3
  commits: 5
commits: 5

tech-stack:
  added: []
  patterns:
    - "Approved for the later plans, installed only in the throwaway harness: duckdb 1.5.6, fastapi 0.168.0, uvicorn 0.56.0, httpx 0.29.0, DuckDB's iceberg, httpfs and avro extensions"

key-files:
  created:
    - docs/spikes/C-046-history-read-path.md
  modified:
    - docs/stack/SPIKES.md
    - docs/stack/TRIAGE.md

key-decisions:
  - "User: the 5 s target and the 180 s trail stay; halt look-back 60 minutes, which changes rule 13 after its reading was seen"
  - "User: reader CPU limit 2, concurrency 1, memory 896 MiB; rule 4's miss at 2 CPUs is treated as noise"
  - "User: the sorted compaction gets its own plan in phase 6"
  - "User: a past moment's age limit is measured from the newest ingest time at or before the moment"
  - "User: a moment of the current day may take longer than 5 s"
  - "User: no phase 6 work is pushed until the reader fits prod's memory"

requirements-completed: [PLAN-01]

coverage:
  - id: D1
    description: "Rules committed before any reading, each with a reading and a verdict"
    requirement: PLAN-01
    verification:
      - kind: other
        ref: "git diff of the rule table from 0a3ae617 to HEAD is empty"
        status: pass
    human_judgment: false

completed: 2026-12-22
status: complete
---

# Phase 6 Plan 01: History read path measurement Summary

**The reworked read path answers a moment of a compacted day at p95 4,335 ms with a CPU limit of 2, and it cannot be released: prod lacks 876,268,749 bytes for the reader.**

The record is [C-046](../../../docs/spikes/C-046-history-read-path.md). This summary does not repeat its readings.

`requirements-completed` is copied from the plan as the template asks. PLAN-01 is measured here, not delivered.

## Task Commits

1. **Task 1: rules, setup and inventory** - `0a3ae617`
2. **Task 2: packages approved, live day chosen** - `51f0855c`
3. **Task 3: measure, rework, measure again** - `13ef14bc`, `c05b1deb`, `0e0340ae`

## Settings for the later plans

| Setting | Value |
| --- | --- |
| Reader CPU limit | 2 (request 500m) |
| Reader concurrency | 1 |
| Reader memory limit and request | 896 MiB |
| `console-server` retention | 270 s |
| Look-ahead | 60 s |
| Gap threshold | 60 s |
| Halt look-back | 60 minutes |
| Warm-up | 60 s, not re-measured |

## Deviations from Plan

- **A rework and a second measurement** were added after rule 1 missed, on the user's decision.
- **The live day** is prod's 2026-12-21, read-only, in place of the weekend day offered.
- **Rule 13's value** was replaced by the user after its reading.
- The run's own departures from its setup are in C-046, "Where the run differed from the setup" and "Where the rework run differed from its setup".

## Open

- **Rule 6:** the phase cannot be pushed until the reader fits prod's memory.
- **Sorted compaction:** no plan holds it yet. It does not run with the upkeep's 512 MiB `/tmp`.
- **Age limit:** `console-server`'s buffer answer is not yet checked against the late-report case.
- **Margin:** 60 moments requested during rule 4's window read p95 5,097 ms at a CPU limit of 2, over rule 1's 5 s.
- **Live path:** a slowdown of up to about 1 s from the reader is not excluded.
- Prod's processor evictions are in `deferred-items.md`.

## Next Phase Readiness

06-04, 06-07, 06-09, 06-11 and 06-14 need revising before they run, as C-046 "What the later plans must change" says, and 06-08 needs the age-limit check.

## Self-Check: PASSED

The record, its `SPIKES.md` line and `TRIAGE.md` row exist; rules 1 to 10 carry a verdict; the five commits are in the history.
