# Rushmore review: phase 01 diff `0c7660b..HEAD`

Date: 2026-12-02. Mode: `rushmore review`. Rules: the preset `EP-01` to `EP-13` and the project's `X-01` to `X-04` with its Overrides. Severity is the project file's where a rule carries one (`X-02` ERROR, the others WARNING); the preset's rules carry none, so the reviewers ranked them.

## Coverage

Two reviewers (sonnet), split by path, each reading changed files against all 17 rules. Nothing was run: no gate, test or build, so every "mechanical check not seen" stands.

| Partition | Changed paths | Opened | Not judged |
| --- | --- | --- | --- |
| `services/console-client`, `tests/browser` | 75 (about 25 deleted, 2 generated) | 36 in full or in part | 39: eight test files (`frame-stats`, `building-feature`, `format-metrics`, `trail-colour`, `remove-style-layers`, `debug-flag`, `equirectangular`, `vehicle-backlog` from line 80), configs, deleted files. EP-01, X-02, X-03, EP-13 unjudged for those test files |
| `services/console-server`, `services/hfp-feed-ingest`, `scripts`, `deploy`, `contracts` | 61 | diff hunks of all 61, no file read whole | EP-03 for `gate.fish` (promtool presence), X-04 for Python and TypeScript |

I read the code behind five findings myself (the `catch` in `fetch-basemap-style.ts:20`, the loose constants in `StageAgeObserver.java:43-51`, `lag` in `analyse_report_capture.py`, the differential test at `vehicle-store.test.ts:690-698`, the `_Avoid_` lines of `CONTEXT.md`); the rest are the reviewers' readings, not re-verified.

0 BLOCKER. 2 ERROR (both X-02). The rest are WARNING.

## ERROR

| Rule | Where | Finding |
| --- | --- | --- |
| X-02 | `vehicle-store.test.ts:690-698` | The batch case expects `batched` to equal `oneByOne`, a value the system produced; only `toHaveLength(2)` is a literal. A mapping bug both paths share passes |
| X-02 | `vehicle-store.test.ts:363-373`, `:509-530` | Cases use the default store, whose limits come from `PROJECT_SETTINGS`; the 180 s, gap and 60 m/s expectations move with `project.toml`. `trail-playhead.test.ts` passes its own settings for this reason |

### ERROR dispositions (2026-12-02)

- `:690-698` fixed: the batch case now expects literal snapshot, trails and newest time; with `Math.max` turned into `Math.min` in `applyReports` it fails, and it passed before. My first literal guess was wrong (a vehicle whose time does not parse is still shown, per the case at `:721`); the system was right.
- `:363-373` fixed for the 180 s case (explicit `trailSeconds: 180, maxPoints: 300`). `:509-530` accepted: the gap (10 s), speed (60 m/s) and repeat limits are read from `PROJECT_SETTINGS` inside `vehicle-state.ts` and cannot be passed in, so those cases pin the configured values on purpose; a change to `project.toml` should fail them. Making the limits injectable is a production change, not made here.
- The private-helper WARNING is closed: 14 helpers renamed verb first, and the router now says the rule binds private functions.

## WARNING, listed for the SUMMARY of the plan that caused each

| Rule | Where | Finding |
| --- | --- | --- |
| EP-13, X-04 | `StageAgeObserver.java:43-51` | Four stage tags and five meter names are loose String constants; an `enum Stage` keeps the wire strings |
| X-04, EP-13 | `VehicleStreamBroadcaster.java:49-50`, `use-vehicle-stream.ts:11-12` | The two SSE event names are one closed set held as separate constants |
| X-04 | `vehicle-backlog.ts:6-7`, `use-vehicle-stream.ts:37` | `"reports"` and `"rejected"` written and compared by literal |
| X-01 | `scripts/feed/analyse_report_capture.py`, `measure_broker_lag.py`, `measure_ingest_threads.py` | `lag` names a Stage age; `CONTEXT.md` reserves `lag` for consumer lag |
| X-01 | `use-vehicle-stream.ts:27`, `vehicle-store.ts:35`, `frame-stats.ts:22,86` | `arrival` names the browser's receipt time; `CONTEXT.md` reserves Arrival for the stop report. The glossary has no term for it (judgment) |
| X-01 low | `frame-stats.ts:20`, `vehicle-map.tsx:189` | `timestamp` is on Event time's `_Avoid_` line; here it is the animation-frame clock |
| EP-10 | `use-vehicle-stream.ts:10,13`; `cluster-smoke.spec.ts:8-9` and `debug-readout.spec.ts:8-9`; `perf/frame-baseline.mjs`, `perf/trace-zoom.mjs`; `measure_*.py` (port 18473, topic filter, host) | Shared tunables restated beside their users |
| EP-13 | `cluster-smoke.spec.ts:74-78,138-145`; `frame-stats.ts:1-3`; `trail-control.tsx:4-5` | Related constants tied only by a prefix |
| EP-12 | `vehicle-map.tsx` (337 lines), `perf/frame-baseline.mjs` (about eight env-flag modes), `VehiclePositionConsumer`, `VehicleStreamBroadcaster` | Responsibility needs "and" |
| EP-01 | `use-vehicle-stream.test.ts:10` (`FakeEventSource`), `VehiclePositionConsumerTest.java:84` (`FailingObserver`), `test_record.py` (`CapturingProducer(StubProducer)`) | Hand-written stand-ins; the first is forced by jsdom having no EventSource |
| EP-04 | `PlatformSettings.java:48`, `contracts/event-log.json:31`, `deploy/overlays/local/kustomization.yaml:14` | Dated claims without a re-checking test |
| EP-03 | `scripts/feed/measure_ingest_threads.py:112-114` | Exits 0 when no ingest process is found |
| X-03 | `test_record.py:249-253`, `cluster-smoke.spec.ts:439` | Two acts in one case; an assertion between acts |
| EP-08 low | `vehicle-map.tsx:322`, `eslint.config.mjs:104` | Disable reason not on the excused line |
| Constitution, review-only | `fetch-basemap-style.ts:20` | `catch { return null; }` swallows every error class; `fetch-client-config.ts:40-44` names `TypeError` and `SyntaxError` and rethrows the rest. The reviewer cited a "no catch without a named class" rule; I did not locate it |
| Constitution TypeScript row | private helpers `byKey`, `joinsPrevious`, `withPoint`, `reportOf`, `timedPoints`, `byTimeThenKey`, `ascending`, `figure`, `radians`, `colourOfTrail`, `heightOfBuilding`, `hiddenFlagOfBuilding`, `groundPolygon`, `frameLayers` | Not verb first. The 2026-12-02 rename covered exported functions only; whether the row binds private helpers is undecided |

## Where the warnings were recorded (2026-12-03)

By `git blame` of the cited lines at `34867f8`, warnings were copied into the SUMMARYs of plans 01-10, 01-11, 01-16, 01.1-03, 01.1-04, 01.1-05 and 01.1-06. The rest came from commits that carry no plan number (or have no single cited line, as with `analyse_report_capture.py` and the helper names), so no SUMMARY holds them and this report remains their record. The user accepted the partial coverage above on 2026-12-03.

## Clean

EP-02 (each fix seen has a test; none run against the unfixed code), EP-05, EP-07, EP-09, EP-11, X-02 apart from the two above. EP-06 is a process rule a diff cannot show.
