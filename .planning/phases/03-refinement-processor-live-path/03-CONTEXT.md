# Phase 3: Refinement processor, live path - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning

<domain>
## Phase Boundary

The goal, success criteria and added scope of "Phase 3" in `.planning/ROADMAP.md` (SPIKE-06, CLEAN-01 to CLEAN-03,
the refactor to hexagonal architecture, naming by kind, no nested types, no `package-info.java`, diagrams showing
test stand-ins, no SQL in strings).

Note: on 2026-12-06 the user reversed the DataFrame-only half of "no SQL in strings": a query is written in a
`.sql` file (todo `2026-12-06-write-spark-queries-as-sql-files.md`, Phase 04.2 plans 04.2-12 and 04.2-13). SQL text
in a Python string stays forbidden.
</domain>

<decisions>
## Implementation Decisions

### What "clean" means
Thresholds are the values in `project.toml`.

- **D-01:** An impossible jump is a report implying over 60 m/s from the Vehicle's last **kept** report; it is
  dropped. After 10 s with nothing kept, the next report is accepted. The 10 s counts from the last kept report that
  had a position; kept reports without coordinates (D-21) do not restart it (user, 2026-12-06).
- **D-02:** A report not newer than the last kept one is dropped (first copy wins). This replaces the browser's
  "same time replaces".
- **D-03:** Stale-repeat suppression (same position within 3 s) moves to the processor; the Clean event log loses
  those reports.
- **D-04:** The processor caps Event time at Ingest time plus 5 s. The cap leaves the browser and `console-server`.
- **D-05:** The browser keeps only the 10 s gap break. The speed rule leaves it. Silent-vehicle removal and trail
  length limits stay (already settled).

### Clean event log
- **D-06:** Topic `hfp.vehicle-position.clean.v1` with its own subject: every raw field plus a required
  `rule_version`. The raw schema is unchanged. — **Reversibility:** one-way — a published topic and subject that
  consumers read.
- **D-07:** Retention 1 hour with a size cap (the raw topic's cap already takes most of the Kafka volume).
- **D-08:** Dropped reports are counted by reason and exposed to Prometheus. No dropped-reports topic.
- **D-09:** The target stays: 95% from ingest to `console-server` within 5 s, processor included (see D-12 for the
  fallback).

### PySpark spike (SPIKE-06)
- **D-10:** Bar: at most 1.5 GB total (JVM and Python, pod memory, one streaming query).
- **D-11:** Load: 1.5 times the average rate (about 1,200 reports/s) for 10 minutes without lag growing. Measured as
  a pod in the cluster with the whole stack running.
- **D-12:** If it misses: tune first, then continue if within 2 GB and 10 s. The user chose this over stopping.
  Stopping to ask when even 2 GB or 10 s is missed is Claude's reading, stated to the user and not objected to.

### Refactor
- **D-13:** Kinds with their own folder and suffix: enums, records, exceptions (a kind folder inside the owning
  layer). Ports, configs, controllers and filters get the suffix and live in their layer folder
  (`application/port/{in,out}`, `config/`, the adapter's folder). No `controllers/` or `filters/` folders.
- **D-14:** Python takes the same role words as class suffixes plus layer folders, `...Error` for exceptions,
  modules named by concept. No kind folders.
- **D-15:** `refinement-processor` uses the same hexagonal layout.
- **D-16:** Its `domain` may use PySpark DataFrame operations; Kafka and storage input and output stay in `adapters`.
- **D-17:** A name says what the thing is to someone who sees only the file list. Agreed names:
  `Pipeline` to `HandlePositionReportService` with `Deliver` folded into it; `StageAgeObserver` to
  `StageAgeMetrics`; `VehiclePositionEvent`/`VehicleBacklogEvent` to `...EventRecord`; `PlatformSettings` to
  `PlatformSettingsRecord`; `Origin`/`StreamEventName` to `...Enum`; `PositionReport`/`VehicleId` to `...Record`;
  nested `HistoryReplay` to `HistoryBacklogRead`, `Trail` to `VehicleTrailBuffer`, `Series` to `StageAgeSeries`,
  the two `Point` records to `TrailPointRecord` and `BacklogPointRecord`.
- **D-18:** `RecentPositions` becomes `RecentPositionsBuffer`. "Projection" was rejected as unfamiliar.

### Spark jar vulnerabilities (user, 2026-12-06, after research)
- **D-19:** Delete the jars a Kafka-to-Kafka job never loads, swap in patched releases where they exist, and accept
  what remains in `.trivyignore.yaml`, narrowed by `paths`, with an expiry. The constitution records the exception
  to "A finding with a fix is fixed". SPIKE-06 runs the pruned image, since whether Spark starts on it is unverified.

### Research recommendations (Claude's, stated to the user 2026-12-06 and not objected to)
- **D-20:** The 10 s and 3 s windows use the capped Event time.
- **D-21:** Reports without coordinates stay on the Clean event log.
- **D-22:** On reconnect the backlog replaces what the browser holds.
- **D-23:** D-12's "10 s" is p95 latency, not consumer lag.
- **D-24:** Spark stays at 4.1.3.
- **D-25:** A new ADR records PySpark for live cleaning, written with the spike result.

### Claude's Discretion
- Names for `SendInFlight`, `Subscriber`, `OpeningEmitter` and the stream items.
- Where `RecentPositionsBuffer` lives: `application` was the last view given, not a user decision.
- The form of `rule_version`, and the size cap of D-07.

### Folded Todos
- `2026-12-05-make-the-health-wait-require-a-record-on-the-console-stream.md`: the cluster health wait must see a
  record on the console stream, so a dead processor does not look healthy. Note: in test mode the stream is quiet
  until something is published.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`, `.planning/v1.0-replan-design.md`
- `docs/diagrams/system/position-flow.dfd.md`, `docs/diagrams/domain/position-flow.dfd.md`
- `CONTEXT.md` (glossary: Duplicate, Late, Replay), `project.toml`, `contracts/event-log.json`,
  `schemas/VehiclePosition.avsc`
- `docs/adr/tech/0004-historical-writer-pyspark-iceberg.md` (2 GB unwind trigger; written for the history writer)
- `docs/engineering-practices/CONSTITUTION.md`, `docs/engineering-practices/ENGINEERING_PREFERENCES.md`
- `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/web-backend-java-spring-boot.md`
- `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/web-backend-python.md`
- `/home/andre/dev/custom-ai-skills/docs/reference/language-presets/java/PRESET.md` ("Naming by kind", "No nested
  types")

</canonical_refs>

<code_context>
## Existing Code Insights

- Browser rules to remove or keep: `services/console-client/src/entities/vehicle/model/vehicle-state.ts`
  (`applyReports`, `applyPoint`, `isJoinedToPrevious`).
- `console-server` caps a report's time at the earlier of Event and Ingest time in `RecentPositions.add`, stricter
  than D-04's 5 s. Removing it, as D-04 says, lets times up to 5 s ahead of ingest reach the backlog.
- `StageAgeObserver` reads ages in the `console-server` consumer. Reading the Clean log changes what its
  after-produce age means (it then includes the processor); the 5 s target is computed from its readings.
- D-03 makes a standing Vehicle report about every 3 s or more. Check its trail head does not flicker or vanish
  against the 3 s playhead delay.
- `console-server` and `hfp-feed-ingest` were moved to pipes and filters in Phase 2; this phase moves them to
  hexagonal. Their `import-linter` and ArchUnit rules change with it.
- Settings records may be read directly by adapters, which would make adapters depend on `config` (not checked).
- Host, 2026-12-05: 2.9 GiB available of 8.7 GiB, 2 GiB swap used up.

</code_context>

<specifics>
## Specific Ideas

Measured 2026-12-05 on the first 1,000,000 reports of `data/hfp-vp-0800.jsonl` (1,276 Vehicles, file order taken as
arrival order; one window of one day):

- 228,149 extra copies by Vehicle and Event time (23%); one differs in position.
- 14,633 older than the Vehicle's newest (1.5%); 5,311 by over 10 s.
- 1,989 of 764,470 distinct points move over 60 m/s, from 103 Vehicles; 53 Vehicles with 21 or more each give 1,782;
  53 are single stray points.

</specifics>

<deferred>
## Deferred Ideas

- rushmore establishing stereotype names per language: filed in `custom-ai-skills`
  (`.planning/todos/pending/2026-12-05-rushmore-establish-stereotype-names-per-language.md`).

### Reviewed Todos (not folded)
- Ingest producer recovery after a Kafka restart; Schema Registry restart after a Kafka pod deletion: fixes outside
  the phase goal.
- The other nine matches (UI features, ingest metric and cost, first cluster start, broker image upgrades): judged
  unrelated from their titles.

</deferred>

---

*Phase: 3-Refinement processor, live path*
*Context gathered: 2026-12-05*
