# Phase 6: History in the UI - Research

**Researched:** 2026-12-21
**Domain:** history read path (Iceberg lake to browser), React console rework under `frontend-module.md`, frontend hosting on Vercel
**Confidence:** MEDIUM. The cleaning and read costs are measured locally on a small table. Nothing was measured on nonprod or prod except one read of prod's public stream.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### What a past moment shows
- **D-01:** A past view is a frozen picture: vehicles stand where they were, with trails and halt rings behind them,
  and it changes only when the cursor moves. No playback (design variant B) and no pause button on the live view.
- **D-02:** A past view applies the live cleaning rules, including the drop of reports ingested over 180 s after
  their Event time.
- **D-03:** Test-feed rows are shown as if they were live: no label and no filtering by feed source (user: "since we
  are never going to run into this problem in prod it shouldnt matter"). Replaces the purpose of Phase 5 D-07; the
  rows keep their source mark.

#### Design scope
- **D-04:** The phone layout (390 px prototype) is built.
- **D-05:** The "Hide interface" button is built.
- **D-06:** A moment with no recorded data shows the design's full gap screen, with the last data time and the time
  data resumes. The server has to work out where the gaps are.

#### Frontend workflow (`frontend-module.md`)
- **D-07:** Styling follows the module as closely as possible, even where the existing code must be refactored
  (user). Token sources are DTCG JSON built by Style Dictionary into a stylesheet that `@theme` imports; the palette
  is closed; classes are composed with `class-variance-authority`, `clsx` and `tailwind-merge`; class order is
  formatted by `prettier-plugin-tailwindcss`. — **Reversibility:** costly — every styled component is rewritten to it.
- **D-08:** The module's stages, gates, handover rubric (starts empty), `DESIGN-SYSTEM-RULES.md` and one decision
  record per decision apply. A part the phase does not take up is named to the user for a decision.
- **D-09:** Architecture stays Feature-Sliced Design, checked by Steiger.
- **D-10:** Primitives are Base UI, wrapped in `shared/ui`.
- **D-11:** Component tests run through Storybook stories with its Vitest add-on, in a real browser.
- **D-12:** Visual regression covers shared components only, with Playwright's built-in screenshot comparison.
- **D-13:** Every component is checked at 1440×900 and 390×844.

Answers to the module's six questions, from the discussion and the repository: design source is a Claude Design
export (no Figma); the design system is built from scratch; the token source of truth is the code; solo; in place are
Vitest, Testing Library, Playwright and axe; an existing app with no primitive library.

#### Vercel and prod
- **D-14:** The browser calls the server's API directly, not through a Vercel rewrite. The server allows the Vercel
  origin; the per-visitor rate limit stays as it is.
- **D-15:** A prod server is built as its own phase, 05.3, before this one. There are two Vercel deployments: nonprod
  calls nonprod and prod calls prod. Until a prod server exists, the prod deployment calls nonprod.

#### Folded Todos
- `2026-12-10-add-a-tactical-map-button.md` (criterion 6).
- `2026-12-12-catch-an-unexpected-basemap-error.md`.
- `2026-12-12-say-what-the-latency-meter-includes.md`.
- `2026-12-12-simplify-the-refinement-processor-within-hexagonal.md`.
- `2026-12-12-ban-nested-java-types-in-tests-and-nested-python-functions.md`.
- `2026-12-07-add-toggles-to-show-or-hide-vehicle-kinds-on-the-map.md` (user's choice; the design has no toggles).

### Claude's Discretion
- How the server finds gaps, and what counts as one.
- How vehicle-kind toggles behave, including whether the choice survives a reload.

### Deferred Ideas (OUT OF SCOPE)
- A pause button on the live view: not taken (D-01). Stepping into the past stops the motion, which covers the todo
  `2026-12-10-add-a-pause-control-for-the-moving-trails.md` only partly; it stays pending.

Reviewed todos, not folded:
- Loading screen and map detail level: offered, not taken.
- The other matches (3D buildings, no-GPU testing, processor restart, cluster and ingest items): not offered.

**Not from CONTEXT.md, told to the researcher:** no UI-SPEC.md is written. `docs/design/ui/history-cursor/Main.dc.html` (desktop) and `Phone.dc.html` (phone) are the design contract.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (short; full text in REQUIREMENTS.md) | Research Support |
|----|------|------------------|
| PLAN-01 | `console-server` answers "where were the vehicles at time T" from the history; `refinement-processor` reads and cleans the range; the server never reads the lake; hand-off and reach decided here | "Criterion 3", "Architecture Patterns" (contract, read window, gaps, time handling) |
| PLAN-02 | A keyboard-operable time cursor that moves back, forward and returns to now | "Time cursor and past view", "Frontend module", Pitfalls 9 to 11 |
| PLAN-05 | A boundary test between `refinement-processor` and `console-server` against the real processor and store, run by `gate.fish --full`, not named by `--browser` | "Validation Architecture" |

Success criteria 5 (halt rings), 6 (tactical map) and 7 (Vercel) have no requirement ID; they are covered under "Halt rings", "Tactical map" and "Vercel and cross-origin".
</phase_requirements>

## Summary

The hand-off can be a plain request and response. One past moment has the same shape as the `vehicle-backlog` frame the console already parses (positions per Vehicle plus halts), so the client can show it with a second instance of its existing store. On prod at 2026-12-21 16:32 UTC that frame held 974 Vehicles and 50,118 points in 1.9 MB (434 KB gzipped).

The expensive step is re-cleaning. Running the existing Spark operator (`transformWithState`) over one window in batch mode took 19 to 21 s on 2 CPUs, which is too slow for a cursor. The pure rule `decide` in the processor's `domain/` cleans the same window in about 3.3 s (2.2 s with a shorter warm-up, which is enough), and DuckDB reads it from a local Iceberg table in 0.5 to 0.9 s. The recommended shape is a small history reader in the `refinement-processor` service (same image, own Deployment, no JVM) that reads the lake, applies `decide` and answers `console-server` over cluster-internal HTTP.

Three facts change the plan more than the choice of library. The lake lags the feed by up to about a minute (archive trigger "1 minute"), so the newest moments are not in it. Halt rings for ended halts do not exist today: client and server keep only one halt per Vehicle, so criterion 5 changes the live path and a contract. Removing the page from `console-server` breaks the nonprod health check and every browser spec, and is expected to free about no memory.

**Primary recommendation:** plan the measurement-and-decision record first (criterion 3 requires it before query code), and put the four questions under "Open Questions" to the user before that plan is written: freshness, memory for a reader, the new packages, and whether history comes from the lake at all.

## Project Constraints (from CLAUDE.md)

- Plans touching scaffolding, tooling, CI or deploy add `@docs/engineering-practices/CONSTITUTION.md` to `<context>`; before shipping such a change run `rushmore update`. A rule a tool enforces does not go in the Constitution.
- Place a new file under `scripts/`, `deploy/`, `shared/` or `docs/` by that folder's `router.md`.
- Never push: a push to `main` releases to prod. Nonprod is used through `mise run nonprod:deploy|run|open|close`.
- Judge looks and performance in a visible browser window, never headless, and say that a WSL window is not the user's browser.
- At most 2 subagents at a time.
- Tests: expected values are literals or spec values (`X-02`); group by `X-06`; search every service for a matching fixture before adding one (`X-07`); one test file per source file per tier (`X-08`); mutate only functions the phase changed.
- Which tests when: only the edited file while editing; the service suite plus `mise run gate:fast` before a commit; browser specs on plan close only if console client, server or deploy changed; everything once at phase close.
- Phase verification runs `/review-tests --depth full`, `/rushmore review` (preset `/home/andre/dev/custom-ai-skills/docs/reference/engineering-preferences/ENGINEERING_PREFERENCES.md`) and `/review-comments` over the phase diff.
- Reviewers read `docs/engineering-practices/ENGINEERING_PREFERENCES.md` (`EP-01` no mocking, with named exceptions only).
- Constitution rules that bind this phase: hexagonal services; boundary data parsed whole into own types; message types generated from `contracts/`; every `@RequestParam` carries a `jakarta.validation` constraint (VER-01); rate limits live in Traefik, never a servlet filter; SQL in `.sql` files, never in Python strings (`ast-grep`); new tool or artifact needs user approval and a pin; existing tool before new script; every new workload uses `hardened-workload`, its own ServiceAccount, requests, limits and probes.
- No `.claude/skills/` or `.agents/skills/` folder exists in the project.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Read the lake range and clean it | API / Backend: `refinement-processor` history reader | Storage (SeaweedFS) | PLAN-01; the rules live in its `domain/` |
| "Where were the vehicles at T" endpoint, validation, Helsinki time | API / Backend: `console-server` | - | Only service browsers call (SERVE-01) |
| Gap and history-bound index | API / Backend: history reader | - | Needs the lake, which only the processor reads |
| Past halts within a trail's length | API / Backend (`console-server` buffer for live, reader for past) | Browser | Server must replay them on reconnect |
| Time cursor, past view, gap and before-history screens | Browser | - | Pure view state |
| Tactical map, kind toggles, Hide interface | Browser | - | View only |
| Static page and assets | CDN (Vercel) | - | Criterion 7 |
| CORS | API / Backend (`console-server`) | - | One place; the test path bypasses Traefik |
| Rate and stream limits | Traefik | - | Unchanged (D-14) |

## Criterion 3: the hand-off and how far back

### What was measured (local, 2026-12-21)

Setup: the first 40 minutes of `data/hfp-vp-0800.jsonl` (3,800,000 position rows, 1,358 Vehicles, about 1,580 rows/s) loaded into the real `lake.history.positions` schema on a local SeaweedFS 4.57, once as 40 files and once as 1 file. Containers limited to 2 CPUs and 2,304 MiB. `ingest_time` and `appended_time` are not in the capture and were approximated. Scripts: `build/06-research/scripts/` (gitignored).

Window read in this table: appended in `(T - 365 s, T]` (577,917 rows: 180 s of trail plus 185 s of warm-up).

| Way to produce one moment | Read | Clean | Total (warm) | Peak memory | Script |
|---|---|---|---|---|---|
| Spark batch, existing `clean_positions` (`transformWithState`) | 0.4 to 0.5 s (count) | included | 19.2 to 21.2 s (29 s first) | 1.46 GB (cgroup) | `measure_spark.py` |
| Spark `collect()`, then pure `decide` | 5.2 to 6.4 s (15 s first) | 3.2 s | about 8.5 to 9.5 s | 1.58 GB | `measure_spark_collect.py` |
| Same, 60 s warm-up (380,000 rows) | 3.7 to 3.8 s | 2.2 s | about 6 s | - | same |
| DuckDB 1.5.6, then pure `decide`, 365 s window | 0.8 to 0.9 s (40 files), 1.1 to 1.5 s (1 file) | 3.3 to 3.4 s (one run 4.1) | about 4.7 to 5.4 s including 0.55 s shaping | 482 to 527 MB RSS | `measure_duckdb.py` |
| Same, 240 s window (60 s warm-up) | 0.5 to 0.6 s | 2.2 to 2.3 s | about 3.1 s | 363 MB RSS | same |

The response built from the window (1,203 Vehicles, points at least 3 s apart, no halts) was 2.53 MB of JSON. None of these windows includes the look-ahead for late reports described under "Read window", which adds rows.

Other readings:

- Prod's public stream, one `vehicle-backlog` frame at 2026-12-21 16:32 UTC (18:32 Helsinki, a school-holiday week): 1,945,425 bytes, 434,191 gzipped, 974 Vehicles, 50,118 points, 303 halts (`size_backlog.py`).
- Age of the 302 open halts in that frame: p50 31 s, p90 244 s, p99 703 s, max 1,656 s (`halt_ages.py`). One snapshot.
- `SELECT DISTINCT` of 10 s ingest buckets over 3.8 M local Parquet rows: 58 ms.

### Warm-up needed for a windowed clean

The rules are stateful, so a range clean must start before the trail window. Compared with one clean of the whole capture, three moments, about 170,000 kept reports per window (`measure_warmup.py`):

| Warm-up | Reports missing | Missing with no substitute at the same place |
|---|---|---|
| 0 s | 1,168 to 1,291 | not measured |
| 10 s | 684 to 1,000 | not measured |
| 30 s | 286 to 417 | 0 to 2 |
| 60 s | 133 to 225 | 0 |
| 185 s | 48 to 57 | 0 |

Extra reports appear in nearly equal numbers. The difference is which repeat of a standing position is kept, and it never reaches zero. **Use 60 s of warm-up.** A test must therefore not assert that a range clean equals the live Clean log report for report.

### The options

| # | Option | For | Against |
|---|--------|-----|---------|
| 1 | **History reader in `refinement-processor`: DuckDB + `decide`, own Deployment, HTTP to `console-server` (recommended)** | About 3 s locally; reuses the live rules; no Spark contention with the live query | New dependency and baked DuckDB extensions; a second way to read the lake; about 0.4 to 0.5 GB per environment |
| 2 | Same process as the live Spark job (`collect()` + `decide`) | No new dependency | About 6 s; shares 2 task slots with the live query (the 1-minute archive commits already raise live p95, SPIKE-05); a failure or OOM there stops live cleaning |
| 3 | Keep the Clean topic 7 days; `console-server` reads it by timestamp | Exactly the live output (D-02 with no warm-up error); no Spark, no new service | Reverses the user's 2026-12-12 decision "No cleaned history is stored; a range is cleaned on request"; the lake loses its only reader; `retention.bytes` 2 GB must rise; about 26 GB of disk for 7 days (inference, not measured) |

The batch `transformWithState` route is ruled out by time.

pyiceberg can replace DuckDB in option 1 (it documents SigV4 and OAuth2 catalog auth [CITED: py.iceberg.apache.org/configuration]); it was not measured.

### How far back

7 days, from `[history] days` [VERIFIED: project.toml:59-63, `days = 7`]. The upkeep keeps "`kept_days` complete days ending with `run_date`" [VERIFIED: services/refinement-processor/src/refinement_processor/domain/history_retention.py:10-19], so the store holds slightly more than 7 x 24 h. Recommended rule for the UI: history starts at the later of `now - 7 days` (the design's `SPAN = 604800`) and the first recorded report. Prod has been live only since 2026-12-18 19:04 UTC, so the "before history" screen is reachable there now.

### What the spike plan still has to measure

Not measured, each needs nonprod or a day-sized table:

1. Window read from a **compacted day** (about 70 M rows, files of 128 MiB). The local table is about 1/20 of that. Binpack compaction may not keep `appended_time` clustered, in which case pruning inside a day is poor [ASSUMED]. SPIKE-05 built a 70 M row day; repeat that method.
2. The same with network and cluster CPU contention, both clusters live.
3. Live path p95 while history requests run.
4. Reader `memory.peak` at 1 and 2 concurrent requests, and node headroom.
5. The 7-day coverage scan at start-up (extrapolating 58 ms per 3.8 M local rows gives several seconds for about 500 M rows; S3 cost unknown).
6. Cost of the look-ahead for late reports (see the read window below).
7. Stop-event read cost and halt-duration distribution over more than one snapshot.

Proposed decision rules (choices, not measurements; fix them before the run): p95 of one moment at most 5 s; reader `memory.peak` leaves 300 MiB under its limit; live `ingest_to_console` p95 at most 5.5 s during requests (SPIKE-05 rule 4).

Record the decision as `docs/adr/tech/0023-...` and replace the `?` arrows and the "Open" list of `docs/diagrams/system/position-flow.dfd.md`.

## Standard Stack

### Core (already installed)

deck.gl 9.4.2, maplibre-gl 6.4.1, react 19.3.1, zustand 5.1.0, tailwindcss 4.3.5, `prettier-plugin-tailwindcss` 0.8.1, `eslint-plugin-tailwindcss` 4.4.0, steiger 0.10.0, vitest 5.1.1 [VERIFIED: services/console-client/package.json:15-59]. Server: Spring Boot 4.2.0 MVC. Processor: PySpark 4.1.4, pyarrow 23.0.1.

### New

| Package | Version to pin | Purpose |
|---------|----------------|---------|
| `@base-ui/react` | 1.9.0 (1.10.0 was 3 days old) | Primitives (D-10) [CITED: base-ui.com/react/overview/quick-start] |
| `style-dictionary` | 5.8.0 (5.8.1 was 5 days old) | DTCG tokens to CSS (D-07) [CITED: styledictionary.com/info/dtcg] |
| `class-variance-authority`, `clsx`, `tailwind-merge` | 0.7.1, 2.1.1, 3.7.3 | Class composition (D-07) |
| `storybook`, `@storybook/react-vite`, `@storybook/addon-vitest`, `@storybook/addon-a11y` | one 11.0.x, at least 7 days old (11.0.7 was 5 days old) | Component tests (D-11) [CITED: storybook.js.org/docs/writing-tests/integrations/vitest-addon] |
| `@vitest/browser-playwright` | **5.1.1** | Browser mode; its peer is exactly `vitest: 5.1.1` [VERIFIED: npm registry] |
| `playwright` (client devDependency) | the version `tests/browser` already locks | Browser for component tests |
| `@fontsource/ibm-plex-serif` | 5.3.1 | The design's font, self-hosted: it loads from Google Fonts, which the CSP blocks |
| `duckdb` (Python) | 1.5.6, the version measured (latest is 2.0.1, a major bump, not measured) | History reader; extensions `iceberg`, `httpfs`, `avro` baked into the image by checksum, like the jars |
| `vercel` CLI | pinned, at least 7 days old | Deploys |

`vercel.ts` needs no package: a plain `export const config = {...}` is shown without imports; `@vercel/config` only adds types and helpers [CITED: vercel.com/docs/project-configuration/vercel-ts].

Version dates above were read from the npm registry and PyPI on 2026-12-21.

## Package Legitimacy Audit

Run with `gsd-tools query package-legitimacy check`. Every verdict is for the latest release.

| Package | Registry | Weekly downloads | Source repo | Verdict | Disposition |
|---------|----------|------------------|-------------|---------|-------------|
| class-variance-authority | npm | 91.8 M | joe-bell/cva | OK | Named by D-07; needs install approval |
| clsx | npm | 187.8 M | lukeed/clsx | OK | same |
| @base-ui/react | npm | 36.0 M | mui/base-ui | SUS (too new) | Flagged; pin older |
| style-dictionary | npm | 3.4 M | style-dictionary/style-dictionary | SUS (too new) | Flagged; pin older |
| tailwind-merge | npm | 124.8 M | dcastil/tailwind-merge | SUS (too new) | Flagged |
| storybook, @storybook/react-vite, addon-vitest, addon-a11y | npm | 11.9 M to 42.9 M | storybookjs/storybook | SUS (too new) | Flagged |
| @vitest/browser-playwright | npm | 20.8 M | vitest-dev/vitest | SUS (too new) | Flagged |
| @fontsource/ibm-plex-serif | npm | 0.34 M | fontsource/font-files | SUS (too new) | Flagged |
| vercel | npm | 5.9 M | vercel/vercel | SUS (too new) | Flagged |
| @vercel/config | npm | 0.9 M | vercel/vercel | SUS (too new) | Not needed |
| duckdb | PyPI | unknown | duckdb/duckdb-python | SUS (unknown downloads) | Flagged |
| pyiceberg | PyPI | unknown | py.iceberg.apache.org | SUS (unknown downloads) | Alternative only |

**Removed (SLOP):** none. No npm package checked has a `postinstall` script.
The planner puts one `checkpoint:human-verify` before the installs; the project requires approval for any new artifact anyway (Constitution Section 4).

## Architecture Patterns

### Data flow

```text
                         (Vercel: static page, CSP headers)
                                      |
 Browser ----- GET /api/v1/...stream (SSE, stays open in the past view) -----> Traefik -> console-server
    |                                                                                        |
    |------- GET /api/v1/history            (start, recorded_until, gaps) ----> Traefik ----->|
    |------- GET /api/v1/history/moments?at= (backlog-shaped picture) ------> Traefik ------->|
                                                                                             | HTTP, ClusterIP
                                                                                             v
                                                                                  history reader (refinement-processor image)
                                                                                   1. window query (positions, stop_events)
                                                                                   2. decide() per Vehicle, cap, cut at T
                                                                                   3. thin, age out, pair halts
                                                                                             |
                                                                                             v
                                                                               Iceberg REST catalog + S3 (SeaweedFS)
 Unchanged: raw topics -> Spark live cleaning -> Clean topic -> console-server
            raw topics -> Spark archive (1-minute trigger) -> lake
```

Route names are a proposal; spell them with the Router (`docs/rushmore/entity-router.md`), which requires plural nouns.

### Where code goes

- `refinement-processor`: a second entry point beside `__main__` and `upkeep` (the layers contract lists `"__main__ | upkeep"`), an inbound HTTP adapter, an outbound lake-read adapter with its `.sql` file, a use case that calls `domain.cleaning_rules.decide`.
- `console-server`: inbound `web` controller, application service, outbound port and HTTP adapter under `adapter/outbound/`. An ArchUnit rule can hold "no lake library here".
- `contracts/`: one JSON Schema for the moment and one for the history summary; client types generated; `generate:contracts` and `check_schema_regen.fish` extended.
- Client: `entities/vehicle` gets the past-moment fetch and a second store instance; the time bar, gap screen and panels stay in `pages/live-vehicles` segments; primitives in `shared/ui`. Do not create `features/` or `widgets/` slices used once: Steiger's `insignificant-slice` fails them, and the module says a one-page block is built inside the page. The `TODO` in `steiger.config.ts:12-13` stays valid, since no second page appears.
- Do the folded processor-simplification todo **before** adding the reader, so new code lands in the target layout. Its file list predates Phase 05.1; read the tree as it is.

### Read window (the part that is easy to get wrong)

For moment T:

1. Filter on `ingest_time` in `[T - 180 s - 60 s, T + lookahead]`.
2. Prune partitions with `appended_time >= T - 240 s - small slack`. **No tight upper bound on `appended_time`**: after a processor stop the archive appends rows hours after they were ingested. The measurements above used an `appended_time` window and so do not include this.
3. Order by `appended_time, kafka_offset`, not by offset alone: a recreated topic restarts offsets.
4. Skip rows with `event_time IS NULL` (undecodable, kept in `undecoded_value`).
5. Run `decide` per `(operator_id, vehicle_number)`; feed it rows with no position, leave them out of the output.
6. Keep reports whose capped time is at most T; drop Vehicles whose newest ingest is more than 30 s behind the newest (`[vehicle] age_limit_seconds`).

`lookahead` admits reports that happened before T and arrived after it. Full fidelity to D-02 needs 180 s, which adds about 285,000 rows (about 1.5 s of cleaning, inference). Event-to-ingest p95 on prod was under 1.8 s (`.planning/debug/processor-falls-behind-feed.md`), so 10 to 30 s is probably enough [ASSUMED]; measure it.

History columns are [VERIFIED: services/refinement-processor/src/refinement_processor/adapters/outbound/create_history_tables.sql:6-32]: `operator_id, vehicle_number, operating_contractor_id, mode, route_id, designation, direction, headsign, operating_day, start_time, stop_id, event_time, ingest_time, latitude, longitude, heading_degrees, speed_ms, delay_seconds, feed_source, kafka_topic_id, kafka_partition, kafka_offset, appended_time, undecoded_value`, `PARTITIONED BY (days(appended_time))`. D-03: do not filter on `feed_source`.

### Contract for one moment

Reuse the `vehicle-backlog` shape (`vehicles[]` with `[time_ms, latitude, longitude]` points and `ingest_time_ms`, plus `halts[]`), in its own schema file, adding an end time to halts. The client then runs `createVehicleStore().getState().receiveBacklog(reports, nowMs, halts)`: trails, age eviction and halt rings come for free. Keep the live buffers' numbers equal: window 3 m, 300 points, spacing 3 s [VERIFIED: services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java:14-18, `@DefaultValue("3m")`, `@DefaultValue("300")`, `@DefaultValue("3s")`].

Set `server.compression.enabled` for JSON only and check the stream is still unbuffered [ASSUMED: `text/event-stream` is not in Spring's default compressed types].

### Time cursor and past view

- **Two states, one map.** The live store keeps receiving while the user is in the past (the design shows "Live feed OK/stale" there), so returning to live is immediate. The frame loop takes its source and its time from the view mode. The past playhead is the fixed `(T - firstEventMs) / 1000`; do not use the module-level live `playhead`, which never runs backwards. Stop the latency window while in the past ("Latency applies to the live view only") and hide the staleness banner.
- **Requests.** Fetch on commit, not on every drag step (Base UI `onValueCommitted`), abort the previous request (`AbortController`), show the design's loading state.
- **Keyboard.** The design needs: arrows 10 s, Shift+arrows 1 min, PageUp/Down 1 h, Home start, End live. Base UI's slider uses one `largeStep` for both "Page Up/Page Down or Shift + Arrow" [CITED: base-ui.com/react/components/slider], so two of these need an own `onKeyDown`, as the mock does (`onScrubKey`). The phone mock has no such handler.
- **Helsinki time.** Send and receive UTC instants; format with `Intl.DateTimeFormat` and `timeZone: "Europe/Helsinki"`. For "Go to" (a local day and time), send the local value and let `console-server` resolve it with `java.time`; this handles DST and matches "Helsinki-time handling happens at this stage". A 7-day window can contain a DST change (not in this week).

### Gaps (D-06, discretion)

Recommendation:

- **Definition:** an interval longer than 60 s with no report ingested [ASSUMED: tune on real data]. It must exceed the 10 s staleness threshold and normal restarts; a Kafka pod deletion took 46 s and lost nothing, a reboot lost about 8 minutes (05.3-MEASUREMENTS.md).
- **How:** the reader keeps, per 10 s bucket of `ingest_time`, the first and last ingest time; it scans the table once at start-up and then only rows appended since. At most 60,480 buckets for 7 days. Iceberg file statistics alone cannot do this: compacted files span gaps.
- **What the browser gets:** `history_start`, `recorded_until`, `gaps[]`. The track hatches every gap, and T inside a gap shows the screen with "Last data" and "Data resumes" without a second request.
- Nonprod reads the test broker, so its history is mostly gaps. UAT of the timeline needs prod data, or nonprod with `live-feed` on.

### Halt rings (criterion 5)

Today each Vehicle has one halt: `/** One Vehicle's newest halt at a Stop, running or ended. */` [VERIFIED: services/console-client/src/entities/vehicle/model/halt-state.ts:7-16], and the server's snapshot lists arrivals only [VERIFIED: services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java:69-74, `case ARRIVAL -> true; case DEPARTURE -> false;`]. So:

- client: keep a list of halts per Vehicle, dropped once older than the trail;
- server: keep ended halts for the trail window and send them in the live backlog (contract change, `additionalProperties: false`);
- reader: pair `ars` with `dep` from `lake.history.stop_events`, apply the same cap (`max_event_ahead_seconds` 5), look back far enough for open halts (1 h covers the one snapshot, max 28 min); leave the 20 m departure rule to the client, which already applies it;
- map: a second, smaller `ScatterplotLayer` for ended halts, filtered to `end` in `[playhead - trailSeconds, playhead]`, drawn under the live ring so the existing 3 s fade ends on it. Filter to Vehicles that have a drawn trail ("only displayed on the trail and removed with it"), and follow the trail slider.

### Tactical map (criterion 6)

The design settles the todo's open points: it is a toggle (`aria-pressed`, label `3D`/`2D`). Set pitch 0 by giving deck a new `initialViewState` built from the current view state ("An application can reset the camera state by supplying a new `initialViewState` object" [CITED: deck.gl/docs/developer-guide/interactivity]) through `deckRef.current.deck.setProps`, not React state: the component memoizes `<DeckGL>` so layers are not overwritten. Disable rotate and pitch gestures while flat (`controller` options, `maxPitch: 0`) [ASSUMED]. Hide the deck.gl buildings with `visible: false`, never by removing the layer (PERFORMANCE.md); the basemap's flat `building` fill remains.

### Vehicle-kind toggles (discretion)

Make the legend entries toggle buttons (`aria-pressed`). Filter trails and halts by `mode` in a memoized step keyed on the data and the hidden set, so deck.gl gets a new array only when data changes. "Other" covers any mode outside bus, tram, train, metro, ferry. Do not persist across reload (nothing asked for it).

### Other folded items

- **Error boundary:** React offers it as a class component [ASSUMED]; no package needed. Show the design's "Map unavailable" panel around the map only.
- **Latency statement:** the mock itself says "Both include the 3 s playback delay", the sentence the todo calls false. Deviate from the mock and tell the user.
- **Attribution:** the mock reads "Vehicle data © HSL 2026, CC BY 4.0 · ..."; the page reads "Vehicles © HSL 2026". Following the mock changes the browser attribution test.
- **Nested-type bans:** ArchUnit for test code; an `ast-grep` rule for nested Python functions. Show each failing first. Independent of the rest; recount before planning (the todo's counts are from 2026-12-12).

## Vercel and cross-origin

### Calls

- D-14 keeps Vercel out of the request path, so its proxy timeout does not touch the stream.
- `console-server` sends no CORS header today (checked: `GET /api/v1/server-time` on prod's public URL with a foreign `Origin` returned no `Access-Control-Allow-Origin`). Add a `WebMvcConfigurer` with exact origins from `platform.*` settings, empty by default. `EventSource` without credentials and these `GET`s need no preflight.
- Set CORS in one place. Two layers produce a duplicated header, which browsers reject. Spring is preferred: nonprod's tunnel bypasses Traefik. Consequence: Traefik's 429 carries no CORS header, so the page sees a network error, not a status. Treat a failed history fetch as "try again".
- Rate limit: `average: 10`, `burst: 40` per visitor per route [VERIFIED: deploy/stacks/front/middleware.yaml:10-16]; streams 4 per visitor and 50 total (lines 23-49). History requests share the non-stream route's budget.
- The client's relative paths, for example `PATH: "/api/v1/vehicle-positions/stream"` [VERIFIED: services/console-client/src/entities/vehicle/api/vehicle-stream-settings.ts:2-7], and the server-time path get a build-time API origin (empty means same origin).

### Hosting

- Two projects (nonprod, prod), one API origin each, passed to the Vite build.
- The page's CSP moves to Vercel. Copy `SecurityHeadersFilter`'s policy and add the API origin to `connect-src`. `vercel.ts` runs at build time and can read the origin from the environment [CITED: vercel.com/docs/project-configuration/vercel-ts].
- **Do not use Git auto-deploy.** It "will deploy every push by default" [CITED: vercel.com/docs/git/vercel-for-github], while the server release waits for the gate and Flux (30 to 45 minutes, PROD.md). Set `git.deploymentEnabled: false` or never connect the repository; deploy from `gate.yml` after `publish` with `vercel build` and `vercel deploy --prebuilt` [CITED: same page, "Using GitHub Actions"]. Nonprod: a step of `mise run nonprod:deploy`, which deploys the working tree.
- The client still lands before Flux applies the server. New endpoints and fields must be additive, and the client must treat a missing history endpoint as "history unavailable".
- Preview deployments get unique URLs, which an exact-origin allowlist refuses. Leave previews off.
- Hobby limits include 100 GB transfer and 100 deployments a day [CITED: vercel.com/docs/plans/hobby]; its terms restrict use to non-commercial projects [ASSUMED].

### Memory freed: expect about none

`console-client` is an init container that copies files and exits; the files (2.8 MB) sit in an `emptyDir`; serving them is a small part of the JVM. An init container's request does not add to a running pod's [ASSUMED]. Criterion 7 asks for the figure: read `console-server`'s working set before and after and tell the user the result plainly.

## Frontend module: what the code base lacks

| Module requires | State | Work |
|---|---|---|
| DTCG token sources, built stylesheet | `@theme` written by hand in `app/styles.css` | Tokens, Style Dictionary build, drift check. Use string values: DTCG 2025.10 is not fully supported [CITED: styledictionary.com/info/dtcg] |
| Closed palette | Present (`--color-*: initial`) | Keep |
| One place for design values | Trail, halt and building colours are TypeScript arrays | Emit them from the same tokens so legend and map agree (the mock's legend colours equal `trail-style.ts`) |
| `cva`, `clsx`, `tailwind-merge` | Absent | Add |
| Primitives in `shared/ui` | No folder | Base UI wrappers. Add `isolation: isolate` on the app root so portals sit above the map [CITED: base-ui.com quick start] |
| Lint gate against one-off values | Present | Prove it with a stray hex after tokens move behind `@import` |
| Steiger | Present | Prove a sibling-slice import fails |
| Stories and component tests in a real browser | Vitest in jsdom only | Separate Vitest `projects` entry for Storybook; keep `environment: "jsdom"` in the unit project [CITED: Storybook docs] |
| Accessibility scan in component tests | Only end-to-end | `addon-a11y` set to fail |
| Visual regression, shared components | Absent | `toHaveScreenshot`; baselines differ by platform, so make and compare them in one environment [CITED: playwright.dev/docs/test-snapshots] |
| 1440x900 and 390x844 per component | One 390x844 case | Viewports in stories or projects |
| `DESIGN-SYSTEM-RULES.md`, pointed to from CLAUDE.md | Absent | Stage 2 |
| Screen-state list, Contract | Absent | List: live, no data yet, stale, map unavailable, loading past, past, gap, before history, interface hidden, history unavailable, busy or rate-limited. The last two are not in the mocks |
| Six decisions with alternatives | Answers in CONTEXT.md, no records | One ADR each |
| Handover rubric | Absent | Create empty |
| Ignore `storybook-static/` | Not in `.gitignore` | Add (`coverage/`, `playwright-report/`, `test-results/` are there) |
| Coverage as a reported number; mutation testing on critical logic | Neither wired | Name to the user (D-08) |

Order by the module: foundation, rules file, components one per task (entities, features, widgets), pages, verification pass. Each component task names mock, target file, tokens, primitives, story and test layers.

CI note: browser specs never run in CI, but component tests in a browser would join `pnpm test` in `gate.fish --full`, so the runner needs a Playwright browser.

## Don't Hand-Roll

| Problem | Don't build | Use | Why |
|---------|-------------|-----|-----|
| Slider, toggle, select, dialog behaviour | Own ARIA widgets | Base UI | Focus, keyboard and screen-reader cases |
| Reading Iceberg | Parsing manifests or Parquet by hand | DuckDB `iceberg` or pyiceberg | Snapshots, deletes, pruning |
| Cleaning a range | A second rule set in SQL | `domain.cleaning_rules.decide` | D-02; SQL windows cannot express "last kept" |
| Past-view rendering | New layers and state | Second `createVehicleStore()` + `receiveBacklog` | Same picture as live |
| DST conversion | Offset arithmetic | `java.time`, `Intl` | DST |
| Token transforms | Script | Style Dictionary | D-07 |
| Class merging | String concatenation | `cva`, `clsx`, `tailwind-merge` | D-07 |
| Rate limiting | Servlet filter | Existing Traefik middlewares | Constitution |

## Removal inventory (hosting migration)

| Category | Items found | Action |
|----------|-------------|--------|
| Stored data | None: no store keys on the page's host | none |
| Live service config | Traefik routes `/` to `console-server`; `PLATFORM_CSP_EXTRA_ORIGINS`; Vercel projects and tokens do not exist yet | route change or redirect (user decides what the old URL does); create projects |
| OS-registered state | None found in the repository; server not inspected | none |
| Secrets and env vars | `PLATFORM_CLIENT_ASSETS_DIR` removed; `VERCEL_TOKEN`, org and project ids new in GitHub | code edit; user action |
| Build artifacts | `console-client:dev` image, ghcr package `console-client` (public), registry copies | stop publishing; deleting the package is the user's call |

Code and docs that name it (`git grep`, client folder and `.planning` excluded): `deploy/base/console-server/deployment.yaml`, both services-stage kustomizations, `skaffold.yaml`, `scripts/checks/gate.fish`, `check_schema_regen.fish` (generated types only, stays), `services/console-server/Dockerfile`, `PlatformSettingsRecord.java`, `application.yml`, `pnpm-workspace.yaml`, `.gitattributes`, the Constitution, Router, ENGINEERING_PREFERENCES, PERFORMANCE, PROD, SECURITY, TESTING, LESSONS_LEARNED, ADR 0011, the prototype and mock-prompt documents. Also CLAUDE.md's UAT sentence and NONPROD.md (`http://127.0.0.1:18473`).

Three things break when the page leaves the server:

1. `scripts/cluster/lifecycle/health.fish:60` runs `curl -fsS -o /dev/null --max-time 5 $cluster_console_url` [VERIFIED: scripts/cluster/lifecycle/health.fish:58-63]. A 404 on `/` means nonprod never reports healthy.
2. Browser specs load the page from `http://127.0.0.1:18473` (`playwright.config.ts`, `drivers/perf/visible-window.ts`). Serve the built client locally (`vite preview`) with the API origin set to the tunnel, which also exercises CORS; allow that origin on nonprod only.
3. `tests/browser/drivers/map/map-origin.ts` aborts every request leaving the page's origin; the API origin must pass.

`SecurityHeadersFilterTest`, `StaticAssetCachingTest` and `front_proxy.fish`'s handshake check need review (the last ignores the HTTP status).

## Common Pitfalls

1. **The newest moments are not in the lake.** `ARCHIVE_MICRO_BATCH = MicroBatchSettings(max_offsets=500_000, trigger_interval="1 minute")` [VERIFIED: services/refinement-processor/src/refinement_processor/settings.py:50-51]. Median archive batch on prod was about 8 s (debug note), so data is roughly 10 to 70 s behind, and up to minutes during upkeep or catch-up. The design's "−10 s" from live lands there. Return `recorded_until` and decide the behaviour (Question 1). Warning sign: an empty picture just behind live.
2. **Filtering by `appended_time`** loses rows appended late. Filter on `ingest_time`.
3. **Batch `transformWithState` in a session that never touched `spark.streams`** fails with `RpcEndpointNotFoundException: Cannot find endpoint: spark://StateStoreCoordinator` (seen locally). Relevant only if a test or tool reuses the operator.
4. **DuckDB SigV4 against SeaweedFS** fails: `Could not parse AWS service from host: 127.0.0.1:28181`. Client-credentials auth worked (see Code Examples).
5. **Exact equality tests between past and live** fail on standing Vehicles (warm-up table).
6. **A public endpoint costing seconds of CPU.** Bound concurrency in the reader (1 or 2), answer 503 with `Retry-After`, round `at` to 10 s and cache by it. A moment older than the look-ahead plus archive lag never changes until it expires.
7. **Node memory.** Prod's node cap is 8,448 MiB; its highest reading was 7.366 GiB during an upkeep (before the heap-leak fix), and both nodes plus the host were at 92.9% of the server. A second reader per environment may not fit at upkeep time.
8. **Upkeep beside reads.** `compact_day` of positions took 929 s on prod once (05.3). Reads during it were not measured.
9. **Live state leaking into the past view** (playhead, latency window, staleness banner, halts from live events).
10. **Hide interface** must take hidden controls out of the tab order and move focus to "Show interface".
11. **The time track on a phone:** 604,800 s on about 350 px is about 29 min per pixel, so steps and "Go to" carry precision.
12. **CORS only visible in a browser.** A curl or a same-origin test passes with no CORS at all.

## Code Examples

DuckDB against SeaweedFS's catalog, as run locally against test keys and a local port. The reader takes its keys from the environment and keeps its SQL in `.sql` files; whether `CREATE SECRET` and `ATTACH` accept bound parameters was not checked:

```sql
CREATE SECRET store (TYPE s3, KEY_ID '...', SECRET '...', ENDPOINT 'seaweedfs:8333',
                     URL_STYLE 'path', USE_SSL false, REGION 'us-east-1');
ATTACH 's3://history' AS lake (TYPE iceberg, ENDPOINT 'http://seaweedfs:8181',
       CLIENT_ID '...', CLIENT_SECRET '...', ACCESS_DELEGATION_MODE 'none');
```

Range cleaning with the live rule (the loop that was timed):

```python
state: dict[tuple[str, str], LastKeptReport | None] = {}
for row in rows:  # ordered by appended_time, kafka_offset
    key = (row.operator_id, row.vehicle_number)
    decision = decide(
        state.get(key),
        ReportedPosition(row.event_ms, row.ingest_ms, row.latitude, row.longitude),
        thresholds,
    )
    state[key] = decision.state
    if decision.drop_reason is None:
        ...  # keep if decision.time_ms <= moment_ms and it has a position
```

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Docker | integration tests, spike | yes | images present | - |
| Node, pnpm | client | yes | 24.22.2, 11.20.0 | - |
| uv | processor | yes | 0.13.1 | - |
| DuckDB CLI with `iceberg`, `httpfs`, `avro` | spike | yes | 1.5.6 | - |
| Vercel CLI | criterion 7 | installed, **not logged in** (`vercel whoami` exit 1) | 59.14.0 | none |
| Vercel projects, domains, GitHub secrets | criterion 7 | not created / not checked | - | none: user actions |

The origin allowlist needs the two Vercel domains, so create the projects before the server change is deployed.

## Validation Architecture

### Test framework

| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.1 (client), JUnit 5 (server), pytest 9.2.0 (processor), Playwright (`tests/browser`) |
| Config | `services/console-client/vite.config.ts`, `services/refinement-processor/pyproject.toml`, `tests/browser/playwright.config.ts` |
| Quick run | the one touched file: `pnpm --dir services/console-client exec vitest run <file>`; `uv --directory services/refinement-processor run pytest <file>`; `shared/configs/java/gradlew -p shared/configs/java :console-server:test --tests <Class>` |
| Full suite | `fish scripts/checks/gate.fish --full`; `mise run gate:browser` by hand |

### Requirements to tests

| Req | Behaviour | Type | Command / place | Exists |
|-----|-----------|------|-----------------|--------|
| PLAN-01 | Cut at T, age-out, late-report window, halt pairing | unit, literal rows | processor `pytest` | no |
| PLAN-01 | Reader reads real Iceberg files | integration | processor `pytest -m integration <new file>` | no (store fixtures exist in `integration/conftest.py`) |
| PLAN-01 | `at` validation, busy and unavailable answers, local-time resolution over DST | unit / web slice | `:console-server:test` | no |
| PLAN-02 | Cursor arithmetic and view-mode state | unit | Vitest | no |
| PLAN-02 | Keyboard map, focus, axe, both viewports | story tests | Storybook Vitest project | no |
| PLAN-02 | Past view, return to live, gap screen, cross-origin stream | browser | `mise run browser:scenario-map` | no |
| PLAN-05 | Published report, archived, returned by `console-server` for its moment | boundary | processor integration suite with a `console-server` container | no |

PLAN-05 placement: the processor suite already starts Kafka, registry, store and processor, so add the server image there. It then needs `build-processor-image` to be joined by a `console-server` image build in that gate part, and CI's third shard picks the new file up by itself. Set `archive_trigger_interval` short in the test (the setting exists). `--browser` does not name it.

Scenario event times are seconds before publish start, so a past-view browser case must wait for the archive (about a minute) or use a shorter trigger on nonprod.

### Sampling

Per task: the touched file, then the service suite and `mise run gate:fast` before commit. Per plan close: matching browser project only if client, server or deploy changed. Phase close: everything once.

### Wave 0 gaps

- [ ] Storybook and Vitest browser project, viewports, axe failing mode
- [ ] Visual-regression project and baseline environment
- [ ] Local serving of the built client for browser specs
- [ ] Container fixture for `console-server` (search for an existing one first, `X-07`)
- [ ] Lint-gate proofs (stray hex, sibling import)

## Security Domain

| ASVS category | Applies | Control |
|---------------|---------|---------|
| V2 Authentication | no | Public by the user's decision (Phase 5 D-09) |
| V3 Session | no | No cookies; CORS without credentials |
| V4 Access control | yes | Reader is ClusterIP only (`check_exposed_services`); only `console-server` and Traefik are exposed |
| V5 Input validation | yes | `jakarta.validation` on every `@RequestParam`; pydantic in the reader; query values bound as parameters |
| V6 Cryptography | no | TLS by Traefik and Vercel |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Cheap requests causing costly reads | Denial of service | Concurrency cap, cache, rate limit, range checks on `at` |
| Wildcard or reflected CORS origin | Information disclosure | Exact origins from settings |
| SQL injection through `at` | Tampering | Parsed to a timestamp, bound as parameter |
| A flaw in the reader used to change the history | Elevation | Possible and done (quick 261223-s8z): the reader has keys of its own that read the lake and change nothing in it |
| Long-lived deploy token in CI | Spoofing | Secret scoped to the deploy job, `gitleaks` already runs |
| CSP lost in the move | Tampering | Headers in Vercel config; a browser case asserts no violations (`watchPolicyViolations` exists) |

## Assumptions Log

| # | Claim | Risk if wrong |
|---|-------|---------------|
| A1 | Binpack compaction may not keep `appended_time` clustered | Day reads much slower or faster than feared |
| A2 | A 10 to 30 s look-ahead covers almost all late reports | Past view misses buffered tracks |
| A3 | 60 s is a good gap threshold | False or missed gaps |
| A4 | Spring's default compression skips `text/event-stream` | Stream buffered |
| A5 | deck.gl gesture limits via `controller` and `maxPitch` | Flat map can still be tilted |
| A6 | React error boundary needs a class | Minor |
| A7 | Vercel Hobby is non-commercial only | Plan choice |
| A8 | Init container requests do not add to a running pod | Memory figure differs |
| A9 | A read-only store identity is possible in SeaweedFS (confirmed: possible and done, quick 261223-s8z) | Security note only |

## Open Questions (for the user, before planning) (RESOLVED)

Each was answered by the user on 2026-12-21 (06-CONTEXT.md D-17 to D-23) and recorded in ADR-tech-0023 by plan 06-04.

1. **What should the cursor show for the newest minute, which the lake does not hold yet?**
   RESOLVED by D-17: none of the three options below; `console-server`'s buffer of cleaned positions is kept longer and
   answers the newest moments, the lake the older ones, at one boundary.
   1. Jump to the newest recorded moment and say so; `recorded_until` drives it (recommended: smallest, and true to "from the history"). Cost: "−10 s" from live moves back up to about a minute.
   2. The reader also reads the raw topic for the recent tail. Exact steps; a second read path with Avro decoding, unmeasured.
   3. Shorter archive trigger. Fewer seconds of lag, many more files and commits on a store that has been OOM-killed.
2. **Is about 0.5 GB per environment for a reader acceptable?** The alternative is option 2 (inside the live processor, about 6 s, shares its CPU and its fate).
   RESOLVED by D-18: the reader runs in `refinement-processor`'s image as its own Deployment, without Spark; its memory
   limit comes from C-046 rule 3 and its fit on each node from rules 5 and 6 (plan 06-01).
3. **Lake or a 7-day Clean topic (option 3)?** Recommendation: keep the lake, as decided on 2026-12-12. Option 3 is cheaper to build and exact, but reverses that decision.
   RESOLVED by D-20: history comes from the lake; no cleaned history is stored.
4. **Approve the new artifacts** in "Standard Stack" (and DuckDB over pyiceberg).
   RESOLVED by D-21 (the Standard Stack, each pinned to a release at least 7 days old; DuckDB, not pyiceberg) and D-22
   (`fastapi` 0.168.0, `uvicorn` 0.56.0, `httpx` 0.29.0, the FastAPI of D-19); plan 06-01 Task 2 is the legitimacy check.

Smaller, can be settled during planning: what the old server URL does after the move (redirect or 404); whether coverage reporting and Stryker are taken up (module; recommendation: defer both); the two screens the mocks lack (history unavailable, busy).
RESOLVED by D-23: all three belong to Phase 06.1 (coverage, Stryker, the two screens) and Phase 06.2 (the old URL), not
to Phase 6.

## Sources

**Primary:** repository files and local probes of 2026-12-21 named above; `docs/spikes/SPIKE-05-iceberg-seams.md`; `05.3-MEASUREMENTS.md`; `frontend-module.md`; npm registry and PyPI.
**Secondary (official docs):** vercel.com (vercel-ts, git-configuration, vercel-for-github, monorepos, plans/hobby); base-ui.com (quick start, slider); styledictionary.com/info/dtcg; storybook.js.org (vitest addon); playwright.dev (test snapshots); deck.gl (interactivity, map controller); py.iceberg.apache.org/configuration; DuckDB docs via Context7 `/duckdb/duckdb-web`.
**Not done:** no read of either cluster beyond prod's public URL (one stream connection, one header request); no deploy, flag change or commit.

## Metadata

- Standard stack: MEDIUM. Versions read today; none installed or tried together. DuckDB tried locally.
- Architecture: MEDIUM. Read and clean timed on a table about 1/20 of a prod day, without network.
- Pitfalls: MEDIUM to HIGH for those read from code; LOW where marked assumed.
- Valid until: 2026-12-28 for package versions and prod memory; re-check both after that.
