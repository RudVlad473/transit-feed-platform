# The event log takes `ars` beside Position reports, `arr` and `dep`

Status: accepted 2026-12-07 by the user. Supersedes [0002](0002-only-position-arrival-departure-are-in-scope.md) in part: the event set.

The event log takes `vp`, `arr`, `ars` and `dep`. `arr` means only that the Vehicle entered a Stop's radius, `ars` that it arrived and halted at a passenger Stop, and `dep` that it left the radius. The map marks a Vehicle as halted from `ars` to `dep`; `arr` cannot start that mark, because a Vehicle that passes a Stop also enters its radius.

HSL's HFP page lists 18 event types, not the 14 of ADR 0002 and the roadmap: `vp`, `due`, `arr`, `dep`, `ars`, `pde`, `pas`, `wait`, `doo`, `doc`, `tlr`, `tla`, `da`, `dout`, `ba`, `bout`, `vja` and `vjout`. The other 14 are not subscribed. One that arrives all the same is Ignored and counted, never sent to the dead-letter topic.

Reports of `arr`, `ars` and `dep` go to `hfp.stop-event.v1` as `StopEvent` records, without cleaning: they do not pass through the refinement processor.

Source: https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/ (read 2026-12-07 through a search service's copy of the page).

## Consequences

- Rates per second in one 480 s capture on Monday 2026-12-07 at about 20:00 Helsinki time, which is not a rush-hour sample: `vp` 1,027, `arr` 7.9, `ars` 5.0, `dep` 7.6. The ingest takes about 2% more messages.
- `hfp.stop-event.v1` and its subject `hfp.stop-event.v1-value` become a contract other services read.
- The history of `ars` starts only when it is collected.
- HSL sends no stop events for metro or ferry, so those Vehicles are never marked.

## Modes the platform does not map

The HFP page names two transport modes beyond the five of `Mode`: `ubus` (U-line buses and other vehicles with limited realtime information) and `robot` (robot buses). A message of either is Ignored and counted, not sent to `hfp.dlq.v1`: the dead-letter topic is for messages that were expected to work and are broken (user decision 2026-12-07). None appeared in the 5.65 million recorded Position reports or in live samples of 45 s and 20 s. Whether to map them is deferred (seed `SEED-261207-um7`); mapping them changes the Avro `mode` descriptions and needs a console colour for each.
