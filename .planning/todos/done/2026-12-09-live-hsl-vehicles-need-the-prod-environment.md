---
created: 2026-12-09T15:00:00.000Z
title: Live HSL vehicles need the prod environment before the live-data work can run
area: cluster
severity: major
files:
  - .planning/REQUIREMENTS.md
  - .planning/ROADMAP.md
  - docs/engineering-practices/PERFORMANCE.md
  - scripts/feed/measure_ingest_threads.py
---

## Problem

Nonprod on netcup-hsl is permanently in test mode: its ingest reads the test broker and never HSL's, and the local
cluster that read the live feed is deleted (phase 04.1 plan 09). Work that needs live HSL vehicles has no environment
today.

The user's answer to the question put at plan 01's checkpoint, on 2026-12-08, as `04.1-01-SUMMARY.md` records it: the user
replied "approved", which the orchestrator read as option 1 of that question and told the user (no correction had reached
the executor when the summary was written): a later prod environment carries the live feed. Prod comes later, "when the
app is to be public" (`04.1-CONTEXT.md`, line 19; GitOps stays deferred as C-041).

The work this holds back, with where it is written:

- SPIKE-03, Phase 7 (moved from Phase 5, user 2026-12-12): `.planning/REQUIREMENTS.md:257` ("records one full day of
  Event time against Ingest time"). Phase 5's live-feed flag gives nonprod the live data, and no watermark is read
  from the result (HIST-03 is descoped).
- TUNE-01, Phase 7: `.planning/REQUIREMENTS.md:261` ("re-checked against one measured day").
- ACC-02, Phase 7: `.planning/REQUIREMENTS.md:269` ("the map shows live vehicles and a stale-data banner").
- The readings of `docs/engineering-practices/PERFORMANCE.md` that name a live feed: the conditions at its top (lines 9 to 12),
  "The ingest's cost per report" (line 481) and "Reading the processor against the target" (line 489), and the frame-time
  measurement under "How to measure", which needs vehicles that move.
- `scripts/feed/measure_ingest_threads.py`: it measures a lag stall of the ingest and finds the ingest's process in the
  host's `/proc` (`ingest_pid`), so it runs on the host the cluster runs on, and against a live feed.

## Solution

TBD. What must exist before SPIKE-03 runs: the prod environment, which today is deferred to "when the app is to be public".
Nothing here proposes another environment. If Phase 5 is planned before prod exists, its discussion has to say where SPIKE-03's
day of live data is taken, since the answer on record is that the live feed waits for prod.

## Resolution (plan 05-16, 2026-12-15)

Phase 5's flag `live-feed` gives nonprod the live feed (see `2026-12-10-switch-nonprod-to-the-live-feed.md`), so the work
listed above no longer waits for a prod environment: it runs on nonprod with the flag on, outside `nonprod:run`, which refuses
meanwhile. The text above is what was true on 2026-12-09. A prod environment itself stays deferred (C-041).
