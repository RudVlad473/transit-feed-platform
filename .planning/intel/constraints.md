# Constraints

MODE: new. 18 entries from the four SPEC documents. Types: api-contract 1, schema 2, protocol 5, nfr 10 (entry list in SYNTHESIS.md).

How to read an entry:
- Every line between a pair of DATA markers is an exact, unedited line of the source file named in `source:`. Source lines not listed are omitted, not condensed. Blank lines are not reproduced, so a block marked "the whole file" has the file's non-blank lines in order and none of its blank lines.
- Not extracted into this file: HIGH-LEVEL-ARCHITECTURE.md sections Deferred, Known Constraints, Out of Scope, Open Questions and Provenance (these are in context.md), and its How to Verify and Domain Coverage sections (not extracted anywhere); hsl-event-platform-prototype.md sections Recommendation, Outcome, Kept And Discarded, Deferred, Open Questions and Known Constraints (in context.md), and Matrix and Provenance (not extracted anywhere).
- `type:` uses the closest of the four allowed values. Entries typed nfr that are not literally a non-functional requirement (archetype classification, correctness rules, acceptance tests, dev-process) are typed nfr only because no other allowed value fits.
- Per the source files themselves, several values here are assumptions, single samples or unmeasured; they are labelled as such inside the quoted text, and INGEST-CONFLICTS.md lists them.

## HLA: Archetype classification and budget notes
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (front-matter lines 2 to 4 and the Classification section; the `---` delimiters are not repeated)
DATA_2HnOPtT4_START
archetypes: [stream-processing, etl-pipeline, bff, spa, background-jobs]
primary_artifact: a Feed message (Position report, Arrival or Departure) turned into a validated, normalized event record
budget_notes: "Feed ~810 Position reports/s average and ~1.2K/s peak (about 21GB/day raw, 147GB over 7 days, botec.py) on one ~8GB single-machine host with one developer; live end-to-end target p95 under 5s and consumer lag under 10s are assumed service targets, not guarantees"
# Classification
**stream-processing** — a continuous Feed of per-Vehicle reports is validated, de-duplicated, ordered by Event time and turned into windowed Delay per Route and Direction on the Live path, and a restarted or replayed run must give the same answer.
**etl-pipeline** — the Historical path moves the same events into a kept history and the Timetable into reference data, then builds summary tables from them on a schedule; the Timetable load and the summary build are batch extract-transform-load even though the first stage is streaming.
**bff** — one server exists only to serve the console: it fans live results out to browsers, answers time-range queries from the summaries, and fronts the Drill commands, so no browser talks to the stream or the stores directly.
**spa** — the console is a single browser page holding a live map, a pipeline-health panel and (later) the Planner screens, driven by a shared time-range control.
**background-jobs** — Timetable refresh, summary build, history upkeep and the check that the two paths agree run on schedules independent of any request.
DATA_2HnOPtT4_END

## HLA: Flow Spine, Live path (Release 1)
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: protocol
- content: (the Flow Spine heading text and stages 1 to 9)
DATA_TMlhMsjO_START
# Flow Spine
Primary artifact: a Feed message, from raw publication to a validated event record, then to aggregates and views. Stages are `name — input → output`. Release 1 is the Live path; the Historical path is bolted on afterwards (prototype order).
Live path (Release 1):
1. accept — Feed message → one typed event record, or an outcome: Rejected (with reason), Ignored (out-of-scope event type, ADR 0002), or Flagged
2. normalize — event record → record with Delay positive-is-late, Direction 0 or 1, instants in UTC, and Vehicle identity (ADR 0001, ADR 0003); the topic's descriptors and the payload merged into one record
3. record — normalized event → durable, replayable event log, keyed so one Vehicle's reports stay ordered
4. load-timetable — Timetable → reference data: Routes, Stops, and a Trip table resolved per Operating day (archetype-derived: etl-pipeline → reference-data refresh; scheduled, see below)
5. match-trip — event log + reference data → each Journey linked to one Trip, or Flagged "unmatched trip" or "ambiguous trip" (never guessed)
6. clean — event log → events without Duplicates, ordered within a grace period; Late events set aside and counted (archetype-derived: stream-processing → event-time ordering and dedup)
7. aggregate — cleaned, matched events → Delay distribution per Route and Direction per 5-minute window; unknown Delay left out and counted
8. publish-live — aggregates and latest Position reports → live results
9. serve-live — live results and pipeline measurements → push to the browser: vehicles coloured by Delay, a "last data N s ago" label, a Staleness banner, the health panel
DATA_TMlhMsjO_END

## HLA: Flow Spine, Historical path (Release 2), scheduled jobs and capability surfaces
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: protocol
- content: (stages 10 to 14, the scheduled-jobs line and the capability surfaces; "5-minute window", "hourly" and "daily" are labelled assumptions in the source's Provenance section, see context.md)
DATA_qcmR1jnB_START
Historical path (Release 2):
10. write-history — event log → a raw history that keeps every event and a cleaned history without Duplicates inside a watermark (a Late event stays recoverable from raw)
11. build-summaries — cleaned history + Timetable versions + On time definition → summary tables per question (punctuality by Route, hour and weekday; headway), rebuilt hourly over a lookback so late events are absorbed, with identical reruns (archetype-derived: etl-pipeline → idempotent backfill)
12. serve-range — summary tables + selected time range → console views; every query takes the range as a parameter; Helsinki-time bucketing happens here
13. maintain-history — kept history → compacted, expired history (archetype-derived: etl-pipeline → small-file upkeep)
14. reconcile-paths — Live-path aggregate and Historical-path aggregate for the same period → a recorded agreement or difference
Scheduled jobs (independent of requests): timetable refresh (daily), summary build (hourly), history upkeep (daily), path reconciliation. Each must be rerunnable for a past logical date.
Capability surfaces (no invented order):
- Drill surface — operations: inject one of six faults (compatible schema change, breaking schema change, bad message, duplicate burst, consumer crash, replay) into the Drill lane; each returns a visible result in the health panel. Called from the console; never reaches the Live lane (ADR 0004).
- Replay surface — operation: recompute a past period from the event log with identical results; called by a Drill, by a bug-fix rerun and by CI.
- Console views — operations: pick a time range, pick a Route, switch map mode; called from the browser (Release 2 screens; Release 1 has only the live map and health panel).
DATA_qcmR1jnB_END

## HLA: Boundaries, the three boundary-spanning contracts
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: api-contract
- content: (Cross-cutting, Runtime, the Boundaries bullet; "ADR 0002" etc. in the HLA mean the domain ADRs, see the numbering note in INGEST-CONFLICTS.md)
DATA_3BVyTrYE_START
- Boundaries: [boundary-spanning] three contracts are agreed between separately built parts. (1) Feed → ingest → every consumer: the event schemas, written in two languages and checked for compatibility before registration, with a separate subject for Drills. (2) Browser ↔ console server: the push stream's message shape, the time-range and Route query parameters, and the minimum-range rules the control must enforce. (3) Summary tables ↔ console server: column meanings, including Delay sign and Helsinki-time buckets. Only the ingest stage talks to the open internet for the Feed; only the Timetable load talks to HSL for the Timetable; only the console server is called by browsers. (ASVS: V4 API and Web Service, L2)
DATA_3BVyTrYE_END

## HLA: Identity rules (Vehicle, Journey, Duplicate)
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: schema
- content: (Cross-cutting, Runtime, the Identity bullet)
DATA_hc9vfvnn_START
- Identity: a Vehicle is its owning Operator plus vehicle number (ADR 0001: the topic's `operator_id` plus `vehicle_number`); a Journey is one Vehicle running one Trip on one Operating day and its Trip is looked up from route, Direction, start time and Operating day because the Feed carries no trip id; the Timetable's direction numbering differs by one from the Feed's and is normalized once at ingest (ADR 0003); a Duplicate is the same Vehicle and Event time seen again. [boundary-spanning]: producer and consumers must agree on the key so one Vehicle's reports stay ordered.
DATA_hc9vfvnn_END

## HLA: State and Movement
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (Cross-cutting, Runtime, the State and Movement bullets)
DATA_mOCSzuOZ_START
- State: the event log (every accepted event, retained in days not forever), reference data (Timetable-derived Routes, Stops and the per-Operating-day Trip table), live results, the raw and cleaned history, the summary tables, the Rejected store, the event schemas and the processors' own windows and progress. Event log, schemas and processor progress are authoritative state; history and summaries are rebuildable from the log and the Timetable within the log's retention. Losing processor progress must not double-count (Correctness). Disk is the binding limit (Budget).
- Movement: Feed → event log is a continuous push, handled one message at a time; event log → processors is pull-based and deferred (lag measured); Timetable → reference data is a daily batch; live results → browser is a one-way push with the range and Route going back as ordinary requests. Live results never go processor-to-server directly, so the two never call each other.
DATA_mOCSzuOZ_END

## HLA: Trust and Secrets
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (Cross-cutting, Runtime, the Trust and Secrets bullets)
DATA_jPx81ae8_START
- Trust: the Feed is untrusted input. The console is public, so any visitor is an unauthenticated caller who can press a fault button; faults are confined to the Drill lane by separate topics, a separate processor instance and a separate schema subject, and a check after every Drill shows the Live lane's counters and outputs unchanged (ADR 0004). Drill commands are rate-limited. No visitor can read the event log, the stores or other internals directly. (ASVS: V8 Authorization, L2 — internet-facing console with state-changing endpoints; no accounts or personal data, so L2 not L3)
- Secrets: the Feed and the basemap need no key and carry no secrets; the stores, schema registry, scheduler and any cloud account do have credentials, which must live in cluster configuration outside images and outside the repository. (ASVS: V13 Configuration, L2)
DATA_jPx81ae8_END

## HLA: Concurrency and Failure
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (Cross-cutting, Runtime, the Concurrency and Failure bullets; the Concurrency figures are single samples, see the Provenance block in context.md)
DATA_P2ik0OBQ_START
- Concurrency: duplicates (33% extra copies in a 20 s sample, up to 4 copies of one report, all on the same topic; the cause is not established), out-of-order events (0.5% in an earlier sample, up to 41 s late), consumer restarts mid-window, a replay running beside live traffic, two paths computing the same aggregate, and a late event arriving after its hour was summarized. Each needs an explicit rule: Duplicate dropped, Late set aside, restart resumes without double-counting, reruns identical. [boundary-spanning]: the grace period and watermark must agree across the two paths or they will disagree by design.
- Failure: bad messages follow the named outcomes (Rejected is kept for inspection; Duplicate, Late, Flagged and Ignored are counted); the Feed stalling must show as Staleness, not as a calm map; a processor crash resumes from its last progress; a failed Timetable refresh leaves the previous reference data in use and says so; a Journey with an unmatched or ambiguous Trip stays on the map but out of route metrics; an injected fault must never leak into the Live lane. A Vehicle repeating a frozen report must age out of the map rather than appear live (see 5C).
DATA_P2ik0OBQ_END

## HLA: Correctness
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (Cross-cutting, Runtime, the Correctness bullet)
DATA_301MQKVs_START
- Correctness: Delay is positive-is-late everywhere downstream of ingest; the stored Delay differs in sign from the raw field by design. Every aggregate treats unknown Delay as absent, never zero, and metro (no Delay) is excluded from Delay views but counted in Completeness. Windows use Event time; Staleness uses Ingest time. A Replay of a fixed period run twice gives identical output, and the Live-path and Historical-path aggregates for the same period must agree within a stated tolerance or be reported as different. Summary rebuilds over the same input give identical rows. Trip matching is never guessed. A cell or segment with too little data is shown as "not enough data", never coloured.
DATA_301MQKVs_END

## HLA: Observability and Interaction
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (Cross-cutting, Runtime, the Observability and Interaction bullets; the SLI and its thresholds are assumptions per the source's Provenance)
DATA_oN7iPTON_START
- Observability: the health panel shows throughput, consumer lag, Rejected count, Duplicates and other outcome counters, Staleness, and schema versions in use. Candidate SLI: Position reports reaching the browser within 5 s of Ingest time / Position reports ingested, target at least 95% over a rolling 1-hour window. Secondary: consumer lag under 10 s steady state.
- Interaction: the Planner and visitors use the console directly (a live map, a health panel, fault buttons, and later a shared time-range control with minimum ranges and a "not enough data" state). The map must not rely on colour alone for Delay, a Staleness state must be visible, and 3D map use must degrade where the graphics context is unavailable. (WCAG: 2.2, AA — public-facing page with a broad, unknown audience)
DATA_oN7iPTON_END

## HLA: Compliance and Budget
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (Cross-cutting, Runtime, the Compliance & Data Governance and Budget bullets; the Budget figures are assumptions or unmeasured per the source)
DATA_Tk4FD1Av_START
- Compliance & Data Governance: the Feed and Timetable are public and carry no personal data (Vehicles and positions only), so no masking or deletion regime applies; the terms of use for redistributing HSL data and for the basemap tiles were not read and attribution may be required, so this stays relevant; raw retention is bounded in days by disk, which is also the retention limit for replay.
- Budget: the constrained resource is disk and memory on one ~8GB host, not throughput. Input: ~810 Position reports per second average, ~1.2K peak (assumed 1.5× average), ~300 B each, so ~21 GB/day raw and ~147 GB over 7 days (assumed retention), against a host assumed to have 256 GB; peak bandwidth is ~365 KB/s. Memory has an unmeasured sum of about 7.2 GB against 8 GB, leaving the batch jobs' peak unaccounted for. Service targets (not hard deadlines): end-to-end p95 under 5 s, consumer lag under 10 s; a miss degrades the live view and raises Staleness but loses no data. On exhaustion (disk) the event log's retention drops first because history and summaries are rebuildable; this order is untested. No energy or carbon driver beyond the single small host.
DATA_Tk4FD1Av_END

## HLA: Dev-process (Verification, Change over time, Delivery)
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (the Dev-process block of Cross-cutting)
DATA_w5tY4NeC_START
**Dev-process**
- Verification: topology-level tests with no broker for the stream logic; one end-to-end test through containers for the thin Live path; a restart test for each stateful processor (stop and restart adds no duplicate rows); an automated Replay determinism check in CI; summary-table tests (not null, unique key, accepted range on Delay) that run in CI; schema-compatibility checks in CI. Not covered: real Feed behaviour at the daytime peak, long-duration soak, browser frame rate with ~320 moving vehicles, and anything about visual correctness of the map. Tests of one component must name the single test that proves each plan task so the full suite runs once per plan. (ASVS: V15 Secure Coding and Architecture, L2)
- Change over time: event schemas evolve under a compatibility rule (a compatible change is accepted, a breaking one is rejected, shown by Drills); Timetable changes arrive as new versions of Routes and Stops so facts join to the version valid at event time and old numbers stay reproducible; topic and subject names, the key and the partition count are one-way doors fixed in the first path; the vocabulary in `CONTEXT.md` is the contract for names.
- Delivery: everything runs as workloads on a local cluster started with one command from manifests in the repository, with resource requests and limits, readiness and liveness probes, configuration outside images and state on volumes where it must survive; a rolling update loses no processor state or progress. Builds are pinned: exact versions for every dependency of the ingest code, lockfiles for the others, base images pinned by digest. A cloud footprint is a later, separate step with budget alert and teardown. (ASVS: V15 Secure Coding and Architecture, L2)
DATA_w5tY4NeC_END

## HLA: 5C catch-all (frozen Vehicle report)
- source: /home/andre/dev/transit-feed-platform/docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
- type: nfr
- content: (the 5C paragraph; its "plausible, not established" cause is the source's own caveat)
DATA_gTabdZUL_START
**5C catch-all:** every stage works as specified and the live map still shows a stopped Vehicle as running: a Vehicle keeps re-sending the same report with an unchanged Event time (plausible, not established: the sample showed up to 4 copies of one report in 20 s, and its cause was not investigated). The Duplicate rule drops all but the first, so the map keeps showing the last position as if it were live and Staleness, which is feed-wide, stays green. New obligation, added to Failure and Interaction: each Vehicle's displayed position carries its own age, and a Vehicle whose Event time stops advancing is aged out or marked stale. The language has no term for per-Vehicle age yet (see Open Questions).
DATA_gTabdZUL_END

## Prototype: one-way doors
- source: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md
- type: schema
- content: (the One-Way Doors section; its first bullet says the vehicle key was undecided, which domain ADR 0001 and tech ADR 0001 have since settled, see INGEST-CONFLICTS.md)
DATA_f1RWoNcc_START
## One-Way Doors
Built properly on the first path, because changing them later means rewriting data or consumers:
- The vehicle key. Topic `operator_id` and payload `oper` differ in 15% of messages (section 4.1) and the spec has not
  decided which one is the key, yet `hfp.vehicle-position.v1` is keyed by it (section 5, Keying) and deduplication uses it.
- The Avro schemas for `VehiclePosition` and `StopEvent`, generated for both Java and Python (section 14.1), and the
  registry's compatibility mode.
- Topic names (`hfp.*`, `gtfs.*`, `drill.*`) and the registry subject names, including the separate drill subject.
- The partition count of `hfp.vehicle-position.v1`. Kafka cannot reduce partitions, and adding them changes where a key
  lands (general knowledge, not checked here). The spec leaves the count to the benchmark (section 11.2).
DATA_f1RWoNcc_END

## Prototype: thin path
- source: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md
- type: protocol
- content: (the Thin Path section; "section 10.1" refers to docs/architecture/hsl-event-platform.md, which is not in the ingest set and was not read)
DATA_8YtTmMun_START
## Thin Path
One MQTT message from HSL's broker passes through `hfp-feed-ingest` (validated, written as Avro through the schema
registry), onto `hfp.vehicle-position.v1`, through a minimal `console-server` over server-sent events, to a bare
`console-client` map, all running as Kubernetes workloads. A Testcontainers end-to-end test covers that path. Nothing else
is built before this path works. The live path is then thickened in the order of section 10.1 steps 4 and 7: the GTFS
loader and `live-processor`, then the health panel, drill controls, Prometheus and Grafana.
DATA_8YtTmMun_END

## Prototype: acceptance tests
- source: /home/andre/dev/transit-feed-platform/docs/architecture/hsl-event-platform-prototype.md
- type: nfr
- content: (the Acceptance Test section; typed nfr only because no allowed type names an acceptance test; "section 10.1" as above)
DATA_AlHNeebq_START
## Acceptance Test
By the end of step 3 of section 10.1, before any other service is built, a cluster started with one command shows live
vehicles on the map from the raw topic, and the Testcontainers end-to-end test passes.
By the end of Release 1, before any historical-path work begins: the map shows live vehicles and a stale-data banner;
the health panel shows lag, dead-letter count and duplicates; drills 1 to 6 pass in the drill lane with nothing injected into
the live lane; a replay of a fixed hour twice gives identical output in CI; and a rolling update of `live-processor`
loses no state.
DATA_AlHNeebq_END

## Model: stream-cleaner (Quint)
- source: /home/andre/dev/transit-feed-platform/docs/spec/stream-cleaner.qnt
- type: protocol
- content: (the whole file; its header names an invariant `inv_partition` that the module body does not define, see INGEST-CONFLICTS.md)
DATA_yu9CqvFp_START
// stream-cleaner: the live path's `clean` stage (HIGH-LEVEL-ARCHITECTURE.md, Flow Spine stage 6).
// A normalized event goes in; it is accepted, or counted as a Duplicate, or counted as Late.
// Terms are CONTEXT.md's: Vehicle, Event time, Duplicate, Late.
//
// The operation is total: no input is refused, so there are no rejected twins. The two non-accept
// outcomes are actions of their own, each with a named outcome in `last_error`, and each changes only
// its counter. Guards of the three actions partition the input space (checked by `inv_partition`).
//
// Stand-ins: vehicles are 1..2 and Event times are 1..8, small enough that every guard boundary is reached.
module stream_cleaner {
  // OPEN: the grace period. 2 stands for "a little", the real value is about 60 s and unmeasured.
  pure val GRACE = 2
  var watermark: int            // newest Event time accepted so far (stream time)
  var prev_watermark: int       // the watermark before the last action, so monotonicity is checkable
  var seen: Set[(int, int)]     // (Vehicle, Event time) still inside the grace window
  var received: int
  var accepted: int
  var duplicates: int
  var late: int
  var last_error: str           // "" after Accepted, else the outcome name: Duplicate or Late
  // DECIDED (2026-11-23, user): a message that is both a repeat of an old event and older than the grace
  // window counts as Late. A `seen` entry is forgotten once it leaves the window, so memory stays bounded.
  // DECIDED (2026-11-23, user): lateness is measured against the newest Event time of the whole stream,
  // not of the same Vehicle.
  action init = all {
    watermark' = 0,
    prev_watermark' = 0,
    seen' = Set(),
    received' = 0,
    accepted' = 0,
    duplicates' = 0,
    late' = 0,
    last_error' = "",
  }
  action receive_accept = {
    nondet v = 1.to(2).oneOf()
    nondet t = 1.to(8).oneOf()
    val wm = if (t > watermark) t else watermark
    all {
      not(seen.contains((v, t))),
      t >= watermark - GRACE,
      watermark' = wm,
      prev_watermark' = watermark,
      seen' = seen.union(Set((v, t))).filter(e => e._2 >= wm - GRACE),
      received' = received + 1,
      accepted' = accepted + 1,
      duplicates' = duplicates,
      late' = late,
      last_error' = "",
    }
  }
  action receive_duplicate = {
    nondet v = 1.to(2).oneOf()
    nondet t = 1.to(8).oneOf()
    all {
      seen.contains((v, t)),
      watermark' = watermark,
      prev_watermark' = watermark,
      seen' = seen,
      received' = received + 1,
      accepted' = accepted,
      duplicates' = duplicates + 1,
      late' = late,
      last_error' = "Duplicate",
    }
  }
  action receive_late = {
    nondet v = 1.to(2).oneOf()
    nondet t = 1.to(8).oneOf()
    all {
      not(seen.contains((v, t))),
      t < watermark - GRACE,
      watermark' = watermark,
      prev_watermark' = watermark,
      seen' = seen,
      received' = received + 1,
      accepted' = accepted,
      duplicates' = duplicates,
      late' = late + 1,
      last_error' = "Late",
    }
  }
  action step = any { receive_accept, receive_duplicate, receive_late }
  // Every received message is counted exactly once.
  val inv_conservation = received == accepted + duplicates + late
  // The watermark never moves backwards.
  val inv_watermark_monotonic = watermark >= prev_watermark
  // Dedup memory holds only events inside the grace window, so it stays bounded.
  val inv_seen_in_window = seen.forall(e => e._2 >= watermark - GRACE and e._2 <= watermark)
  // Nothing is remembered that was not accepted.
  val inv_seen_bounded_by_accepted = seen.size() <= accepted
  val inv_counters_nonnegative = and { received >= 0, accepted >= 0, duplicates >= 0, late >= 0 }
  val inv = and {
    inv_conservation,
    inv_watermark_monotonic,
    inv_seen_in_window,
    inv_seen_bounded_by_accepted,
    inv_counters_nonnegative,
  }
}
DATA_yu9CqvFp_END

## Model: live-view (Quint)
- source: /home/andre/dev/transit-feed-platform/docs/spec/live-view.qnt
- type: protocol
- content: (the whole file; per its own header it is checked by typecheck and simulation only, Apalache `--verify` timed out, so it is not model-checked; the 2 and 3 tick values are model stand-ins for the decided 30 s and 10 s)
DATA_z6LQjy1G_START
// live-view: the console server's picture of the Live lane (HIGH-LEVEL-ARCHITECTURE.md, Flow Spine
// stage 9). It holds which Vehicles the map shows and whether the Staleness banner is up.
// Terms are CONTEXT.md's: Vehicle, Position report, Ingest time, Staleness.
//
// Contract with the cleaner: the view receives only reports the cleaner accepted. A Duplicate never
// reaches it, so a Vehicle repeating a frozen report is not refreshed and ages out (the 5C finding).
// No operation can be refused, so there are no rejected twins and no `last_error`.
//
// Checked by typecheck and simulation only. `--verify` (Apalache) timed out at 400 s on the first
// bounds and at 300 s on smaller ones (horizon 6, limits 2 and 3), so `Talos: FAIL` for that check.
// Do not read this spec as model-checked.
//
// Stand-ins: vehicles are 1..2, time moves in whole ticks and stops at HORIZON. The horizon is a bound
// of the model, not of the product: it keeps the model checker's search finite.
module live_view {
  // DECIDED (2026-11-23, user): a Vehicle leaves the map 30 s after its last accepted report, measured by
  // Ingest time so a wrong vehicle clock cannot keep it there. 30 s is an assumption (about 3x the longest
  // gap seen in one sample) to be tuned from a measured day. The model uses 2 ticks to stay checkable.
  pure val VEHICLE_STALE_AFTER = 2
  // DECIDED (2026-11-23, user): the banner goes up after 10 s without any accepted message. An assumption
  // equal to the consumer-lag target. The model uses 3 ticks.
  pure val FEED_STALE_AFTER = 3
  pure val HORIZON = 6
  var now: int
  var shown: Set[int]        // Vehicles the map shows
  var stamp: int -> int      // Vehicle -> Ingest time of its last accepted report (meaningful while shown)
  var feed_last: int         // Ingest time of the newest accepted message of any Vehicle
  var banner: bool           // the Staleness banner is up
  action init = all {
    now' = 0,
    shown' = Set(),
    stamp' = 1.to(2).mapBy(v => 0),
    feed_last' = 0,
    banner' = false,
  }
  // An accepted Position report arrives: the Vehicle is shown, stamped with the current time.
  action report = {
    nondet v = 1.to(2).oneOf()
    all {
      now' = now,
      shown' = shown.union(Set(v)),
      stamp' = stamp.put(v, now),
      feed_last' = now,
      banner' = false,
    }
  }
  // Time passes. Vehicles older than the limit leave the map, and the banner follows the feed.
  action tick = {
    val t = now + 1
    all {
      now < HORIZON,
      now' = t,
      shown' = shown.filter(v => t - stamp.get(v) <= VEHICLE_STALE_AFTER),
      stamp' = stamp,
      feed_last' = feed_last,
      banner' = t - feed_last > FEED_STALE_AFTER,
    }
  }
  action step = any { report, tick }
  // A shown Vehicle is never older than the limit: a frozen Vehicle cannot stay on the map.
  val inv_shown_is_fresh = shown.forall(v => now - stamp.get(v) <= VEHICLE_STALE_AFTER)
  // Report times are never in the future.
  val inv_times_not_in_future = and {
    feed_last <= now,
    shown.forall(v => stamp.get(v) <= now),
  }
  // The banner is up exactly when the feed has been silent too long.
  val inv_banner_matches_feed = banner == (now - feed_last > FEED_STALE_AFTER)
  // The feed's newest time is at least as new as any shown Vehicle's.
  val inv_feed_covers_vehicles = shown.forall(v => stamp.get(v) <= feed_last)
  val inv = and {
    inv_shown_is_fresh,
    inv_times_not_in_future,
    inv_banner_matches_feed,
    inv_feed_covers_vehicles,
  }
}
DATA_z6LQjy1G_END
