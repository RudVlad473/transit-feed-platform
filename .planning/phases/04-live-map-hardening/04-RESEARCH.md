# Phase 4: Live map hardening - Research

**Researched:** 2026-12-07
**Domain:** Kafka ingest (Python), SSE gateway (Spring), React/deck.gl console, browser tests in CI
**Confidence:** HIGH for the code seams and the measured feed behaviour; MEDIUM for the CI cluster job; LOW for the root cause of the producer failure

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Ingest and dead letters
- **D-01:** The event log takes `vp`, `arr`, `ars` and `dep`. `ars` is new against ADR domain 0002, which says a
  wider set needs a new ADR: write one. — **Reversibility:** costly — a published topic and schema, and the history
  of these events starts only when they are collected.
- **D-02:** The ingest subscribes only to those four types. No count of Ignored types the broker never sends; an
  unwanted type that does arrive is dropped and counted.
- **D-03:** Every Rejected message goes to `hfp.dlq.v1` with its reason: JSON decode error, missing wrapper, invalid
  topic, invalid payload, oversized payload, Delay beyond 7,200 s.
- **D-04:** No Flagged mark for missing or out-of-region coordinates in this phase.

#### Stop mark
- **D-05:** A Vehicle is marked while it is halted at a passenger Stop: from `ars` to `dep`. `arr` only means it
  entered the stop radius. A standstill elsewhere gets no mark.
- **D-06:** The mark is a small ring at the Vehicle in its Mode colour, shown only while halted. Moving Vehicles stay
  trails only. This is the one exception to SERVE-10's "no marker at the head of a trail".
- **D-07:** Metro and ferry send no stop events, so they never get the mark.

#### Quiet Feed and silent Vehicles
- **D-08:** When the whole Feed stops, the map keeps the last picture under the Staleness warning. The 30 s Vehicle
  age limit removes a Vehicle only while others keep reporting.
- **D-09:** A removed Vehicle's trail goes with it at 30 s.

#### Latency meter
- **D-10:** Two values: Event time to screen, and Ingest time to screen.
- **D-11:** Both include the 3 s playback delay, and the page states the 3 s next to them.
- **D-12:** Both average the last 60 s.

#### Rule diagram
- **D-13:** A Mermaid flowchart in a doc under `docs/` shows ingest and cleaning together: where a message is Ignored,
  Rejected to `hfp.dlq.v1`, or Dropped by cleaning. The cleaning part is an ordered first-match decision list against
  the Vehicle's last kept report, not a funnel: it shows the early "keep" exits and that a Dropped report leaves the
  state unchanged.

### Claude's Discretion
- Look and place of the Staleness warning and the "last data N s ago" label (text, not colour alone).
- How the browser estimates its clock offset from the server to correct the latency values.

#### Folded Todos
- `2026-12-07-refactor-the-vehicle-store-and-stream-in-phase-4.md`: success criterion 7.
- `2026-11-29-make-the-ingest-producer-recover-after-a-kafka-broker-restar.md`: the liveness half is done (2024cd0);
  open is why the producer did not recover by itself. Not reproduced; may need a longer outage.
- `2026-11-29-show-a-stop-indication-on-the-map.md`: answered by D-05 to D-07 (at passenger Stops, no Stop points
  from the Timetable).

### Deferred Ideas (OUT OF SCOPE)
- Flagged mark for missing or out-of-region coordinates.
- A check that fails when cleaning rules or thresholds change without a new `RULE_VERSION` (raised before this
  discussion, not decided).
- Reviewed todos not folded: the other matches of the todo search were not selected by the user.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (CONTEXT.md holds where it differs) | Research Support |
|----|-------------|------------------|
| ING-02 | `vp`, `arr`, `ars`, `dep` enter the event log; the rest are Ignored, never in `hfp.dlq.v1` | Pattern 1; Pitfalls 1, 2 |
| ING-04 | Rejected goes to `hfp.dlq.v1` with reason, counted in `rejected_total` (the Flagged half is deferred by D-04) | Pattern 1; Pitfall 3 |
| SERVE-06 | "last data N s ago" label | Patterns 3, 4 |
| SERVE-07 | Staleness banner after 10 s by Ingest time, as text | Patterns 3, 4; Pitfalls 4, 5 |
| SERVE-08 | Vehicle leaves 30 s after its last accepted report | Pattern 3; Pitfalls 4, 6 |
| SERVE-09 | Keyboard operable with visible focus; degrade with no graphics context | Pattern 7 (both gaps measured) |
| SERVE-11 | Event time to screen average | Pattern 5 |
| SERVE-12 | Ingest time to screen average | Pattern 5 |
| VER-09 | Two boundary tests against the real other side, named by CI, skip fails | Pattern 8 |
| VER-10 | axe through Playwright in CI, manual keyboard pass, attribution assertion | Pattern 8; Package audit |
</phase_requirements>

## Summary

Most of the phase extends seams that exist. Three findings change what the plan must contain. First, `dep` is sent when the Vehicle leaves the stop radius, not when it starts to move: in a 5 minute capture a bus was already more than 15 m from its `ars` position 4.6 s (median) before `dep`, a train 25 s. A literal D-05 ring therefore sits on, or behind, a departing Vehicle; this needs a user answer (Open Question 1). Second, the backlog frame carries no Ingest time (the client copies the point's Event time into `ingest_time`), so Staleness and Vehicle age after a connect would be computed from the wrong clock unless the frame is extended. Third, VER-09 and VER-10 need a k3d cluster inside GitHub Actions, which no workflow does today; it is the least certain part of the phase and should be proven early.

The stop events should not go through the Spark processor. The ingest writes `ARR`/`ARS`/`DEP` to the already reserved `hfp.stop-event.v1`; `console-server` reads it with the same consumer as the Clean log, keeps the halted state, pushes a new SSE event, and puts the state in the backlog frame. The browser applies it on the trails' timeline (event seconds), so it stays in step with the 3 s delayed playhead although stop events arrive sooner than cleaned positions.

The producer failure did not reproduce in this session under a broker restart, data loss with topic re-creation, pauses of 12, 30 and 90 s, or six fencing rounds. The liveness restart (commit 2024cd0) stays the recovery.

**Primary recommendation:** plan in this order: package approval and CI cluster proof; behaviour-preserving store/stream refactor; ingest (four types, DLQ, counters); stop events end to end; staleness, age, latency and clock; accessibility and boundary tests; diagram and document updates.

## Project Constraints (from CLAUDE.md and CONSTITUTION.md)

- Run cluster work as `fish scripts/cluster/cluster.fish run -- <command>`; recover a stopped cluster with `cluster.fish up` then `close`.
- Judge look and performance in a visible browser window, never headless; say it is a WSL window.
- At most 2 subagents at a time.
- Plan-checker runs once, at most one revision.
- Expected values are literals or spec values (`X-02`). Mutate only functions the phase changed. The verification step runs `/review-tests --depth full`, `/rushmore review` (with the preset path given) and `/review-comments`.
- While editing a test run only that file; before a task commit the touched service's suite and `gate.fish --fast`; browser specs at plan close only if client, server or deploy changed.
- Add `@docs/engineering-practices/CONSTITUTION.md` to the `<context>` of plans that touch tooling, CI, tests or deploy; run `rushmore update` before shipping.
- A rule a lint enforces is not restated in the Constitution.
- Every bug fix is pinned by a test seen failing first.
- Existing tool before new script (Constitution 5); a script's header names what was tried.
- New artifact (package, image) needs the user's approval and an exact pin; a script that finds nothing to check exits 2.
- Java: hexagonal, kind folders and suffixes, no nested types in main code, NullAway. Python: `StrEnum`, no `utils`/`helpers`, tunables in `settings.py`, `application/parsing` has `disallow_any_expr`. Console: FSD, one component per file, arrow functions, closed Tailwind palette, no arbitrary values, one `as const` object per file, comment policy "starting position is no comment".
- Project-wide numbers with their sample live in `project.toml`.
- Keep any portfolio or showcase motive out of project documents (memory note).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Type filter, Rejected, Ignored, counters | Ingest (`hfp-feed-ingest`) | Kafka | Only stage that sees raw MQTT bytes |
| Halted state, backlog state for a new viewer | API (`console-server`) | Kafka (`hfp.stop-event.v1`) | A reconnecting browser has no history of stop events |
| When the ring is visible | Browser | — | Depends on the playhead, which only the browser has |
| Staleness, Vehicle age, latency | Browser | API (server time, ingest time in backlog) | View rules; the server supplies the clock and the facts |
| Accessibility, no-graphics message | Browser | — | DOM |
| Boundary and axe runs | CI | Local k3d | VER-09, VER-10 |

## Standard Stack

### Core
No new runtime library. Existing: `confluent-kafka==2.16.2` (bundles librdkafka 2.16.0) [VERIFIED: `confluent_kafka.libversion()` this session], `paho-mqtt==2.2.0`, `pydantic==2.14.4`, Spring Boot SSE, zustand 5.1.0, deck.gl 9.4.2 (`ScatterplotLayer` from `@deck.gl/layers`, `DataFilterExtension` from `@deck.gl/extensions`), `@playwright/test` 1.65.1.

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `prometheus-client` (PyPI) | 0.26.0 | `rejected_total`, `ignored_total` on the ingest | Same artifact and version as `refinement-processor` already pins |
| `@axe-core/playwright` (npm) | 4.14.1 | axe in the browser specs [CITED: playwright.dev/docs/accessibility-testing] | VER-10 |
| `ajv` (npm) | 8.20.0 | Validate the real SSE frames against the 2020-12 schemas, via `ajv/dist/2020` [CITED: ajv.js.org/json-schema.html] | VER-09, browser boundary |
| `ajv-formats` (npm) | 3.0.1 | `date-time` assertions, matching `PushContract`'s format checks [ASSUMED package pairing] | With `ajv` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `ajv` in `tests/browser` | Assert only on drawn output, as `feed-burst.spec.ts` does | No new package, but the JSON Schema is then checked on the server side only, against ADR tech 0017 "checked on both sides" |
| The `ajv@6.15.0` already in the lockfiles | — | Not usable: the contracts declare draft 2020-12 |

**Installation (after approval):**
```bash
pnpm --dir tests/browser add -D --save-exact @axe-core/playwright@4.14.1 ajv@8.20.0 ajv-formats@3.0.1
```

## Package Legitimacy Audit

| Package | Registry | Latest publish | Downloads/wk | Source Repo | Verdict | Disposition |
|---------|----------|----------------|--------------|-------------|---------|-------------|
| `@axe-core/playwright` | npm | 2026-11-24 | 31M | dequelabs/axe-core-npm | SUS (too-new) | Flagged: `checkpoint:human-verify` |
| `axe-core` (its dependency, `~4.14.1`) | npm | 2026-11-16 | 127M | dequelabs/axe-core | SUS (too-new) | Flagged: same checkpoint |
| `ajv` | npm | 2026-04-24 | 569M | ajv-validator/ajv | OK | New artifact: needs user approval |
| `ajv-formats` | npm | 2024-03-30 | 228M | ajv-validator/ajv-formats | OK | New artifact: needs user approval |
| `prometheus-client` | PyPI | 2026-07-24 | unknown | prometheus/client_python | SUS (unknown-downloads) | Already approved and locked in this repo; no new artifact |

No `postinstall` script on the npm packages. **Removed (SLOP):** none.

## Architecture Patterns

### System Architecture Diagram

```text
HSL MQTT (vp, arr, ars, dep) 
   |
   v
hfp-feed-ingest: topic parse --unwanted type--> Ignored (ignored_total)
   |  validate ---------------------------fail--> hfp.dlq.v1 (raw bytes + reason header, rejected_total)
   |-- vp --------> hfp.vehicle-position.v1 --> refinement-processor --> ...clean.v1 --\
   |-- arr/ars/dep --> hfp.stop-event.v1 ------------------------------------------------>  console-server
                                                                                          | one consumer, both topics
                                                                                          | trail buffer + halted state
                                                       GET /api/v1/server-time <----------|
                                                       SSE: vehicle-backlog (+ ingest time, halt),
                                                            vehicle-position, vehicle-halt (new)
                                                                                          v
browser store --> snapshot (trails, halts, newest ingest) --> rAF loop (playhead) --> trails + rings
                        |                                          |
                        +--> Staleness label/banner                +--> latency window (60 s)
```

### Pattern 1: Ingest outcomes (D-01 to D-03)

- `EventType` today is `VP = "VP"`, `ARR = "ARR"`, `DEP = "DEP"` [VERIFIED: `domain/event_type.py:6-9`]; add `ARS = "ARS"`. The topic level is the lowercase form (`parsing/topic.py:35`).
- Subscribe to four filters `/hfp/v2/journey/ongoing/<type>/#`, derived from `EventType`; delete the `mqtt_topic_filter` setting (`settings.py:42`, today `"/hfp/v2/journey/ongoing/vp/#"`) and `MQTT_TOPIC_FILTER` in `deploy/base/hfp-feed-ingest/kustomization.yaml`. paho takes a list of `(topic, qos)` [ASSUMED].
- Reasons today: `"json_decode_error"`, `"missing_wrapper"`, `"invalid_payload"`, `"payload_too_large"`, `"unsupported_event_type"`, `"invalid_topic"` [VERIFIED: `domain/parse_failure.py:10-15`]. `unsupported_event_type` becomes Ignored; every other reason is Rejected; add `delay_out_of_bounds`. Update the docstring at line 8, which says these are not a Rejected outcome.
- Delay bound: check `abs(dl) > 7200` in `accept`, after parsing, so the reason is its own (a pydantic bound would report `invalid_payload`). 7,200 passes, 7,201 and -7,201 are Rejected.
- The wrapper key is the event type (`VP`, `ARR`, `ARS`, `DEP`) [CITED: digitransit HFP page]. `parse_feed_payload` hardcodes `WRAPPER_KEY = "VP"` (`feed_payload.py:26`). Keep validation in JSON mode: the models are `strict=True`, which accepts date strings from JSON only [ASSUMED].
- Stop events need `stop` (required; `StopEvent.stop_id` is a required string, `schemas/StopEvent.avsc:75-79`), `ttarr` for `ARR`/`ARS` and `ttdep` for `DEP` as `scheduled_time`. In 9,811 captured stop events `stop` was never null and was always an integer [VERIFIED: live capture].
- DLQ record: value = the raw payload (cut at `MAX_PAYLOAD_BYTES = 8192`), headers `reason`, `mqtt_topic`, `ingest_time`, `payload_bytes`; key `<operator_id>/<vehicle_number>` when the topic parsed, else none. The invalid-UTF-8 topic branch in `adapters/mqtt_feed.py:57-65` must reach the DLQ too. The record layout is a recommendation [ASSUMED]; `hfp.dlq.v1` has `value_subject: null`, so no Avro schema.
- Counters: `Counter("rejected", ..., ["reason"])` exports `rejected_total`. Serve `/metrics` on port 8080 by copying the shape of `refinement-processor`'s `adapters/health_server.py` (it sets `Content-Type`; the ingest's server sends none, and Prometheus 3 rejects a scrape without one [ASSUMED]). Add a ClusterIP Service and a scrape job with a `keep` relabel, as for the processor.

**Contracts and checks that must move together:**
- `contracts/event-log.json`: `hfp.dlq.v1` and `hfp.stop-event.v1` have `partitions`, retention null and `created_in_phase: 2`; subject `hfp.stop-event.v1-value` has `register_in_phase: 2` [VERIFIED: `event-log.json:54-75,157-164`].
- `CHECKED_PHASES = frozenset({1, 3})` [VERIFIED: `check_event_log_registry.py:26`] and `REGISTERED_PHASES = frozenset({1, 3})` [VERIFIED: `manage_schema_registry.py:45`].
- Proposed sizing (arithmetic, not measured on disk [ASSUMED]): stop events 1 partition, 2 days, 1.5 GB cap; DLQ 1 partition, 7 days, 500 MB cap; `segment.bytes` 128 MiB; both inside the 5 GB reserved for non-raw topics next to the Clean topic's 2 GB.
- `StopEvent.avsc`'s `event_type` doc says "ARR for an Arrival or DEP for a Departure"; add ARS and regenerate both languages.
- Test fixtures that create topics (ingest `conftest.py`, `VehiclePositionConsumerIT`) need the new topics.

**Measured load** (Monday about 20:00 Helsinki, 480 s): VP 1,027/s, ARR 7.9/s, ARS 5.0/s, DEP 7.6/s, so about 2% more messages for the ingest [VERIFIED: live capture]. The recording `data/hfp-vp-0800.jsonl` (5.65 million reports) holds 2,356 messages with Delay beyond 7,200 s, from 3 Vehicles (2 trains, 1 tram); those 3 will leave the map. Today's `accept` took all of the first 1,000,000 recorded reports [VERIFIED: replay this session].

### Pattern 2: Stop events to the map

**Feed behaviour** [VERIFIED: live captures 2026-12-07, two evening windows of 480 s and 300 s; not a rush-hour sample]:

| Fact | Number |
|---|---|
| Modes sending `arr`/`ars`/`dep` | bus, tram, train only (the HSL page also excludes metro, ferry, `ubus`, `robot`) |
| `ars` whose next `ars`/`dep` of that Vehicle is `dep` at the same Stop | 1,198 of 1,286 (93%); 55 had none in the window, 21 were followed by `ars` elsewhere, 12 by a repeat |
| Bus `dep` preceded by `ars` at the same Stop | 1,332 of 2,431 (a bus often leaves a stop it never halted at) |
| Halt length `ars` to `dep`, median / p99 | bus 25 / 163 s, tram 30 / 245 s, train 60 / 94 s |
| Already > 15 m from the `ars` position, seconds before `dep` (median / p90) | bus 4.6 / 10.1, tram 2.1 / 5.9, train 25.2 / 35.5 |
| Metres between `ars` and `dep` positions, median | bus 54, tram 35, train 412 |
| `vp` `stop` field between `ars` and `dep` | names the halt's Stop even after the Vehicle moves, so it cannot detect departure |

**Design:**
1. State rule, everywhere: a Vehicle is halted when the newest of its `ARS`/`DEP` by Event time is `ARS`. Any later `DEP` clears it, whatever the Stop, so a lost `dep` lasts at most until the next stop. Duplicates and reordering are harmless, so no cleaning step is needed. Ignore `ARR` here.
2. `console-server`: one consumer assigned to both topics (generalise `VehiclePositionConsumer` and `HistoryBacklogRead`, which are typed to `CleanVehiclePosition`; dispatch by value type) rather than a second copy of its lifecycle and backoff code. Add a `StopEventMapper`, an inbound port, and a `vehicle-halt` stream item. `StreamItem` is sealed with an exhaustive switch, so the build forces the handling.
3. Keep halted state in its own map, not inside `VehicleTrailBuffer`: during replay a stop event can be read before the Vehicle's first position, and `sweep()` calls `getLast()` on every trail, which throws on an empty one. Sweep it by the same time window, under the broadcaster's lock.
4. Backlog frame: add per Vehicle a nullable halt (since time, latitude, longitude). A reconnect learns the halted Vehicles from this.
5. New contract `contracts/vehicle-halt-event.schema.json` (operator, number, halted, event time, latitude, longitude), generated TS type, `PushContract` case, `check_schema_regen.fish`. Add the name to `StreamEventNameEnum` and `STREAM_EVENT_NAME` (today `"vehicle-position"`, `"vehicle-backlog"` [VERIFIED: `stream-event-name.ts:2-5`]; no check compares the two sides).
6. Browser: hold `[startSeconds, endSeconds]` on the trails' timeline (an open end is a large finite number). One `ScatterplotLayer` (`filled: false`, `stroked: true`, pixel radius, Mode colour) with `DataFilterExtension({ filterSize: 2 })`, so only `filterRange` changes per frame and the data array changes once per snapshot [CITED: deck.gl 9.4 data-filter-extension]. Ring at the `ars` position. Delete a halt when its Vehicle is removed.

### Pattern 3: Backlog and clocks for Staleness and Vehicle age

- The client builds backlog reports with `event_time: time, ingest_time: time` [VERIFIED: `vehicle-backlog.ts:43-44`]. Extend the backlog frame with each Vehicle's newest **accepted** Ingest time (`ingest_time_ms`), updated on every `add` in `RecentPositionsBuffer`, including reports it does not keep as points (3 s spacing).
- Age limit: `removeSilentVehicles(state, trailSeconds)` evicts when `newest - ms > trailSeconds * 1000` [VERIFIED: `vehicle-state.ts:139-150`]. Pass a new `[vehicle] age_limit_seconds = 30` instead; `trail.seconds = 180` keeps trimming points. This already gives D-08 and D-09, and SERVE-08's frozen report ages out because the processor drops it as `duplicate` and no new Ingest time arrives.
- Staleness = server-now minus the newest Ingest time of **position** reports; show the banner when it exceeds 10 s (`[staleness] threshold_seconds`). Do not count stop events: they bypass the processor and would make a dead processor look fresh.
- Before any data: label "no data yet"; banner after 10 s from page load.

### Pattern 4: Clock offset and page placement (discretion)

**Cristian's algorithm** [CITED: en.wikipedia.org/wiki/Cristian%27s_algorithm]: `GET /api/v1/server-time` returns the server's epoch milliseconds with `Cache-Control: no-store`; the browser computes `offset = server - (t0 + t1) / 2`, takes 5 samples at load and every 60 s, and keeps the one with the smallest round trip. Do not use the SSE heartbeat: `EventSource` does not surface comment lines [ASSUMED], and a one-way time includes the queue delay. The HTTP `Date` header has 1 s resolution. Java: `ServerTimeController` in `adapter/in/web` with an injected `java.time.Clock`.

What the offset does not fix: `console-server` and the ingest share the host clock, but Event time is the Vehicle's clock. Report timestamps run about 0.45 s ahead of this host (`PERFORMANCE.md:419-424`). State no correction for it.

**Placement** (no UI-SPEC by choice; existing overlays: debug top-left, trail slider top-right, legend bottom-left, attribution bottom-right):
- Header row, right of the `h1`: `Last data 2 s ago · Event to screen 7.4 s · Received to screen 5.1 s (both include the 3 s playback delay)`. Dark on white, no overlap, no map resize.
- Banner: overlay in the map region, centred below the top controls (`absolute inset-x-0 top-14 mx-auto w-fit`), `bg-surface text-ink`, text such as "Data is stale: the map shows the last positions". No new palette colour.
- The banner's container is `role="status"` and always mounted; the changing seconds stay outside it, or a screen reader announces every second [CITED: w3.org status-messages for the role; the mounting detail ASSUMED].

### Pattern 5: Latency meter (D-10 to D-12)

A report is on screen at the first frame where its snapshot is drawn **and** the playhead has reached its event seconds. At that frame record `serverNow - event_time` and `serverNow - ingest_time`. This includes the 3 s delay by construction and counts late reports truthfully.
- Pure module in `pages/live-vehicles/lib/`: a pending list sorted by event seconds (merged once per snapshot) and 60 one-second buckets of `{sumEvent, sumIngest, count}`.
- Exclude backlog reports (their times are history). Discard pending on `visibilitychange`, as `frameWindow` does (`use-frame-loop.ts`).
- Publish to React once a second at most; `DeckGL` must not re-render (`vehicle-map.tsx` memo comment).
- Show a dash until the first clock sample and the first sample of the window.

### Pattern 6: Store and stream refactor (criterion 7)

- `create<VehicleStore>()` bound store `useVehicleStore` (keep a `createVehicleStore(options)` factory so the existing store tests keep their shape).
- Selectors in `model/vehicle-selectors.ts`. **Selectors must return stored references**: zustand 5 loops on a selector that returns a new array or object [CITED: zustand.docs.pmnd.rs migrating-to-v5]. So `trails` stays computed at write time and stored; do not select `selectTrails(state)` from a component.
- `useVehicleStream(): void` holds the `EventSource` and the 1 s tick and calls `useVehicleStore.getState()`; no store parameter.
- The frame loop reads `useVehicleStore.getState()` and re-anchors the playhead from `useVehicleStore.subscribe` (zustand "transient updates") [CITED: zustand README v5]. `VehicleMap` loses the `live` prop; banner and header select their own values.
- Do it first, with no behaviour change, and keep the existing tests green. Update Constitution Section 3's line about the one vanilla `useStore(store, selector)` site.

### Pattern 7: Accessibility (measured this session against a Vite dev server)

- Tab order: `div.deck-events-root` (focusable, **no visible outline**), `canvas.maplibregl-canvas` (outline set; arrow keys pan and `=` zooms), trail slider, three attribution links. Add `.deck-events-root:focus-visible` to the base layer of `styles.css`. Whether keys work while the first stop has focus, and whether the canvas outline is visible under the deck canvas, were not checked: use a visible window.
- With `--disable-gpu --disable-3d-apis --disable-software-rasterizer`: the heading, slider, legend and attribution render, the map is blank with no message, and the page throws `Failed to create WebGL context`. Feature-detect `canvas.getContext("webgl2")` and render a text message in place of `DeckGL`. This closes the UI-SPEC's known gap.
- Computed, not measured: the 12 px attribution links (`rgb(0 0 0 / 75%)` on `bg-surface/50` over a near-black basemap) come to about 4.4:1, under AA's 4.5:1 [ASSUMED basemap colour]. axe usually reports contrast over a canvas as "incomplete" [ASSUMED], so check by hand; `bg-surface/75` would clear it.

### Pattern 8: Boundary tests and axe in CI (VER-09, VER-10)

- Runner: public repository [VERIFIED: `gh repo view`], so `ubuntu-latest` is 4 CPU, 16 GB, 14 GB SSD [CITED: docs.github.com/en/actions/reference/runners/github-hosted-runners]. `cluster.fish up` asks for 5,548 MB.
- A separate job (own timeout), calling one gate mode or script, as the Constitution requires: mise tools, `playwright install --with-deps chromium`, `cluster.fish up`, then `cluster.fish run -- fish scripts/cluster/test_mode.fish run -- env FEED_TEST_MODE=1 fish scripts/cluster/test_mode.fish forward -- pnpm --dir tests/browser exec playwright test <files> --retries=0`.
- Two named boundary tests: (a) browser and `console-server`: capture the real SSE frames in the page and validate each kind against its `contracts/` schema, then assert the drawn result; (b) event schemas: publish a scenario, read the records of the raw, Clean and stop-event topics from the cluster decoded with the registry (extend `tests/browser/event-log.ts`, which reads keys only).
- "Fails if one is skipped": a Playwright skip passes the run. Use the JSON reporter, whose test status is `'skipped' | 'expected' | 'unexpected' | 'flaky'` [VERIFIED: `playwright@1.65.1/types/testReporter.d.ts:321`], and a `jq` query that requires each named title to be `expected`.
- axe: `new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"])`, scanned with the banner up (test mode is quiet) and down. The CSP is `script-src 'self'`; injection by evaluate should not be blocked [ASSUMED]. Do not set `bypassCSP`.
- The attribution assertion exists (`@live attribution is visible in full`); include it in the job.
- Scenario model: add a stop-report kind (and let `raw` choose the event type) in `scripts/feed/feed_scenario.py`, regenerate `contracts/scenario.schema.json`.

### Anti-Patterns to Avoid
- Routing stop events through Spark: the processor runs near its memory bar and the state rule is idempotent.
- Filtering the ring list in JavaScript every frame: a new array each frame re-uploads the layer's data.
- A second hand-copied Kafka consumer class.
- Computing Staleness from the browser's receive time: the glossary says Ingest time.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| WCAG rule checks | Custom DOM assertions | axe via `@axe-core/playwright` | Maintained rule set |
| JSON Schema validation | Field-by-field asserts | `ajv/dist/2020` | The contract file stays the oracle |
| Time-window visibility on the map | Per-frame filtering | `DataFilterExtension` | GPU uniform only |
| Clock sync | Heartbeat heuristics | Cristian's algorithm over one GET | Established, a few lines |
| Skip detection | A custom reporter | JSON reporter plus `jq` | Existing tool first |

## Common Pitfalls

1. **Drill records block the phase set.** `drill.hfp.vehicle-position.v1` and `drill.hfp.dlq.v1` already say `created_in_phase: 4` with null settings (`event-log.json:109-130`). Adding 4 to `CHECKED_PHASES` makes the check demand them. Move the drill records off 4 (they are descoped).
2. **The registry subject must exist before the ingest starts.** `from_settings` calls `get_latest_version` and stops without it. Register the stop-event subject (`REGISTERED_PHASES`) in the same change. After a Kafka pod deletion the registry still needs a manual restart (pending todo, not folded).
3. **`ubus` and `robot` modes** are on the HSL page; `Mode` has five values, so such a message would be Rejected as `invalid_topic`. None appeared in that recording or in 45 s and 20 s live samples. Accept this and note it in the ADR.
4. **Fabricated backlog Ingest time** (Pattern 3). Warning sign: banner state or evictions differ between a fresh load and a long-open tab.
5. **Banner baseline.** Cleaned records reach the console in seconds, not instantly (spike p95 4.0 to 4.4 s, one record's maximum 9.7 s). A processor catch-up after a cluster resume will raise the banner; that is correct behaviour, and tests must wait for fresh data, not sleep.
6. **Resume after a long quiet** evicts every Vehicle that is not in the first fresh batch, then they return as new trails. This follows D-08 as worded; mention it in UAT.
7. **The smoke spec forbids the ring.** `cluster-smoke.spec.ts:386-390` fails if any shader contains `scatterplot.`. Replace that assertion with one on the halt layer's data (extend `map-trails.ts`).
8. **Existing tests assert the old behaviour:** `test_accept.py` expects `ARR`/`DEP` to be `UNSUPPORTED_EVENT_TYPE`; `create-frame-layers.test.ts` and `use-vehicle-stream.test.ts` follow the layer list and hook return. SERVE-10's text, ROADMAP criterion 1, REQUIREMENTS ING-02/ING-04, `docs/stack/CONVENTIONS.md` lines 17-18, `CONTEXT.md` (`Arrival` is defined as "reached a Stop"; `arr` is only the radius, `ars` the arrival) and the system diagram (dead-letter "NOT BUILT") need updating.
9. **Late stop events.** Some captured events carried times many minutes old. The newest-by-Event-time rule handles them except as a Vehicle's first event; ignore an `ARS` older than the backlog window.
10. **Vehicle clock ahead.** Positions are capped at Ingest time + 5 s by the processor; stop events are not. Apply no new rule, but write ring tests with sane times.
11. **A dropped SSE halt event.** The subscriber queue drops the oldest of 256. The next stop event heals it.

## The ingest producer after a Kafka restart

[VERIFIED: probes this session, `apache/kafka` 4.3.2 in Docker, the ingest's producer settings, confluent-kafka 2.16.2]

| Fault | Result |
|---|---|
| Broker stopped 30 s, data kept | delivery resumed, 0 failed |
| Broker replaced by an empty one, topic re-created | delivery resumed, 0 failed |
| Combined node paused 12, 30, 90 s | resumed each time |
| Separate controller, broker paused 14 s, 6 rounds | resumed each time (that fencing occurred was not confirmed from the controller log) |

- Topic re-creation is not the 2026-11-29 cause: the local Kafka moved to `emptyDir` on 2026-11-30 (commit e186ab4), after the failure.
- librdkafka issue 5430 (open, with unmerged fix 5431) describes a producer stuck on `_MSG_TIMED_OUT` after a transient `leader=-1`, logging `new leader-1 not found in cache`, the warning this repository saw. The code path it names is present in v2.16.0 [VERIFIED: `rdkafka_metadata.c` v2.16.0 lines 2278-2288]. That it caused this failure is [ASSUMED].
- **Recommendation:** no code. Record the probe results and the upstream issue in the todo and close it; the liveness restart (120 s without a delivery, then 3 probes at 20 s) is the recovery. Shortening `message.timeout.ms` does not unstick a producer.

## Rule diagram (D-13)

Place it in `docs/diagrams/system/ingest-and-cleaning-rules.md`. Order read from `accept.py`, `topic.py`, `feed_payload.py` and `cleaning_rules.py:113-148`; stop events skip cleaning.

```mermaid
flowchart TD
  m[MQTT message] --> t{topic shape valid?}
  t -- no --> R[Rejected: hfp.dlq.v1]
  t -- yes --> k{type is vp, arr, ars or dep?}
  k -- no --> I[Ignored, counted]
  k -- yes --> p{mode and ids, size, JSON, wrapper, fields, Delay within 7200 s?}
  p -- no --> R
  p -- arr ars dep --> S[stop-event log, no cleaning]
  p -- vp --> L[raw event log] --> d0{decodable?}
  d0 -- no --> D[Dropped: state unchanged]
  d0 -- yes --> c[cap Event time at Ingest time + 5 s] --> f{a last kept report?}
  f -- no --> K[keep]
  f -- yes --> d1{same Event time?}
  d1 -- yes, duplicate --> D
  d1 -- no --> d2{capped time not newer?}
  d2 -- yes, not_newer --> D
  d2 -- no --> g{both have a position?}
  g -- no --> K
  g -- yes --> d3{same position within 3 s?}
  d3 -- yes, same_position --> D
  d3 -- no --> g2{more than 10 s since last position?}
  g2 -- yes --> K
  g2 -- no --> d4{implies over 60 m/s?}
  d4 -- yes, impossible_jump --> D
  d4 -- no --> K
```

Drop reasons are `"duplicate"`, `"not_newer"`, `"same_position"`, `"impossible_jump"`, `"undecodable"` [VERIFIED: `drop_reason.py:7-11`]; thresholds `max_event_ahead_seconds = 5`, `max_speed_ms = 60`, `max_repeat_seconds = 3`, `max_gap_seconds = 10` [VERIFIED: `project.toml:29-52`]. The real `topic.py` checks the event type before mode and ids, as drawn.

## Code Examples

```typescript
// Halt rings. Source: deck.gl 9.4 DataFilterExtension docs; values are on the trails' event-seconds timeline.
const HALT_EXTENSIONS = [new DataFilterExtension({ filterSize: 2 })];
new ScatterplotLayer<Halt, DataFilterExtensionProps<Halt>>({
    id: "halts",
    data: halts, // same reference until a snapshot changes it
    getPosition: (halt) => halt.position,
    filled: false,
    stroked: true,
    radiusUnits: "pixels",
    lineWidthUnits: "pixels",
    getRadius: HALT_RADIUS_PIXELS,
    getLineWidth: HALT_LINE_PIXELS,
    getLineColor: (halt) => getTrailColour(halt.mode),
    getFilterValue: (halt) => [halt.startSeconds, halt.endSeconds],
    filterRange: [[-OPEN_END, time], [time, OPEN_END]],
    extensions: HALT_EXTENSIONS,
});
```

```typescript
// One clock sample (Cristian). Keep the sample with the smallest round trip.
const t0 = Date.now();
const { server_time_ms: server } = (await (await fetch("/api/v1/server-time", { cache: "no-store" })).json()) as ServerTime;
const t1 = Date.now();
const sample = { offsetMs: server - (t0 + t1) / 2, roundTripMs: t1 - t0 };
```

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | paho subscribes to a list of filters in one call | Pattern 1 | Four calls instead |
| A2 | Strict pydantic accepts date strings in JSON mode only | Pattern 1 | Parser shape differs |
| A3 | Prometheus 3 rejects a scrape with no Content-Type | Pattern 1 | None if the header is set |
| A4 | DLQ record layout and truncation | Pattern 1 | User may want the whole payload |
| A5 | Topic sizing for DLQ and stop events | Pattern 1 | Retention too short or disk over budget |
| A6 | `EventSource` hides comments; `role="status"` mounting detail | Pattern 4 | Minor |
| A7 | Attribution contrast figure; axe "incomplete" over canvas; evaluate bypasses CSP | Patterns 7, 8 | axe job fails or misses |
| A8 | The 2026-11-29 failure was librdkafka 5430 | Producer | It may recur for another reason; liveness still covers it |
| A9 | A k3d platform fits the hosted runner's 14 GB disk and starts within a job timeout | Pattern 8 | VER-09/10 need another way to run |

## Open Questions (RESOLVED)

1. **The ring and departure (ask before planning the ring).** — RESOLVED: the user chose Option 1 on 2026-12-07; D-05 in CONTEXT.md was amended to it, and plan 12 implements it with the 20 m in `project.toml` as an unmeasured tunable. D-05 says "from `ars` to `dep`" and "while it is halted"; the feed makes these differ by about 4.6 s (bus) and 25 s (train).
   - Option 1 (recommended): end the ring at `dep` **or** at the first position more than about 20 m from the `ars` position, whichever is first. Matches "halted", also heals a lost `dep`. The 20 m is a guess; GPS drift while standing was not measured as a false-clear rate.
   - Option 2: literal `dep`. Simplest; a train's ring stays at the platform for about 25 s after it left.
   - D-05 is a locked decision: without the user's agreement to Option 1, plan Option 2.
2. **CI cluster job.** — RESOLVED: plan 01 is the phase tracer and proves it first on a hosted runner; if the runner cannot hold the cluster, it stops and puts the choice (self-hosted runner, a CI-only overlay, or local runs only) to the user and records the answer. Nothing runs a cluster in CI today, and `cluster.fish up` also needs the live HSL broker to become ready. Prove it first; if the runner cannot hold it, return to the user (a self-hosted runner on a public repository is a security trade-off).
3. **WCAG 2.2.2 (Pause, Stop, Hide).** — RESOLVED: no pause control is built in this phase; plan 16's manual pass records 2.2.2 as a gap for the user, and plan 18 states it in ADR-tech-0010. The trails move automatically beside other content [CITED: w3.org pause-stop-hide]; axe does not test it. No pause control is in this phase's scope; the manual pass should record it as an accepted gap or the user adds it.
4. **Text alternative.** — RESOLVED: plan 10 removes the table sentence from `CONVENTIONS.md` and rebuilds no table. `CONVENTIONS.md` still says the vehicles are also shown as a table; the table was removed on 2026-11-29 (703425e). Update the text; do not rebuild the table unasked.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Docker, k3d cluster `hsl` | integration and browser tests | yes (paused, not touched) | — | — |
| Images `apache/kafka`, `cp-schema-registry`, `mosquitto:dev` | integration tests | yes | Kafka 4.3.2 | — |
| HSL MQTT broker | live specs, cluster readiness | yes (captured from) | — | test mode |
| `uv`, `pnpm`, `duckdb`, `gh` | build and checks | yes | — | — |
| Host memory | cluster run | 3.8 GB available of 8.9 GB at research time, swap nearly full | — | close other work |
| Visible browser (WSLg) | keyboard pass, look checks | assumed | — | user's own browser |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | pytest 9.2.0 (ingest), JUnit 5 (server), Vitest 5.1.1 (client), Playwright 1.65.1 (stack) |
| Config file | service `pyproject.toml`, `build.gradle.kts`, `vite.config.ts`, `tests/browser/playwright.config.ts` |
| Quick run command | the single file, per Constitution Section 2 |
| Full suite command | `fish scripts/checks/gate.fish --full`, then the cluster specs |

### Phase Requirements to Test Map
| Req ID | Behavior | Type | Automated Command | File Exists? |
|--------|----------|------|-------------------|-------------|
| ING-02 | One message of each of the 18 types: four reach their topics, nothing in the DLQ | integration | `uv --directory services/hfp-feed-ingest run pytest -m integration` | extend `test_service_integration.py` |
| ING-02 | An unwanted type that arrives is Ignored and counted | unit | `uv --directory services/hfp-feed-ingest run pytest` | extend `test_accept.py`, `test_ingest_message.py` |
| ING-04 | Each reason lands in the DLQ with its header; 7,200 passes, 7,201 and -7,201 do not; `rejected_total` | unit + integration | same two commands | extend |
| SERVE-06/07 | Label text; banner at just over 10 s and not at 10 s; clears on new data; backlog Ingest time used | unit | `pnpm --dir services/console-client exec vitest run <file>` | Wave 0 |
| SERVE-08 | Frozen Vehicle leaves while a sentinel reports; stays when all are quiet | unit + `@emulator` | vitest; `cluster.fish run -- fish scripts/cluster/test_mode.fish run` | `vehicle-store.test.ts` extend; spec Wave 0 |
| D-05/06 | `ars` shows the ring, `dep` removes it, a reload keeps it | unit (server, client) + `@emulator` | `./gradlew :console-server:test`; vitest; stack run | Wave 0 |
| SERVE-09 | Visible focus on each stop; message with no WebGL2 | browser | `pnpm --dir tests/browser exec playwright test <file>` | Wave 0, plus manual pass |
| SERVE-11/12 | Average over 60 s from literal inputs; late report; backlog excluded; offset applied | unit | vitest | Wave 0 |
| VER-09 | Two named boundary tests; a skipped one fails the job | browser + CI | CI job | Wave 0 |
| VER-10 | axe with no violations; attribution present | browser + CI | CI job | Wave 0 |
| criterion 7 | Refactor keeps behaviour | unit | `pnpm --dir services/console-client run test` | exists |

### Sampling Rate
- **Per task commit:** the touched service's suite and `gate.fish --fast`.
- **Per wave:** the plan's own checks; the gate once at the end of a run of sequential plans.
- **Phase gate:** everything once, including the stack and live specs.

### Wave 0 Gaps
- [ ] Package approval for the axe and ajv packages.
- [ ] `tests/browser/boundary.spec.ts`, `tests/browser/accessibility.spec.ts` (Constitution: titles tagged `@live` or `@emulator`).
- [ ] Console tests for staleness, latency window, halt state, clock sample.
- [ ] Server tests for the stop-event mapper, halted state, server-time controller.
- [ ] Scenario model support for stop reports.

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | public read-only page |
| V3 Session Management | no | no sessions |
| V4 Access Control | yes | `/metrics` and Kafka stay cluster-internal; `check_exposed_services` holds this |
| V5 Input Validation | yes | pydantic over the whole payload; `StopEventMapper` for the log; DLQ bytes are never parsed or rendered again |
| V6 Cryptography | no | none added |

| Threat | STRIDE | Mitigation |
|---|---|---|
| Flood of bad messages fills the broker disk | DoS | DLQ `retention.bytes`, payload cut at 8,192 bytes |
| Hostile topic text in logs or headers | Tampering | JSON-escaped log lines as today; headers are bytes |
| Unbounded halt state | DoS | swept with the same window as trails |
| `/api/v1/server-time` abuse | DoS | constant-cost GET, discloses only the time; the rate limit filter covers state-changing endpoints only |

## Sources

### Primary (HIGH)
- Repository source files cited above, read this session.
- Live HFP captures, 2026-12-07 evening; the recording `data/hfp-vp-0800.jsonl`.
- Producer, keyboard and no-WebGL probes run this session (scratch scripts and captures moved to the trash afterwards).
- <https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/> (18 event types, fields, modes without events).
- Context7: `/pmndrs/zustand`, `/visgl/deck.gl`.

### Secondary (MEDIUM)
- <https://zustand.docs.pmnd.rs/reference/migrations/migrating-to-v5>
- <https://playwright.dev/docs/accessibility-testing>, <https://ajv.js.org/json-schema.html>
- <https://docs.github.com/en/actions/reference/runners/github-hosted-runners>
- <https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html>, <https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html>

### Tertiary (LOW)
- <https://github.com/confluentinc/librdkafka/issues/5430> and pull 5431, as the cause of the 2026-11-29 failure.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, almost all in place.
- Architecture: HIGH for the seams; MEDIUM for the ring rule until Open Question 1.
- Pitfalls: HIGH, read from code and captures.
- CI job: MEDIUM to LOW, never run.

**Research date:** 2026-12-07
**Valid until:** 2027-01-06; recheck the librdkafka issues and the axe versions before installing.
