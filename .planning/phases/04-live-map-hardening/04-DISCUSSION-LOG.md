# Phase 4: Live map hardening - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are in 04-CONTEXT.md.

**Date:** 2026-12-07
**Areas discussed:** Ingest and dead letters, stop mark, quiet Feed, latency meter

| Question | Options | Chosen |
|----------|---------|--------|
| Areas to discuss | all three / A and C / own pick | all three |
| Todos to fold | refactor only / also producer recovery / also others | also producer recovery |
| Arrivals and Departures in the log | Position reports only / keep them | keep them, for a stop indication |
| When is a Vehicle marked stopped | at a passenger Stop / any standstill | at a passenger Stop ("go") |
| Stop mark in phase 4 | yes / later | yes ("go") |
| Receive types not kept | only the four / all, counted | only the four |
| Bad or missing coordinates | no mark now / add Flagged field | no mark now |
| Whole Feed stops | keep last picture / remove after 30 s | keep last picture |
| Trail of a Vehicle past 30 s | remove / fade over 180 s | remove |
| Latency includes the 3 s playback delay | include / exclude | include |
| Averaging window | 60 s / 10 s / since page load | 60 s |
| Look of the stop mark | ring / one pulse / brighter trail end | ring |

## Claude's Discretion

- Look and place of the Staleness warning and label.
- Browser clock offset correction.

## Deferred Ideas

- Flagged mark for coordinates.
- Rule version check.
