---
phase: 06-history-in-the-ui
plan: 09
subsystem: api
tags: [refinement-processor, history-reader, duckdb, iceberg, cleaning-rules, halts, age-limit]

requires:
  - phase: 06-history-in-the-ui
    provides: the history reader's tracer (06-07), the past moment's contract and ADR-tech-0023's age limit (06-07, 06-08)
provides:
  - clean_rows, the live cleaning rule written again as one loop, held to decide by a comparing test
  - a past moment's trails thinned to the live buffer's spacing and count, under the age limit
  - the running and ended halts at a past moment, paired in halt_rows.sql and answered in the contract's shape
  - integration cases that run the built image's history reader with its read-only keys
affects: [06-10, 06-11, 06-12, 06-14]

actuals:
  tokens: 20064
  tasks: 3
  commits: 6
commits: 6
plan_head_before: 0f9896b174d5e967ad1179b468270f09eaee4205
plan_head_after: bca2f70654d80a1f47c225591ba1d7cdc8f698ea

tech-stack:
  added: []
  patterns:
    - "SQL of the reader is tested unmodified in an in-process DuckDB with an in-memory database attached as lake"
    - "A rule written twice for speed is held by a test comparing both over streams drawn from the run's seed"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/domain/cleaning_pass.py
    - services/refinement-processor/src/refinement_processor/domain/tests/unit/test_cleaning_pass.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/halt_rows.sql
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/test_history_rows.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/stop_events_table.sql
    - services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py
  modified:
    - services/refinement-processor/src/refinement_processor/domain/past_moment.py
    - services/refinement-processor/src/refinement_processor/application/read_history_moment_service.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/tests/integration/conftest.py

key-decisions:
  - "Thinning runs over the points of the trail only, as C-046's harness did, not from the warm-up on as console-server's continuous buffer does; neither is point for point equal to the live trail"
  - "An ended halt takes its departure's mode, as console-server's HaltedVehiclesBuffer does"
  - "An arrival whose coordinates are NaN or infinite is skipped, as one with none is"
  - "The halts of unlisted Vehicles are dropped by PastMoment.with_halts, beside the data it reads"
  - "The loop and build_past_moment stay two functions: the loop already takes a seventh of decide's time"

patterns-established:
  - "Integration cases of the history reader date their records as offsets from 10 minutes before the run, not from T0"

requirements-completed: []  # PLAN-01 is shared with later plans of this phase; requirements.ready-ids answers it as blocked.

coverage:
  - id: D1
    description: "The reader keeps exactly the reports the live path keeps for the same raw records"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "domain/tests/unit/test_cleaning_pass.py#test_the_loop_keeps_what_decide_keeps_over_random_streams"
        status: pass
      - kind: integration
        ref: "tests/integration/test_history_reader_integration.py#test_a_past_moment_holds_the_points_the_live_path_kept"
        status: pass
    human_judgment: false
  - id: D2
    description: "A past moment's trails are thinned and held to the age limit, and a report ingested after it cannot empty it"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "domain/tests/unit/test_past_moment.py#TestThinning, TestTheAgeLimit, TestTheCutAtTheMoment"
        status: pass
    human_judgment: false
  - id: D3
    description: "The answer lists the running and ended halts of the Vehicles it lists"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "adapters/outbound/iceberg/tests/unit/test_history_rows.py, adapters/inbound/tests/unit/test_history_api.py"
        status: pass
      - kind: integration
        ref: "tests/integration/test_history_reader_integration.py#test_a_past_moment_holds_the_running_and_the_ended_halt (failed once, see Issues Encountered)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The time a past moment with halts takes on a full day's lake"
    requirement: "PLAN-01"
    verification: []
    human_judgment: true
    rationale: "Only the domain path was timed, over 470,000 generated rows on the development machine. halt_rows.sql was not timed over real volume, and nothing was deployed to the cluster."

duration: 71min
completed: 2026-12-25
status: complete
---

# Phase 6 Plan 09: Past moment's cleaning, limits and halts Summary

**The history reader now cleans a past moment in one loop held equal to the live rule, thins and age-limits its trails, and answers its running and ended halts in the contract's shape.**

## Performance

- **Duration:** 71 min
- **Started:** 2026-12-25T09:41:06Z
- **Completed:** 2026-12-25T10:52Z
- **Tasks:** 3
- **Files modified:** 22

## Accomplishments

- `clean_rows` takes 0.24 s where a `decide` call per report takes 1.64 s, over 470,000 generated rows (333,117 kept), medians of 5 runs. With `build_past_moment` behind each, 0.39 s and 1.65 s.
- The built image's reader keeps the same reports as the Clean topic for a mix of a duplicate, a same-place repeat, an impossible jump, a late report, an undecodable record and a report older than the one before it.
- The answer carries `halts` and `ended_halts`; an hour of stop events is paired in the query and never becomes Python objects.

## Task Commits

1. **Task 1: one-loop cleaning, thinning, age limit** - `4ae7413a` (test), `c87690f8` (feat)
2. **Task 2: halts paired in halt_rows.sql** - `d50890c5` (test), `71db879c` (feat)
3. **Task 3: halts in the answer, reader image cases** - `0b8703f7` (test), `bca2f706` (feat)

## Verification

| Command | Result |
| --- | --- |
| `uv --directory services/refinement-processor run pytest` | 194 passed, 49 deselected |
| `uv --directory services/refinement-processor run mypy src/refinement_processor` | no issues |
| `gate.fish --full --part processor-integration` over the reader, history and upkeep files | 18 passed, 1040 s |
| `mise run gate:fast` | exit 0 |
| `grep -rn feed_source position_rows.sql halt_rows.sql` | nothing |
| `cleaning_rules.py` in this plan's diff | no change |

The other integration files of the processor were not run; the phase close runs everything. Browser specs were not run: no console client, console server or deploy change.

### Base and T of the integration cases

Each case takes its base once, the current UTC second minus 10 minutes. All times are offsets from it.

| Case | Vehicles | T | Newest Ingest time |
| --- | --- | --- | --- |
| points the live path kept | 09001 | base + 150 s | base + 196 s (the late report) |
| running and ended halt | 09002, 09003 | base + 120 s | base + 121 s |

### Red runs

Unit cases, each RED commit classified `RED_EVIDENCE_OK`: 14 of 79 (Task 1), 21 of 71 (Task 2), 3 of 194 (Task 3).

The plan's deliberate breaks, each against a freshly built image, failed the D-18 case:

| Break | Failure |
| --- | --- |
| `clean_rows` allows 10 s over the lateness limit | the report at 15 s appears in the answer |
| `position_rows.sql` orders a Vehicle's rows by `event_time` | the report at 20 s appears in the answer |

The halts integration case was not run against a deliberate break; the pairing rule is held by the unit mutations below.

Mutations on a disposable copy of the committed code, every one red:

| Line broken in `cleaning_pass.py` | Cases that failed |
| --- | --- |
| each of the five limits +1 unit, one at a time | the comparing test (five red runs; the lateness one also its boundary case) |
| each of the five limits -1 unit | the comparing test |
| duplicate and not-newer drop removed | comparing test, first-of-two-copies case |
| a row with no Event time leaves its position behind | comparing test, no-Event-time case |
| lateness bound made inclusive | comparing test, lateness boundary case |
| state not reset at the next Vehicle | comparing test, starts-afresh case |

| Line broken in `past_moment.py` | Cases that failed |
| --- | --- |
| cut excludes T; trail start excluded | the cut cases |
| mode taken from the first report | the mode case |
| spacing made strict, or 1 ms short | the thinning cases |
| oldest points kept over the count | the count case |
| reference taken over all reports (the first design) | the late-report case, the reference-at-T case, the all-late case |
| age limit side moved, or 1 ms longer | the limit cases |
| Ingest time at T not counted | reference-at-T case |
| a report timed after T moves the reference | its case |
| a report without position does not move the reference | its case |
| a Vehicle's own time not set back to the reference | the late-report and all-late cases |

In `halt_rows.sql` and its binding, 16 mutations (cap, strict newness, both sort keys, order by time, cut at T, trail start, operator in the partition, null Event time, event types, arrival without place, replaced halt, departure's mode, look-back, look-ahead) each failed at least one case of `test_history_rows.py`.

## Decisions Made

Recorded with their alternatives, since the plan left them open:

- **Thinning over the trail's points only.** The alternative is thinning from the warm-up on, as the live buffer effectively does.
- **Departure's mode for an ended halt.** The alternative is the arrival's; the two differ only if a Vehicle's mode changes while it stands.
- **The 503 retry is in the integration case although the reader has no 503 yet.** The plan asks for it for 06-11.
- **The reader fixture is `history_moment_reader`** and yields one request function; `history_reader.py` in the same folder is the Spark row reader.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] An arrival with NaN or infinite coordinates is skipped**
- **Found during:** Task 2
- **Issue:** the plan names only missing coordinates; NaN is no JSON number and console-server reads the answer strictly.
- **Fix:** `isfinite` in `halt_rows.sql`, with a case.
- **Committed in:** `71db879c`

**2. [Rule 1 - Bug] Three Task 1 cases were weaker than they looked**
- **Found during:** Task 1, mutation runs
- **Issue:** a gap limit moved by +1 was told apart by 9 of 4000 streams; the case for a report timed after T passed with its mutation; the second copy of the duplicate case could have been dropped by the jump rule.
- **Fix:** a 2 km move in the generator (now 1138 of 4000), an input that the mutation changes, and a second copy with no position.
- **Committed in:** `c87690f8`

**3. [X-07] The stop event builder moved to conftest.py**
- **Found during:** Task 3
- **Issue:** the new case would have been the third copy of the same record and serializer.
- **Fix:** `stop_event` and `framed_stop_events` in `conftest.py`; the history and upkeep integration files use them. Both files were run and pass.
- **Committed in:** `bca2f706`

**Total deviations:** 3 auto-fixed. No scope added.

## Issues Encountered

- **The halts case failed once and the cause is not known.** On the first run after the image was first built, its request got no HTTP answer (status 0, which covers a 5 s timeout and a reset). The same reader container answered the other case. Both requests answered in all 9 later runs of the file, those with a deliberate break included, and the first answer took 0.09 to 0.13 s in the 6 that logged it. No timeout was raised and no retry added. `answer_to` now puts the reason into the body, so a recurrence says which it was.
- The halts case and the D-18 case share one lake, so an answer may list the other case's Vehicles; the points are asserted for the case's own Vehicle only.

## TDD Gate Compliance

RED commits `4ae7413a`, `d50890c5` and `0b8703f7` precede `c87690f8`, `71db879c` and `bca2f706`. No refactor commit. The integration cases of Task 3 were written after the code they test; their red runs are the deliberate breaks above.

## Next Phase Readiness

- console-server now gets non-empty halt lists from the reader. Its parser was not run against the real reader's answer in this plan.
- Not measured: how long `halt_rows.sql` takes over an hour of a real day's stop events.
- Nothing is pushed or deployed.

## Self-Check: PASSED

The created files and the six commits are present.

---
*Phase: 06-history-in-the-ui*
*Completed: 2026-12-25*

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md`:

- **WR-06 (`EP-08`):** the lint switch of `halt_rows.sql` carries no reason on its line, and the file states none since the comment review removed its copy.
- **WR-07 (`X-01`):** `age_limit_ms` (`domain/past_moment.py`, `settings.py`) drops the glossary's "vehicle".
- **WR-08 (Router verbs):** `_instant` in `history_api.py` does not start with a verb.
- **WR-09:** `HaltRead`, the bounds of one halt query, sits in `domain` and not beside the port that carries it.
