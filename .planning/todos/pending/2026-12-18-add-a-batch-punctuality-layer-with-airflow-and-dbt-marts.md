---
created: 2026-12-18T15:32:07.079Z
title: Add a batch punctuality layer with Airflow and dbt marts (Phase 8)
area: analytics
severity: feature
resolves_phase: 8
files:
  - .planning/PROJECT.md
  - docs/adr/tech/0006-summary-build-dbt-core-duckdb.md
  - docs/adr/tech/0007-marts-store-postgresql.md
  - docs/adr/tech/0008-scheduler-airflow.md
  - docs/adr/tech/0015-timetable-path-parquet.md
---

## Request

User, 2026-12-18, filed from a resume audit in `custom-ai-skills`: add the batch layer as a
todo "with a potential for a new phase", in a way that fits the project and does not feel
forced. Not yet decided whether it becomes a phase, or where it goes.

## Why

- **The project already names the need.** `PROJECT.md` "What This Is" promises "a queryable
  history for network planners". The live map cannot answer a planner's question (which routes
  and stops run late, and when); a daily batch over a closed Operating day can. It is the only
  real batch need the platform has.
- **The pieces were decided, then descoped.** ADR-tech-0006 (dbt Core with `dbt-duckdb`), 0007
  (PostgreSQL marts store), 0008 (Airflow 3.4 with LocalExecutor) and 0015 (each timetable
  version as Parquet) are accepted. Delay computation, Trip matching and the summary marts were
  descoped on 2026-11-27 (`ROADMAP.md` overview).
- **Outside reason (the user's job search).** In freehire's "Data engineering: streaming
  (Kafka)" bucket, 132 postings within reach (4 years or fewer, or none stated) were counted on
  2026-12-18 by a regex over their text: Airflow 42%, data warehouse 34%, dbt 27%, data modeling
  39%. The project shows none of these today. A regex count, so approximate.

## Shape (a proposal, nothing settled)

Medallion layers over what exists:

1. **Bronze (built, Phase 5):** raw positions and stop events in Iceberg with their Kafka offsets.
2. **Silver (new):** `refinement-processor` also writes the Clean event log to Iceberg. Today no
   cleaned history is stored (Phase 5 goal). This keeps the cleaning rules in the one streaming
   job; **a batch step that re-cleans Bronze would be the second copy of the rules that the Kappa
   decision (README "Kappa, not Lambda") rules out.** This is the line that keeps the layer from
   feeling bolted on.
3. **Dimensions (new):** an Airflow DAG `gtfs_refresh` fetches HSL's GTFS zip daily and lands
   each feed version as Parquet (ADR-tech-0015); dbt builds `dim_route`, `dim_stop` and
   `dim_trip`, versioned by feed (SCD2 or one row per version).
4. **Gold (new):** an Airflow DAG `build_marts` runs `dbt-duckdb` over the Silver stop events
   (DuckDB already read an Iceberg commit in plan 05-08), resolves each Journey's Trip from the
   Helsinki-local `oday` and `start`, and builds a stop-event delay fact, a daily route
   punctuality mart and an hourly stop delay mart. dbt tests: keys, relationships, a delay range,
   source freshness.
5. **Orchestration of what exists:** the history upkeep CronJob (plan 05-14) moves into Airflow
   as `maintain_history`, so marts build after upkeep closes a day, and a backfill is a rerun for
   a past date.
6. **Serving:** marts in PostgreSQL (ADR-tech-0007); `console-server` serves a punctuality panel
   over JDBC and still never reads the lake (Phase 6 criterion 3).

## Costs and open questions

- **Memory.** `PROJECT.md` puts the unmeasured sum at about 7.2 GB of 8 GB with the batch peak
  outside it (open question 11). Airflow 3 plus PostgreSQL may not fit; options are prod only, a
  second host, or Kubernetes CronJobs instead of Airflow (ADR-tech-0008's own unwind path, which
  would drop the Airflow benefit).
- **Trip matching is real domain work.** Helsinki-local `oday`/`start`, open question 9
  (`trips2.txt` or `trips.txt`), and the full 444,330-trip set (ADR-tech-0014) instead of the
  two Operating days the live path would have published.
- **Descoped requirements.** The Delay, Trip matching and marts requirements marked Descoped in
  `REQUIREMENTS.md` are the starting list; reactivate rather than re-derive them.
- **Size.** Probably two phases: Silver plus dimensions, then marts, DAGs and the panel.

## Candidate phase

Suggested: insert before Phase 7, so Phase 7's capacity benchmark and acceptance test cover the
batch layer too; that measurement is also what settles the memory question. The alternative is
after Phase 7, which finishes the current scope sooner but leaves the batch layer unmeasured. To
promote: `/gsd-phase` (insert) once the user picks a slot.

## Decided 2026-12-20: Phase 8

The user put this after Phase 7, so Phase 7's benchmark does not cover it and Phase 8 measures its own
memory. Where these notes differ from the proposal above, they are newer. Goal and success criteria are
in `ROADMAP.md`.

- `StopEvent` already carries route, direction, stop, scheduled time and delay, so punctuality needs no
  Trip matching. The timetable is needed only for route and stop names.
- No cleaned (Silver) table from the streaming job is needed: the processor only archives stop events, so
  removing duplicates in dbt copies no existing rule (seen in `__main__.py`; the whole processor was not
  read).
- UI: a card opened by click or tap, following the vehicle: delay now against the usual range at the last
  stop passed for that hour, in words as well as colour; "Not enough history yet" when there are too few
  trips. The vehicle and its trail are highlighted. No hover card and no separate dashboard page. Stops
  coloured by usual delay in the flat tactical view is a later option.
- Check first: Airflow's and PostgreSQL's memory on nonprod, whether `dbt-duckdb` reads the Iceberg
  tables as stored, and how the server learns the last stop a vehicle passed.
