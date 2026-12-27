# Phase 7: Measurement and acceptance - Research

**Researched:** 2026-12-27
**Domain:** capacity measurement, Prometheus/Grafana, LikeC4, Storybook portable stories, naming checks, refactors
**Confidence:** MEDIUM (in-repo facts and tool probes HIGH; the load generator, the browser interaction tests and the Grafana memory figure are designs that were not run)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

Every decision here was taken without the user. Change any of them before or after planning.

#### Order
- **D-01:** The refactors come first (criteria 7, 9, 10, 8, and the test-file merge of todo `2026-12-17`), then the
  measurements (2, 3, 6), then the diagrams (4, 5), and the acceptance check (1) last, on the finished tree.
  Criterion 8 follows criterion 7, which moves the same files (ROADMAP).

#### Measuring
- **D-02:** The capacity benchmark runs on nonprod, never on prod. Prod is live and shares the server, so the reading
  states what else the server was doing.
- **D-03:** The measured day of SPIKE-03 and TUNE-01 is taken from what prod has already recorded, read-only, in
  queries small enough for its history store's memory (todo `2026-12-20`, SeaweedFS OOM kills). No new day of
  recording is waited for.
- **D-04:** Each measurement is run once. A result it cannot settle is recorded as not verified (CLAUDE.md).

#### Grafana
- **D-05:** Grafana runs on nonprod and prod, reached only through the SSH tunnel: no public address and no new login to
  manage. Data source and dashboards are files in the repository. It delivers no alerts in this phase, since there is
  no receiver to send them to; that stays the deferred alerting item.
- **D-06:** The baseline is three dashboards: the pipeline (stage age, staleness, processor backlog, ingest rate), the
  memory and restarts of each process (OOM kills included), and the history (reader latency and refusals, upkeep runs).
  Only metrics Prometheus already keeps.
- **D-07:** Grafana is measured on nonprod before it goes to prod. It goes to prod only if the server's memory check
  still passes with it; otherwise prod is left without and the figure is recorded.

#### Diagrams
- **D-08:** The LikeC4 site is published by GitHub Pages from a workflow on `main`: the repository is public, no
  credential is added, and it is current with every push. Vercel would add a third project for a static page.

#### Refactors
- **D-09:** The folder layout and the slice table are the ones the two todos give; the user approved the first and
  chose the second.
- **D-10:** Verbs the naming list lacks and the scripts use well (`wait`, `run`, `install`, `hold`, `read`) are added to
  the list where they are missing, and listed for the user.

#### Acceptance
- **D-11:** "From a clean host" is read as: nonprod's cluster is deleted and created again from nothing by one command,
  and the acceptance checks run against it. Its history is test data. The server itself is not reinstalled, and prod is
  not touched.

### Claude's Discretion
CONTEXT.md has no such section.

### Deferred Ideas (OUT OF SCOPE)
CONTEXT.md has no such section. D-05 names alert delivery as the deferred alerting item.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (from REQUIREMENTS.md) | Research support |
|----|-------------|------------------|
| SPIKE-03 | One full day of Event time against Ingest time: lateness percentiles, grace period leaving under 0.1% Late; re-count Duplicates on topic `operator_id` plus `vehicle_number` | Pattern 2 (history queries, limits), Code Example 1 |
| SPIKE-04 | Replay load generator: sustained lag at 1x, 5x, 10x, memory of each process, idle cluster memory; evaluate ADR-tech-0009 and ADR-tech-0012 triggers | Pattern 3 (no generator exists; design) |
| TUNE-01 | Re-check Vehicle age limit (30 s), Staleness threshold (10 s), lateness limit (180 s), delay bound (7,200 s), p95 under 5 s and consumer lag under 10 s against one measured day | Pattern 2 (source per parameter) |
| ACC-02 | From a clean host and one command: live vehicles and stale-data banner; time cursor back shows past positions | Pattern 7 |
</phase_requirements>

## Summary

Most of the phase needs no new dependency. Two new artifacts need the user's approval: the `likec4` npm package and the `grafana/grafana` image. The load generator for SPIKE-04 does not exist: the harness that existed wrote straight to Kafka and was deleted in commit `8871e4a4`. A recorded hour of the feed is still on this machine (`data/hfp-vp-0800.jsonl`, 2.66 GB, gitignored).

Five locked decisions or criteria do not fit what is in the repository. The planner should settle each before writing tasks (details under Open Questions):

1. D-06 asks for history reader latency and refusals, restarts, upkeep runs and ingest rate. Prometheus keeps no series for reader latency or refusals, none for restarts, none for upkeep outcome and none for raw ingest rate.
2. D-07's "server memory check" already failed once without Grafana (92.9% against 90%, accepted by the user).
3. GitHub Pages deployment needs `id-token: write`; the Constitution says only the job `publish` of `gate.yml` has it. Pages is also not enabled on the repository (`has_pages: false`).
4. History and Prometheus keep 7 days. A measured weekday before the holidays leaves the history around 2026-12-29.
5. A browser test that runs stories outside `addon-vitest` silently stops failing on accessibility violations, and the preview's viewport guard throws.

**Primary recommendation:** plan in D-01's order; before the measurement plans, get the user's answer on items 1 to 3; take the read-only day copy from prod early if a pre-holiday weekday is wanted; make 5x/10x load by cloning vehicles, not by compressing time.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary | Rationale |
|------------|-------------|-----------|-----------|
| Lateness, duplicates, vehicle gaps of one day | History store (Iceberg), queried by DuckDB on the developer machine | - | Raw rows with both times are there; no cluster change |
| Staleness, p95, backlog of a day | Prometheus (prod) | - | Already recorded, read-only |
| Load generation | A script in `scripts/feed/`, run near the nonprod test broker | Test broker (Mosquitto) | Must enter at MQTT so the ingest is measured |
| Dashboards | Grafana workload in the cluster | Prometheus | Files in `deploy/`, reached by port-forward |
| Diagrams site | CI (GitHub Actions) | GitHub Pages | Static output |
| Naming and `play` rules | Gate (static checks) | - | Lint, not tests |
| Component interaction checks | Vitest browser mode (developer machine, CI) | Storybook | Stories stay examples |
| Processor split | `refinement-processor` image | `deploy/` start commands | One image, several commands |

## Project Constraints (from CLAUDE.md)

- A plan gives each measurement a stop rule: one run; a result it cannot settle is "not verified".
- A phase closes with three plans: full test run with the look; reviews (`/review-tests --depth full`, `/rushmore review` with the preset path, `/review-comments`); CI and records.
- Look and performance are judged in a visible browser window, never headless.
- Long runs go through `mise run dev:log-command <log-name> -- <command>`.
- At most 2 subagents at a time.
- Test tasks: literal or spec expected values (X-02), grouping by X-06, fixtures by X-07, mutate only changed functions.
- Tests: the edited file while editing; touched suite plus `mise run gate:fast` before a commit; browser specs only when console client, console server or deploy changed; everything once at phase end.
- Before adding a file under a folder with `router.md` (`scripts/`, `deploy/`, `shared/`, `docs/`), place it by that file.
- A new or swapped tool, lint rule, CI step or deploy config: hold to CONSTITUTION.md and run `rushmore update` before shipping. A rule a lint enforces is not restated in the Constitution.
- Never push without the user's word: every push to `main` that passes `gate` releases to prod.
- Nonprod: use `mise run nonprod:run -- <command>`; it refuses while the flag `live-feed` is on.
- Global: `pass` for secrets; `trash-put`, not `rm`; the simplest existing tool first; a migration ends when its old home is gone (repoint every reference, delete the old file).
- No project document mentions a portfolio or show-off motive (project memory).

## Standard Stack

### New
| Item | Version | Purpose | Note |
|------|---------|---------|------|
| `likec4` (npm, dev dependency) | 1.62.0, published 2026-12-16, `engines.node >=22.24.0` | Model, validate, build the diagram site | [ASSUMED] until approved; local Node is v24.22.2 and gate.yml uses `node-version: 24` |
| `grafana/grafana` image | 13.4.1, published 2026-12-22, index digest `sha256:5733544633c2af3000acf7cb689848aaa9a87f8562d15e3f27b3f0f1341263a7`, image user `472` | Dashboards | Digest and user read with `docker buildx imagetools inspect` this session. Re-check the digest at install |
| `actions/configure-pages` | v6.0.0 `45bfe0192ca1faeb007ade9deae92b16b8254a0d` | Pages | Commit read with `gh api` |
| `actions/upload-pages-artifact` | v5.0.1 `184611a949513b20f61dfa428290541c8711cfdf` | Pages | Released 2026-12-17 |
| `actions/deploy-pages` | v5.0.1 `368f82528645a54fb793d4d04e342629a3f51346` | Pages | |

### Already in the repository (no change needed)
| Item | Version | Used for |
|------|---------|----------|
| storybook, `@storybook/react-vite`, addon-vitest, addon-a11y | 11.0.7 | Criterion 10 |
| vitest, `@vitest/browser-playwright` | 5.1.1 | Interaction tests |
| playwright | 1.65.1 | Same version `likec4` 1.62.0 depends on |
| paho-mqtt | 2.2.0 | Load generator |
| ast-grep | 0.45.3 (mise) | Python naming rules |
| steiger | 0.10.0 | Criterion 9 |
| DuckDB via `prod:store`, `prod:metric` | existing tasks | Measured day |

### Alternatives considered
| Instead of | Could use | Why not |
|------------|-----------|---------|
| `composeStories` (todo's wording) | CSF factory methods `Story.run()`, `Story.extend()` | The stories are CSF factories (`preview.meta` / `meta.story`); Storybook's docs say such stories are reused directly [CITED: storybook upgrade docs, CSF factories] |
| `emqtt-bench` or another MQTT load tool | A small script replaying the recording | Generic tools do not send HFP payloads that pass the ingest and cleaning rules [ASSUMED] |
| A LikeC4 GitHub action | `npx likec4 build` from the lockfile | The action lags releases and adds a third-party action |

## Package Legitimacy Audit

| Package | Registry | Age of version | Downloads | Source repo | Verdict | Disposition |
|---------|----------|----------------|-----------|-------------|---------|-------------|
| `likec4` | npm | 11 days (project since 2023-09) | 302,646/week | github.com/likec4/likec4 | SUS (reason: `too-new`); no postinstall | Keep; planner adds a blocking human approval before install (required anyway: new artifact, SECURITY.md) |

**Removed for SLOP:** none. **Flagged SUS:** `likec4`. 1.61.0 (2026-11-14) is the older choice if the user prefers age.

The Grafana image is not covered by the package seam. It follows SECURITY.md "Adding a remote image": pin by digest, blocking human approval, in a rendered manifest, `mise run gate:remote-images`. Expect scan findings to be possible; "fix, never accept" applies.

## Architecture Patterns

### Data flow

```
prod history (7 days) --DuckDB, read-only, narrow columns--> local parquet in build/ --> lateness, duplicates, gaps, delay
prod Prometheus (7 days) --prod:metric--> staleness, p95, backlog        --> TUNE-01 record (value + provenance)

recorded hour (data/*.jsonl) --load script: rewrite tst/tsi, clone vehicles, pace-->
  nonprod test broker --> ingest --> Kafka --> processor --> Kafka --> console-server --> SSE clients (some stalled)
                                                  |
                         Prometheus (nonprod) <---+--- cAdvisor  --> lag and memory per cell

repo files --> Grafana (cluster) <--tunnel + port-forward-- reader
docs/diagrams/<likec4 project> --> gate: validate + names --> push main --> Pages workflow --> public site
```

### Pattern 1: Refactors (criteria 7, 9, 10, 8, test merge)

**Processor split (criterion 7).** The target tree and import rules are in todo `2026-12-23`. That tree predates plans 06-08 to 06-14; compare it with the current tree first. Current modules: `__main__.py`, `history_reader.py`, `upkeep.py`, `settings.py`, `spark_session.py`, `log.py`, `adapters/{health,sql_query}.py`, `adapters/inbound/{history_api,kafka_stream}.py` and `decode_*.sql`, `adapters/outbound/{iceberg,kafka,query_progress}`, `application/`, `domain/`.
- The start commands change in the Dockerfile, the upkeep CronJob and the reader Deployment. Image and command must ship in one release.
- The import-linter contract in `pyproject.toml` names modules one by one; rewrite it with the three "never import each other" rules.
- Constitution lines 44-50 describe today's layout: update through `rushmore update`.
- Record test case counts before and after.

**Widgets and entities (criterion 9).** Slice table in todo `2026-12-26`. Change ADR-tech-0029 and DESIGN-SYSTEM-RULES.md with it. Proof: steiger, the stories, the browser specs, and unchanged visual baselines. Plan 06.2 is editing `vite.config.ts` and adds `vite.page.config.ts` right now; re-read the client's build config after it lands.

**Stories without `play` (criterion 10).** 25 story files, 97 story exports, all 25 files use `play`; no component has a `.test.tsx` today. Three facts read in the installed Storybook code decide the design:

1. `storybookTest` sets `test.include` to the stories and ignores the project's `include`. Interaction test files need separate browser projects without that plugin, one per viewport.
2. addon-a11y's `afterEach` throws only when `import.meta.env.VITEST_STORYBOOK === "false"`, which the plugin sets. Without it, violations are recorded and the test passes. Set `test.env: { VITEST_STORYBOOK: "false" }` in the new projects and **plant a violation that must fail** before trusting a green run.
3. `.storybook/preview.tsx` `beforeEach` throws when `__vitest_browser__` is present and the window width differs from the `viewport` global. A portable run has no such global and nothing resizes the window. Set `browser.instances[].viewport` and give the preview the viewport name (for example a defined env it reads when the global is absent). This needs a one-component spike first.

Where the checks move: `<unit>.browser.test.tsx` beside the component, excluded from the jsdom `unit` project (its include is `src/**/*.test.{ts,tsx}`, which matches the new name too). One file per component satisfies X-08. Prefer `Story.extend({ play }).run()` in the test file: it keeps the interaction inside the story run, so the a11y `afterEach` scans the state after it. [ASSUMED: `extend` accepting `play` was read in code, not run or type-checked.] A stateful demo component that a story defines stays in the story file.

Also amend ADR-tech-0026 and DESIGN-SYSTEM-RULES.md lines 75-78. `pnpm run test:visual` renders stories in the built Storybook; a story whose picture depended on `play` changes its baseline.

**Naming (criterion 8).**
- Python: ast-grep rules under `scripts/checks/ast-grep/rules/` (already run by gate step `check_ast_grep_rules`). Probed this session: a verb-first rule and an `Enum`-suffix rule work on inline samples.
- fish: ast-grep 0.45.3 refuses it: `error: invalid value 'fish' for '--lang <LANG>': fish is not supported!`. Do not build a custom tree-sitter language for this; match `^\s*function\s+(\S+)` in the gate (Code Example 4). bash (`scripts/server/*.sh`) is supported by ast-grep.
- Exemptions the Python rule needs: `main`, dunders, `@property` (the probe flagged one), and framework names (`do_GET`, `log_message`, `handleInputRows`, `onQueryStarted/Progress/Idle/Terminated`).
- Size of the rename, counted with `rg` against the router's verb list only: about 47 of 94 fish functions in `scripts/`; 153 of 270 non-test Python defs in the two Python services' `src`, `shared/libs` and `scripts` (includes 14 `main` and some noun properties).
- Verbs beyond D-10's five that recur: `log`, `add`, `start`, `stop`, `register`, `render`, `print`, `turn`, `open`, `close`, `require`, `seed`, `count`, `clean`, `decode`. The planner decides rename or add per verb; D-10 says added ones are listed for the user.
- The same todo includes the Java `LOG` to `log` rename with a Checkstyle MatchXpath rule.
- Every new rule needs a planted bad file that fails.

**One test file per source (todo 2026-12-17).** X-08 in ENGINEERING_PREFERENCES.md. Compare case counts before and after; `@Nested` stays allowed. Do it after the processor split for the Python files the split moves.

### Pattern 2: The measured day, from prod, read-only

Which parameter comes from where:

| Parameter | Current | Source |
|-----------|---------|--------|
| Lateness limit / grace period | `max_event_behind_seconds = 180` | history: `ingest_time - event_time` |
| Duplicates (SPIKE-03) | - | history: repeated `(operator_id, vehicle_number, event_time)` |
| Vehicle age limit | `age_limit_seconds = 30` | history: gaps between a Vehicle's ingest times; todo `2026-12-25-tune` records 11.89 s as the longest gap seen |
| Delay bound | `MAX_ABS_DELAY_SECONDS = 7200` | **only partly**: above 7,200 s the ingest stores delay as unknown, so history can show the distribution below the bound and the share of nulls, not the values beyond it. Record the upper side as not verified |
| Staleness threshold | `threshold_seconds = 10` | Prometheus `staleness_seconds` |
| p95 under 5 s | - | `ingest_to_console_seconds` (ends at console-server, not the browser) |
| Consumer lag under 10 s | - | no seconds metric; `query_offsets_behind_latest` is offsets. Convert with the ingest rate and label it an estimate |

[VERIFIED: project.toml:48,94,99; services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py:25 `MAX_ABS_DELAY_SECONDS = 7200`; application/normalize.py:85 `if raw_delay_seconds is None or abs(raw_delay_seconds) > MAX_ABS_DELAY_SECONDS:`] (`project.toml` is modified by plan 06.2 at the moment; line numbers may move.)

History store safety [VERIFIED: docs/engineering-practices/PROD.md:42]: "Prod's store has a 768 MiB limit and was OOM killed twice (2026-12-19, 2026-12-20), so read a bounded time and few columns, and leave DuckDB's two threads as they are: on 2026-12-22, at two threads, copying the needed columns of one whole day, 82,974,025 positions, took 11 minutes and the store held at most 665,550,848 bytes of anonymous memory". That is about 100 MiB under the limit, so:
- Copy once, then analyse locally. Copy in `appended_time` slices (an hour each) with only the columns needed, into the gitignored `build/`, and `trash-put` it afterwards.
- Run nothing else against prod's store at the same time (the reader, upkeep at 02:30 UTC).
- `prod:store` gives admin keys, but DuckDB attaches the `s3://` path read-only (`scripts/cluster/inspect/history.sql:3-4`).

Prometheus: the kept series are few, so day-long instant queries over `staleness_seconds` and the histogram should fit its 512Mi limit [ASSUMED, not run]. Run them one at a time. Retention is 7d and 1700MB.

### Pattern 3: The capacity benchmark (SPIKE-04)

**What exists.** `scripts/feed/publish_scenario.py` publishes a scenario one message at a time at QoS 1, waiting for each acknowledgement, with event times fixed before the start. `contracts/scenario.schema.json` has no rate or multiplier. It cannot produce this load. The deleted `scripts/feed/load_recorded_hfp.py` (`git show 8871e4a4~1:scripts/feed/load_recorded_hfp.py`, 454 lines) wrote raw JSON to Kafka, bypassing MQTT and the ingest; reuse its pacing and dry-run ideas only.

**What 1x means.** Define it before building. Recorded figures: 960/s average over a whole day (82,974,025 / 86,400, computed from PROD.md:42; positions rows include Duplicates and Late), about 1,414/s on a weekday reading (todo 2026-12-21), 1,569.6/s in the recorded hour (C-019), 810/s in the old planning figure. Recommendation: 1x = the measured day's average from SPIKE-03, as the requirement says "average rate".

**Load script (new, in `scripts/feed/`).**
- Input: `data/hfp-vp-0800.jsonl` lines `{"topic","event","payload"}`; cut a few minutes.
- Rewrite `payload.tst` and `tsi` to the send time, or the processor drops everything as `too_old` (over 180 s).
- Multiply by cloning vehicles (new `vehicle_number`, 5 digits, in the topic and `veh`), not by compressing time. Compressed time makes a 13 m/s bus move at 65 m/s, over `max_speed_ms = 60`, and it is dropped as `impossible_jump`.
- Publish QoS 0 without waiting per message; report the achieved rate and refuse to call a cell valid below the target.
- Refuse any broker but nonprod's test broker.
- Run it on the server or inside the cluster, not through the laptop's port-forward (about 470 B per line, so several MB/s at 5x) [ASSUMED]. It then competes for CPU with what is measured: D-02 requires saying so.
- Unit-test only its pure logic (rewrite, clone, pacing).

**Where it will saturate (inference from recorded figures, not measured).**

| Component | Limit | Expected |
|-----------|-------|----------|
| Ingest | 1 CPU; about 0.33-0.36 ms CPU per report (PERFORMANCE.md:605-607) | ceiling near 2,800-3,000/s, so 5x fails here |
| Test broker | 250m CPU, 64Mi (deploy/base/mosquitto) | may fail first; then the figure is the stand-in's, not the platform's |
| Processor | `max_offsets=10_000` per batch; batches 1.6 s after the fix (todo 2026-12-21) | roughly 6,000/s |

So a likely result is "sustains 1x, not 5x", which is a valid result. Plan a per-component reading that names the bottleneck. Consider a short sizing probe of the broker alone before the cells.

**Loss hides as low lag.** QoS 0 drops messages instead of delaying them. Per cell, compare messages sent, records added to `hfp.vehicle-position.v1`, rejected, dropped by reason, and lag.

**Stop rule.** One run per multiplier, fixed length (suggest 10 minutes). "Sustained" = the backlog at the end is not larger than at the midpoint [ASSUMED definition; confirm]. Check the topic retention against the node's disk before 10x: nonprod's Kafka data is on an `emptyDir` (not verified: retention settings).

**Memory per process.** `max_over_time(container_memory_working_set_bytes{namespace="hsl-platform",container!=""}[10m])`; idle node: `container_memory_working_set_bytes{id="/"}`. The cAdvisor job keeps only `hsl-platform` and the root cgroup, so Traefik and `kube-system` have no series: read them on the server or record them as not measured.

**ADR triggers.**
- ADR-tech-0012 now reads per node: idle memory above the node's cap (nonprod 8 GiB; recorded idle 4.385-4.518 GiB on 2026-12-09).
- ADR-tech-0009: "browser connections exceed a few thousand or slow clients stall sends". The stream caps connections at `maxEmitters` 500, with `queueCapacity` 256 (drop oldest), `sendPoolSize` 8, `sendTimeout` 10s [VERIFIED: services/console-server/src/main/java/dev/transitfeed/console/config/records/StreamSettingsRecord.java]. Test slow clients: a set of SSE connections that never read, plus one that does, and compare the reader's delivery delay. Eight stalled sends may occupy the whole send pool for up to 10 s [ASSUMED hypothesis].

### Pattern 4: Grafana

**Files** (place by `deploy/router.md`): a base with Deployment, Service (ClusterIP), ServiceAccount, `configMapGenerator` for datasource, dashboard provider and three dashboard JSON files; added to nonprod's platform overlay, and to prod's only after D-07. Follow node-exporter's manifest: digest pin, no token, `enableServiceLinks: false`, probes, hardened-workload component. Image user is 472; give writable `emptyDir` for `/var/lib/grafana`, `/var/log/grafana` and `/tmp` under a read-only root [ASSUMED: not run].

**Memory.** Official minimum recommended is 512 MB [CITED: grafana.com/docs/grafana/latest/setup-grafana/installation/]. Start with request 256Mi, limit 512Mi, then measure the working set with the three dashboards open and refreshing [ASSUMED sizing].

**Settings** (environment): `GF_AUTH_ANONYMOUS_ENABLED=true`, `GF_AUTH_ANONYMOUS_ORG_ROLE=Viewer`, `GF_AUTH_DISABLE_LOGIN_FORM=true`, `GF_SECURITY_DISABLE_INITIAL_ADMIN_CREATION=true` (the default account is admin/admin) [CITED: github.com/grafana/grafana conf/defaults.ini for the settings; the `GF_<SECTION>_<KEY>` spelling is Grafana's override convention]; `GF_UNIFIED_ALERTING_ENABLED=false`; no phoning home: `GF_ANALYTICS_REPORTING_ENABLED=false`, `GF_ANALYTICS_CHECK_FOR_UPDATES=false`, `GF_ANALYTICS_CHECK_FOR_PLUGIN_UPDATES=false`, `GF_PLUGINS_PREINSTALL_DISABLED=true`, `GF_NEWS_NEWS_FEED_ENABLED=false` [ASSUMED names; check the pod's startup log for errors and outbound attempts].

**Access.** Nonprod: add a port-forward to `cluster.fish open`, like Flipt's page, with a port in `project.toml` `[nonprod]` (Flipt uses `flag_service_port = 18080`). Prod: `prod.fish` has only `bootstrap|status|metric|store`, so it needs a new subcommand that forwards Grafana and holds the tunnel.

**Panels with metrics that exist** [VERIFIED: deploy/base/prometheus/prometheus.yml:24, 35, 46, 58, 79-85; StageAgeSeries.java:15-26 buckets 0.1, 0.25, 0.5, 1, 2, 3, 5, 10, 30, 60 s]:

```
line 24: regex: stage_age_.*|ingest_to_console_.*|staleness_seconds
line 35: regex: position_reports_dropped_total|query_offsets_behind_latest
line 46: regex: rejected_total|ignored_total|ignored_mode_total
line 58: regex: node_timex_sync_status|node_timex_offset_seconds|node_timex_maxerror_seconds|node_vmstat_oom_kill
line 79: regex: container_cpu_usage_seconds_total|container_cpu_cfs_periods_total|container_cpu_cfs_throttled_periods_total|container_cpu_cfs_throttled_seconds_total|container_spec_cpu_quota|container_spec_cpu_period|container_memory_working_set_bytes|container_memory_rss
line 84: regex: hsl-platform;.*|;/
```

| Dashboard | Panel | Query | Note |
|-----------|-------|-------|------|
| Pipeline | Stage age p95 | `histogram_quantile(0.95, sum by (le, stage) (rate(stage_age_seconds_bucket[5m])))` | |
| Pipeline | Staleness | `staleness_seconds` | NaN until the first live record |
| Pipeline | Backlog | `query_offsets_behind_latest` by `query` | offsets, not seconds |
| Pipeline | Rate | `sum(rate(stage_age_seconds_count{stage="ingest_receipt"}[1m]))` | reports reaching the console after cleaning; title it so, not "ingest rate" |
| Pipeline | Drops, rejected, ignored | `sum by (reason) (rate(position_reports_dropped_total[5m]))`, same for the ingest counters | |
| Memory | Working set, RSS | `container_memory_working_set_bytes{namespace="hsl-platform",container!=""}` | |
| Memory | OOM kills | `increase(node_vmstat_oom_kill[1h])` | whole server, includes the other cluster; counts processes |
| Memory | Restarts | `count by (pod, container) (count_over_time(container_memory_working_set_bytes{namespace="hsl-platform",container!=""}[$__range])) - 1` | [ASSUMED: counts distinct cgroup ids; not run] |
| History | Reader memory and CPU | cAdvisor series of the reader container | |
| History | Upkeep runs | `container_memory_working_set_bytes{container="history-upkeep"}` | shows that a pod ran, not that it succeeded |
| History | Reader latency, refusals | **no series** | `history_reader.py` serves an empty `CollectorRegistry()`; console-server's HTTP metrics are dropped; Traefik is not scraped |

Proof for criterion 6: one scripted pass that runs each panel's query and records which return data.

### Pattern 5: The server memory check (D-07)

[VERIFIED: .planning/phases/05.3*/05.3-MEASUREMENTS.md:405,409,415] rule: nodes plus outside use at most 90% of 15,998 MiB = 14,398 MiB. Readings: 14,868 MiB (92.9%, over by 470 MiB) on 2026-12-20, accepted by the user; 12,075 MiB (75%) on the school-holiday Monday 2026-12-21. Caps: prod 8448 MiB, nonprod 8192 MiB. The history reader (896 MiB) was added afterwards, and plan 06.2 takes the console page off the server (read `06.2-MEASUREMENTS.md` when it exists).

Define the check in the plan: highest `container_memory_working_set_bytes{id="/"}` of each node over a stated window, plus outside-node use read on the server, against 14,398 MiB; taken once without Grafana and once with it (nonprod). If it fails without Grafana, prod is left without (D-07's "still passes").

### Pattern 6: LikeC4 (criteria 4, 5)

- Current diagrams: `docs/diagrams/system/{infrastructure.deployment.md, infrastructure.release.md, position-flow.dfd.md, ingest-and-cleaning-rules.md}`, all Mermaid. The first three map to LikeC4 (deployment model; model and views). `ingest-and-cleaning-rules.md` is two decision flowcharts with tables, not architecture: LikeC4 does not express decision branches well [ASSUMED]. Ask whether it stays as Mermaid; criterion 4 says "docs/diagrams/system moved onto it".
- References to repoint: `README.md`, the files' cross-links, ADRs and `docs/`. Search each old name until only pointers remain.
- Placement: `docs/diagrams/` is the router's folder for "what the system is, in pictures".
- Project config `likec4.config.json` with a required unique `name` [CITED: likec4.dev/schemas/config.json].
- Identifiers: `^[a-zA-Z_][a-zA-Z0-9_-]*$`; dots are reserved for nesting [CITED: github.com/likec4/likec4 skills/likec4-dsl/references/identifier-validity.md].
- Gate: `likec4 validate --max-warnings 0` and `likec4 format --check` [CITED: likec4.dev/tooling/cli/]. There is no `check` command, and no naming linter was found in the CLI. For the naming convention, check the output of `likec4 export json --skip-layout` (kinds, ids, relationship kinds, tags, view ids) and file names with a short `yq` or `jq` step, and record the convention in the Router through `rushmore`.
- Layout runs on bundled Graphviz WASM by default, so CI needs no `dot` [CITED: likec4.dev/tooling/cli/]. `export png` needs Playwright browsers; `build` is not documented as needing them (not verified).
- Test stand-ins (test broker, scenario script, Flipt on nonprod) keep a test-only tag and style.

**Pages.** Source "GitHub Actions" must be enabled in repository settings (outward action for the user). `build --base` must be the Pages base path or the page is blank; a deep link needs `404.html` copied from `index.html` or `--use-hash-history` (simplest) [CITED: likec4 guides/publish.mdx]. A separate `pages.yml` is safer than a job in `gate.yml`: the release signature's subject names `gate.yml` [VERIFIED: .github/workflows/gate.yml header: "the signature's subject names the file, so prod would refuse them"], so a token from another file cannot sign a release prod admits. It still contradicts Constitution line 278: "Only the job `publish` of `gate.yml` has `id-token: write`". Amend that line.

### Pattern 7: Acceptance from a clean cluster (D-11)

- `mise run nonprod:deploy` already creates the cluster when missing (`ensure_k3d_cluster`, `scripts/cluster/lifecycle/k3d_cluster.fish`). No command deletes it. The one command is a new task that runs `k3d cluster delete hsl` on the server and then the deploy; it must take the cluster lock and name `hsl` literally so it can never reach `hsl-prod`. It is destructive: needs the user's authorization at execution.
- **Certificate:** Traefik keeps `/data/acme.json` on the claim `traefik-acme`. A delete loses it, and the new cluster asks Let's Encrypt again. Limit: 5 certificates per exact set of identifiers per 7 days [CITED: letsencrypt.org/docs/rate-limits/]. Recreate at most a few times; consider copying `acme.json` out and back only if the user agrees that still counts as "from nothing".
- Also lost: Prometheus data, history, Kafka, flag state, the k3d registry and its images (not verified that delete removes the registry), history credentials (recreated by the deploy). So run all nonprod measurements first.
- "Live vehicles" on a new nonprod needs a feed: it starts in test mode. Decide: a published scenario, or `nonprod:live-feed on <minutes>`. History needs a few minutes of data before the cursor has a past (`[history]` warm-up and lookahead 60 s, archive batch 1 minute).
- The live stale banner and the 30 s Vehicle removal are already covered by `tests/browser/specs/scenario-map/feed-quiet.spec.ts`; the past view by `history-cursor.spec.ts`. A changed TUNE-01 value changes what these specs expect (literal values, X-02).
- The Vercel page of plan 06.2 points at nonprod; confirm it works against the recreated cluster.

### Anti-patterns to avoid
- Trusting a green interaction test without a planted a11y violation.
- Time compression to make 5x load.
- Reading a whole day from prod's store in one query with many columns.
- Adding metrics to the services "while there": D-06 says kept metrics only, unless the user changes it.

## Don't Hand-Roll

| Problem | Don't build | Use instead |
|---------|-------------|-------------|
| Day percentiles | A Python loader over the lake | DuckDB SQL through `prod:store` |
| Story reuse in tests | Copies of story setup in test files | `Story.run()` / `Story.extend()` |
| Diagram validation | A custom parser | `likec4 validate`, `format --check`, `export json` |
| Dashboards | Clicking them in the UI | JSON files with `allowUiUpdates: false` |
| Python naming check | An `ast` script | ast-grep rules (already in the gate) |
| fish parser | A tree-sitter build | One regex over function lines |
| Restart count | A new exporter | cAdvisor series (approximate) |

## Runtime State Inventory

| Category | Items found | Action |
|----------|-------------|--------|
| Stored data | Kafka topics, history tables: names do not change. Spark checkpoints on the processor's claim: query names (also the `query` metric label) must stay; whether a module move affects stored operator state is **not verified** [ASSUMED: it does not] | Keep query names; restart over an existing checkpoint on nonprod as part of criterion 7 (`test_history_restart_integration.py` exists) |
| Live service config | GitHub Pages setting (off). Prometheus rules and scrape config are files. No external dashboards exist | Enable Pages (user) |
| OS-registered state | None found in the parts read: k3d clusters and front proxy are created by scripts; the upkeep is a CronJob in manifests. Server crontab/systemd not inspected (no server access in this research) | None |
| Secrets and env vars | No new secret for Pages or anonymous Grafana. Env names read by each processor entry point may move with per-pod `settings.py`; check manifests against the new settings | Code edit in `deploy/` |
| Build artifacts | `__pycache__` of moved modules; images rebuilt; visual baselines of renamed or removed stories stay behind; `entity-router.md` and Constitution describe old names | Delete old baselines; `rushmore update` |

## Common Pitfalls

1. **Silent a11y pass** outside addon-vitest (Pattern 1). Warning sign: a planted violation stays green.
2. **Viewport not applied** in portable runs: the guard throws, or without the guard a size goes untested.
3. **Flat ESLint config replaces rule options**: a `no-restricted-syntax` block for stories must repeat `NIL_COMPARISON`, the `as const` and the hex colour selectors [VERIFIED: services/console-client/eslint.config.mjs:133-164, "Flat config replaces a rule's options, so another one for these files joins this list."].
4. **Prod store OOM** during the day read (Pattern 2).
5. **7-day retention**: history `days = 7`, Prometheus 7d. Weekdays after about 2026-12-23 may be holiday days [ASSUMED calendar]. State the date and day type with every value.
6. **Benchmark measures the stand-in** (broker or generator CPU), not the platform.
7. **Load data fills nonprod's disk and history**; turn `live-feed` off (the run refuses otherwise).
8. **Cluster recreation burns certificate quota** (Pattern 7).
9. **Start command and image out of step** in the processor split.
10. **Public diagram site**: the Mermaid files name the server alias, loopback ports and tools. The repository is already public, so the site discloses nothing new, but check the LikeC4 text for addresses before publishing.
11. **Concurrent plan 06.2** changes `project.toml`, client build config, browser drivers and the nonprod overlay. Plan against the tree after it lands.

## Code Examples

### 1. Day queries on a local copy (not run)

Columns [VERIFIED: services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/create_history_tables.sql:6-32, 38-64]: `operator_id`, `vehicle_number`, `event_time`, `ingest_time`, `delay_seconds`, `feed_source`, `appended_time`; tables `lake.history.positions`, `lake.history.stop_events`, `PARTITIONED BY (days(appended_time))`.

```sql
-- once per hour slice, against prod's store
COPY (SELECT operator_id, vehicle_number, event_time, ingest_time, delay_seconds
      FROM lake.history.positions
      WHERE appended_time >= TIMESTAMP '2026-12-22 00:00' AND appended_time < TIMESTAMP '2026-12-22 01:00')
TO 'build/day/h00.parquet';

-- locally
SELECT quantile_cont(epoch(ingest_time) - epoch(event_time), [0.5, 0.95, 0.99, 0.999]),
       avg((epoch(ingest_time) - epoch(event_time) > 180)::INT) AS late_share
FROM 'build/day/*.parquet';

SELECT count(*) - count(DISTINCT (operator_id, vehicle_number, event_time)) AS duplicates
FROM 'build/day/*.parquet';

SELECT quantile_cont(gap, [0.99, 0.999, 0.9999]), max(gap) FROM (
  SELECT epoch(ingest_time) - lag(epoch(ingest_time))
         OVER (PARTITION BY operator_id, vehicle_number ORDER BY ingest_time) AS gap
  FROM 'build/day/*.parquet') WHERE gap IS NOT NULL;
```

A Vehicle's gap includes the pause between its runs; cut or report gaps above a stated bound.

### 2. Prometheus, one day (not run; `prod:metric` takes a time)

```
quantile_over_time(0.999, staleness_seconds[24h])
max_over_time(staleness_seconds[24h])
histogram_quantile(0.95, sum by (le) (increase(ingest_to_console_seconds_bucket[24h])))
```

### 3. Python verb-first rule (shape probed with a shorter verb list)

```yaml
id: python-verb-first
language: python
severity: error
message: A function name starts with a verb of docs/rushmore/entity-router.md.
rule:
  kind: function_definition
  has:
    field: name
    regex: "."
    not:
      regex: "^(_*(get|fetch|load|is|has)(_|$)|__\\w+__$|do_[A-Z]+$)"  # fill in the full verb list
```

Enum suffix (probed; flags `class Colour(StrEnum)`, not `ModeEnum(enum.Enum)`): `kind: class_definition`, `all:` a `superclasses` field containing a match of `(^|\.)(Str|Int)?Enum$`, and a `name` field `not` matching `Enum$`.

### 4. fish check (not run)

```fish
for name in (string match -rg '^\s*function\s+(\S+)' <$file)
    string match -qr "^_*($verbs)(_|\$)" -- $name; or echo "$file: $name"
end
```

### 5. Refusing `play` (not run)

```js
{
    files: ["src/**/*.stories.tsx"],
    rules: {
        "no-restricted-syntax": [
            "error",
            // repeat NIL_COMPARISON, the `as const` selector and the hex colour selector here
            {
                selector: "Property[key.name='play']",
                message: "A story is an example: put the interaction in <unit>.browser.test.tsx.",
            },
            {
                selector: "AssignmentExpression > MemberExpression.left[property.name='play']",
                message: "A story is an example: put the interaction in <unit>.browser.test.tsx.",
            },
        ],
    },
}
```

### 6. Grafana provisioning [CITED: Context7 /grafana/grafana]

```yaml
apiVersion: 1
datasources:
  - name: prometheus
    type: prometheus
    uid: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: false
---
apiVersion: 1
providers:
  - name: repository
    type: file
    disableDeletion: true
    allowUiUpdates: false
    options:
      path: /var/lib/dashboards
```

(Two files: `provisioning/datasources/` and `provisioning/dashboards/`.)

### 7. Pages workflow core (from LikeC4's guide, pinned as this repository pins)

```yaml
permissions:
  contents: read
  pages: write
  id-token: write
concurrency: { group: pages, cancel-in-progress: false }
# steps: checkout, pnpm + node 24 as gate.yml does, install from the lockfile,
#        configure-pages, likec4 build --use-hash-history --base "${BASE}/" -o dist,
#        upload-pages-artifact, deploy-pages (environment: github-pages)
```

`BASE` is `steps.<configure-pages id>.outputs.base_path`, passed through `env`.

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| `composeStories` for CSF 3 | `Story.run()` / `.Component` / `.extend()` on CSF factories | No portable-stories setup file for reuse |
| `grafana/grafana-oss` image | `grafana/grafana` (the `-oss` repository stops at 12.4.0) [CITED: grafana.com Docker install page] | Use `grafana/grafana` |

## Assumptions Log

| # | Claim | Risk if wrong |
|---|-------|---------------|
| A1 | `Story.extend({play})` works and keeps the a11y scan after interactions | Tests move another way; spike first |
| A2 | `test.env.VITEST_STORYBOOK` reaches the pre-bundled addon code | a11y silently off; the planted violation detects it |
| A3 | Grafana fits 512Mi and runs read-only as uid 472 with those mounts | Crash loop or D-07 fails |
| A4 | `GF_*` names listed as assumed | Grafana calls out or asks for login |
| A5 | Restart query counts restarts | Wrong panel; compare with `kubectl get pods` once |
| A6 | Day-long queries fit Prometheus's memory | Prometheus OOM on prod; try nonprod first |
| A7 | Saturation points in Pattern 3 | Cell plan changes |
| A8 | Load needs to run near the broker | Extra work for in-cluster run |
| A9 | Module moves do not break Spark checkpoints | Processor fails to start on prod after release |
| A10 | "Sustained" = backlog not growing | Different verdict per cell |
| A11 | Finnish school holidays make late-December weekdays atypical | Wrong day chosen |

## Open Questions (RESOLVED)

Each was answered on 2026-12-27, after this research, in `07-CONTEXT.md` (D) or `07-DECISIONS.md` (MA). The copy of the decisions at the top of this file is older: D-08 and D-11 have changed since.

1. **D-06 panels with no series** (reader latency, refusals; upkeep outcome; exact restarts; raw ingest rate). Recommendation: ask; either (a) label these panels "not recorded" and keep D-06's "only metrics Prometheus already keeps", or (b) add reader request and refusal metrics plus one scrape job (small, changes D-06).
   **RESOLVED by D-15:** no panel and no new metric; a todo names what is not recorded.
2. **D-07's check** already failed once. Which readings decide it? Recommendation: Pattern 5's definition.
   **RESOLVED by D-07 and MA-24:** both nodes' highest readings with Grafana's added, and prod's node against its own cap.
3. **Pages permissions** contradict Constitution line 278, and Pages must be enabled by the user.
   **RESOLVED by D-08:** a third Vercel project publishes the site; Pages is not enabled.
4. **What is 1x** (960, 1,414 or 1,570 per second)?
   **RESOLVED by D-12:** the measured day's average, 953 per second; the weekday peak is stated beside it.
5. **Which day**, and may the read-only copy be taken before the refactors (D-01 orders measurements after them, but retention does not wait)?
   **RESOLVED by D-03 and D-12:** 2026-12-22, copied from prod on 2026-12-27 (`07-MEASURED-DAY.md`).
6. **OpenAPI and RFC 9457 todo** (`2026-12-25-adopt-openapi...`) has `resolves_phase: 7` but appears in no Phase 7 criterion, requirement or CONTEXT order. It changes `history_api.py`, which criterion 7 moves. Recommendation: ask whether it is in; do not plan it silently, and do not drop it silently.
   **RESOLVED by D-16:** not in this phase; taken after it.
7. **`ingest-and-cleaning-rules.md`**: move into LikeC4 or keep as Mermaid?
   **RESOLVED by D-13:** it moves too.
8. **Live vehicles for ACC-02**: test scenario or HSL's feed?
   **RESOLVED by D-11 and MA-34:** HSL's feed for 15 minutes for the look; the automated checks use the test broker.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | likec4 | yes | v24.22.2 | - |
| Docker | image inspect | yes | not read | - |
| `gh` | Pages state | yes | not read | - |
| fish | checks | yes | 4.2.1 (global inventory) | - |
| Recorded hour | load script | yes | `data/hfp-vp-0800.jsonl`, 2,661,341,149 bytes, untracked, only copy seen | record a new one with `live-feed` |
| GitHub Pages | criterion 5 | **not enabled** | - | user enables |
| Nonprod/prod clusters | measurements | not probed (forbidden for this research) | - | - |

## Validation Architecture

### Test framework
| Property | Value |
|----------|-------|
| Frameworks | pytest (uv), JUnit (Gradle), Vitest 5.1.1 (jsdom and Chromium), Playwright 1.65.1, promtool |
| Quick run | the edited file or class only |
| Before commit | the touched service's suite and `mise run gate:fast` |
| Full | `mise run gate:full`, `mise run gate:images`, `mise run gate:browser` (or a non-main branch on GitHub) |

### Requirement and criterion map
| ID | Behavior | Type | Evidence | Exists? |
|----|----------|------|----------|---------|
| SPIKE-03 | lateness, grace period, duplicates | measurement | recorded queries and figures | queries to write |
| SPIKE-04 | lag and memory at 1x/5x/10x, triggers | measurement; unit tests for the script's pure logic | recorded per cell | script and `scripts/feed/tests` file missing |
| TUNE-01 | each parameter confirmed or changed | measurement; existing tests on a changed value | value and provenance | - |
| ACC-02 | clean cluster, one command | manual run plus `mise run browser:scenario-map` | log and screenshots | recreate command missing |
| Crit 4/5 | model valid, names, site public | gate step; one unauthenticated `curl` | | missing |
| Crit 6 | dashboards provisioned, panels have data | one scripted pass over the port-forward | | missing |
| Crit 7 | split, same behaviour | existing suites, import-linter, case counts | | yes |
| Crit 8 | naming check | gate with bad file | | rules missing |
| Crit 9 | slices, same behaviour | steiger, stories, specs, baselines | | yes |
| Crit 10 | no `play`; checks kept | lint bad file; case counts; planted a11y violation | | browser projects missing |

### Sampling
Per task: the edited file. Per plan: CLAUDE.md "Which tests to run when". Phase gate: everything once.

### Wave 0 gaps
- [ ] One-component spike of a browser interaction test with a red a11y case and both viewports
- [ ] `scripts/feed/tests/` file for the load script's pure logic
- No framework install needed

## Security Domain

| ASVS category | Applies | Control |
|---------------|---------|---------|
| V2 Authentication | yes (Grafana) | none added, by D-05: anonymous Viewer, ClusterIP only, tunnel; no default admin account |
| V3 Session | no | - |
| V4 Access control | yes | Viewer role; gate's `check_exposed_services`; consider a NetworkPolicy so only the port-forward reaches Grafana |
| V5 Input validation | minor | load script validates its input lines (pydantic is used by the existing publisher) |
| V6 Cryptography | no new | - |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| New dependency tree or image is hostile | Tampering | approval checkpoint, pin, scan |
| Workflow token misuse | Elevation | separate file, least permissions, SHA-pinned actions, `environment: github-pages` limited to `main` |
| Load sent to HSL's or prod's broker | Denial of service | refuse any other address |
| Writing to prod history with admin keys | Tampering | DuckDB read-only attach; only `SELECT` and `COPY ... TO` local |
| Public site leaks detail or secrets | Information disclosure | review text; gitleaks already scans the history |
| Anonymous Grafana proxies Prometheus to any pod | Information disclosure | same data as Prometheus's own port; NetworkPolicy if wanted |

## Sources

### Primary (HIGH)
- Repository files read this session (cited inline); installed Storybook and addon code under `services/console-client/node_modules`
- Probes this session: `ast-grep` on fish and Python samples; `npm view likec4`; `package-legitimacy check`; `docker buildx imagetools inspect`; `gh api` (releases, Pages state, action commits)

### Secondary (MEDIUM)
- Context7 `/likec4/likec4`, `/grafana/grafana`, `/vitest-dev/vitest`
- https://likec4.dev/tooling/cli/ , LikeC4 `guides/publish.mdx` and `validate-your-model.mdx`
- https://grafana.com/docs/grafana/latest/setup-grafana/installation/ and `/docker/`
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://letsencrypt.org/docs/rate-limits/

The research-plan and research-store seams were not used. No test, build, deploy or cluster command was run.

## Metadata

**Confidence:** standard stack HIGH (versions read at source); architecture MEDIUM (load script, interaction tests and Grafana not run); pitfalls HIGH for those read in code or docs, MEDIUM for saturation estimates.
**Valid until:** 2027-01-03 for retention-bound measurement advice; about 30 days for the rest.
