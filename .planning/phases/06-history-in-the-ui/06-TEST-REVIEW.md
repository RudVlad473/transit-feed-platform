Depth: full. Mode: Tagged (`docs/stack/CONVENTIONS.md`, `TEST-RIGOR:` lines, section "Test rigor").
Calibration read: `parsimony-rulebook.md` "Calibration examples"; `strong-suite/IDEAL_VERDICT.md`.

# Phase 6 test review

Reviewed commit `5a8de252` against `11a7f30` (the merge base of `56727e13~1`), in a disposable
copy. Commits made after `5a8de252` are not reviewed.

Scope: 17 new test files (13 Python, 4 Java; 103 case declarations, all ledgered) and the cases
the phase added to existing files (Java, Python, one TypeScript case), which were classed by
reading the diff and are not in the ledger.

## FAIL findings

Paths are under `services/refinement-processor/src/refinement_processor/` unless said otherwise.

### F1. One report past the moment can drop every Vehicle after it, and no case sees it

- Where: `domain/past_moment.py:139` (and `:150`, `:153`); missed by
  `domain/tests/unit/test_past_moment.py`.
- Why: changing the `continue` after `time_ms > at_ms` to `break` passes all cases, because every
  case puts the later report last. `break` in the NaN branch, `or` for `and` in the `isfinite`
  check, removing that branch, and dropping `longitude is None` also pass. Rules 3 and 4.
  Found by mutmut (mutants 7, 39, 42 of `x_build_past_moment`), confirmed by hand.
- Fix: a case with Vehicle A reporting after the moment followed by Vehicle B inside the trail,
  expecting B listed; a parametrised case for a NaN latitude, an infinite longitude and a missing
  longitude, each followed by a good report, expecting only the good point.

### F2. The moment route's bounds on `at` are untested

- Where: `adapters/inbound/history_api.py:94`; `adapters/inbound/tests/unit/test_history_api.py:126`.
- Why: only `-1` and `x` are refused. `le=MAX_AT_MS * 10` and `ge=1` both leave the file green
  (tried by hand). `MAX_AT_MS` exists so that a huge value does not fail inside Python or DuckDB.
  Rule 3.
- Fix: add `"253370764800001"` to the 422 parameters, and cases for `at=0` and `at=MAX_AT_MS`
  answering something other than 422.

### F3. The past-moment use case has no test below the built image

- Where: `application/read_history_moment_service.py:31-41`.
- Why: mutmut reports all 36 mutants of `read_history_moment` as "no tests". It is the arithmetic
  for the rows read: trail plus warm-up, look-ahead, halt look-back, ended-from and the capped
  look-ahead in milliseconds. By reading the integration cases, the warm-up, the halt look-back and
  the event-ahead cap are not told apart by any of them (their reports all sit well inside). A
  wrong window gives a plausible, wrong picture. Rules 3 and 4.
- Fix: `application/tests/unit/test_read_history_moment_service.py` with stand-ins for the two
  fetch ports that keep what they were asked, asserting literal `ingest_from`/`ingest_to` and
  `HaltRead` values. Such a stand-in may need an `EP-01` override line, as the other port
  recorders have.

### F4. The position query's window and order have no unit case

- Where: `adapters/outbound/iceberg/history_rows.py:143` and its `position_rows.sql`;
  `adapters/outbound/iceberg/tests/unit/test_history_rows.py`.
- Why: all 34 mutants of `fetch_position_rows` are "no tests". The sibling halt query has a case
  for each bound and for `appended_time`, `kafka_offset` order; this one has none, and
  `clean_rows` depends on that order. Rules 3 and 4.
- Fix: in the same file, add the position columns to `history_tables.sql` and cases for
  `ingest_time` at and 1 ms past each end, and for two rows whose offset order differs from their
  append order.

### F5. Two smaller bounds

- `domain/recording_gaps.py:79`: `>` changed to `>=` survives mutmut. No case has a gap that ends
  exactly at the history's start. Fix: add it to
  `domain/tests/unit/test_recording_gaps.py`, expecting `gaps == ()`.
- `services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsController.java:74`:
  no case asks for exactly `1970-01-01T00:00:00Z`; only one second before it is refused
  (`HistoryMomentsControllerTest.java:222`). Judged by reading. Fix: one case expecting the reader
  to be asked `at=0`.

`connect_lake`, `history_reader.main`, `scan_lake`, `read_current_gaps`, `__main__` and
`clean_live_positions` are also "no tests" for mutmut. They are wiring or were already covered only
by integration cases, so they are not listed as findings.

## Warnings (not FAIL)

- `domain/tests/unit/test_cleaning_pass.py:98`: `request.config.getoption("randomly_seed")` raises
  `ValueError` when pytest runs with `-p no:randomly`, which is how mutmut runs it, so the file
  blocks a mutation run. Fix: pass `default=` (any literal).
- X-06: the two groups under "Parsimony" below.
- X-03: `tests/integration/test_history_boundary_integration.py:111` is named "has no gap inside
  the published reports" and asserts that there is exactly one gap between two of them. Fix the name.
- X-07: `HistoryGapsControllerTest.java:167` and `HistoryMomentsControllerTest.java:246` hold the
  same request helper. Neither request has a timeout: under one PIT mutant the moments test blocked
  in `HttpClient.send`, so a server that never answers would hang the suite.
- X-02, by the letter: `test_history_boundary_integration.py:105` compares an answer with an earlier
  answer of the system. Literal assertions precede it, so it is a stability check, not the oracle.
- X-02, accepted by design: `BacklogSettingsTest.java:63` and `:72` read the expected value from
  `project.toml`, to hold two configuration sources equal.

## Rigor

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | PARTIAL | `test_read_history_gaps_service.py:86` reads the held buckets. Read literally, the `CONVENTIONS.md` line would bar every unit test of a domain or application class, which X-08 expects, so those are not failed. |
| 2. 3:1 negative-to-positive ratio | PARTIAL | The constraint counts against the clean stage's outcomes, and this phase adds history reads. Every new file has refusal or bound cases; no ratio was counted. |
| 3. Boundary value analysis | FAIL | F1, F2, F3, F4, F5. |
| 4. Mental mutation testing | FAIL | Python: F1, F3, F4. Java: no real survivor in the changed methods PIT reached. TypeScript: NOT APPLICABLE, the phase changed only path constants and types, no function. |
| 5. Assertion depth | PASS | No bare no-exception or truthy assertion found. |
| 6. Test independence and determinism | PASS | Python unit suite 229 passed twice in random order; Java suite passed once (random method order); the three TypeScript files 85 passed, shuffled. Integration cases not run. |
| 7. Oracle provenance | PASS | Expected values are literals; see the two X-02 notes above. `test_cleaning_pass.py` uses `decide` as a deliberate second implementation. |

## Parsimony

Case pattern: `^\s*(def test_\w+|void [a-z][A-Za-z0-9]*_\w+)\(`. `parsimony.py` exited 0.

| File | B | S | M | D | Total |
| --- | --- | --- | --- | --- | --- |
| `test_history_api.py` | 10 | 2 | 0 | 0 | 12 |
| `test_history_rows.py` | 19 | 0 | 0 | 0 | 19 |
| `test_offsets_behind.py` | 4 | 0 | 0 | 0 | 4 |
| `test_read_history_gaps_service.py` | 3 | 1 | 0 | 0 | 4 |
| `test_cleaning_pass.py` | 5 | 0 | 0 | 0 | 5 |
| `test_past_moment.py` | 12 | 0 | 0 | 0 | 12 |
| `test_recording_gaps.py` | 8 | 0 | 0 | 0 | 8 |
| `test_architecture.py` | 0 | 2 | 0 | 0 | 2 |
| `test_history_reader.py` | 2 | 0 | 0 | 0 | 2 |
| `test_history_boundary_integration.py` | 3 | 0 | 0 | 0 | 3 |
| `test_history_reader_integration.py` | 3 | 0 | 0 | 0 | 3 |
| `test_history_reader_token_integration.py` | 1 | 0 | 0 | 0 | 1 |
| `test_history_store_identity_integration.py` | 5 | 0 | 0 | 0 | 5 |
| `HelsinkiTimeMapperTest.java` | 1 | 0 | 0 | 0 | 1 |
| `HistoryGapsControllerTest.java` | 5 | 1 | 0 | 0 | 6 |
| `HistoryMomentsControllerTest.java` | 9 | 2 | 0 | 0 | 11 |
| `BacklogSettingsTest.java` | 4 | 1 | 0 | 0 | 5 |
| **Total** | **94** | **9** | **0** | **0** | **103** (9% S/M/D) |

Offenders (no M, no D, so no worksheets):

| File:line | Class | Reason | Breaks on |
| --- | --- | --- | --- |
| `HistoryGapsControllerTest.java:159` | S | schema-closedness pin | the schema allows extra keys (keep) |
| `HistoryMomentsControllerTest.java:106` | S | schema pin over a stubbed body | the moment schema changes (keep) |
| `HistoryMomentsControllerTest.java:238` | S | a second pin of the same moment schema | the schema allows extra keys (the one removable case) |
| `BacklogSettingsTest.java:54` | S | pins a literal default | the default is retuned |
| `test_history_api.py:132` | S | the one shape pin of the moment document | a key added or renamed (keep) |
| `test_history_api.py:224` | S | the one shape pin of the history document | a key added or renamed (keep) |
| `test_read_history_gaps_service.py:70` | S | the only check of eviction, through held buckets | `buckets()` is renamed (keep) |
| `test_architecture.py:28` | S | structural route rule X-09 | a route outside `/api/v1` by design (keep) |
| `test_architecture.py:32` | S | structural route rule X-09 | a naming change (keep) |

Evidence: the 103 classes are judged by reading; no class rests on a mutation tool.

Cases added to existing files (not ledgered): the buffer, broadcaster, controller, intake,
settings, progress-log, cleaning-integration and `vehicle-backlog.test.ts` cases are B; the four
new `ArchitectureTest` rules are S (structural rules, one pin each). No M or D seen.

Simulation suite: not applicable. `HistoryReaderStub` stands for the history reader, and
`test_history_boundary_integration.py` runs the real pair; `test_history_rows.py` runs the real
SQL in DuckDB.

Parametrisable groups (X-06 asks for these):

- `test_recording_gaps.py:26` and `:34`: the two stretches and the expected gaps vary;
  `pytest.mark.parametrize`, one declaration fewer.
- `test_recording_gaps.py:44` and `:51`: the bucket and the expected start vary; one fewer.

one behaviour test per case, shape pinned once per document

## Cost

| Rule | Verdict | Detail |
| --- | --- | --- |
| C1 start-up per call | FAIL | `test_history_store_identity_integration.py:72`, `Store.s3` starts one `curl` process per call and a case calls it more than once. By the letter only; `curl` is cheap. Accepting it is reasonable. |
| C2 setup wider than use | PASS | |
| C3 waiting on the clock | PASS | the fixed waits are polls on a condition, or the behaviour under test |
| C4 wrong layer | PASS | the ten queries at `HistoryMomentsControllerTest.java:231` share one started context |
| C5 reuse hides staleness | PASS | |

## How it was run

All in the disposable copy.

- Baseline: `uv run pytest` for refinement-processor (229 passed, 53 integration deselected),
  hfp-feed-ingest (313 passed) and shared observability (4 passed);
  `gradlew :console-server:test :event-log-client:test` (build successful);
  `vitest run --sequence.shuffle` on the three TypeScript test files (85 passed).
- Python mutation: mutmut 3.10.0, `mutmut run --max-children 3` with one `module.function__mutmut_*`
  filter per function with changed lines, tests limited to the unit files under review. The copy
  added `[tool.mutmut]` and the seed default at `test_cleaning_pass.py:98`. 773 killed, 82
  survived, 2 timed out, 513 with no test. The survivors other than F1 and F5 are log fields, help
  strings, or equivalent (header and parameter case, unused initial values, defaults FastAPI infers).
  One lead: dropping `openapi_url=None` in `create_history_api` would publish the schema route, and
  no case asks for it.
- Java mutation: PIT 1.30.1 through `info.solidsoft.pitest` 1.19.0 (`junit5PluginVersion` 1.2.3,
  `addJUnitPlatformLauncher = false`, `-Dproperty.seed=12345`), changed classes only, unchanged
  methods excluded by name, integration tests excluded. Two full-width runs died with the Gradle
  daemon, so it ran in batches with a separate daemon registry:
  - application and settings records: 152 mutants, 139 killed, 3 survived, 10 not covered by that
    batch's tests. The survivors are one equivalent (`StreamBacklogBuffer.momentAt`, empty return)
    and two in `SweepWindow.see`, an unchanged method that shares a name with a changed one.
  - adapters and wiring: 73 mutants, many timed out at PIT's default limit, so the web, history
    reader, broadcaster, service and intake-config classes were rerun with a 90 s limit: 50 of 50
    killed.
  - Left over: `VehicleReportHandler.replayStarted` and `replayFinished` are reached only by
    `ReportIntakeIT`, which PIT did not run; both `newestEventTime` methods were not covered in
    the first batch and are read as held by `HistoryGapsControllerTest.java:104` (judged);
    `StreamSubscriber.toFrame` with a null return only timed out.
  - `see` also names the unchanged `SweepWindow.see`, so PIT mutated it too.

## Not covered

- The Python integration cases were not run: they need the `:dev` images, and building them would
  have replaced the tags other work on this machine was using. Their classes and the rules on them
  are by reading.
- Not mutated: the changed methods of `shared/libs/event-log/java` (no test file of that library
  changed); hfp-feed-ingest and the shared health server (no case added); the Python functions that
  only integration cases reach (`run_archive`, `run_live`, `run_upkeep`, `upkeep.main`, the clean
  event log writers, `create_session`).
- Refactor-only edits to existing test files were not reviewed case by case.
- `--cases` was not given, so there is no required-cases table.

## Follow-up review, 2026-12-26

Depth: full. Mode: Tagged (`docs/stack/CONVENTIONS.md`, section "Test rigor").
Calibration read: `parsimony-rulebook.md` "Calibration examples".

Reviewed at `9f1e9b09` in a disposable copy: `test_read_history_moment_service.py`,
`TcpForwarderTest.java` and the cases that close F1, F2, F4 and F5 (18 declarations). Other test
changes made after `5a8de252` are not in this follow-up.

### Verdict per file

| File | Cases | Verdict |
| --- | --- | --- |
| `test_read_history_moment_service.py` | 3 | no FAIL |
| `TcpForwarderTest.java` | 1 | FAIL on rule 5, fixed |
| `test_past_moment.py` (F1) | 2 | no FAIL |
| `test_history_api.py` (F2) | 3 | no FAIL |
| `test_history_rows.py` (F4) | 7 | no FAIL |
| `test_recording_gaps.py` (F5) | 1 | no FAIL |
| `HistoryMomentsControllerTest.java` (F5) | 1 | no FAIL |

### Rigor, follow-up

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box behavioral verification | PARTIAL | the service test asserts what the two outbound ports were asked, under an `EP-01` override that still awaits the user's confirmation |
| 2. 3:1 negative-to-positive ratio | PARTIAL | not counted: the constraint names the clean stage's outcomes, not history reads |
| 3. Boundary value analysis | PASS | each bound of F1, F2, F4 and F5 is held at the bound or one past it |
| 4. Mental mutation testing | PASS | see below |
| 5. Assertion depth | FAIL, fixed | `TcpForwarderTest` asserted only that nothing was thrown; it now sends a byte through the reopened forwarder and asserts the byte |
| 6. Test independence and determinism | PASS | the five Python files twice in random order (87 passed); Java passed |
| 7. Oracle provenance | PASS | literals |

Mutation, functions of the phase that these cases exercise:

- mutmut 3.10.0 on `read_history_moment`, `build_past_moment`, `calculate_history_gaps`,
  `answer_history_moment`, `create_history_api` and `fetch_position_rows`: 274 mutants, 246 killed,
  28 survived. `read_history_moment` 36 of 36 and `calculate_history_gaps` 36 of 36 killed. The
  survivors are log fields, DuckDB's case-insensitive parameter names, FastAPI defaults and other
  equivalents. One lead, unchanged from the first review: dropping `openapi_url=None` publishes the
  schema route and no case asks for it.
- 15 hand mutants of `position_rows.sql`, the route's bounds on `at` and the skips of
  `build_past_moment`: all killed.
- PIT 1.30.1 on `HistoryMomentsController`: 14 of 14 killed. By hand, refusing exactly 1970 fails
  the F5 case.
- PIT on `TcpForwarder`, with the fixed test: 16 mutants, 8 killed, 3 timed out, 3 survived, 2 not
  covered. The survivors (two `List.clear` calls, `setReuseAddress`) change nothing a caller sees.
  With the joins removed from `close`, the fixed test fails with `BindException`.

### Parsimony and cost, follow-up

`parsimony.py` exited 0: 18 B, no S, M or D, judged by reading. Simulation suite: not applicable.
Parametrisable groups: none. Cost rules on the two named files: C1 to C5 no FAIL. Warning:
`test_the_route_refuses_a_moment_that_is_no_millisecond_count` now also refuses a millisecond count
past the upper bound, so its name is narrower than the case.

### The open C1 and WR-05

- C1, fixed: `test_history_store_identity_integration.py` signs its S3 requests in-process and
  starts no `curl`. The signer is written in the test, since no locked dependency signs a raw
  request and adding `botocore` is a new artifact that needs approval. The file passes (9 cases);
  with `Write:history` given to the reader in `s3.json`, its three object-write cases fail.
  `Store.catalog` still logs in once per request; it starts no process and is not counted.
- 06-LAST-REVIEW WR-05, fixed: `append_filler` is `write_filler`. The upkeep integration file
  passes (3 cases).
