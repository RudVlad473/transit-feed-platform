---
created: 2026-12-17T00:00:00.000Z
title: Speed up the refinement-processor integration suite
area: tests
severity: minor
---

## Problem

The processor's integration suite took 2595 s (43 min) for 34 cases in the `gate:full` run of 2026-12-17. The ingest's
took 94 s for 40 cases.

Measured, from the 15 slowest durations (`--durations=0`, table in `05.1-18-SUMMARY.md`, log
`build/05.1-18-gate-full.log`):

- The three cases of `test_history_upkeep_integration.py` in the table, with two setups: 1007 s, 39% of the suite.
- The 15 rows together: 2075 s, 80% of the suite.

## Request

Make the suite faster without weakening what a case checks (user, 2026-12-16: record the durations, then write this).

Not yet known, find out first: where the time inside a slow case goes (container start, Spark session start, waiting
for triggers or timeouts, the upkeep job itself). No cause has been measured, so no fix is chosen.
