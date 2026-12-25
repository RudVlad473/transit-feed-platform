---
phase: 06-history-in-the-ui
plan: 12
subsystem: api
tags: [console-server, history-reader, spring, kafka-replay, helsinki-time, json-schema, concurrency-bound]

requires:
  - phase: 06-history-in-the-ui
    provides: "06-08's covered past moment in the backlog buffer; 06-07's reader client; 06-11's gaps route and bounds on history-reader"
provides:
  - "GET /api/v1/history-moments takes exactly one of at or local_time (Europe/Helsinki), answers a covered moment from the backlog buffer and every other one from the history"
  - "GET /api/v1/history-gaps on console-server: history start, the newest answerable moment and the gaps, and the HistoryGaps client type"
  - "The backlog buffer covers no past moment until the Kafka replay is read whole"
  - "history-reader answers at most four gap requests at once"
affects: [06-13, 06-14]

actuals:
  tokens: 30238
  tasks: 2
  commits: 12
plan_head_before: 944898bebda697a58dd8fe75679b9222141e39b0
plan_head_after: 9664a670914c640b2b060b6bf08f5ad7d2275dfb

tech-stack:
  added: []
  patterns:
    - "A consumer tells its handler when a replay starts and when it has been read whole"
    - "Tests of both history routes share testsupport/HistoryReaderStub"

key-files:
  created:
    - services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/FollowReplayPort.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/service/ReadHistoryGapsService.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryGapsController.java
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryGapsReader.java
    - services/console-server/src/test/java/dev/transitfeed/console/testsupport/HistoryReaderStub.java
    - services/console-client/src/shared/api/history-gaps.d.ts
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsController.java
    - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
    - shared/libs/event-log/java/src/main/java/dev/transitfeed/eventlog/ReplayingConsumer.java
    - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
    - contracts/history-gaps.schema.json
    - docs/adr/tech/0023-history-read-path.md

key-decisions:
  - "The buffer covers nothing while a replay runs and starts its coverage over with each new consumer"
  - "The newest answerable moment is the later of the buffer's newest Event time and the reader's recorded_until"
  - "No second concurrency limit and no response size cap in console-server"
  - "The reader's gaps route has four places of its own and refuses the rest with 503"

requirements-completed: []

coverage:
  - id: D1
    description: "A moment the buffer covers is answered from it; one millisecond earlier, and any moment during a replay, goes to the history"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "HistoryMomentsControllerTest, RecentPositionsBufferTest, StreamBacklogBufferTest, ReportIntakeIT"
        status: pass
      - kind: e2e
        ref: "mise run nonprod:run -- fish build/06-endpoints/check.fish (buffer answer, then reader answer for one moment)"
        status: pass
    human_judgment: false
  - id: D2
    description: "local_time in Europe/Helsinki gives the same answer as the instant, and the refusals are 400, 404 and 503 with Retry-After"
    requirement: "PLAN-01"
    verification:
      - kind: unit
        ref: "HelsinkiTimeMapperTest, HistoryMomentsControllerTest"
        status: pass
      - kind: e2e
        ref: "build/06-endpoints/check.fish: local_time equals at, from the buffer and from the reader"
        status: pass
    human_judgment: false
  - id: D3
    description: "GET /api/v1/history-gaps answers the contract's JSON, or 503 with Retry-After"
    verification:
      - kind: unit
        ref: "HistoryGapsControllerTest"
        status: pass
      - kind: e2e
        ref: "build/06-endpoints/check.fish: 200 through the public hostname"
        status: pass
    human_judgment: false
  - id: D4
    description: "history-reader refuses a fifth concurrent gap request"
    verification:
      - kind: unit
        ref: "test_history_api.py::TestGapsRouteConcurrency"
        status: pass
    human_judgment: false
  - id: D5
    description: "history-reader's memory on nonprod with the web server, scan and refresh: peak 479.6 MiB of 896 MiB"
    verification: []
    human_judgment: true
    rationale: "A reading on nonprod's sparse data, not a pass or fail; whether it says anything about prod's days is a judgment"

duration: 78min
completed: 2026-12-25
status: complete
---

<!-- markdownlint-disable MD013 -->

# Phase 6 Plan 12: The history routes on console-server Summary

`console-server` now answers a past moment from its backlog buffer when the buffer holds all of it and from the history otherwise, takes Helsinki local time, and answers where the history starts, ends and has gaps.

## Performance

- **Duration:** about 78 min (12:54 to 14:12 UTC, 2026-12-25)
- **Tasks:** 2 of 2
- **Deployed to nonprod:** `9664a670`; `live-feed` stayed off

## Accomplishments

- One boundary between the two sources, the buffer's coverage rule. The reader's 404 is passed on as 404.
- The deferred `covers()` defect is fixed: no past moment is covered until the Kafka replay is read whole.
- The gaps route and its generated client type `HistoryGaps`.
- A bound on the reader's gaps route, which had none.

## Task Commits

| Task | Commit | What |
| --- | --- | --- |
| 1 (tdd) | `bc66a520` test | require a whole replay before the buffer covers a moment |
| 1 | `736c9630` fix | cover no past moment until the replay is read whole |
| 1 | `c03a2c81` test | one boundary, Helsinki time and honest statuses |
| 1 | `81d7178d` feat | answer covered moments from the buffer and take Helsinki time |
| 2 | `de160e16` test | the gaps route against the contract and the newer of two moments |
| 2 | `aaf0eead` feat | answer where the history starts, ends and has gaps |
| 2 | `0e2a7876` test | keep the gaps cases independent of their order |
| 2 | `e9f53077` test | require the reader to bound the gaps it answers at once |
| 2 | `9664a670` fix | at most four gap requests at once |

`commits: 12` is what `git rev-list --count` measures. Three of the 12 are another session's docs commits made during this run (`30418c37`, `83fb7ab8`, `4750264e`); this plan made 9. `actuals.tokens` is chars/4 over the diff of those 9.

## Decisions, with the alternatives

**1. When the buffer covers a moment.** The consumer now tells its handler when a replay starts and when it has been read whole, and `covers` is false in between; each new consumer starts the coverage's lower edge over. Not chosen: a fixed grace period after start (wrong for a slow replay); inferring the end of the replay from the first live record (a quiet feed sends none, so it would never cover); default methods on an existing inbound port (a silent no-op for an implementer that forgets; `FollowReplayPort` is a port of its own); keeping 06-08's rule and documenting it. This reaches the shared library (`RecordHandler`, `ReplayingConsumer`, `HistoryRead`), which the plan did not list.

Left, none reproduced: the newest edge is only as current as the slowest partition's live consumption; after a seek-to-end on a Kafka timeout, records appended just before the seek can be missing from the oldest seconds of a trail; a halt whose departure fell into a hole may show as running, as on the live page.

**2. The newest answerable moment.** The plan says the buffer's newest Event time when the buffer holds data, else the reader's. The later of the two is answered instead: they agree in normal running, and during a replay the buffer's newest is a past time, older than what the history already holds. Not chosen: the plan's rule as written; the buffer's only when its coverage is complete. The contract's description of `recorded_until` now says so.

**3. A second concurrency limit in `console-server`: none.** For a moment the reader answers one at a time and refuses the rest at once, `console-server` runs on virtual threads, so a waiting request costs little, and its read timeout is 30 s. Not chosen: a semaphore in `console-server` (refuses what the reader already refuses); a Traefik total cap on the history routes (a deploy change in both overlays).

**4. A response size cap on the reader's answer: none.** The answer comes from our own service, behind its network policy. A moment is bounded by the reader's vehicle and trail limits. A gaps answer is bounded by the kept days: a gap needs over 60 s of silence, so 7 days hold at most about 10,000 gaps, under 1 MB. Not chosen: a size limit on the client through a custom interceptor.

**5. The reasoning behind 3 does not hold for the gaps route.** The reader computed the gaps for every request, with no bound, so a burst of them would queue ahead of the moments. The smallest fix taken: the gaps route has four places of its own and answers 503 with `Retry-After` past them. **06-13 must treat a 503 from the gaps route as retryable.** Not chosen: one place, as for moments (two viewers opening history together would see a 503); caching the answer in `console-server` (the reader's load no longer depends on viewers, but it adds state and staleness); a Traefik cap; leaving it unbounded.

## Deviations from Plan

### Auto-fixed Issues

1. **[Rule 1 - Bug] The buffer claimed moments it did not hold** (decision 1). Required by the dispatch. Commits `bc66a520`, `736c9630`.
2. **[Rule 2 - Missing critical] No bound on the reader's gaps route** (decision 5). `history_api.py`, its test, the service's README and ADR-tech-0023. Commits `e9f53077`, `9664a670`.
3. **[Rule 1 - Bug] A test of this plan depended on the order of its classes.** `HistoryGapsControllerTest`'s "nothing recorded" case failed whenever the class that fills the buffer ran first. Reproduced with a forced order, fixed with `@DirtiesContext` on the filling class, and seen to fail again without it. Commit `0e2a7876`.
4. **[Rule 1 - Bug] The gaps contract described `recorded_until` as the reader's alone** (decision 2). The generated type is in `.prettierignore` like the other message types. Commit `aaf0eead`.

### Smaller departures

- The validator is `PushContractValidator.historyGapsViolations`, not `validateHistoryGaps`, to match its four neighbours.
- `HistoryReaderStub` is new and both controller tests use it (X-07).
- The moment asked on nonprod is the first whole second at or after A's report, because `local_time` goes to the second.
- The nonprod check adds a third vehicle that reports every 11 s. After a deploy the buffer covers a moment only when some report was ingested 180 s before it, which the plan's two vehicles alone cannot give.
- `/api/v1/history-gaps` keeps the plan's name. X-09, added during this run by another session, would name it otherwise; its todo renames all routes together.

## Lines broken to see each case fail

Run on a disposable worktree; every listed case failed.

| Line broken | Case that failed |
| --- | --- |
| Zone set to `Europe/London` | all four `HelsinkiTimeMapperTest` rows |
| Autumn overlap takes the later offset | the overlap row |
| `local_time` read as UTC | `historyMoments_atAHelsinkiLocalTime_askTheReaderForThatInstant` |
| Clock lead 4 s instead of 5 | `historyMoments_atFiveSecondsAfterTheServersClock_askTheReader` |
| Future check removed | 400 cases for `12:00:06Z` and `14:00:06` |
| Pre-1970 check removed | 400 case `1970-01-01T00:00:00+02:00` |
| Pattern accepts `Z` only | the `+02:00` query |
| Both parameters accepted | 400 case with both |
| No parameter means now | 400 cases with none and with both |
| Unreal date not caught | 400 cases for 30 February |
| Reader's 404 treated as unavailable | the reader's "404" |
| `Retry-After` removed | no reader listening; the reader's 503 |
| Buffer bypassed | `historyMoments_atTheOldestCoveredMoment_...` |
| Buffer answers without coverage | `..._oneMillisecondBeforeTheOldestCoveredMoment_...`, `momentAt_aMomentThePositionsDoNotCover_givesNothing` |
| Lower edge not reset on a new replay | `covers_afterALaterReplayThatGaveNothing_...` |
| Replay start not passed to the buffer; either `replayFinished()` call removed | the two replay cases of `ReportIntakeIT` |
| Gaps: recorded moment always kept, or never | the row for 09:58:40, or for 10:05:00 |
| Gaps: surplus or missing field allowed | the extra-key case, or the missing-key case |
| Gaps: list not copied; `end_time` not required | the null list and null element cases; the null `end_time` case |
| Gaps: `Retry-After` removed | both 503 cases |
| Reader: place released outside `finally` | `test_reads_that_failed_give_their_places_back` |

The pre-1970 line passed unnoticed in its first batch, because the same batch had narrowed the pattern; broken alone it failed its case. A null `start_time` has no case.

## TDD Gate Compliance

Each behaviour change has its failing-test commit before its implementation: `bc66a520` then `736c9630`, `c03a2c81` then `81d7178d`, `de160e16` then `aaf0eead`, `e9f53077` then `9664a670`. All four failing runs passed `check tdd-red-evidence` (`.gsd/tdd-evidence/06-12/red0..red3.json`, not tracked).

## Checks run

| Check | Result |
| --- | --- |
| `:console-server:test :event-log-client:test` after the coverage fix | passed, 279 cases |
| `:console-server:test` after the gaps route | passed, 290 cases; afterwards only the gaps test changed, and its class passed |
| `pytest` in refinement-processor | 227 passed, 50 integration cases deselected |
| `test_history_reader_integration.py` on a locally rebuilt image | 3 of 3 passed |
| `check_schema_regen.fish`; `gate:fast` (commit hook) | passed |
| `mise run browser:page-load` | 11 of 11 passed |

## Nonprod proof

`mise run nonprod:run -- fish build/06-endpoints/check.fish`, through `https://nonprod.hsl-rudvlad473.duckdns.org`. Vehicles of operator 9000: A `17978`, B `27978` (sent 40 s after A, Event time 10 s before A's), filler `37978`. It exited 1 on one assertion of its own, explained below.

```text
13:56:18 PASS gaps route before anything: 200
13:56:18 {"history_start":"2026-12-18T14:00:08.157Z","recorded_until":"2026-12-25T13:56:08.196Z","gaps":76}
13:59:38 publishing A, then B 40 s later with an Event time 10 s before A's
14:00:19 PASS gaps route with a live buffer: 200
14:00:20 PASS buffer answers its newest moment: 200
14:00:20 A's report 1798207179178; asking at=2026-12-25T13:59:40Z (ms 1798207180000), local_time=2026-12-25T15:59:40
14:00:32 PASS moment from the buffer: 200
14:00:32 PASS buffer answer lists A and B: 17978,27978
14:00:32 PASS local_time from the buffer: 200
14:00:32 PASS local_time answers the same as at (buffer): same
14:00:33 PASS reader reads of that moment so far: 0
14:02:13 PASS moment from the reader: 200
14:02:13 PASS reader answer lists A and B: 17978,27978
14:02:14 PASS local_time from the reader: 200
14:02:14 PASS local_time answers the same as at (reader): same
14:02:15 PASS reader reads of that moment: 2
14:02:15 PASS sample 1, newest 2026-12-25T14:02:04.015Z, moment 91 s older: 200
14:02:16 FAIL sample 1 was read by the reader: 0, wanted 1
14:02:29 PASS sample 2, newest 2026-12-25T14:02:24.879Z, moment 91 s older: 200
14:02:30 PASS sample 2 was read by the reader: 1
14:02:43 PASS sample 3, newest 2026-12-25T14:02:35.319Z, moment 91 s older: 200
14:02:44 PASS sample 3 was read by the reader: 1
14:02:57 PASS sample 4, newest 2026-12-25T14:02:45.764Z, moment 91 s older: 200
14:02:58 PASS sample 4 was read by the reader: 1
14:03:11 PASS sample 5, newest 2026-12-25T14:03:06.624Z, moment 91 s older: 200
14:03:12 PASS sample 5 was read by the reader: 1
14:03:25 PASS sample 6, newest 2026-12-25T14:03:17.046Z, moment 91 s older: 200
14:03:26 PASS sample 6 was read by the reader: 1
14:03:39 PASS gaps route at the end: 200
{"history_start":"2026-12-18T14:03:39.307Z","recorded_until":"2026-12-25T14:03:37.933Z","gaps":77}
14:03:39 failures: 1
```

The failed line: the script read the reader's log about a second after the request, before the line was there. Read afterwards, the log holds it: `14:02:15.769 history_moment_read at=1798207233150`. So the reader answered sample 1 too.

For the moment 13:59:40Z the buffer's and the reader's answers held the same three vehicles with the same Ingest times, point counts and first and last points, and no halts.

The six band samples show the reader had recorded the moment 91 s behind the newest one, on nonprod's quiet feed with these three vehicles. They say nothing about its lag under prod's load.

`console-server` and `history-reader` logged no warning or error and did not restart.

## history-reader's memory on nonprod

Read from the container's cgroup about 14 minutes after it started, after the startup scan (8,848 buckets in 11.2 s), its refreshes, about ten moment reads and the gap requests.

| | history-reader | console-server |
| --- | --- | --- |
| `memory.peak` | 479.6 MiB | 197.9 MiB |
| `memory.current` | 454.3 MiB | 193.6 MiB |
| anon | 375.4 MiB | 170.3 MiB |
| limit | 896 MiB | 512 MiB |
| OOM kills | 0 | 0 |

Nonprod's moments held one to three vehicles, so the memory of reading a prod day is not in this figure.

## Issues Encountered

- A disposable worktree under `.worktrees/` makes `no-ignored-source` refuse every commit. Recorded in `deferred-items.md`.
- The local `refinement-processor:dev` image predated this plan (the deploy builds on the server), so the first integration run tested old code. Rebuilt and run again.

## Known Stubs

None.

## Not verified

- The reader's token past one hour (`.continue-here.md`, item 2): the pod started at 13:50:42 UTC and this plan ended before it was an hour old.
- `gate.fish --full`, the rest of the processor's integration suite and mutation testing: left to the phase close.
- The coverage holes of decision 1 against a real rebalance or Kafka timeout.
- The gaps route on a deployment with nothing recorded yet.

## Next Phase Readiness

06-13 can call both routes. It should retry a 503 from either with the `Retry-After` it carries, and `history_start` and `recorded_until` can each be null.

## Self-Check: PASSED

The nine commits in the table are ancestors of `HEAD`; the six created files and the four failing-run records exist.

## Review warnings left unfixed (added at the phase close, 2026-12-25)

From `06-REVIEW.md`:

- **WR-05 (`EP-10`):** `GAPS_PLACES` (`history_api.py`) and `CLOCK_LEAD` (`HistoryMomentsController`) sit beside their users.
- **WR-08 (Router verbs):** `_gaps_response`, `HistoryGapsRecord.reachingAtLeast` and `HistoryMomentsController.momentOf` do not start with a verb.

From `06-FIX-REVIEW.md`, on the phase-close fixes to the past moments this plan serves (`c8c9e33d`, `ae5712bb`):

- **WR-02 (`EP-10`):** the lookup's `PATH` sits in `HistoryMomentsController` and is imported by `HistoryConfig`.
- **WR-03 (`X-06`):** `HistoryMomentsLimitFilterTest` covers the places and the write deadline without `@Nested` groups.
- **WR-04 (Router names):** `requireTimeLeft`, `fillTheBuffer`, `readEveryAnswer`, `holdUnread`, `ask` and the bean method `historyMomentsLimitFilter` start with no verb of the Router; `DeadlineResponseWrapper` ends in no role word.
- **WR-05 (comments):** three comments copy values the code holds (`deploy/stacks/front/middleware.yaml` above the past-moment limit, `HistorySettingsRecord`, the class comment of `HistoryMomentsLimitFilterTest`); the review's verdict for each is rewrite.
