# Phase 4: Live map hardening - Context

**Gathered:** 2026-12-07
**Status:** Ready for planning

<domain>
## Phase Boundary

The goal and success criteria of "Phase 4" in `.planning/ROADMAP.md` (ING-02, ING-04, SERVE-06 to SERVE-09,
SERVE-11, SERVE-12, VER-09, VER-10), plus a mark on the map for a Vehicle halted at a Stop and the ingest producer's
recovery after a Kafka restart. Where a decision below differs from the roadmap or REQUIREMENTS.md, the decision
holds and the plan updates that text.
</domain>

<decisions>
## Implementation Decisions

### Ingest and dead letters
- **D-01:** The event log takes `vp`, `arr`, `ars` and `dep`. `ars` is new against ADR domain 0002, which says a
  wider set needs a new ADR: write one. — **Reversibility:** costly — a published topic and schema, and the history
  of these events starts only when they are collected.
- **D-02:** The ingest subscribes only to those four types. No count of Ignored types the broker never sends; an
  unwanted type that does arrive is dropped and counted.
- **D-03:** Every Rejected message goes to `hfp.dlq.v1` with its reason: JSON decode error, missing wrapper, invalid
  topic, invalid payload, oversized payload, Delay beyond 7,200 s.
  **Changed 2026-12-08 (user, 75331c6):** a Delay beyond 7,200 s is not a rejection; the report is Accepted with its
  Delay unknown, so five reasons remain.
- **D-04:** No Flagged mark for missing or out-of-region coordinates in this phase.

### Stop mark
- **D-05:** A Vehicle is marked while it is halted at a passenger Stop: from `ars` to `dep`. `arr` only means it
  entered the stop radius. A standstill elsewhere gets no mark. The ring also ends at the first position more than
  about 20 m from the `ars` position, if that comes before `dep` (user, 2026-12-07, after research found `dep` trails
  the actual departure). The 20 m is unmeasured.
- **D-06:** The mark is a small ring at the Vehicle in its Mode colour, shown only while halted. Moving Vehicles stay
  trails only. This is the one exception to SERVE-10's "no marker at the head of a trail".
- **D-07:** Metro and ferry send no stop events, so they never get the mark.

### Quiet Feed and silent Vehicles
- **D-08:** When the whole Feed stops, the map keeps the last picture under the Staleness warning. The 30 s Vehicle
  age limit removes a Vehicle only while others keep reporting.
- **D-09:** A removed Vehicle's trail goes with it at 30 s.

### Latency meter
- **D-10:** Two values: Event time to screen, and Ingest time to screen.
- **D-11:** Both include the 3 s playback delay, and the page states the 3 s next to them.
- **D-12:** Both average the last 60 s.

### Rule diagram
- **D-13:** A Mermaid flowchart in a doc under `docs/` shows ingest and cleaning together: where a message is Ignored,
  Rejected to `hfp.dlq.v1`, or Dropped by cleaning. The cleaning part is an ordered first-match decision list against
  the Vehicle's last kept report, not a funnel: it shows the early "keep" exits and that a Dropped report leaves the
  state unchanged.

### Python adapter and port layout
- **D-14:** In `hfp-feed-ingest` and `refinement-processor`, adapters and application ports are split into `inbound/`
  and `outbound/` (not `in`, a Python keyword). Inbound is what the unit consumes as its work and what it is asked
  (reading Kafka, a health probe); outbound is what it produces and what it asks (writing Kafka, a schema registry
  lookup). Setup shared by both sides sits directly in `adapters/`. A module holding both directions is split. The
  import-linter contracts and the Constitution are updated with it. `application/` keeps importing PySpark; record
  that as deliberate. Sides as in the "Which side" table of
  `custom-ai-skills/docs/reference/architecture-presets/hexagonal/README.md` (reworded 2026-12-08, user's choice):
  `adapters/inbound/` and `adapters/outbound/` folders, ports in `ports/inbound.py` and `ports/outbound.py` inside
  the core folder. Each service keeps its existing core folder name.
- **D-15 (2026-12-07, during execution):** No CI workflow runs `tests/browser`: hosted runners have no GPU, so the
  results would mislead, and the user did not expect this in CI yet. `gate.fish --browser` stays, run by hand on the
  local cluster. VER-09 and VER-10 are met by that run. This overrides any plan text naming a `browser` CI job.

### Claude's Discretion
- Look and place of the Staleness warning and the "last data N s ago" label (text, not colour alone).
- How the browser estimates its clock offset from the server to correct the latency values.

### Folded Todos
- `2026-12-07-refactor-the-vehicle-store-and-stream-in-phase-4.md`: success criterion 7.
- `2026-11-29-make-the-ingest-producer-recover-after-a-kafka-broker-restar.md`: the liveness half is done (2024cd0);
  open is why the producer did not recover by itself. Not reproduced; may need a longer outage.
- `2026-11-29-show-a-stop-indication-on-the-map.md`: answered by D-05 to D-07 (at passenger Stops, no Stop points
  from the Timetable).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`, `CONTEXT.md` (glossary), `project.toml`
- `docs/adr/domain/0002-only-position-arrival-departure-are-in-scope.md` (see D-01, D-02)
- `contracts/event-log.json` (`hfp.dlq.v1`, `hfp.stop-event.v1`), `schemas/StopEvent.avsc`,
  `contracts/vehicle-position-event.schema.json`, `contracts/vehicle-backlog-event.schema.json`
- `docs/engineering-practices/CONSTITUTION.md`, `docs/engineering-practices/PERFORMANCE.md` ("The trail playhead")
- The three folded todos in `.planning/todos/pending/`
- HSL event types:
  <https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/>
  (read 2026-12-07 through a search extract; the page blocks direct fetches). It lists 18 types, not the 14 of the
  ADR and roadmap.

</canonical_refs>

<code_context>
## Existing Code Insights

- `services/hfp-feed-ingest`: the filter is `/hfp/v2/journey/ongoing/vp/#` (`settings.py`); `accept.py` returns
  `UNSUPPORTED_EVENT_TYPE` for `ARR` and `DEP`; `EventType` has no `ARS`; a `ParseFailure` is only logged.
- No stop event reaches `console-server` or the browser today. How it gets there, and how a reconnect learns which
  Vehicles are already halted, is for research and planning.
- `removeSilentVehicles` (`entities/vehicle/model/vehicle-state.ts`) already measures age against the newest Ingest
  time held, which gives D-08; today its limit is the 180 s trail length.
- The map redraws every animation frame outside React (`pages/live-vehicles/api/use-frame-loop.ts`).

</code_context>

<specifics>
## Specific Ideas

The user wants Arrivals and Departures kept in order to show that a Vehicle stopped.

</specifics>

<deferred>
## Deferred Ideas

- Flagged mark for missing or out-of-region coordinates.
- A check that fails when cleaning rules or thresholds change without a new `RULE_VERSION` (raised before this
  discussion, not decided).

### Reviewed Todos (not folded)
- The other matches of the todo search: not selected by the user.

</deferred>

---

*Phase: 4-Live map hardening*
*Context gathered: 2026-12-07*
