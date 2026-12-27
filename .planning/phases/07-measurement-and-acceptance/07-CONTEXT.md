# Phase 7: Measurement and acceptance - Context

**Gathered:** 2026-12-27, by an unattended run (user, 2026-12-27: push, Vercel actions and deployments are allowed;
decisions are the run's and are listed to be changed afterwards)
**Status:** Ready for research and planning. It runs after Phase 06.2.

The criteria are in ROADMAP.md under Phase 7. Criteria 7 to 10 each have a todo in `.planning/todos/pending/`, and
those todos hold the user's decisions about them.

<decisions>
## Implementation Decisions

Every decision here was taken without the user. Change any of them before or after planning.

### Order
- **D-01:** The refactors come first (criteria 7, 9, 10, 8, and the test-file merge of todo `2026-12-17`), then the
  measurements (2, 3, 6), then the diagrams (4, 5), and the acceptance check (1) last, on the finished tree.
  Criterion 8 follows criterion 7, which moves the same files (ROADMAP).

### Measuring
- **D-02:** The capacity benchmark runs on nonprod, never on prod. Prod is live and shares the server, so the reading
  states what else the server was doing.
- **D-03:** The measured day of SPIKE-03 and TUNE-01 is taken from what prod has already recorded, read-only, in
  queries small enough for its history store's memory (todo `2026-12-20`, SeaweedFS OOM kills). No new day of
  recording is waited for.
- **D-04:** Each measurement is run once. A result it cannot settle is recorded as not verified (CLAUDE.md).

- **D-12:** The measured day is a pre-holiday weekday (2026-12-22 or 23), copied from prod on 2026-12-27 before the 7-day
  retention removes it. 1x is that day's whole-day average rate; the weekday peak is stated beside it.

### Grafana
- **D-05:** Grafana runs on nonprod and prod, reached only through the SSH tunnel: no public address and no new login to
  manage. Data source and dashboards are files in the repository. It delivers no alerts in this phase, since there is
  no receiver to send them to; that stays the deferred alerting item.
- **D-06:** The baseline is three dashboards: the pipeline (stage age, staleness, processor backlog, ingest rate), the
  memory and restarts of each process (OOM kills included), and the history (reader latency and refusals, upkeep runs).
  Only metrics Prometheus already keeps.
- **D-07:** Grafana is measured on nonprod before it goes to prod. It goes to prod only if the server's memory check
  still passes with it; otherwise prod is left without and the figure is recorded.

### Diagrams
- **D-08:** The LikeC4 site is published by a third Git-linked Vercel project that follows `main`. It is current with
  every push and needs no credential and no new workflow permission; GitHub Pages is not enabled and its deploy would
  give a second job of `gate.yml` a token permission the Constitution reserves for `publish`.
- **D-13:** `ingest-and-cleaning-rules.md` moves too (criterion 4 removes the old ones), as views whose steps carry the
  rules in their descriptions. A rule LikeC4 cannot hold is kept as text beside the model, not dropped.
- **D-14:** A new package or image is taken at its newest version that passes the project's age and scan checks, not
  the newest released.

### Refactors
- **D-09:** The folder layout and the slice table are the ones the two todos give; the user approved the first and
  chose the second.
- **D-10:** Verbs the naming list lacks and the scripts use well (`wait`, `run`, `install`, `hold`, `read`) are added to
  the list where they are missing, and listed for the user.

### Acceptance
- **D-11** (changed by the orchestrator on 2026-12-27, after the plan check): "From a clean host" is read as: one
  command creates a second cluster from nothing on the server, and the acceptance checks run against it. Nonprod's own
  cluster `hsl` is stopped for that time and kept; only the second cluster is deleted, and `hsl` is started again
  whatever the outcome. The server itself is not reinstalled, and prod is not touched. "Live vehicles" is HSL's feed
  switched on for 15 minutes with its off-timer (`nonprod:live-feed on 15`) and checked off afterwards; the automated
  checks use the test broker. Before, it said that `hsl` itself would be deleted and created again.

### Scope
- **D-15:** A dashboard panel is built only from a metric Prometheus already keeps (criterion 6). Reader latency and
  refusals, upkeep success and the raw ingest rate are not recorded and get no panel; a todo names them.
- **D-16:** The OpenAPI and RFC 9457 todo is in no criterion, so it is not part of this phase; it is taken after it.

</decisions>
