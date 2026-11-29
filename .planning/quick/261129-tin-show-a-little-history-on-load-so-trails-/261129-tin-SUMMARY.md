---
phase: 261129-tin
plan: 01
subsystem: console-server, console-client, contracts
tags: [sse, backlog, kafka, offsetsForTimes, trails, json-schema]
status: complete
commits: 7
plan_head_before: 295e9c18e890601fd6efc51baeb50fd80ab1f49a
plan_head_after: cbf3d3c2b16659acf477e6e29870e636910973bd
requires: []
provides:
  - "vehicle-backlog SSE event: first event of every connection, with a JSON Schema, a generated TypeScript type, a Java record and a contract test"
  - "console-server reads Kafka from a timestamp at startup and keeps a bounded buffer of recent positions"
  - "console-client applies the backlog as the first batch"
affects: [console-server, console-client, contracts, docs]
actuals:
  tokens: 0
  tasks: 6
  commits: 7
key-files:
  created:
    - contracts/vehicle-backlog-event.schema.json
    - services/console-client/src/shared/api/vehicle-backlog-event.d.ts
    - services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java
    - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleBacklogEvent.java
    - services/console-client/src/entities/vehicle/model/vehicle-backlog.ts
  modified:
    - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java
    - services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java
    - services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java
    - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
decisions:
  - "Backlog thinning default is 3 s, chosen from the frame measured on the live stream (see Measurement)."
  - "Security finding on per-connection snapshot copies: fixed (A) with a server-wide budget of held backlog points, platform.backlog.max-held-points, default 1,000,000."
---

# Phase 261129-tin Plan 01: Show a little history on load so trails are visible at once

A new connection now receives one `vehicle-backlog` frame (the last 180 s of every vehicle, thinned to 3 s spacing, about 0.7 MB) before any live event, built from a buffer that console-server refills from Kafka by timestamp at startup, and the page applies it on arrival. Not verified: how the trails look (no browser was available).

## Commits

| Hash | Subject |
| --- | --- |
| 98264b5 | feat(contracts): add the vehicle-backlog frame schema and its generated type |
| 420210e | feat(console-server): keep a bounded buffer of recent positions per vehicle |
| 716a05a | feat(console-server): replay the last minutes from Kafka and send them as a backlog on connect |
| 949efa4 | feat(console-client): apply the backlog frame as the first batch so trails exist on load |
| 88cb2ce | fix(console-server): bound the memory of connections that are still receiving their backlog |
| 2f83efa | docs: describe the backlog frame and the by-timestamp start |
| cbf3d3c | feat(console-server): default the backlog spacing to 3 s, from the measured frame |

`commits: 7` is measured with `git rev-list --count 295e9c1..HEAD`.

## Measurement (live stream, 2026-11-29 evening, about 615 reports/s)

Unthinned frame (spacing 0 s, the first deploy), captured with `curl -sN --max-time 10` and read with `jq`:

- First `event:` line is `vehicle-backlog` (line 1); the first `vehicle-position` is on line 4, after it. Seconds to first byte: 0.235.
- First `data:` line: 2,847,346 bytes, 418 vehicles, 78,202 points.
- Points per vehicle: min 5, median 181, max 300. Time span per vehicle: min 10.1 s, median 179.8 s, max 180 s. Oldest to newest point over all vehicles: 285.2 s, against the 180 s window: a vehicle that went silent is kept until a sweep, and the window is measured from its own newest point, so the frame can hold points older than 180 s behind the stream's newest.

Thinned, computed offline from that capture with the server's own rule (not measured):

| Spacing | Points | Bytes |
| --- | --- | --- |
| 0 s | 78,202 | 2,847,346 |
| 1 s | 43,104 | 1,582,807 |
| 2 s | 26,255 | 975,397 |
| 3 s | 18,998 | 714,508 |
| 5 s | 12,181 | 468,907 |

Client work on the captured frames, Node timing of the pure code (`parseBacklog` then `applyAll`, then `publish`), not a browser's frame time: 0 s: parse 211 ms, apply 477 ms; 1 s: 110 and 235 ms; 2 s: 45 and 103 ms; 3 s: 52 and 77 ms; 5 s: 25 and 40 ms; `publish` 1 to 4 ms in all cases.

Chosen default: `platform.backlog.min-point-spacing` = 3 s. Reasons: a client at 1 Mbit/s takes about 1.25 MB in the 10 s send timeout, and a client cut off at it would reconnect and be cut off again. Unthinned (2.85 MB) fails that, 1 s (1.58 MB) fails it, 2 s (0.98 MB) passes tonight but not at the 810 reports/s that was assumed for the daytime (about 30% more points, about 1.3 MB), 3 s (0.71 MB, about 0.93 MB at that rate) passes with margin. 3 s is far below `trail.max_gap_seconds` (10 s), so the client does not break trails at it, and it leaves a seam of up to 3 s plus the live latency. The first tick moves the playhead forward by up to the spacing once. The reason is also in the Javadoc of `PlatformSettings.Backlog`.

Shipped (3 s, after the rebuild): 709,086 bytes, 393 vehicles, 18,906 points; points per vehicle min 1, median 52, max 56; first byte 0.187 s. After the second restart: 696,217 bytes, 390 vehicles, 18,561 points; first byte 0.317 s.

History replay at startup: 98,534 records in 4,484 ms (first deploy), 97,231 in 3,997 ms, 91,243 in 3,682 ms. A browser that connects before the `replayed ... of history` line receives a partial backlog; that window lasts about 4 to 4.5 s after the consumer starts, plus the JVM start.

## Live evidence

- (a) `fish scripts/cluster/check_console_assets.fish`, run after the first deploy and again after the last: `match: the cluster serves index-BiYfT_mA.css index-lTPeC-pC.js`, `check_console_assets exit 0`.
- (b) The first event on the stream is `vehicle-backlog` with the byte size, vehicle count and point count above (unthinned and shipped).
- (c) After another `rollout restart deploy/console-server` and the replay line (`replayed 91243 record(s) of history in 3682 ms`), the first connection got 390 vehicles and 18,561 points (696,217 bytes); an end-of-topic start would have given an empty frame.
- Pod `console-server-799dd4f8dc-h2k7z` (the last one): no ERROR and no WARN line in its log, `restartCount=0`, `lastState={}`, ready. The metrics API is not available in the cluster, so no memory reading was taken.
- The by-timestamp seek and the replay boundary have no fake-harness test, as planned: this live run is their evidence (the start line, the `replayed` line, a non-empty backlog after a restart).

## Test flip evidence (one production line flipped, case read red, line restored, read green)

`services/console-server/.../domain/RecentPositionsTest.java` (7 cases, each red under its own flip, only that case red unless noted):

| Case | Line flipped in RecentPositions |
| --- | --- |
| snapshot_twoReportsOfOneVehicle_holdsBothOldestFirstWithTheNewestMode | `trail.mode = report.mode();` to `trail.mode = "bus";` |
| add_eventTimeAfterIngestTime_keepsTheIngestTime | `Math.min(` to `Math.max(` for the report's time |
| add_pointOlderThanTheWindowBehindTheVehiclesNewest_isDropped | `time - windowMillis` to `time - 2 * windowMillis` in the drop loop |
| add_moreReportsThanThePointCap_keepsTheNewestOnes | `size() > maxPointsPerVehicle` to `size() > maxPointsPerVehicle + 1` |
| add_reportsCloserThanTheMinimumSpacing_keepsOnlyThoseSpacedApart | `>= minSpacingMillis` to `>= 0` |
| add_reportAtOrBeforeTheNewestKeptPoint_isNotKept | `time > newest.timeMillis()` to `time >= newest.timeMillis()` |
| add_vehicleSilentForAWholeWindow_isRemoved | sweep `getLast().timeMillis() < oldestKept` to `> oldestKept` (the window case also went red) |

`.../stream/VehicleStreamBacklogTest.java`:

| Case | Line flipped in VehicleStreamBroadcaster |
| --- | --- |
| connect_whileReportsArePublishedContinuously_backlogAndLiveEventsMeetWithoutGapOrRepeat | `synchronized (lock)` in `publish` to `synchronized (new Object())`: red 3 runs in a row (`connection 0, live event 0 of RC1, expected: 1795655315000L but was: 1795655344000L`, a gap of 29 steps); green 3 runs in a row on the real code |
| connect_afterReportsWerePublished_firstEventIsTheBacklogWithTheirPoints, remember_reportOfHistory_appearsInTheBacklogOfTheNextConnection | `new Subscriber(history.snapshot())` to `new Subscriber(List.of())` (the race case also red) |
| connect_nothingWasPublished_firstEventIsAnEmptyBacklog | it stayed green under the flip above, as `{"vehicles":[]}` is what an empty list gives, so its flip is `pendingBacklog = new StreamItem.BacklogItem(snapshot)` to `pendingBacklog = null` (red; the other first-event cases red too) |
| remember_reportOfHistory_isNotSentLiveToAConnectedClientButAFollowingPublishIs | body of `remember` to `publish(report)` (a first attempt had the previous flip still in place and proved nothing; it was discarded and redone, then only this case was red) |
| connect_backlogOfThreePointsAgainstABudgetOfTwo_gets503 | `points > backlogBudgetPoints` to `points > backlogBudgetPoints + 1_000_000` |
| connect_afterAnEarlierConnectionsBacklogWasSent_isAdmittedAgain | `backlogPointsHeld.addAndGet(-held)` to `addAndGet(held * 0)` |

`VehicleStreamBroadcasterTest` and `VehicleStreamControllerTest`: no flips; only their setup changed (the 20,000 distinct vehicle numbers became five fixed ones, and the raw reader skips the backlog's `data:` line by tracking the `event:` line). No assertion was changed; both passed on the first run after the change.

`services/console-client/.../model/vehicle-backlog.test.ts`:

| Case | Line flipped in vehicle-backlog.ts |
| --- | --- |
| orders the reports of two vehicles by time | `a.timeMs - b.timeMs` to `b.timeMs - a.timeMs` |
| turns a point into a report with the key, mode and position | `reportOf(vehicle, timeMs, ...)` to `reportOf(vehicle, latitude, ...)` |
| skips a point that is not three finite numbers | dropped `!isFiniteNumber(latitude)` from the guard |
| rejects valid JSON that has no vehicles list | dropped `!Array.isArray(value.vehicles)` |
| rejects text that is not valid JSON | reason text `not valid JSON` to `is invalid` (the hook's warning case also red) |
| gives an empty list of reports for a frame with no vehicles | added `|| value.vehicles.length === 0` to the rejection |

`.../api/use-vehicle-stream.test.ts`:

| Case | Line flipped in use-vehicle-stream.ts |
| --- | --- |
| shows the trail of a backlog event at once, with no timer advanced | removed `store.getState().publish(Date.now())` of the backlog listener |
| adds a live message later than the backlog to the backlog's trail at the tick | `applyAll(result.reports)` to `applyAll([])` (the no-timer case also red) |
| warns once, naming the reason, when a backlog event is not valid JSON | removed the rejection `console.warn` |
| publishes a live message that follows a backlog event that is not valid JSON | removed the `return` after the rejection warning |
| warns once and applies nothing when a backlog event carries no text data | `typeof data !== "string"` to `typeof data === "number"` |

## Gates (as printed)

Run in this order; one step per call; nothing in this list was skipped except as named below.

- `pnpm --dir services/console-client run lint`: exit 0. `run format:check`: exit 0 (`All matched files use Prettier code style!`). `exec tsc --noEmit`: exit 0. `exec steiger ./src --fail-on-warnings`: exit 0 (`No problems found!`). `run test`: exit 0, `Test Files 10 passed (10)`, `Tests 116 passed (116)`. `run build`: exit 0.
- `./gradlew :console-server:check`: `BUILD SUCCESSFUL` (45 `PASSED` case lines in the last run; it ran three times, the first two before the spacing default and its test setup were settled), then `./gradlew --stop`.
- `fish scripts/checks/check_schema_regen.fish`: `check_schema_regen: generated Java and Python match schemas/*.avsc, the TypeScript types match contracts/` (exit 0; the first run failed on the untracked generated file, as planned).
- `fish scripts/checks/gate.fish --fast`, last command after the final code change: `PASS ruff`, `PASS mypy`, `PASS tsc`, `PASS steiger`, `PASS eslint`, `PASS prettier`, `PASS eslint-browser`, `PASS gitleaks`, `PASS uv-lock-workspace`, `PASS uv-lock-hfp-feed-ingest`, `PASS python-pins`, `PASS image-digests`, `PASS test-map`, `PASS workload-local-operators`, `PASS workload-local`, `PASS workload-local-services`, `PASS exposed-services`, `PASS service-accounts`, `PASS event-log-registry`, `PASS hadolint`, `PASS actionlint`, `PASS trivy-config`, then `gate: fast passed`, exit 0.

SKIPPED, listed so the user can ask for them: `./gradlew :tests:e2e:test` (Testcontainers beside the running cluster on a memory-starved host); the Playwright spec (no browser available); `/review-tests --depth full` and `/rushmore review` (CLAUDE.md assigns them to a phase's verification step; the plan names them SKIPPED); `gate.fish --full` and `--scan` (not in the plan).

## Security finding on the connect-time snapshot (message of 2026-11-29, decided and fixed)

Decision: (A), a fix. Numbers: Kafka offsets over the last 180 s gave 110,778 reports (about 615/s). A snapshot copy holds one reference per point, about 0.44 MB at 110k points (compressed references), per connection, until its backlog is sent; the frame is then built again as objects under a send permit (about 100 bytes per point, up to 8 sends at once). At the connection cap of 500 and the unthinned buffer a burst of reconnects could hold about 220 MB of snapshot references plus the sends, against a heap ceiling of 60% of the 512Mi limit (`-XX:MaxRAMPercentage=60` in the Dockerfile, `limits.memory: 512Mi` in `deploy/base/console-server/deployment.yaml`), about 307 MiB. So the existing cap did not bound it unless thinning was on, and the spacing is a property that can be set to 0.

Not done: sharing one snapshot between connections, because at about 615 reports/s a snapshot is stale after about 1.6 ms, so a cache per generation is invalidated almost at once, and a snapshot rebuilt every N ms would break the seam guarantee (the live items between its time and the registration would be lost). Serializing once has the same staleness.

Done (`88cb2ce`): `platform.backlog.max-held-points` (default 1,000,000 points) is a server-wide budget; `subscribe` refuses with 503 and `Retry-After` (the existing `CapacityExceededException`) a connection whose snapshot would take the held total past it; a connection's points are given back when its backlog send ends or the connection ends. At the shipped spacing a snapshot is about 19,000 points, so about 52 connections can be opening at once; unthinned (78,000 points), about 12. Worst case held: 1,000,000 points at about 130 bytes of objects and JSON each is about 130 MB, under the 307 MiB heap. Tests: two (flips above). The live checks (a), (b), (c) were run after this change and after the final image.

Remaining, not widened: a browser's `EventSource` does not retry on a 503, so a refused client stays without a stream until the page is reloaded; this is the same behaviour as the existing `max-emitters` 503, and no per-IP limit was added.

## Deviations from the plan

1. **[Observation] Generated points type.** json2ts 16.0.0 generated a tuple type, `[[number, number, number], ...[number, number, number][]]`, not the `number[][]` the plan predicted. `parseBacklog` takes `unknown`, so nothing depends on it.
2. **[Rule 2 - security] `platform.backlog.max-held-points`** was added after the security finding above; it is a new property, a new constructor argument of `VehicleStreamBroadcaster`, and a mention in ADR-tech-0009 and the Constitution's property row.
3. **[Rule 3 - blocking] The backlog tests set `platform.backlog.min-point-spacing=0s`** in their contexts: they publish points one second apart, and the 3 s default thins them. The thinning itself is held by `RecentPositionsTest`. No project.toml value or default is asserted.
4. **Order of work.** The plan's task 5 ends with `gate.fish --fast`, and task 6 may change code after it. The client gates, `:console-server:check` and the regen check ran as task 5 asks, and `gate.fish --fast` ran once as the last command after the final change (the plan's own rule for a changed default), not twice.
5. **REQUIREMENTS.md SERVE-10** said the server and the stream contract do not change; it was corrected in the documents commit, as task 4 asks for any sentence the change made false.
6. **Early deploy.** The images were first deployed with the 0 s spacing so the unthinned frame could be measured, as task 6 plans; the console-server image was rebuilt and redeployed after the default changed. The client image did not change.

## Known consequence of task 3 (from the code, not fixed)

A vehicle's table row seeded from the backlog carries no route, designation or delay until that vehicle's first live report, because the frame holds key, mode and points only (the user's design). To show the route at once, each vehicle entry would carry `route_id` and `designation`, a one-field-per-vehicle schema change.

## Not verified

- How the trails look on the first render, the frame rate, and the playhead step when the first tick arrives: no browser was available. The trail-break rule at a thinned seam is reasoned from `project.toml`, not seen.
- The end-to-end suite and the Playwright spec (SKIPPED above); `/review-tests` and `/rushmore review`.
- The pod's memory under a burst of reconnects: the metrics API is not available, so the held-points bound is reasoned from sizes, not measured; the daytime rate (810 reports/s) is the planning assumption, not a measurement.
- The thinned sizes in the table are computed offline from the capture; only 0 s and 3 s were measured on the live stream.
- The partial-backlog window while a restart refills the buffer is measured at about 4 s on the replay lines; a browser connecting in it was not tried.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register: the connect-time amplification (T-261129-01) gained the held-points budget described above.

## Self-Check: PASSED

All seven commits are ancestors of HEAD and every created file exists; `git status` shows only the user's `.planning/config.json` and `.planning/state.json` and the plan directory; the scratch capture directory, the scratch Vitest file and the logs of this run are gone.
