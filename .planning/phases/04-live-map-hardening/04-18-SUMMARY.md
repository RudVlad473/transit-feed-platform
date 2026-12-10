---
phase: 04-live-map-hardening
plan: 18
subsystem: testing
tags: [phase-close, review-tests, rushmore, review-comments, mutmut, stryker, pitest, playwright, constitution]

requires:
  - phase: 04-live-map-hardening (plans 07, 10, 17, 22, 35, 38)
    provides: "the phase's code, its browser suite in four projects and the gate modes"
provides:
  - "one full run of every suite on the phase's tree, and a second full gate and browser gate after the review fixes"
  - "the three phase-close reviews, with one finding left for the user"
  - "Constitution and ADR-tech-0010 updated to the tree"
affects: [04-21, phase-04-verification]

actuals:
  tokens: 19761
  tasks: 3
  commits: 4
plan_head_before: 020454f8b80148b85eeaf8d77bd9c9f75a3c37c9
plan_head_after: da87b181ba5fdb2ae2e6988a55ac6bad5c237076

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - docs/engineering-practices/CONSTITUTION.md
    - docs/adr/tech/0010-console-frontend-and-map-stack.md
    - tests/browser/playwright.config.ts

key-decisions:
  - "No acceptance is recorded for the one open review finding (rule 1 / EP-16 on the trips-layer case); it is the user's"
  - "The preset gives EP rules no severity; every EP ranking in this review is the reviewer's own"

requirements-completed: [ING-02, ING-04, SERVE-06, SERVE-07, SERVE-08, SERVE-11, SERVE-12, VER-09, VER-10]

coverage:
  - id: D1
    description: "Every suite passes on the final tree"
    verification:
      - kind: integration
        ref: "mise run gate:full at da87b18, exit 0, 492 s"
        status: pass
      - kind: e2e
        ref: "mise run gate:browser at da87b18, 6 of 6"
        status: pass
      - kind: e2e
        ref: "the four Playwright projects at 020454f, 24 of 24; not rerun after the comment fixes"
        status: pass
    human_judgment: false
  - id: D2
    description: "The three reviews ran and every FAIL, ERROR and non-keep verdict is fixed or accepted"
    verification:
      - kind: other
        ref: "review-comments verify: 0 unapplied; review-tests rule 1 FAIL and rushmore EP-16 ERROR still open"
        status: fail
    human_judgment: true
    rationale: "One finding needs the user's acceptance or choice (see 'Decision for the user')"
  - id: D3
    description: "Constitution and ADR-tech-0010 describe the tree"
    verification:
      - kind: other
        ref: "the plan's three grep acceptance criteria and gate:fast"
        status: pass
    human_judgment: false

duration: 93min
completed: 2026-12-10
status: complete
---

# Phase 4 Plan 18: Phase close Summary

**Every suite passes on the final tree and all three reviews ran; one review finding (a browser case that asserts a shader name and layer ids) is neither fixed nor accepted and waits for the user.**

## Decision for the user

**Answered 2026-12-10: the user chose 1, accept** (recorded as an `EP-16` override in the project's `ENGINEERING_PREFERENCES.md`). With that, Task 2's acceptance criterion is met. The question as it was put:

`tests/browser/specs/page-load/cluster-smoke.spec.ts:67-82`, "the trips layer is compiled in the page", asserts that a compiled shader contains `trips.currentTime` and that the layer ids are `["ground", "trails", "halts", "buildings"]`. No visitor sees either. `/review-tests` rule 1 (black-box) is FAIL on it, and `/rushmore review` reports it as EP-16 (end-to-end tests stay outside the system), ranked ERROR. The case is older than this phase; the phase added `"halts"` to its list and moved it into this file.

1. **Accept it** (recommended): nothing changes. It is the one check that the shipped bundle compiles the trails shader and draws the layers in order. It breaks if a layer id is renamed or deck.gl renames the uniform block.
2. **Delete the case**: the rule is met. A trails shader that fails without logging an error would then pass the suite; `trail-errors.spec.ts` still catches one that logs.
3. **Replace it with a screenshot comparison**: asserts what is seen, but the suite renders in software, and plan 16 measured 16 s for two frames and 39 s for a one-pixel screenshot.

The related reads in `drivers/map-trails.ts` and `drivers/map-view.ts` (trails, halt rings, pitch and zoom through React's fiber tree) were **not** counted as findings: they read what is drawn, and a WebGL canvas offers no other way to read it. Say so if you read EP-16 more strictly.

## Performance

- **Duration:** about 93 min across two executors, including a machine crash and reboot (18:04 to 18:16 local)
- **Completed:** 2026-12-10
- **Tasks:** 3 (one acceptance criterion of Task 2 open)
- **Task commits:** 4

## Task Commits

1. **Task 1** - `9a8815d` docs: two statements that the browser suite exceeds the 15-minute limit were no longer true
2. **Task 2** - `6b3a08d` test: cases for what the mutation runs found untested; `424f674` docs: the comment review's fixes
3. **Task 3** - `da87b18` docs: Constitution and ADR-tech-0010

## Task 1: everything once

On the tree at `020454f`, before any review fix. Logs were read from the first executor's temporary directory and are complete (each ends in its result line).

| Command | Exit | Cases |
| --- | --- | --- |
| `gate.fish --full` | 0 (477 s) | ingest 314 + 16 integration, processor 81 + 10 integration, feed 29, console client 262, Gradle check successful |
| `cluster.fish deploy` | 0 (55 s) | - |
| `--project=page-load` | passed | 9 of 9 |
| `--project=scenario-map` | passed | 11 of 11 |
| `--project=property` | passed | 2 of 2 |
| `--project=building-tiles` | passed | 2 of 2 |
| `gate.fish --browser` | passed | 6 of 6 |

No failure, so the building-tile case that was a known failure before this phase passed.

After the review fixes, on `da87b18`:

| Command | Exit | Cases |
| --- | --- | --- |
| `mise run gate:full` | 0 (492 s) | ingest 316 + 16 integration, processor 81 + 10 integration, feed 29, console client 267, console server 152 (0 skipped) |
| `mise run gate:browser` (deploys the tree) | 0 | 6 of 6 |

The other 18 browser cases were not rerun after the fixes; the fixes under `tests/browser` changed comments only.

## Task 2: the reviews

All three were run by the executor itself, not by separate reviewer agents.

**Range:** base `d942a45`, head `020454f`; the 141 commits whose message carries `(04-NN)`:

```text
cf115e1 a3a9766 c36cb63 248bb29 2124b60 4ab9d73 eb76c5e d96d30c a5310c9 aa9a260 24290c8 ca63124
3af4be1 0c13312 5d7af83 d32a254 a7f6947 5c97b3d 4766fa8 2ff7674 5c05904 dbb1797 2a7273b bf8d8e8
cdb647a 8af6200 3e781de 7a4d270 b6a6c0d 254e608 1e0708b d398143 fe1406e 98ddeec c201981 6374971
70fdcc3 0eef1e4 e9b883c 11066ea 06e8997 11d9092 bf6d82a 4f7f88c cf1395f 3ad80b6 1d2acbd e770320
4a6ec11 2ded53d 2e3062a 4595474 4cdd1d1 a11d7b4 388ef80 64b65c5 621de96 1c3784f 5069e31 936e15d
6ea7fe6 67ab6dc 47c3f17 1eb82b2 f693cb2 4e27f0a add0544 ed99293 ed04c36 15273ec 79424e4 0e1a1eb
decee68 268a0de e058fa0 5c61d9f 5e46c74 70a292e 000df0a fea150a dc5ceff a3e8fa4 59134a1 6891b2f
ddd6a42 384b8de e73cd6a 7db8a62 99e30fb 8bdf77e b311fcf f9ce64a 1c702eb 8cda1b5 e9a1628 b4b99c3
c679b11 aef2cba 6fbe0bd 5f91c7e 6bced2c 24947af 071cdc7 e2b2423 01465d6 5952ac2 943db42 e1c6817
092ebf9 bda904f 32af407 ba75edf e6de2a9 fd57d16 d13afdc 7e1895c 714f74a 0a844e0 468d0a7 31def0e
c834863 40bcd8f 3949a7b 7e42cc0 421d94a 1acb1f8 8198b57 595dddb 630ec1b 3cc3cbf 52750a0 c050191
5bd9ed4 4badbb0 a260f97 fb147c1 74ba39e c8591ef a0d7a67 bc1556e 020454f
```

**Not reviewed by any of the three:** the phase's code commits scoped `(04)` with no plan number, which the plan's pattern does not match: `4652210`, `c3c9295`, `75331c6`, `a6330da`, `3a9d98c`, `4d70698`. They change the ingest (dead-letter headers, ignored modes, delay bound, health server placement), the console server's sweep window and its architecture test.

### /review-comments

447 comment units written by the phase: 364 keep, 55 rewrite, 28 delete. All 83 are applied (`verify`: 0 unapplied). The 57 new or rewritten units were then re-read; four needed one more fix (two citations of `EP-14`, a superseded script name, an overlong line) and the rest are keep. That second pass was not recorded in the ledger. `verify` also lists 41 units written by commits outside the phase, which were not graded.

### /review-tests (Full depth)

Mode Tagged (`docs/stack/CONVENTIONS.md` carries `TEST-RIGOR:` tags); verdicts were judged against the skill's seven rules, not against each tagged constraint's own wording.

**Files (27):**

- Console client: `entities/vehicle/model/halt-state.test.ts`; in `pages/live-vehicles/`: `api/fetch-server-time.test.ts`, `lib/clock-offset.test.ts`, `lib/latency-window.test.ts`, `lib/staleness.test.ts`, `lib/supports-webgl2.test.ts`, `model/server-clock-store.test.ts`, `model/use-staleness.test.ts`
- Console server: `StopEventMapperTest`, `ServerTimeControllerTest`, `HaltedVehiclesBufferTest`, `HandleStopEventServiceTest`
- Ingest: `adapters/inbound/tests/test_health_server.py`, `adapters/outbound/tests/test_ingest_metrics.py`, `application/tests/test_dead_letter.py`
- Browser, all 12 specs under `tests/browser/specs/`: `building-tiles/building-tiles`, `page-load/{accessibility,cluster-smoke,debug-readout}`, `property/feed-properties`, `scenario-map/{accessibility-banner-down,boundary-frames,feed-burst,feed-latency,feed-quiet,feed-stop,trail-errors}`

`scripts/checks/tests/test_check_browser_report.py` was added by the phase and deleted by plan 25.

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box | FAIL | `cluster-smoke.spec.ts:67-82`; open, see the decision above |
| 2. 3:1 negative to positive | PARTIAL | The halt state's invalid transitions are attempted; the ratio is well short of 3:1 and was not counted against a state map |
| 3. Boundaries | PASS | Staleness 10 s and 10 s + 1 ms, latency window 59 s and 60 s, clock samples 300 000 and 300 001 ms, dead letter 8192 and 8193 bytes, halt silence 180 and 181 s |
| 4. Mutation | PARTIAL | `serve_health` is reached by no mutated unit test, only by the integration test (`/metrics` and readiness over HTTP) |
| 5. Assertion depth | PARTIAL | `feed-latency.spec.ts:32-33` asserts floors only, so a meter reading far too high passes |
| 6. Determinism | PASS | Client files shuffled (seed 12345), ingest files under pytest-randomly with four seeds; Java and browser order not shuffled |
| 7. Oracle provenance | PASS | Expected values are literals or spec figures |

**Mutation runs** (disposable worktree, removed):

- mutmut 3.10.0 on `health_server.py`, `ingest_metrics.py`, `dead_letter.py`: 99 mutants. Before `6b3a08d`: 75 killed, 15 survived, 9 untested. After: 81 killed, 9 survived (all metric help strings), 9 untested (`serve_health`).
- Stryker on the eight new client modules. After `6b3a08d`: 226 killed, 12 survived, 4 uncovered, 3 errors. The survivors were read: equivalent mutants (old-bucket pruning, an early return, effect dependencies, a redundant type check), an exact-20 m float boundary, the default canvas factory (exercised in the browser), and one `||` in `createHaltRings` that differs only when one of two timeline values is null and the other is not, which no spec describes.
- PIT on the four new Java classes: 31 mutants, 30 killed, 1 survived (a condition that only decides whether a warning is logged). Run before `6b3a08d`; its new boundary case was seen failing against a hand mutant.

**Parsimony** (120 case declarations, judged by reading): 114 behaviour, 6 shape, 0 mirror, 0 duplicate. Shape pins: `ServerTimeControllerTest.java:57`, `test_ingest_metrics.py:26` (the one worth keeping), `:38`, `:88`, `test_dead_letter.py:20`, `cluster-smoke.spec.ts:67`. Simulation check: not applicable. Parametrisable groups: the missing-latitude and missing-longitude cases of `StopEventMapperTest`, the two cases of `HandleStopEventServiceTest`, the 300 000 and 300 001 ms cases of `server-clock-store.test.ts`. One behaviour test per case, shape pinned once per document.

### /rushmore review

Preset EP-01 to EP-16 and project X-01 to X-05. **Coverage:** searches over every current line the phase's commits wrote (about 9,200), the 27 test files read in full, and selected sources; not every changed hunk was read. Names were read by hand.

**0 BLOCKER, 1 ERROR (above), 16 WARNING entries.** Each is also in its plan's SUMMARY.

| Rule | Where | Plan |
| --- | --- | --- |
| EP-01 | `test_event_log.py:124,291,302` on the hand-written `StubProducer`, outside the override | 05 |
| EP-01 | `test_health_server.py:16`, hand-written socket | 06 |
| EP-01 | `test_event_log.py:315,339`, `StubProducer` | 08 |
| EP-08 | `HaltedVehiclesBufferTest.java:152`, reason not on the line | 09 |
| X-03 | `HaltedVehiclesBufferTest.java:97`, second act | 09 |
| EP-10 | `halt-state.ts:28`, shared `OPEN_END_SECONDS` | 12 |
| EP-01 | `fetch-server-time.test.ts`, stubbed `fetch` and `Date.now` | 14 |
| EP-10 | `TICK_MS` defined twice | 14 |
| EP-10 | `ATTRIBUTION` defined in two specs | 16 |
| EP-15 | `boundary-frames.spec.ts:29`, 240 s limit with no measurement (the case takes about 11 s) | 17 |
| EP-10 | `STOP_ID` defined in two specs | 17 |
| EP-10 | `StopEventMapper.java:22` copies `project.toml` `max_event_ahead_seconds`; nothing holds them equal | 19 |
| EP-08 | `VehiclePositionConsumer.java:321`, reason not on the line | 19 |
| X-04 | `StopEventMapper.java:30,33,36`, string literals beside an enum | 19 |
| X-03 | `StopEventMapperTest.java`, act inside the assertion | 19 |
| EP-01 | `test_mqtt_feed.py:29`, `monkeypatch` on the paho client | 20 |

The one worth a look is the copied 5 s cap: changing `project.toml` would move the processor and leave console-server behind.

No finding for the stated architecture: placement was read from the phase's file list, and the dependency checks (import-linter, ArchUnit in the Gradle check, steiger) passed in this plan's gate runs.

## Task 3: Constitution and ADR-tech-0010

Earlier plans had already recorded the `--browser` gate mode, the `vehicle-halt-event` and `server-time` contracts, the ingest's metrics Service and `check_browser_report.fish`. `rushmore update` added two things:

- Section 1: Prometheus also keeps `ignored_mode_total` from the ingest (it had drifted from `prometheus.yml`).
- Section 2: which tier `gate:browser` runs.

ADR-tech-0010's accessibility status now gives the axe result (banner up and down, 2026-12-10) and the open WCAG 2.2.2 gap. Two departures from the plan's wording, because the facts differ: the keyboard pass is recorded as made with driver-sent keys, **not** by a person; and the sentence claiming a text table of the vehicles is gone, since the table was removed on 2026-11-29. No role word or entity kind was added.

## Deviations from Plan

**1. [Rule 1 - Bug] Two statements about the browser suite's duration were false** - the suite's four projects took 9 min 13 s together (`9a8815d`).

**2. [Rule 1 - Bug] The mutation runs found behaviour no test held** - the health handler's path and `Content-Length`, a redelivered arrival moving a halt's end, the eastward distance, the server-time request, the staleness timer stopping, two size boundaries. Each new case was seen failing against a mutant (`6b3a08d`).

**3. [Rule 1 - Bug] ADR-tech-0010 claimed a text table that does not exist** (`da87b18`).

**Total deviations:** 3 auto-fixed. No production code changed in this plan; `src/main` changes are comments.

## Issues Encountered

- The first executor was stopped by accident, then the machine crashed during the comment fixes. One half-made edit was left as a temporary file; it was compared, redone and the file trashed. The whole diff was reviewed before committing and no other damage was found.
- Deploying for the final browser gate showed readiness and startup probe failures for the ingest and the processor while their pods started; the deploy then succeeded and the six cases passed.
- SERVE-09 is left unchecked in `REQUIREMENTS.md`: its own text still reads "OPEN", and WCAG conformance is "partial".

## Open for the user (none blocks the reviews)

1. **WCAG 2.2.2:** the trails move continuously and there is no pause control. Build one, or accept the gap.
2. **Halt state and screen readers:** the halt ring is drawn on the canvas only (plan 16).
3. **Your own keyboard pass and your look at the staleness banner** in your browser (plans 14 and 16).
4. **"Event to screen"** stays an average over every report? (plan 15; the 180 s cleaning rule added since removes the bursts that raised it).
5. **The halt-ring browser cases were never seen failing** against a broken ring (plans 12 and 13). The unit cases of the same logic were checked by mutation here.
6. **console-server drops good records while the Schema Registry refuses connections** (`deferred-items.md`).
7. **Plan 21's push** needs your approval.

Closed since the 2026-12-08 pause: the banner-down axe case passes on the final build, and the 180 s rule ran in today's integration tests and deploy.

## CLAUDE.md change, once Phase 4 closes

Not made here. `CLAUDE.md` says to do this when Phase 4 closes: set `"parallelization": true` in `.planning/config.json`, and delete this paragraph from `CLAUDE.md`:

> `parallelization` is `false` for Phase 4 only (user, 2026-12-07: two plans of a wave share one working tree). When Phase 4 closes, set it back to `true` and delete this paragraph.

## User Setup Required

None.

## Next Phase Readiness

Plan 21 can push once the decision above is answered. The nonprod cluster runs `da87b18`; the tunnel is closed.

## Self-Check: PASSED

The four commits are ancestors of HEAD, the files named exist, and the ten plan SUMMARYs hold the 16 warning entries. This checks presence only; Task 2's open acceptance criterion is stated at the top.
