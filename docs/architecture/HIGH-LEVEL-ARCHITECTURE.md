---
archetypes: [stream-processing, etl-pipeline, bff, spa, background-jobs]
primary_artifact: a Feed message (Position report, Arrival or Departure) turned into a validated, normalized event record
budget_notes: "Feed ~810 Position reports/s average and ~1.2K/s peak (about 21GB/day raw, 147GB over 7 days, botec.py) on one ~8GB single-machine host with one developer; live end-to-end target p95 under 5s and consumer lag under 10s are assumed service targets, not guarantees"
---
# Classification

**stream-processing** — a continuous Feed of per-Vehicle reports is validated, de-duplicated, ordered by Event time and turned into windowed Delay per Route and Direction on the Live path, and a restarted or replayed run must give the same answer.

**etl-pipeline** — the Historical path moves the same events into a kept history and the Timetable into reference data, then builds summary tables from them on a schedule; the Timetable load and the summary build are batch extract-transform-load even though the first stage is streaming.

**bff** — one server exists only to serve the console: it fans live results out to browsers, answers time-range queries from the summaries, and fronts the Drill commands, so no browser talks to the stream or the stores directly.

**spa** — the console is a single browser page holding a live map, a pipeline-health panel and (later) the Planner screens, driven by a shared time-range control.

**background-jobs** — Timetable refresh, summary build, history upkeep and the check that the two paths agree run on schedules independent of any request.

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

# Cross-cutting

**Runtime**
- State: the event log (every accepted event, retained in days not forever), reference data (Timetable-derived Routes, Stops and the per-Operating-day Trip table), live results, the raw and cleaned history, the summary tables, the Rejected store, the event schemas and the processors' own windows and progress. Event log, schemas and processor progress are authoritative state; history and summaries are rebuildable from the log and the Timetable within the log's retention. Losing processor progress must not double-count (Correctness). Disk is the binding limit (Budget).
- Boundaries: [boundary-spanning] three contracts are agreed between separately built parts. (1) Feed → ingest → every consumer: the event schemas, written in two languages and checked for compatibility before registration, with a separate subject for Drills. (2) Browser ↔ console server: the push stream's message shape, the time-range and Route query parameters, and the minimum-range rules the control must enforce. (3) Summary tables ↔ console server: column meanings, including Delay sign and Helsinki-time buckets. Only the ingest stage talks to the open internet for the Feed; only the Timetable load talks to HSL for the Timetable; only the console server is called by browsers. (ASVS: V4 API and Web Service, L2)
- Movement: Feed → event log is a continuous push, handled one message at a time; event log → processors is pull-based and deferred (lag measured); Timetable → reference data is a daily batch; live results → browser is a one-way push with the range and Route going back as ordinary requests. Live results never go processor-to-server directly, so the two never call each other.
- Identity: a Vehicle is its owning Operator plus vehicle number (ADR 0001: the topic's `operator_id` plus `vehicle_number`); a Journey is one Vehicle running one Trip on one Operating day and its Trip is looked up from route, Direction, start time and Operating day because the Feed carries no trip id; the Timetable's direction numbering differs by one from the Feed's and is normalized once at ingest (ADR 0003); a Duplicate is the same Vehicle and Event time seen again. [boundary-spanning]: producer and consumers must agree on the key so one Vehicle's reports stay ordered.
- Trust: the Feed is untrusted input. The console is public, so any visitor is an unauthenticated caller who can press a fault button; faults are confined to the Drill lane by separate topics, a separate processor instance and a separate schema subject, and a check after every Drill shows the Live lane's counters and outputs unchanged (ADR 0004). Drill commands are rate-limited. No visitor can read the event log, the stores or other internals directly. (ASVS: V8 Authorization, L2 — internet-facing console with state-changing endpoints; no accounts or personal data, so L2 not L3)
- Secrets: the Feed and the basemap need no key and carry no secrets; the stores, schema registry, scheduler and any cloud account do have credentials, which must live in cluster configuration outside images and outside the repository. (ASVS: V13 Configuration, L2)
- Concurrency: duplicates (33% extra copies in a 20 s sample, up to 4 copies of one report, all on the same topic; the cause is not established), out-of-order events (0.5% in an earlier sample, up to 41 s late), consumer restarts mid-window, a replay running beside live traffic, two paths computing the same aggregate, and a late event arriving after its hour was summarized. Each needs an explicit rule: Duplicate dropped, Late set aside, restart resumes without double-counting, reruns identical. [boundary-spanning]: the grace period and watermark must agree across the two paths or they will disagree by design.
- Failure: bad messages follow the named outcomes (Rejected is kept for inspection; Duplicate, Late, Flagged and Ignored are counted); the Feed stalling must show as Staleness, not as a calm map; a processor crash resumes from its last progress; a failed Timetable refresh leaves the previous reference data in use and says so; a Journey with an unmatched or ambiguous Trip stays on the map but out of route metrics; an injected fault must never leak into the Live lane. A Vehicle repeating a frozen report must age out of the map rather than appear live (see 5C).
- Observability: the health panel shows throughput, consumer lag, Rejected count, Duplicates and other outcome counters, Staleness, and schema versions in use. Candidate SLI: Position reports reaching the browser within 5 s of Ingest time / Position reports ingested, target at least 95% over a rolling 1-hour window. Secondary: consumer lag under 10 s steady state.
- Interaction: the Planner and visitors use the console directly (a live map, a health panel, fault buttons, and later a shared time-range control with minimum ranges and a "not enough data" state). The map must not rely on colour alone for Delay, a Staleness state must be visible, and 3D map use must degrade where the graphics context is unavailable. (WCAG: 2.2, AA — public-facing page with a broad, unknown audience)
- Compliance & Data Governance: the Feed and Timetable are public and carry no personal data (Vehicles and positions only), so no masking or deletion regime applies; the terms of use for redistributing HSL data and for the basemap tiles were not read and attribution may be required, so this stays relevant; raw retention is bounded in days by disk, which is also the retention limit for replay.
- Correctness: Delay is positive-is-late everywhere downstream of ingest; the stored Delay differs in sign from the raw field by design. Every aggregate treats unknown Delay as absent, never zero, and metro (no Delay) is excluded from Delay views but counted in Completeness. Windows use Event time; Staleness uses Ingest time. A Replay of a fixed period run twice gives identical output, and the Live-path and Historical-path aggregates for the same period must agree within a stated tolerance or be reported as different. Summary rebuilds over the same input give identical rows. Trip matching is never guessed. A cell or segment with too little data is shown as "not enough data", never coloured.
- Budget: the constrained resource is disk and memory on one ~8GB host, not throughput. Input: ~810 Position reports per second average, ~1.2K peak (assumed 1.5× average), ~300 B each, so ~21 GB/day raw and ~147 GB over 7 days (assumed retention), against a host assumed to have 256 GB; peak bandwidth is ~365 KB/s. Memory has an unmeasured sum of about 7.2 GB against 8 GB, leaving the batch jobs' peak unaccounted for. Service targets (not hard deadlines): end-to-end p95 under 5 s, consumer lag under 10 s; a miss degrades the live view and raises Staleness but loses no data. On exhaustion (disk) the event log's retention drops first because history and summaries are rebuildable; this order is untested. No energy or carbon driver beyond the single small host.

**Dev-process**
- Verification: topology-level tests with no broker for the stream logic; integration tests inside each service against real containers; end-result tests driven from the browser against the cluster (Phase 1's acceptance test, one end-to-end test through containers for the thin Live path, was met and was retired in Phase 2); a restart test for each stateful processor (stop and restart adds no duplicate rows); an automated Replay determinism check in CI; summary-table tests (not null, unique key, accepted range on Delay) that run in CI; schema-compatibility checks in CI. Not covered: real Feed behaviour at the daytime peak, long-duration soak, browser frame rate with ~320 moving vehicles, and anything about visual correctness of the map. Tests of one component must name the single test that proves each plan task so the full suite runs once per plan. (ASVS: V15 Secure Coding and Architecture, L2)
- Change over time: event schemas evolve under a compatibility rule (a compatible change is accepted, a breaking one is rejected, shown by Drills); Timetable changes arrive as new versions of Routes and Stops so facts join to the version valid at event time and old numbers stay reproducible; topic and subject names, the key and the partition count are one-way doors fixed in the first path; the vocabulary in `CONTEXT.md` is the contract for names.
- Delivery: everything runs as workloads on a local cluster started with one command from manifests in the repository, with resource requests and limits, readiness and liveness probes, configuration outside images and state on volumes where it must survive; a rolling update loses no processor state or progress. Builds are pinned: exact versions for every dependency of the ingest code, lockfiles for the others, base images pinned by digest. A cloud footprint is a later, separate step with budget alert and teardown. (ASVS: V15 Secure Coding and Architecture, L2)

**5C catch-all:** every stage works as specified and the live map still shows a stopped Vehicle as running: a Vehicle keeps re-sending the same report with an unchanged Event time (plausible, not established: the sample showed up to 4 copies of one report in 20 s, and its cause was not investigated). The Duplicate rule drops all but the first, so the map keeps showing the last position as if it were live and Staleness, which is feed-wide, stays green. New obligation, added to Failure and Interaction: each Vehicle's displayed position carries its own age, and a Vehicle whose Event time stops advancing is aged out or marked stale. The language has no term for per-Vehicle age yet (see Open Questions).

# Deferred

- Alerting and the Controller persona: alerts appear only in the "good to have" tier and no Release 1 acceptance test uses them; reopens if Release 1 passes and time remains.
- Bunching and headway-based alerts: needs the scheduled headway per Stop and only the Release 2 headway screen would use it; define the term when that screen starts.
- Segment and Bottleneck map: a Release 2 planner screen; no Release 1 stage needs it; define the terms when the planner console starts (prototype trigger: the first summary table is populated).
- The whole Historical path and the Planner console: deferred by the prototype to Release 2, trigger "Release 1 passes its acceptance test".
- Event types other than Position report, Arrival and Departure: each needs its own schema; reopens only with a new ADR (ADR 0002).
- Alert delivery outside the console: nice-to-have tier, no consumer exists.
- Cloud footprint and cloud-warehouse run: starting the cloud account starts a 30-day credit clock, so it runs last; trigger "Release 2 runs end to end locally".
- GitOps delivery: no longer deferred; decided in [ADR-tech-0022](../adr/tech/0022-gitops-flux-oci-releases.md).
- Masking drill: the Feed carries no personal data.

# Known Constraints

- "i want k8s become it's going to help us manage all the services" (user-imposed; the whole platform runs as Kubernetes workloads).
- "first focusing on 1 path (let's say live path), and later bolting over historical path" (user-imposed; Release 1 = Live path).
- The technology skeleton is the author's choice, recorded in `hsl-event-platform.md`: Kafka with a schema registry, Avro, Kafka Streams (Java), Spark Structured Streaming (PySpark), Iceberg, dbt, Airflow and Spring Boot. It is not derived here, and step 8 owns it.
- The author chose the map technology (MapLibre GL JS with deck.gl in React) and a Python ingest with exact `name==version` pins (repository rule).
- One person, one host of about 8 GB, 4 vCPU, 256 GB disk (per the spec; untested for this project).
- Upstream: HSL's public high-frequency feed over MQTT (no account, ports 1883 and 8883) and the HSL GTFS timetable zip. Delay sign (`dl`, negative when late), the 1-or-2 direction numbering and the Helsinki-local `oday` and `start` fields are HSL's conventions, not choices.

# Out of Scope

- A journey planner, a prediction model, or a replacement for HSL's own systems.
- Recommending retimings or any model output: the console is descriptive and the Planner decides.
- Personal data handling, accounts and per-user state.
- Connector-framework, second-stream-engine and change-data-capture variants of the ingest and the processors.
- A true isometric camera: stays a possible spike if the tilted 3D view does not read as intended.
- Replaying vehicle positions on the map (range mode shows summaries, not positions).

# Open Questions

- Is the Position report rate of ~810/s at 21:40 Helsinki representative, and what is the daytime peak? (The earlier spec measured 410 to 542/s late at night and 10 to 14 GB/day; this session measured ~810/s on a Monday evening, which gives ~21 GB/day. The peak factor of 1.5 is assumed.)
- Is 7 days the right raw retention given ~147 GB against an assumed 256 GB disk, and what is the actual free disk? (assumed)
- The Vehicle key is settled (ADR 0001, verified against HSL's documentation 2026-11-23): the topic's `operator_id` plus `vehicle_number`. The Duplicate counts below were taken on the payload's `oper` instead and must be re-counted on the topic's `operator_id`.
- What is the end-to-end target really: p95 under 5 s and lag under 10 s were set by the previous design pass, not by you. Are they right for the live map?
- Per-Vehicle age is now **Vehicle age** in `CONTEXT.md`, with a 30 s limit before a Vehicle leaves the map and a 10 s silence before the Staleness banner (both assumptions; tune from one measured day).
- Is the grace period (about 60 s), the delay bound (7,200 s), the 10-minute watermark and the On time window (60 s early to 180 s late) acceptable defaults, or should any be set differently? (All assumptions; tune from one measured day.)
- Do the Historical path and the Planner console stay in scope as Release 2, or has the live map replaced them? (The prototype defers them; the stories say the Planner is the end user.)
- What are HSL's terms for redistributing the feed and for using their tiles, and is attribution required?
- Does `trips2.txt` or `trips.txt` define the canonical Timetable trips, and does any HSL feed version differ beyond the block id? (Not checked.)
- Does the Delay sign hold for every mode? (Matched on buses and trains only.)
- Is the memory estimate (about 7.2 GB of 8 GB, with the batch jobs' peak outside it) workable, or should the Historical path run on a second host? (Unmeasured.)

# Provenance

- `budget_notes` "~810 Position reports/s average" — `assumption`: counted from this session's live samples (Position reports per second over 12 s and 20 s, `scripts/sample_hfp.py`, since replaced by `mise run feed:sample`, 2026-11-23 evening); not a daytime figure; see Open Questions item 1.
- `budget_notes` "~1.2K/s peak" — `botec.py --dau 70e6 --actions 1 --peak 1.5 --obj-bytes 300 --media-frac 1.0 --retention-days 7 --server-qps 10000 --json` → `qps_peak: 1215`; the 1.5 peak factor is `assumption`.
- `budget_notes` "about 21GB/day raw" and "147GB over 7 days" — same `botec.py` run → `storage_per_day_bytes: 21000000000`, `storage_total_bytes: 147000000000`; the 7-day retention is `assumption`.
- Cross-cutting → Budget "~300 B each" — `assumption`, taken from the earlier spec's one measurement (163,486 B/s at 542 msg/s), not re-measured.
- Cross-cutting → Budget "peak bandwidth ~365 KB/s" — same `botec.py` run → `bandwidth_peak_bytes_per_sec: 364583`.
- Cross-cutting → Budget "about 7.2 GB against 8 GB" and "256 GB disk" — `assumption`, from the earlier spec's own estimate; not measured.
- Cross-cutting → Concurrency "33% extra copies", "up to 4 copies of one report" — measured by counting repeated Vehicle and Event time pairs in a 20 s sample of 16,236 Position reports on 2026-11-23 (5,313 extra copies out of 16,236, maximum 4 copies of one key, none repeated across different topics); one sample, one evening. An earlier version of this line said "about 80 times in 20 s", which misread a row count from the query, and was corrected on 2026-11-23 after an audit.
- Cross-cutting → Concurrency "0.5% out of order, up to 41 s late" — `assumption`, from the earlier spec's one sample.
- Cross-cutting → Observability "5 s", "95%", "1-hour window", "lag under 10 s" — `assumption` (Open Questions item 4).
- Flow Spine "5-minute window", "hourly", "daily" — `assumption`, from the earlier spec.
- Known Constraints — the two quoted lines are `user-stated` verbatim from `hsl-event-platform-prototype.md`; the others are the existing spec's decisions.

# How to Verify

Re-derive the script figures (substitute this skill's own directory for `<iluvatar>`; the skill lives at `~/.claude/skills/iluvatar`):

```bash
python3 <iluvatar>/references/vendor/back-of-the-envelope/scripts/botec.py \
  --dau 70e6 --actions 1 --peak 1.5 --obj-bytes 300 --media-frac 1.0 \
  --retention-days 7 --server-qps 10000 --json
```

Confirm `qps_avg: 810`, `qps_peak: 1215`, `storage_per_day_bytes: 21000000000`, `storage_total_bytes: 147000000000`.

Re-measure the Feed rate and the repeat share yourself:

```bash
mise run feed:sample '/hfp/v2/journey/ongoing/vp/#' -C 1000000 -W 20 > /tmp/vp.jsonl   # exit 27: the 20 s ended it
duckdb -c "select count(*) from read_json('/tmp/vp.jsonl')"                              # divide by the seconds
```

The 5,313 extra copies come from counting repeated (payload.VP.oper, payload.VP.veh, payload.VP.tst) in that file. The Vehicle key is the topic's `operator_id`, not the payload's `oper` (ADR 0001), so the count should be repeated on the topic's operator.

# Domain Coverage

| Trigger         | Applicability | Evidence                                                                                                                             | Concerns                                    |
| --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| deadlines       | inactive      | The 5 s and 10 s figures are service targets for a live view, not correctness limits; a miss only raises Staleness.                  | none                                        |
| authority       | active        | Public visitors can press fault buttons beside live data; the Drill lane must not reach the Live lane (ADR 0004).                    | Trust; Boundaries; Failure                  |
| transformations | active        | Feed messages become normalized events then aggregates; the Timetable becomes a per-Operating-day Trip table; Delay sign is flipped. | Correctness; Identity; Budget               |
| approximation   | inactive      | Aggregates are exact over defined windows; no sampling or numerical model produces a result.                                         | none                                        |
| replication     | active        | The Live path and the Historical path compute the same aggregate independently and must agree (provisional, see Open Questions).     | Concurrency; Correctness; State             |
| harm            | inactive      | The console is descriptive and is not a journey planner or a safety system; confirm in Open Questions.                               | none                                        |
