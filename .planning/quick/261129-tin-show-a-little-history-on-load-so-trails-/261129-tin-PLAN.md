---
phase: 261129-tin
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - contracts/vehicle-backlog-event.schema.json
  - contracts/vehicle-position-event.schema.json
  - scripts/checks/check_schema_regen.fish
  - services/console-client/package.json
  - services/console-client/eslint.config.mjs
  - services/console-client/.prettierignore
  - services/console-client/src/shared/api/index.ts
  - services/console-client/src/shared/api/vehicle-backlog-event.d.ts
  - services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java
  - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleBacklogEvent.java
  - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java
  - services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
  - services/console-server/src/test/java/dev/transitfeed/console/domain/RecentPositionsTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBacklogTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java
  - services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java
  - services/console-server/test-map.json
  - services/console-client/src/entities/vehicle/model/vehicle-backlog.ts
  - services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts
  - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
  - services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts
  - docs/adr/tech/0009-serving-gateway-spring-boot.md
  - docs/adr/tech/0010-console-frontend-and-map-stack.md
  - docs/engineering-practices/CONSTITUTION.md
  - .planning/phases/01-thin-path/01-UI-SPEC.md
autonomous: true
requirements: []

must_haves:
  truths:
    - "After startup console-server fills a bounded buffer of recent positions from Kafka by timestamp (offsetsForTimes at now minus the window, not the end); history records fill the buffer and are not broadcast as live events; a restart refills it (evidence: the live check of task 6, since the seek only drives Kafka and has no fake-harness test)."
    - "A new connection's first event is one vehicle-backlog frame, and no vehicle-position event of a vehicle precedes that vehicle's backlog points; a report published while a client connects is either in the backlog or after it, never lost and never before it (VehicleStreamBacklogTest, race case)."
    - "The backlog frame has a JSON Schema in contracts/, a TypeScript type generated from it by json2ts, a Java record of the same shape, and a contract test that validates the pushed frame against the schema; check_schema_regen.fish passes with both schemas."
    - "The client parses the vehicle-backlog event (a malformed one is rejected with a console warning, as on the live path), applies it as the first batch so trails exist on the first render, and leaves the live path unchanged."
    - "The buffer is bounded by time (platform.backlog.window), by points per vehicle (platform.backlog.max-points-per-vehicle) and by silence (a vehicle silent for a whole window is removed), and its thinning (platform.backlog.min-point-spacing) has a default chosen from the frame measured on the live stream, with the reason stated."
    - "The Constitution, ADR-tech-0009, ADR-tech-0010 and the UI-SPEC describe the backlog and the by-timestamp start, and no living document or source file still describes the end-of-topic start or the unchanged one-event stream contract."
    - "Every added test was shown failing by flipping one production line it covers, and the SUMMARY names the line flipped per test file; the gates are reported as printed (PASS or FAIL), and a step not run is reported SKIPPED."
  artifacts:
    - path: "contracts/vehicle-backlog-event.schema.json"
      provides: "the backlog frame's contract"
    - path: "services/console-client/src/shared/api/vehicle-backlog-event.d.ts"
      provides: "the generated TypeScript type of the frame"
    - path: "services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java"
      provides: "the bounded per-vehicle buffer of recent positions"
    - path: "services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java"
      provides: "the connect-time backlog and the race-free publish and subscribe"
    - path: "services/console-client/src/entities/vehicle/model/vehicle-backlog.ts"
      provides: "the pure parse of a backlog frame into time-ordered reports"
  key_links:
    - from: "contracts/vehicle-backlog-event.schema.json"
      to: "services/console-client/src/shared/api/vehicle-backlog-event.d.ts"
      via: "pnpm run generate:contracts (json2ts), diffed by scripts/checks/check_schema_regen.fish"
    - from: "contracts/vehicle-backlog-event.schema.json"
      to: "services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java"
      via: "PushContract.backlogViolations validates the pushed frame"
    - from: "services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java"
      to: "services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java"
      via: "remember for history records, publish for live ones"
    - from: "services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java"
      to: "services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java"
      via: "publish and subscribe take one lock, so a snapshot and the subscriber's registration are one step"
    - from: "services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts"
      to: "services/console-client/src/entities/vehicle/model/vehicle-backlog.ts"
      via: "parseBacklog, then applyAll and publish on the store"
  prohibitions:
    - "no edit to .planning/config.json or .planning/state.json, and neither is staged or committed (the user's uncommitted files)"
    - "no push, no amend, no --no-verify; every commit is path-limited (git commit -m ... -- <paths>) and ends with the Co-Authored-By line of the session's attribution"
    - "no new package dependency in any manifest, and no Ajv in the client (user decision of plan 01-17)"
    - "no document gains portfolio, CV or showcase wording, and none names the user (the repository is public)"
    - "no test reads an expected value from the fixture or the harness, and none tests a project.toml value"
    - "the live path of the client (the vehicle-position listener, the one-second tick) is not edited"
---

<objective>
Show a little history on load so that trails are visible at once. Today a trail starts empty and fills over about three minutes because the page receives only live reports; the data already sits in Kafka (retention 2 days). The user's design, followed here: console-server reads the last few minutes from Kafka at startup, keeps a bounded recent-positions buffer, and sends each new browser connection one compact backlog frame (a new SSE event, `vehicle-backlog`) before the live events.

Purpose: trails exist on the first render, with no wait, and no ordinary event is replayed (the user's arithmetic puts 180 s of ordinary events at about 98,000 reports, 32 MB; one compact frame of points is far smaller, and the real size is measured on the live stream in task 6).

Coverage of the brief's acceptance criteria: 1 server buffer, by-timestamp start, connect-time backlog and the race: task 2. 2 contract, generated type, regen check: task 1 (the contract test of ADR-tech-0017 is in task 2). 3 client: task 3. 4 tests shown failing by a one-line flip: tasks 2 and 3. 5 gates: task 5. 6 deploy and live evidence, the measurement and the thinning default: task 6. 7 documents: task 4 (plus the comment on the thinning default in task 6).

Task order is the brief's: contract, server, client, documents, gates, deploy. The brief fixes it, so the tracer-first default is not applied; the proof of the whole path is task 6, and the layers are chained by the schema, which task 2's contract test and task 3's fixtures both read.

Execution: sequential on `main`, no subagents (the project allows at most 2 and this plan needs none). One heavy process at a time (Gradle, docker build, test run, the gate): this machine had about 2.5 GB available when planned. Run `./gradlew --stop` when finished with Gradle. Do not restart Kafka, the Strimzi operators or Schema Registry.

Commit protocol for every commit below: the tree holds the user's uncommitted `.planning/config.json` and `.planning/state.json`, which are never staged. A new file is not known to git, and `git commit -- <path>` on it fails, so run `git add -N <new file>` for each new file first, then `git commit -m "<type>(<scope>): <why>" -- <every path of the unit>`, and check `git diff --cached --name-only` beforehand. `core.hooksPath` is unset in this checkout, so no hook runs; the gates of task 5 are the check.

Output: five or six commits (task 1; task 2 in two units; task 3; task 4; task 6 if the default changes), the SUMMARY, and the live evidence of task 6.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@docs/engineering-practices/CONSTITUTION.md

Read the source files named in each task's read_first; none is inlined here. Facts verified when this plan was written, so the executor need not re-derive them:

- `VehiclePositionConsumer.run()` assigns every partition and calls `seekToEnd`; `pollOnce` hands each decoded report to `broadcaster.publish`. `VehicleStreamBroadcaster` keeps one bounded drop-oldest queue per subscriber (`queue-capacity` 256), a `StreamItem` sealed interface switched without a `default` label (Checkstyle bans it), and `subscribe()` enqueues a heartbeat so the response opens at once.
- `PlatformSettings` is a `@ConfigurationProperties("platform")` record; a nested record with `@DefaultValue` fields (`Stream`) is the pattern to copy. The test profile sets `platform.kafka.consumer-auto-start=false`. The deployment sets only the Kafka, assets and CSP variables; the new properties need no manifest edit. The image runs the JVM with `-XX:MaxRAMPercentage=60` under a 512Mi limit.
- `scripts/checks/check_test_map.py` requires each `src/main/java` class to have `<Class>Test.java` or `<Class>IT.java` on the mirrored test path, or a key in `services/console-server/test-map.json` (tiers: unit, topology, integration, boundary, end-to-end).
- `tests/e2e` needs no edit: `ThinPathStack.vehicleOf` returns an empty string for an event whose data has no top-level `vehicle_number`, which the backlog frame has not, so its events are skipped. The end-to-end suite (`./gradlew :tests:e2e:test`, Testcontainers beside a running k3d cluster) is not run in this plan: report it SKIPPED with that reason.
- json2ts (`json-schema-to-typescript` 16.0.0) has no `prefixItems` support (its parser handles `items` and `additionalItems` only), so a typed array of numbers with `minItems` and `maxItems` generates `number[]`.
- `project.toml` [trail]: `seconds` 180, `max_points` 300, `max_gap_seconds` 10. The client trims its own trail, so the server window and point cap only have to be at least as large; the server does not read TOML.
- No browser is available in this environment: no step may claim that trails look right.
</context>

<tasks>

<task type="auto">
  <name>Task 1: The backlog frame's contract, its generated type, and the regen check over both schemas</name>
  <files>contracts/vehicle-backlog-event.schema.json, contracts/vehicle-position-event.schema.json, scripts/checks/check_schema_regen.fish, services/console-client/package.json, services/console-client/eslint.config.mjs, services/console-client/.prettierignore, services/console-client/src/shared/api/index.ts, services/console-client/src/shared/api/vehicle-backlog-event.d.ts</files>
  <read_first>contracts/vehicle-position-event.schema.json, scripts/checks/check_schema_regen.fish, services/console-client/package.json, services/console-client/eslint.config.mjs, services/console-client/.prettierignore, services/console-client/src/shared/api/index.ts</read_first>
  <action>
Create `contracts/vehicle-backlog-event.schema.json` in the style of the position schema: draft 2020-12, `$id` urn:transitfeed:contracts:vehicle-backlog-event, `title` VehicleBacklogEvent, `additionalProperties` false, one required property `vehicles`. `vehicles` is an array of objects (each `additionalProperties` false) requiring `operator_id`, `vehicle_number`, `mode` and `points`. The key travels as the two fields that make it, exactly as in the live event, so a reader never splits a joined string. `mode` is a string with `minLength` 1 (same meaning, and not a closed enum, as in the live event). `points` is an array with `minItems` 1 whose items are arrays of exactly three numbers (`items` of type number, `minItems` 3, `maxItems` 3), read as time_ms, latitude, longitude, oldest first. JSON Schema cannot name positions, so the `description` of `points` says: time_ms is the report's Event time in milliseconds since the Unix epoch and never after its Ingest time (so a vehicle clock that runs fast cannot place a trail in the future); latitude and longitude are WGS 84 degrees; times strictly increase within one vehicle; points may be thinned by the server to a minimum spacing. The `$comment` names the transport: server-sent events on /api/v1/vehicle-positions/stream, event name vehicle-backlog, exactly one per connection and always the first event, before any vehicle-position event, with an empty `vehicles` list when the server holds no recent positions. Keep the schema description sentences in the same Event time and Ingest time vocabulary as the position schema.

Do not use `prefixItems`: json2ts 16.0.0 ignores it, so the typed-items form with min and max length is the one that generates a usable type, and the generated type is `number[][]` for the points. The client's parser (task 3) reads positions 0, 1 and 2 and skips a point that is not three finite numbers.

In `contracts/vehicle-position-event.schema.json` extend only the `$comment` with one sentence: on connect the server first sends one vehicle-backlog event (contracts/vehicle-backlog-event.schema.json) holding the recent points of every vehicle, and vehicle-position events follow it. Change no property, so the generated position type stays byte-identical.

In `services/console-client/package.json` make `generate:contracts` run json2ts for the position schema and then for the backlog schema, joined with `&&`, the second writing `src/shared/api/vehicle-backlog-event.d.ts`. In `scripts/checks/check_schema_regen.fish` add that file to `generated_paths` and make the two comments that name only the position schema name both. Add the new `.d.ts` to the `ignores` list of `services/console-client/eslint.config.mjs` and to `services/console-client/.prettierignore` (with the same one-line reason the existing entry has). Export the type from `src/shared/api/index.ts` as `export type { VehicleBacklogEvent } from "./vehicle-backlog-event"`.

Order of work, which also shows the check covers the new path: edit the fish script first; run `pnpm --dir services/console-client run generate:contracts`; run `fish scripts/checks/check_schema_regen.fish` and read it fail with the untracked generated file; `git add` the generated file (the check compares against the index, and an intent-to-add entry still differs); run it again and read it pass. Read the generated type: the interface is `VehicleBacklogEvent`, and the points are `number[][]`. Do not edit the generated file by hand.

Commit boundary 1: `feat(contracts): add the vehicle-backlog frame schema and its generated type`, path-limited to the eight files above.
  </action>
  <verify>
    <automated>fish scripts/checks/check_schema_regen.fish && pnpm --dir services/console-client exec tsc --noEmit</automated>
  </verify>
  <done>The regen check prints its success line with both schemas in scope (it failed first on the untracked generated file), the client type-checks with the new type, `vehicle-position-event.d.ts` shows no diff, and the unit is committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Recent-positions buffer, by-timestamp Kafka start, connect-time backlog, the race, and their tests</name>
  <files>services/console-server/src/main/java/dev/transitfeed/console/domain/RecentPositions.java, services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleBacklogEvent.java, services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java, services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java, services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java, services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java, services/console-server/src/test/java/dev/transitfeed/console/domain/RecentPositionsTest.java, services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBacklogTest.java, services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java, services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java, services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java, services/console-server/test-map.json</files>
  <read_first>services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java, services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java, services/console-server/src/main/java/dev/transitfeed/console/stream/VehiclePositionEvent.java, services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java, services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java, services/console-server/src/main/java/dev/transitfeed/console/domain/PositionReport.java, services/console-server/src/test/java/dev/transitfeed/console/stream/VehicleStreamBroadcasterTest.java, services/console-server/src/test/java/dev/transitfeed/console/testsupport/PushContract.java, services/console-server/src/test/java/dev/transitfeed/console/testsupport/SseTestClient.java, services/console-server/src/test/java/dev/transitfeed/console/testsupport/SamplePositions.java, services/console-server/test-map.json, contracts/vehicle-backlog-event.schema.json, CLAUDE.md</read_first>
  <behavior>
    RecentPositionsTest (window 180 s, 300 points, spacing 0 unless a case says otherwise; every expected value a literal, epoch milliseconds computed once with `date -u -d '<instant>' +%s` times 1000, never by the production code):
    - two reports of one vehicle, 10:00:00Z and 10:00:01Z: the snapshot holds both points, oldest first, with the given latitude and longitude, and the mode of the newest.
    - a report whose Event time is after its Ingest time: the point's time is the Ingest time.
    - reports of one vehicle at 0 s, 100 s and 200 s: the point at 0 s (200 s behind the vehicle's newest) is dropped, the other two stay.
    - 305 reports 100 ms apart (so the window drops none) with a cap of 300: the 300 newest remain, the first of them being the 6th report.
    - spacing 2 s, reports at 0, 1, 2, 3 s: the kept points are those at 0 and 2 s.
    - a report at the same time as, or before, the vehicle's newest point is not kept (the points stay as they were).
    - vehicle A reports at 0 s and vehicle B at 200 s (the first report seen is at 0 s, so the first sweep is due at 180 s): B is in the snapshot, A is not, and the vehicle count is 1.
    VehicleStreamBacklogTest (a Spring Boot test on a random port; vehicle numbers of its own per case, because the history persists across the cases of one context):
    - after reports are published, the first event of a new connection is `vehicle-backlog`, valid against the schema, and the vehicle's points are the literal published ones.
    - with nothing published (a nested context of its own): the first event is a backlog whose data is exactly `{"vehicles":[]}`.
    - a report given to `remember` appears in the backlog of the next connection and is not sent as a `vehicle-position` event to a client already connected; a following `publish` is.
    - a publisher thread publishes consecutive reports of three vehicles (each report one second of Event time after the vehicle's previous one, Ingest time equal to Event time) without a pause longer than a few tens of microseconds, having published at least one report per vehicle before the first client connects; 40 or more clients then connect one after another, each reading its backlog and the first few dozen live events and closing: for each client the first event is the backlog, and for each vehicle the first live event after it is exactly one step (one second of Event time) after the vehicle's last backlog point, and the live events that follow are consecutive, so nothing is lost, repeated or reordered at the seam.
  </behavior>
  <action>
Work in two units, each ending in a commit. Run the tests of a unit before its commit; show them failing by the flip protocol below.

UNIT A, the buffer and the frame type (no wiring yet).

1. In `PlatformSettings` add a nested record `Backlog` (field `backlog` of the settings record, `@Valid @NotNull @DefaultValue`, like `Stream`) with `Duration window` (`@DurationMin(seconds = 1)`, default 3m), `int maxPointsPerVehicle` (`@Min(1)`, default 300) and `Duration minPointSpacing` (`@DurationMin(millis = 0)`, default 0s). A Javadoc on the record says: the window and the point cap are lower-bounded by `project.toml` [trail] `seconds` and `max_points`, the client trims to those itself, and the server does not parse TOML; the spacing is the minimum time between two kept points of one vehicle, 0s keeps every report. The initial default 0s keeps every report so that task 6 measures the unthinned frame; task 6 sets the final default from that measurement.

2. Create `domain/RecentPositions` (final class, no Spring, not thread-safe: its caller serialises, and its Javadoc says so) with the constructor `RecentPositions(Duration window, int maxPointsPerVehicle, Duration minPointSpacing)`, `void add(PositionReport)`, `List<VehicleTrail> snapshot()` and `int vehicleCount()`, and the nested records `Point(long timeMillis, double latitude, double longitude)` and `VehicleTrail(VehicleId vehicleId, String mode, List<Point> points)`. Rules of `add`: a report's time is the lesser of its Event time and its Ingest time in epoch milliseconds (the client has no Ingest time for a point, and the lesser time keeps a fast vehicle clock from moving the shared playhead); a point is kept only when its time is after the vehicle's newest kept point and at least `minPointSpacing` after it; the stream's newest time is the greatest time of any report seen, kept or not; after keeping, this vehicle's points older than its newest kept time minus the window go, and beyond `maxPointsPerVehicle` the oldest go; a vehicle whose newest kept point is more than the window behind the stream's newest is removed from the map, swept inside `add` at most once per window of stream time (the first sweep is due one window after the first report seen), so memory is bounded by the vehicles seen in the last window and not by the vehicles ever seen. `snapshot()` returns a new list holding every vehicle with at least one point, each with its own copy of the point list (the immutable `Point` records are shared); the order of vehicles is unspecified and the tests look a vehicle up by id.

3. Create `stream/VehicleBacklogEvent`, the Java record of the schema field for field: a `vehicles` list of `Vehicle(operator_id, vehicle_number, mode, points)` records annotated with `@JsonProperty` like `VehiclePositionEvent`, and a point type whose single `@JsonValue` method returns the three values as a JSON array of time_ms (an integer), latitude and longitude, so no property names appear. A static `from(List<RecentPositions.VehicleTrail>)` builds it. Its Javadoc names `contracts/vehicle-backlog-event.schema.json`.

4. Test support: in `PushContract` keep `violations` (the position event) and add `backlogViolations(String json)` validating against `contracts/vehicle-backlog-event.schema.json` with the same format assertions, sharing one private validation method. In `SamplePositions` add an overload `report(String vehicleNumber, Instant eventTime, double latitude, double longitude)` whose Ingest time equals the Event time. Add `VehicleBacklogEvent.java` to `test-map.json` as `integration` (its tests are VehicleStreamBacklogTest, which is not named after it), as `VehiclePositionEvent.java` is.

5. Write `RecentPositionsTest` from the behavior list, then run it.

Commit boundary 2a: `feat(console-server): keep a bounded buffer of recent positions per vehicle`, path-limited to the files of this unit.

UNIT B, the wiring.

6. `VehicleStreamBroadcaster` takes a `RecentPositions` (built in `BroadcastConfig` from `settings.backlog()`). One private lock object guards the buffer and the subscriber set against each other. `publish(report)` holds it for exactly: add to the buffer, then enqueue the position item to every current subscriber. A new `remember(report)` holds it only to add to the buffer (a replayed history record is not a live event). `subscribe()` holds it for exactly: take `history.snapshot()`, create the subscriber holding that snapshot, add it to the set. This is the race fix: a report is either in the snapshot or enqueued behind it, never neither and never before it. The subscriber keeps the pending backlog in a field outside the bounded drop-oldest queue, so overflow of live items before the response opens cannot discard it; `poll()` returns it before the queue, and `isEmpty()` and the drain's exit check count it. Add a `StreamItem.BacklogItem` (the snapshot list) and its case in `toFrame` (no `default` label): event name constant `vehicle-backlog`, data `VehicleBacklogEvent.from(snapshot)` as `MediaType.APPLICATION_JSON`, built at send time on the drain thread, outside the lock. The heartbeat on subscribe stays. Update the class Javadoc.

7. `VehiclePositionConsumer` starts by timestamp. After `assign`, ask `offsetsForTimes` for every partition at now minus `settings.backlog().window()`; `seek` each partition that has an offset and `seekToEnd` those whose answer is null (no record is that new). If the lookup times out, log a warning and `seekToEnd` all, because missing history must not stop the live stream. Then read `endOffsets`: a record whose offset is below its partition's end offset is history and goes to `broadcaster.remember`; every later record goes to `broadcaster.publish`. Keep that bookkeeping in the consumer. Log when it starts (partitions, topic, the timestamp it seeks to), and when the last history partition is read: `replayed <n> record(s) of history in <ms> ms`; when no partition has history log `no history to replay; consuming new records only`. Task 6 waits for those lines, so keep both. Rewrite the class Javadoc and the old start-of-consuming log text so neither describes starting at the end of the topic (they now describe the by-timestamp start). The consumer takes the window from `PlatformSettings`; its constructor signature does not change.

8. `VehicleStreamBroadcasterTest` and `VehicleStreamControllerTest` share one Spring context per class, and the history now persists across their cases. Run both first and fix interference by changing the test setup, never an assertion: `slowClient_neverReading_doesNotDelayAnotherClientAndIsClosed` publishes 20,000 distinct vehicle numbers, which would make every later connection's backlog about 2 MB, so publish those through a few fixed vehicle numbers instead (it asserts only that the marker arrives); `queue_clientThatStopsReading_keepsTheNewestAndDropsTheOldest` reads raw `data:` lines and must skip the backlog frame's line (track the `event:` line before it). No assertion is weakened.

9. Write `VehicleStreamBacklogTest` from the behavior list. Properties of its context: a `queue-capacity` large enough (20000) that the race case never drops a live item, and the default backlog settings. Tune the number of connections and the publisher's pacing until the flipped build (below) turns the race case red three runs in a row and the real code passes it three runs in a row; if that cannot be made reliable, report it rather than weakening the assertion.

10. Verification of the seek: the by-timestamp seek and the replay boundary only drive Kafka, a failure of them is visible and cheap, and a fake broker would test the fake. They get no test here. Their evidence is the live run of task 6: the log lines of step 7, and a non-empty backlog after a restart, which an end-of-topic start could not give. Say so in the SUMMARY.

Flip protocol (CLAUDE.md Test tasks): for each new test case, flip the one production line it covers, run the case, read it red, restore the line, read it green; the SUMMARY lists case, flipped line, and the red and green results. Lines to use: RecentPositions `add` for the time (`Math.min` to `Math.max`), the window comparison, the point-cap comparison, the spacing comparison, the not-after-newest comparison and the silent-vehicle comparison, one each for the matching case; `VehicleStreamBroadcaster.subscribe` for the first-event cases (hand `List.of()` instead of the snapshot); `VehicleStreamBroadcaster.remember` for the remember case (make it call `publish`); and for the race case the operand of the lock in `publish` (a different object, so `publish` and `subscribe` no longer exclude each other). No flip is needed for the adjusted setup of step 8: the unchanged assertions of the two old classes are the check.

Commit boundary 2b: `feat(console-server): replay the last minutes from Kafka and send them as a backlog on connect`, path-limited to the files of this unit.
  </action>
  <verify>
    <automated>./gradlew :console-server:test --rerun --tests 'dev.transitfeed.console.domain.RecentPositionsTest' --tests 'dev.transitfeed.console.stream.VehicleStreamBacklogTest' --tests 'dev.transitfeed.console.stream.VehicleStreamBroadcasterTest' --tests 'dev.transitfeed.console.web.VehicleStreamControllerTest' && ! rg -q 'starts at the end|from the end' services/console-server/src</automated>
    Gate baseline for the last search, recorded against the current tree (both matches are in VehiclePositionConsumer.java): [HEAD=2 EXPECT==0]
  </verify>
  <done>All four named test classes pass, each added case was seen red under its flip and green restored (listed in the SUMMARY with the flipped line per test file), the race case went red three runs in a row under its flip and green three runs in a row on the real code, the two old classes pass with no assertion weakened, `test-map.json` names `VehicleBacklogEvent.java`, no source text describes the end-of-topic start, and both units are committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: The client parses the backlog frame and applies it as the first batch</name>
  <files>services/console-client/src/entities/vehicle/model/vehicle-backlog.ts, services/console-client/src/entities/vehicle/model/vehicle-backlog.test.ts, services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts, services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts</files>
  <read_first>services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts, services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts, services/console-client/src/entities/vehicle/model/vehicle-store.ts, services/console-client/src/entities/vehicle/model/vehicle-state.ts, services/console-client/src/shared/api/vehicle-backlog-event.d.ts, services/console-client/src/shared/api/vehicle-position-event.d.ts</read_first>
  <behavior>
    vehicle-backlog.test.ts (expected values are literals; epoch milliseconds computed once with `date -u -d '<instant>' +%s` times 1000):
    - one vehicle 0055/01216, mode bus, one point at 10:00:00Z (60.1699, 24.9384): one report with operator_id, vehicle_number, mode and the coordinates as given, event_time and ingest_time both "2026-11-25T10:00:00.000Z", and null for route_id, designation, direction, heading_degrees, speed_ms and delay_seconds.
    - two vehicles whose points interleave in time: the reports come out ordered by time, oldest first, whatever the vehicle order of the frame.
    - a point that is not three finite numbers (two numbers, a string, NaN written as null) is skipped and the other points are kept.
    - text that is not valid JSON: rejected, and the reason contains "not valid JSON".
    - valid JSON with no vehicles list (an empty object): rejected, and the reason names the missing list.
    - `{"vehicles":[]}`: reports, an empty list.
    use-vehicle-stream.test.ts (the existing FakeEventSource; new cases only):
    - a "vehicle-backlog" event with one vehicle and three points gives, with no timer advanced, a snapshot whose trail is those three points and whose newest event time is the last point's offset from the first.
    - a backlog followed by a live message of the same vehicle, later than the backlog's last point, then one tick: the trail holds the backlog points and the live one (the live message is not dropped as older).
    - a backlog that is not valid JSON warns once with a message containing "not valid JSON", and a live message after it still publishes at the tick.
    - a backlog event carrying no text data warns once and applies nothing.
  </behavior>
  <action>
Create `model/vehicle-backlog.ts` (pure, no React, no store): `parseBacklog(data: string)` returning a union of `{ kind: "reports"; reports: readonly VehiclePositionEvent[] }` and `{ kind: "rejected"; reason: string }`. It parses with `JSON.parse`, handling a `SyntaxError` as the live path does (reason "message is not valid JSON: <the error's message>", any other error rethrown), then checks that the value is an object with a `vehicles` array (otherwise rejected, reason "no vehicles list"). The console-server is the validating party, so beyond that it checks only what the conversion needs: narrow `unknown` with `typeof` and `Array.isArray` guards, skip a vehicle entry whose `points` is not an array or whose key fields are not strings, skip a point that is not three finite numbers, and skip a time that does not make a valid `Date`. Each remaining point becomes a `VehiclePositionEvent` whose event_time and ingest_time are the point's time as an ISO string (`toISOString`) and whose route_id, designation, direction, heading_degrees, speed_ms and delay_seconds are null; the generated type is the shape to satisfy, with `exactOptionalPropertyTypes` on. Return the reports sorted by time ascending, ties by vehicle key, so the store's first-report origin is the oldest backlog point and every vehicle's points arrive oldest first (the store ignores a message older by Event time than the one it holds). Use the generated `VehicleBacklogEvent` type only for the shape the parse narrows to.

Edit `api/use-vehicle-stream.ts` without touching the vehicle-position listener or the tick: add the event name constant `vehicle-backlog` and a listener that applies the same text-data check as the live listener (a warning that names the event, "rejected: event carried no text data"), calls `parseBacklog`, and on a rejection warns `vehicle-backlog rejected: <reason>` and returns. On reports it calls `store.getState().applyAll(reports)` and then `store.getState().publish(Date.now())` at once, so the first render has trails and the backlog is in the store before any live message, which waits for the tick. It skips both calls when the list is empty. Update the hook's comment to say the backlog is applied on arrival and live messages still wait for the one-second tick. A second backlog after an automatic reconnect goes through the same rule: the store ignores points older than those it holds.

Known consequence, to report in the SUMMARY as observed from the code and not claimed fixed: a vehicle's table row seeded from the backlog carries no route, designation or delay until that vehicle's first live report, because the frame holds key, mode and points only (the user's design). If the user wants the route shown at once, the vehicle entry would carry route_id and designation, a one-field-per-vehicle schema change.

Write the tests from the behavior list. Flip protocol (CLAUDE.md Test tasks), one line per case, read red, restore, read green, listed per case in the SUMMARY: in `vehicle-backlog.ts` the sort comparator (reverse it) for the order case, the conversion of the point's time (use the latitude as the time) for the field case, the finite-number guard for the skip case, and the missing-list check for the rejection cases; in `use-vehicle-stream.ts` the `publish(Date.now())` call of the backlog listener (remove it) for the no-tick case, the call to `applyAll` (hand it an empty list) for the live-after-backlog case, the `console.warn` call of the rejection branch for the invalid-JSON warning case, and the `typeof data !== "string"` test of the backlog listener for the no-text case (the fake event source needs a way to emit an event whose data is not text, such as a MessageEvent with null data).

Commit boundary 3: `feat(console-client): apply the backlog frame as the first batch so trails exist on load`, path-limited to the four files.
  </action>
  <verify>
    <automated>pnpm --dir services/console-client exec vitest run src/entities/vehicle && pnpm --dir services/console-client exec tsc --noEmit</automated>
  </verify>
  <done>The vehicle entity's tests pass including the new cases, each new case was seen red under its flip and green restored, the type check passes, the live listener and tick are unedited (`git diff` shows only added lines there), and the unit is committed.</done>
</task>

<task type="auto">
  <name>Task 4: Documents describe the backlog and the by-timestamp start</name>
  <files>docs/adr/tech/0009-serving-gateway-spring-boot.md, docs/adr/tech/0010-console-frontend-and-map-stack.md, docs/engineering-practices/CONSTITUTION.md, .planning/phases/01-thin-path/01-UI-SPEC.md</files>
  <read_first>docs/adr/tech/0009-serving-gateway-spring-boot.md, docs/adr/tech/0010-console-frontend-and-map-stack.md, docs/engineering-practices/CONSTITUTION.md, .planning/phases/01-thin-path/01-UI-SPEC.md, contracts/vehicle-backlog-event.schema.json, services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java</read_first>
  <action>
Amend in place, as ADR-tech-0010 was amended on 2026-11-29, and leave no document naming the old behaviour. Do not state the thinning default anywhere in these documents: it is chosen in task 6, so the text says it is a property whose default comes from a measured frame, and names `PlatformSettings` as where it is written.

ADR-tech-0009, Consequences: add a dated bullet (2026-11-29) saying that console-server reads `hfp.vehicle-position.v1` at startup from a timestamp (the backlog window before now, by `offsetsForTimes`, with no consumer group), fills a buffer of recent points bounded by time, by points per vehicle and by silence, and that those history records are not sent as live events; that each new connection first receives one `vehicle-backlog` event, a snapshot of the buffer, held outside the subscriber's drop-oldest queue, and then the live events; that the snapshot and the subscriber's registration are one step under a lock, so no live event of a vehicle precedes that vehicle's backlog points and none is lost between them; that a restart refills the buffer, and a browser that connects during the refill receives a partial backlog; and the cost, one frame per connection counted against the send timeout and the heap, which is why the spacing between kept points is a property. In the Exit cost bullet change "the SSE message contract" to the SSE message contracts, since there are now two.

ADR-tech-0010: in the bullet that records the store keeping 300 points and 180 s per vehicle, add that a trail is filled at load from the backlog frame (ADR-tech-0009), so it is visible on the first render, and that a backlog point carries time and position only. Do not touch the other dated paragraph.

UI-SPEC line 207 (the Trail data row): the trail is built in the browser from the backlog frame at load and then from the pushed messages, and the clause of that row that says nothing changed in the stream's contract is replaced by what is true: the stream sends one vehicle-backlog event before the vehicle-position events.

Constitution, by the table or section: Section 1 seams, the schema bullet: the console's message types are generated from each pushed message's schema in `contracts/` (`vehicle-position-event` and `vehicle-backlog-event`) and the regen check covers both. Push message schema row: the PushContract test validates each pushed message, the position event and the backlog frame. TypeScript message type row: generated from each push message schema, by the `generate:contracts` script. SSE emitter component row: the broadcaster holds the `SseEmitter` set and the buffer whose snapshot is the first event of every connection. Configuration property key row: add the `platform.backlog.window`, `platform.backlog.max-points-per-vehicle` and `platform.backlog.min-point-spacing` keys as examples. Section 3, the frontend paragraph: the generated message types (two files) are the files that are not linted or formatted. Section 2, the line on how an agent verifies a change by what changed: add that a change to what console-server reads from Kafka at startup or sends on connect is verified against the running cluster by reading the first event of `curl -N` on the stream (it must be `vehicle-backlog`, with its size, vehicle count and point count), after the replay line is in the log. Keep the Constitution to mechanism, no product logic and no showcase wording.

Search the rest of the living documents (README.md, CONTEXT.md, docs/stack, docs/architecture, REQUIREMENTS SERVE-10) for any sentence the change made false; none is expected, and any found is corrected in this commit. `docs/rushmore/entity-router-polyglot.md` is generated from the ADR pins and no pin changed, so it is left alone.

Commit boundary 4: `docs: describe the backlog frame and the by-timestamp start`, path-limited to the four files.
  </action>
  <verify>
    <automated>! rg -q 'the stream contract is unchanged' .planning/phases/01-thin-path/01-UI-SPEC.md && rg -q 'vehicle-backlog' docs/adr/tech/0009-serving-gateway-spring-boot.md && rg -q 'vehicle-backlog' docs/engineering-practices/CONSTITUTION.md</automated>
    Gate baselines, recorded against the current tree: the phrase in the UI-SPEC [HEAD=1 EXPECT==0]; the frame name in ADR-tech-0009 [HEAD=0 EXPECT>=1]; the frame name in the Constitution [HEAD=0 EXPECT>=1]
  </verify>
  <done>ADR-tech-0009, ADR-tech-0010, the UI-SPEC and the Constitution describe the frame, the by-timestamp start, the lock and the properties; no document names the old behaviour or states a thinning figure; no portfolio or showcase wording was added; the unit is committed.</done>
</task>

<task type="auto">
  <name>Task 5: Gates</name>
  <files>none edited unless a gate fails; a fix is its own path-limited commit</files>
  <read_first>docs/engineering-practices/CONSTITUTION.md (Section 5), scripts/checks/gate.fish</read_first>
  <action>
Run each command alone, in this order, reading the whole output and not a tail; one heavy process at a time, and check `free -m` before the Gradle and gate runs. Report each as PASS or FAIL exactly as printed, and any step not run as SKIPPED with the reason. `gate.fish --fast` takes about 13 minutes, over the foreground limit, so run it in the background and wait for its exit.

1. `pnpm --dir services/console-client run lint`, then `run format:check`, then `exec tsc --noEmit`, then `exec steiger ./src --fail-on-warnings`, then `run test`, then `run build`.
2. `./gradlew :console-server:check` (tests, Checkstyle, Error Prone with NullAway, ArchUnit, the test-map is checked by the gate), then `./gradlew --stop`.
3. `fish scripts/checks/check_schema_regen.fish`.
4. `fish scripts/checks/gate.fish --fast`, last.

A failure is fixed in the file that caused it, then its gate and every later gate are run again; a fix to a test file keeps the flip evidence of its case. Not run in this plan, listed as SKIPPED in the SUMMARY so the user can ask for them: `./gradlew :tests:e2e:test` (Testcontainers beside the running cluster on a memory-starved host), the Playwright spec (it needs a browser, and none is available), and `/review-tests` and `/rushmore review`, which CLAUDE.md assigns to a phase's verification step.
  </action>
  <verify>
    <automated>fish scripts/checks/gate.fish --fast</automated>
  </verify>
  <done>Every gate of the brief's list is reported with its printed PASS or FAIL line, all PASS (or a FAIL fixed and re-run), and each skipped item is named SKIPPED with its reason.</done>
</task>

<task type="auto">
  <name>Task 6: Deploy, show the live evidence, measure the frame, and choose the thinning default</name>
  <files>services/console-server/src/main/java/dev/transitfeed/console/config/PlatformSettings.java (the default and its comment, only if the measurement changes it), build/backlog-check/ (scratch, deleted at the end), .planning/quick/261129-tin-show-a-little-history-on-load-so-trails-/261129-tin-SUMMARY.md</files>
  <precondition>The k3d cluster `hsl` is running and the namespace `hsl-platform` has a `console-server` deployment; `free -m` shows enough available memory for one docker build (stop and report when it does not).</precondition>
  <read_first>docs/engineering-practices/CONSTITUTION.md (Section 6), scripts/cluster/check_console_assets.fish, services/console-server/Dockerfile, deploy/base/console-server/deployment.yaml</read_first>
  <action>
One heavy process at a time. Wait with a bounded until-loop (the Monitor tool), not a bare sleep.

1. Build and load the images from the repository root: `docker build -f services/console-server/Dockerfile -t console-server:dev .`, then `docker build -f services/console-client/Dockerfile -t console-client:dev .`, then `k3d image import console-server:dev console-client:dev -c hsl`, then `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server` and `kubectl --context k3d-hsl -n hsl-platform rollout status deploy/console-server --timeout=300s`. Do not restart Kafka, the Strimzi operators or Schema Registry.

2. Wait until the new pod's log shows `replayed <n> record(s) of history in <ms> ms` (or the no-history line). Record n and the milliseconds: a browser that connects before that line receives a partial backlog, and the SUMMARY states how long that window lasted.

3. Evidence (a): `fish scripts/cluster/check_console_assets.fish` exits 0 (print the exit status).

4. Evidence (b) and the measurement: write scratch files under `build/backlog-check/` (inside the repository, gitignored, deleted at the end). Capture `curl -sN --max-time 10 http://127.0.0.1:18473/api/v1/vehicle-positions/stream` to a file. Show that the first `event:` line is `vehicle-backlog` and that no `vehicle-position` event line comes before it. From the first `data:` line report, with the commands used: its byte size, the vehicle count and the point count (`jq`), the points per vehicle (minimum, median, maximum) and the time span from the oldest to the newest point against the 180 s window, and the seconds to the first byte (`curl -w '%{time_starttransfer}'`). These are the unthinned numbers (the default spacing is 0s at this point).

5. Choose the thinning default. Compute, offline from that capture (`jq` or `duckdb`, stated as computed and not measured), the points and bytes the frame would have at 1, 2, 3 and 5 s of minimum spacing. Time the client's work once on the captured frame: a throwaway Vitest file inside the client project (named with `.scratch.` in its name, deleted before any commit) that runs `parseBacklog` and `applyAll` on the capture and prints the elapsed milliseconds, run with `pnpm --dir services/console-client exec vitest run <file>`; say that this is Node's timing of the pure code and not a browser's frame time. Decide from these and state the reason in the SUMMARY and in the comment beside the default: the frame must reach a slow client well within `platform.stream.send-timeout` (10 s; at 1 Mbit/s that is about 1.25 MB, and a client cut off at the timeout would reconnect and be cut off again); the client's one-off apply cost grows with the points per vehicle, because the store copies a vehicle's arrays for each point; the spacing must stay well below `project.toml` trail.max_gap_seconds (10 s) with the seam of one more second of live latency, or the client breaks every trail into single points; and the first tick moves the playhead forward by up to the spacing once, because the thinned backlog ends up to that long before the newest report. Choosing no thinning is allowed when the numbers support it, with the same reason stated.

6. If the default changes: edit `PlatformSettings.Backlog` (`@DefaultValue` and the Javadoc, which now names the sample: vehicles, points and bytes at 0s and at the chosen spacing, as `project.toml` states a sample for a guessed value). Run `./gradlew :console-server:check`, then `./gradlew --stop`. Re-read the documents of task 4: none names the figure. Commit `feat(console-server): default the backlog spacing to <N> s, from the measured frame`, path-limited. Then repeat steps 1 and 2 for console-server only (rebuild and import its image, restart, wait; the client image is unchanged), and repeat step 4's capture: its numbers are the shipped result. Run `fish scripts/checks/gate.fish --fast` once more as the last command of the plan, since code changed after task 5; when the default does not change, task 5's run stands.

7. Evidence (c): `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/console-server`, wait for the rollout and for the replay line, capture again, and show that the first connection receives a non-empty backlog (vehicle count and point count, both above zero). An end-of-topic start would give an empty frame here.

8. Read the new pod's log for lines at ERROR level and report them (none expected), and show that the pod has no restart and no OOMKilled state (`kubectl get pod -o jsonpath` on `restartCount` and `lastState`). Do not claim how the trails look: no browser was available.

9. Clean up: delete `build/backlog-check/` and the scratch Vitest file, run `./gradlew --stop`, and confirm `git status` shows only the user's two files and the SUMMARY. Write the SUMMARY with the PASS, FAIL and SKIPPED lines as printed, the flip list per test file, the measurement and the chosen default with its reason, the known consequence of task 3, and what was not verified (trail appearance, frame rate, the end-to-end suite, the Playwright spec). Commit it path-limited.
  </action>
  <verify>
    <automated>fish scripts/cluster/check_console_assets.fish && timeout 10 curl -sN http://127.0.0.1:18473/api/v1/vehicle-positions/stream | rg -m1 '^event:' | rg -x 'event: ?vehicle-backlog'</automated>
  </verify>
  <done>The assets check exits 0; the first event on the live stream is vehicle-backlog, with its byte size, vehicle count and point count reported; the same holds with a non-empty backlog after a second restart; the thinning default is chosen from the measured frame with the reason stated (and committed when it changed); the pod log has no ERROR line and the pod no restart; the scratch files are gone; the SUMMARY names what was not verified.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Kafka topic to console-server | Records written by the platform's own ingest, decoded by the Avro deserializer at the boundary mapper; a record that cannot be decoded is skipped |
| console-server to browser | Every connection to the public stream now triggers a snapshot and a multi-point frame, an amplification a client can repeat by reconnecting |
| backlog frame to the page | Text parsed with JSON.parse and handed to deck.gl as numbers; no markup is built from it |

## STRIDE Threat Register

Threat IDs continue the plan's own numbering; this is a quick task outside a phase, so the prefix is the task id.

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261129-01 | Denial of service | the connect-time snapshot and frame (`VehicleStreamBroadcaster.subscribe`) | medium | mitigate | the existing `max-emitters` cap and the send-permit pool bound the work; the frame size is bounded by window, points per vehicle and the thinning spacing, and is measured in task 6; the send timeout cuts a client that cannot take it |
| T-261129-02 | Denial of service | `RecentPositions` memory | medium | mitigate | bounded by the window, by `max-points-per-vehicle` and by removing a vehicle silent for a whole window; `RecentPositionsTest` holds each bound |
| T-261129-03 | Tampering | ordering of backlog and live events (a lost or reordered point would draw a false trail) | medium | mitigate | publish and subscribe share one lock and the backlog is held outside the drop-oldest queue; `VehicleStreamBacklogTest` race case |
| T-261129-04 | Tampering | malformed or hostile frame in the browser | low | mitigate | `parseBacklog` rejects non-JSON and a frame with no vehicles list with a warning, skips malformed points, and no markup is built from the data (no innerHTML) |
| T-261129-05 | Information disclosure | positions of the last 180 s sent to every connection | low | accept | the same vehicle positions are already public on the live stream; the backlog adds no new field |
| T-261129-SC | Tampering | npm, pip and cargo installs | high | mitigate | no package-manager install and no new dependency in this plan; `pnpm install --frozen-lockfile` in the regen check installs only what the lockfile pins |
</threat_model>

<verification>
- `fish scripts/checks/check_schema_regen.fish` passes with both schemas.
- `./gradlew :console-server:test --rerun --tests` over RecentPositionsTest, VehicleStreamBacklogTest, VehicleStreamBroadcasterTest and VehicleStreamControllerTest passes; each added case was seen red under its one-line flip.
- `pnpm --dir services/console-client exec vitest run src/entities/vehicle` passes with the new cases, each seen red under its flip.
- The gates of task 5 are reported as printed, all PASS.
- The live stream's first event is `vehicle-backlog` (byte size, vehicle count and point count shown), `check_console_assets.fish` exits 0, and a second restart again gives a non-empty backlog.
- Searches over the living documents and sources find no text describing the end-of-topic start or the unchanged stream contract.
</verification>

<success_criteria>
- A new connection receives the recent history of every vehicle as one frame before any live event, from a buffer that a restart refills from Kafka by timestamp, so trails exist on the first render (not claimed to look right: no browser was available).
- The frame has a contract, a generated type, a Java record and a contract test, and the regen check covers both schemas.
- The client applies the frame before any live message, rejects a malformed one with a warning, and leaves the live path unchanged.
- The thinning default comes from a measured frame with its reason stated.
- Every added test was shown failing, the gates are reported as printed, and the SUMMARY names what was not verified.
</success_criteria>

<output>
Create `.planning/quick/261129-tin-show-a-little-history-on-load-so-trails-/261129-tin-SUMMARY.md` when done
</output>
