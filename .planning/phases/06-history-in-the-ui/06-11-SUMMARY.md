---
phase: 06-history-in-the-ui
plan: 11
subsystem: api
tags: [history-reader, fastapi, duckdb, iceberg, json-schema, concurrency-bound, readiness]

requires:
  - phase: 06-history-in-the-ui
    provides: "06-09's history reader, its moment route and integration harness; 06-10's ended halts in the moment answer"
provides:
  - "GET /api/v1/history-gaps: history start, newest recorded Ingest time and the gaps longer than [history] gap_seconds (contracts/history-gaps.schema.json)"
  - "The moment route refuses with 404 before the history start, 503 after the newest recorded moment and 503 at once past the concurrency bound"
  - "The reader is ready only after its first scan of the ingest buckets, and merges new rows every 10 s"
affects: [06-12, 06-13, 06-14]

actuals:
  tokens: 16264
  tasks: 3
  commits: 6
plan_head_before: 5cba728a038df517ce5dcbdb035b89d8454f4a4a
plan_head_after: 05387d72fc839ea0c2e2d648c743bd5dd1aac2c6

tech-stack:
  added: []
  patterns:
    - "Gaps are computed from 10 s Ingest-time buckets held in memory, merged by append time"
    - "A first read of the lake is retried on a new attach, never on the same connection"

key-files:
  created:
    - contracts/history-gaps.schema.json
    - services/refinement-processor/src/refinement_processor/domain/recording_gaps.py
    - services/refinement-processor/src/refinement_processor/application/read_history_gaps_service.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/ingest_buckets.sql
  modified:
    - services/refinement-processor/src/refinement_processor/history_reader.py
    - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - deploy/base/refinement-processor/deployment-history-reader.yaml
    - services/refinement-processor/README.md

key-decisions:
  - "Retry-After is 5 s (history_retry_after_seconds); the ADR gives no number, and 5 matches console-server's own default"
  - "The place of the concurrency bound is held over the bounds check, the read and the building of the response model, so a busy reader answers 503 even for a moment before the history start"
  - "The gaps route is neither bounded nor cached: one computation over 69,120 buckets (8 days) took 10 ms on the dev machine"
  - "gap_seconds must be greater than the 10 s bucket width, checked where it is loaded"
  - "A failed first scan is retried on a new attach, because an attach made before the history schema existed never sees it"

requirements-completed: []

coverage:
  - id: D1
    description: "The gaps route answers the history's start, the newest recorded moment and the gaps in the contract's shape"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "domain/tests/unit/test_recording_gaps.py; adapters/inbound/tests/unit/test_history_api.py#TestGapsRoute"
        status: pass
      - kind: integration
        ref: "tests/integration/test_history_reader_integration.py#test_the_gaps_list_a_stretch_of_61_s_between_two_bursts_of_reports"
        status: pass
    human_judgment: false
  - id: D2
    description: "404 before the history start, 503 with Retry-After after the newest recorded moment and past the bound"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "adapters/inbound/tests/unit/test_history_api.py#TestMomentRouteBounds, #TestMomentRouteConcurrency"
        status: pass
    human_judgment: false
  - id: D3
    description: "The newest recorded moment is refreshed every 10 s and a failed refresh never ends the process"
    requirement: PLAN-01
    verification:
      - kind: unit
        ref: "tests/unit/test_history_reader.py"
        status: pass
    human_judgment: true
    rationale: "The loop and the retry are tested; how far the newest recorded moment trails the lake on a full lake (10 s plus the scan's own time) was not measured"
  - id: D4
    description: "The Deployment carries 500m/2 CPU and 896Mi/896Mi, with 300 s of startup allowance"
    requirement: PLAN-01
    verification:
      - kind: other
        ref: "kustomize build deploy/overlays/nonprod/3-services | yq (history-reader resources and startupProbe)"
        status: pass
    human_judgment: true
    rationale: "The manifest is checked; memory with the web server, the scan and the refresh was never measured, and nothing is deployed until 06-12"

duration: 48min
completed: 2026-12-25
status: complete
---

# Phase 6 Plan 11: The history reader's gaps, refusals and bound Summary

**The history reader now serves the recording's gaps, refuses a moment it cannot answer with 404 or 503, answers one moment at a time and reports ready only after it has scanned the lake.** Nothing is deployed or pushed; nonprod gets it with 06-12's deploy.

## Performance

- **Duration:** about 48 min
- **Started:** 2026-12-25T12:01:24Z
- **Completed:** 2026-12-25T12:49:37Z
- **Tasks:** 3 of 3
- **Files changed:** 26

## Accomplishments

- `GET /api/v1/history-gaps` answers from 10 s buckets of Ingest time, scanned at start and merged every 10 s from the rows appended since.
- The moment route answers 404 before the history start, 503 with `Retry-After` after the newest recorded moment, and 503 at once while its one place is taken.
- The startup probe allows 60 failures 5 s apart, **300 s**, above the plan's floor of 180 s. C-046 rule 10 expects about 53 s for the first scan of 8 days (6,681 ms for a day of 68.4 million rows; the live day it measured held 83.0 million).
- Requests and limits render as `cpu 500m` / `2` and `memory 896Mi` / `896Mi`; no number changed, the comments did.

## Task Commits

1. **Task 1: find the gaps from buckets of Ingest time** - `8ba9977d` (test), `a1702ef9` (feat)
2. **Task 2: the gaps route, the bound and the bucket scan** - `1a2dfe67` (test), `9e8fa672` (feat)
3. **Task 3: startup allowance and README** - `4a680ca3` (docs), `05387d72` (docs, correction)

## TDD Gate Compliance

Both `tdd` work units have a failing-test commit before the implementation commit.

| Unit | RED result | Evidence check |
|------|-----------|----------------|
| Task 1 | 9 failed, 3 passed | `RED_EVIDENCE_OK` |
| Task 2 | 14 failed, 210 passed | `RED_EVIDENCE_OK` |

The case for the new-attach retry (`test_a_first_scan_that_failed_is_tried_again_on_a_new_attach`) was written with its fix, not committed red. It fails when the line it covers is broken, and the integration run failed without the fix (below).

### Each behaviour, with the line broken to see its case fail

Run on a disposable copy of the service, since trashed. Task 1: 14 of 14 broken lines failed a case. Task 2: 20 of 20, with 61 cases passing on the unbroken copy.

| Behaviour | Line broken |
|-----------|-------------|
| A gap is longer than the limit, not equal to it | `> gap_ms` made `>=`, and made `> gap_ms + 1` |
| History starts at the later of first report and kept days | each side of the `max` removed |
| A gap begins no earlier than the history | the `max` on the gap's start removed |
| A gap that ended before the history start is not listed | the `> history_start_ms` test made `> 0` |
| Recorded-until is the newest | `ordered[-1]` made `ordered[0]` |
| Nothing recorded answers nulls | `HistoryGaps(None, None)` made zeros; `history_start=None` made the epoch |
| A bucket seen twice is merged | replaced, and never updated |
| Buckets older than the kept days plus one are dropped | `<` made `<=`, nothing dropped, the extra day removed |
| The newest append time is kept | replaced by the last scan's; `max` made `min` in the adapter |
| Buckets are 10 s, with first and last Ingest time | start moved by 1 ms; `min` made `max` |
| A row with no Ingest time is in no bucket | the `IS NOT NULL` filter removed |
| A later scan reads from 10 s before the last append time | bound dropped, made exclusive, slack removed |
| A request past the bound is refused at once | acquire made blocking |
| A read that failed gives its place back | release removed |
| 404 before the start, 503 after the newest, both bounds answered | each comparison made inclusive; 404 made 503; `Retry-After` removed; the nothing-recorded test weakened |
| The answer carries start and end of each gap | the two swapped |
| `gap_seconds` must exceed a bucket | `gt` made `ge` |
| The first scan retries on a new attach and closes the failed one | attach moved out of the loop; `close` removed |
| A failed refresh does not end the loop | `return` added after the log line |

## Verification

| Check | Result |
|-------|--------|
| `uv --directory services/refinement-processor run pytest` | 225 passed, 50 deselected |
| Reader integration file, final run | 3 passed in 121 s |
| `mise run gate:fast` (pre-commit hook) | passed on every commit |
| `grep -c "/api/v1/history-gaps" .../history_api.py` | 1 |
| `test -e contracts/history-gaps.schema.json` | exists |

The reader file ran three times:

1. Through the gate, with the retry reusing its connection: 3 errors, the reader never became ready.
2. Through the gate after the fix, which built the image: 2 passed, 1 failed on the live path's 30 s deadline while a mutation run shared the machine.
3. With pytest directly on that image, nothing else running: 3 passed. The code changed after the image was built only in comments and docstrings.

So the plan's `gate.fish --full --part processor-integration` command has no passing run of its own; the passing run is the same three cases on the image it built.

**Not run:** the rest of the processor's integration suite, and browser specs (the deploy change is comments only, and no spec covers the reader).

## Decisions Made

Recommended option taken in each case, the user being away. Alternatives:

| Decision | Alternative |
|----------|-------------|
| `Retry-After` 5 s | another number, for example the 10 s refresh period |
| The place covers bounds check, read and response model; FastAPI serialises after the release | serialise to bytes inside the place; or check the bounds outside it, so a refused moment is refused even while busy |
| Gaps route not bounded or cached | compute at each merge and serve the stored answer |
| `gap_seconds` validated against the bucket width in its own model, so the upkeep does not need the key | require the key in every entry point |
| History start may exceed recorded-until when no report lies inside the kept days (the plan's rule, kept) | answer nulls in that case |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A reader started before the history schema existed could never become ready**
- **Found during:** Task 2, the integration run.
- **Issue:** the first scan failed with `schema "history" does not exist` on every retry, after the processor had made the tables. Probed in the image: an attach made before the schema existed does not see it later, a new attach does, and a table created inside an already visible schema is seen.
- **Fix:** `attach_and_scan` closes the connection and attaches again after each failed first scan. The service README says why.
- **Files:** `history_reader.py`, `tests/unit/test_history_reader.py`
- **Committed in:** `9e8fa672`

**2. [Rule 3 - Blocking] The integration harness could ask the reader for moments only**
- **Fix:** `conftest.py` (not in the plan's `files_modified`) now yields the reader's address from one container, with a moments fixture and a gaps fixture on it.
- **Committed in:** `9e8fa672`

**3. The gap case's base is 30 minutes ago, not the other cases' 10**
- Their reports would fall between its two bursts when they run first. The case polls for the gap itself, not for recorded-until, which other cases can already have passed.

**4. Files outside the plan's list**
- `stop_events_table.sql` (06-09's test table) renamed to `history_tables.sql`, since it now creates the positions table too; the existing halt cases are grouped in a class beside the new ones (X-06).
- `tests/unit/test_history_reader.py` is new.

**5. The README correction**
- `4a680ca3` said each refusal carries a `code`. No body carries one and the plan asks for none; `05387d72` corrects it.

**Total deviations:** 1 bug fixed, 1 blocking gap filled, 3 smaller departures. No new package.

## Issues Encountered

The 30 s deadline failure of `test_a_past_moment_holds_the_points_the_live_path_kept` (06-09's case) is in `deferred-items.md`.

## Known Stubs

None.

## Not verified

- **Memory.** ADR-tech-0023's 896 MiB comes from a harness with no web server, scan or refresh, and the ADR records that C-046 rule 6 is missed. Read it on nonprod or prod in 06-12 and 06-14.
- **First-scan time and refresh cost on a full lake.** Only C-046's harness figure exists for the scan; the refresh was not timed at scale.
- **A row committed late.** A refresh reads from 10 s before the newest append time it has seen. A row committed after a scan with an older append time than that is not counted. It would show as a false gap only if no other row of its stretch had been scanned. Not reproduced.

## User Setup Required

None.

## Next Phase Readiness

06-12 can deploy and have `console-server` call both routes. It adds the generated types for `history-gaps.schema.json` to `scripts/checks/check_schema_regen.fish`'s list. A push to `main` releases to prod, so it waits for the user's word.

## Self-Check: PASSED

The four created files exist and the six commits `8ba9977d`, `a1702ef9`, `1a2dfe67`, `9e8fa672`, `4a680ca3` and `05387d72` are ancestors of `HEAD`.

---
*Phase: 06-history-in-the-ui*
*Completed: 2026-12-25*

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md`:

- **WR-05 (`EP-10`):** `INGEST_BUCKET_MS` sits in `domain/recording_gaps.py` and is read by `settings.py` and `history_rows.py`.
- **WR-06 (`EP-08`):** the lint switches of `ingest_buckets.sql` and the test's `history_tables.sql` carry no reason, on their line or elsewhere in the file.
- **WR-08 (Router verbs):** `_refusal`, `_moment_response`, `now_ms`, `buckets` and `appended_to_ms` do not start with a verb.
- **WR-09:** `IngestScan`, what one append scan returned, sits in `domain` and not beside the port that carries it.
