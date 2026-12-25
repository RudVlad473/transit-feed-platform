---
phase: 06-history-in-the-ui
plan: 13
subsystem: testing
tags: [boundary-test, testcontainers, console-server, history-reader, pytest, gate]

requires:
  - phase: 06-history-in-the-ui
    provides: "06-09's history reader in the processor's image; 06-12's console-server history routes and their coverage rule"
provides:
  - "The PLAN-05 boundary test: the built console-server image against the built history reader, a real SeaweedFS with its Iceberg catalog and rows the built processor archived"
  - "A console_server container fixture, and the processor-integration part of the gate builds console-server:dev"
  - "The history read path listed as a tested boundary in the Constitution, TESTING.md and VER-09"
affects: [06-14, 06.1]

actuals:
  tokens: 8670
  tasks: 2
  commits: 2
plan_head_before: 3245a24063e30f51bb5ea95da0194bec454a87c3
plan_head_after: 03c61bd94a1e92fa8ea7c2ae79fe3785d0f68249

tech-stack:
  added: []
  patterns:
    - "A boundary case also reads the far side's log when both sources would give the same answer"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/tests/integration/test_history_boundary_integration.py
  modified:
    - services/refinement-processor/src/refinement_processor/tests/integration/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py
    - scripts/checks/gate.fish
    - scripts/checks/check_image_digests.py
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/TESTING.md
    - docs/engineering-practices/GATE.md
    - .planning/REQUIREMENTS.md

key-decisions:
  - "The first case also asserts the reader logged the instant: with the consumer on, console-server answered the same five points from its buffer"
  - "The fixture waits on the reader, not on console-server, so a console-server defect fails the case that asks it"
  - "PLAN-05's checkbox is left to the phase verification, as the plan says"

requirements-completed: [PLAN-05]

coverage:
  - id: D1
    description: "A vehicle's five reports come back from console-server's snapshots:lookup with literal millisecond offsets and coordinates, read by the history reader"
    requirement: "PLAN-05"
    verification:
      - kind: integration
        ref: "test_history_boundary_integration.py#test_the_lookup_gives_a_vehicle_its_five_published_points_to_the_millisecond"
        status: pass
    human_judgment: false
  - id: D2
    description: "recordingHistory through console-server: history start, newest moment and the one gap, none inside the published reports"
    requirement: "PLAN-05"
    verification:
      - kind: integration
        ref: "test_history_boundary_integration.py#test_the_recording_history_has_no_gap_inside_the_published_reports"
        status: pass
    human_judgment: false
  - id: D3
    description: "A moment 8 days old answers 404 through console-server"
    requirement: "PLAN-05"
    verification:
      - kind: integration
        ref: "test_history_boundary_integration.py#test_the_lookup_answers_404_for_a_moment_8_days_old"
        status: pass
    human_judgment: false
  - id: D4
    description: "A moment asked twice after its rows are archived gives the same picture"
    verification:
      - kind: integration
        ref: "test_history_boundary_integration.py#test_the_lookup_gives_a_vehicle_its_five_published_points_to_the_millisecond"
        status: pass
    human_judgment: false
  - id: D5
    description: "The documents that list the boundaries name the new one and its test"
    verification:
      - kind: other
        ref: "grep -c test_history_boundary_integration docs/engineering-practices/TESTING.md .planning/REQUIREMENTS.md (2 and 1)"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-25
status: complete
---

<!-- markdownlint-disable MD013 -->

# Phase 6 Plan 13: The history boundary test Summary

The built `console-server` image now has a test against the built history reader, the real history store and rows the built processor archived, run by `gate.fish --full` in the processor's integration suite.

## Performance

- **Duration:** about 40 min (from 15:12 UTC, 2026-12-25)
- **Tasks:** 2 of 2
- **Test time:** the three cases took 139.6 s with their setup on the first run; the module's limit is raised to 600 s.
- **Added build time:** `console-server:dev` took 220 s to build after its sources had changed (Gradle downloads inside Docker), and 2 s from cache. A CI shard starts with no cache, so each of the three `processor-integration` shards gains a build of about that order. Not measured in CI.

## The first case's times

The base is the current UTC second minus 10 minutes, inside the 7 kept days. The asked moment is the last report's Event time, base + 20.567 s. The newest Ingest time published is base + 21.567 s, so the asked moment is before it. A 200 does not depend on the date the test runs on.

## Task Commits

| Task | Commit | What |
| --- | --- | --- |
| 1 | `bb84bc30` test | the boundary test, the `console_server` fixture, the gate's image build |
| 2 | `03c61bd9` docs | the boundary listed in the Constitution, TESTING.md, VER-09 and GATE.md |

## Lines broken to see the first case fail

| Line broken | Result |
| --- | --- |
| `HistoryMomentReader` sends `at.getEpochSecond()` for `at.toEpochMilli()` | the first case failed on `assert 404 == 200`; the other two passed |
| The fixture starts `console-server` with its consumer on | the first case failed only on the reader's log: the status, the five points and the equality of the two answers all passed |

Both lines were restored, and the test files passed again afterwards.

## Decisions, with the alternatives

**1. The first case reads the reader's log.** With the consumer on, the buffer gives the same answer, so consumer-off alone would leave a lost or misspelled setting unseen (T-06-22). Not chosen: relying on the setting.

**2. The fixture waits on the reader.** It asks the reader for the newest Ingest time published, which is not the instant any case asks, so the log line the first case looks for is `console-server`'s doing. Not chosen: waiting on `console-server`'s answer, which made a `console-server` defect error all three cases in setup.

**3. A report of another Vehicle 200 s before the base.** It makes one gap with known ends, so the gap list's mapping crosses both hops. Not chosen: asserting only that no gap lies inside the span, which an empty list also passes; relying on the marker Vehicle's rows of 2026-12-01.

**4. Event times with milliseconds** (`.123`, `.234`, `.345`, `.456`, `.567`), so a hop that truncates to seconds changes the expected values. Not chosen: whole seconds.

**5. Shared setup moved to `conftest.py`** (X-07): `history_platform`, `base_time`, `report_at` and `answer_once_available`, used by this file and the reader's. Not chosen: a second copy.

## Deviations from Plan

### Auto-fixed Issues

1. **[Rule 3 - Blocking] The image digest check refused `console-server:dev`.** `check_image_digests.py` lists the repository's own images a test may run without a digest. The fast gate failed at the first commit attempt, and passes with the entry. Commit `bb84bc30`.
2. **[Rule 2 - Missing critical] The reader's log assertion** (decision 1). Commit `bb84bc30`.
3. **[CLAUDE.md, X-07] The reader test changed** (decision 5). Its three cases passed afterwards. Commit `bb84bc30`.
4. **[Rule 2] GATE.md and the Constitution's setup line** named the images the suites need without `console-server:dev`. Commit `03c61bd9`.

The gate step `build-processor-image` is now `build-suite-images`, since it builds two images.

## Issues Encountered

None beyond the deviations.

## Known Stubs

None.

## Checks run

| Check | Result |
| --- | --- |
| `gate.fish --full --part processor-integration` on the boundary file (the plan's verify command) | 3 of 3 passed |
| the same part on the boundary file and the reader file, final code | 6 of 6 passed |
| `pytest` in refinement-processor | 229 passed, 53 integration cases deselected |
| `pytest -m integration --collect-only` | 53 collected |
| `gate.fish --fast` (the commit hook, both commits) | passed |

## Not verified

- `gate.fish --full` as a whole, and the processor's other integration files (collected, not run; they now need `console-server:dev` present, which the gate builds).
- CI: nothing was pushed, so the shard times with the added build are unknown.
- A truncation of the asked moment to whole seconds was not tried as a break of its own.
- The 503 window seen on nonprod just after a deploy: with its consumer off, `console-server` reports the reader's own `recorded_until`, so this test cannot meet it. The test treats a 503 as retryable on every request.
- Mutation testing and the review skills: left to the phase close.

## Next Phase Readiness

- A client has to treat a 503 at or near `recorded_until` as retryable for minutes, not only for the reader's 10 s refresh. By reading the code, not reproduced: `recorded_until` is the later of the buffer's newest Event time and the reader's, and after a restart the buffer can report a newest time it does not yet cover, so that moment goes to the reader, which does not have it yet.
- `ADR-tech-0017` still names "summary tables and server" as the third boundary. This plan reworded VER-09 and did not amend the ADR.
- PLAN-05's checkbox is unchanged, for the phase verification.

## Self-Check: PASSED

The new test file and `conftest.py` exist; `bb84bc30` and `03c61bd9` are ancestors of `HEAD`.
