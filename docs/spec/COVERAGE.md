# Spec coverage

One row per state-changing operation of each component whose behaviour is specified. No code exists yet, so
no row is checked against an implementation, and no exclusion rests on code that was read.

## stream-cleaner (`stream-cleaner.qnt`)

| Operation | Status | Spec or evidence |
| --- | --- | --- |
| accept a new event (advances the watermark, remembers the event, drops remembered events older than the grace window) | `modeled` | `stream-cleaner.qnt` `receive_accept` |
| count a Duplicate (same Vehicle and Event time still in the window) | `modeled` | `stream-cleaner.qnt` `receive_duplicate` |
| set aside a Late event (older than the grace window) | `modeled` | `stream-cleaner.qnt` `receive_late` |
| expire remembered events | `open: does the real store expire entries when an event arrives, or on a timer? needs the processor design from the technology step` | none |
| where a Late event goes (counter only, or a topic or table for recovery) | `open: CONTEXT.md says set aside and counted; whether anything keeps the event needs a decision` | none |

## live-view (`live-view.qnt`)

Checked by typecheck and simulation only: the Apalache `--verify` run timed out twice (400 s, then 300 s with
smaller bounds), which is `Talos: FAIL` for that check. `stream-cleaner` passed typecheck, simulation and `--verify`.

| Operation | Status | Spec or evidence |
| --- | --- | --- |
| show a Vehicle on an accepted Position report | `modeled` | `live-view.qnt` `report` |
| time passes: stale Vehicles leave the map, banner follows the feed | `modeled` | `live-view.qnt` `tick` |
| a Duplicate reaches the view | `open: the contract that only accepted reports reach the view is stated in the spec header and is held by the cleaner, not by this spec` | none |

## Components with state that are not specified

| Operation | Status | Spec or evidence |
| --- | --- | --- |
| ingest outcome counters (Rejected, Ignored, Flagged) | `open: the counters are state; whether they warrant a spec depends on the ingest design from the technology step` | none |
| trip matching against a per-Operating-day Trip table | `open: how a refresh failure keeps the previous table, and how the Operating day picks the Trip set, need the loader design` | none |
| timetable refresh keeps the previous reference data on failure | `open: needs the loader design` | none |
| Drill lane isolation (a Drill leaves Live lane counters unchanged) | `open: a lane-level model needs the drill service boundaries from the architecture step` | none |
| health panel counters | `open: derived from the cleaner and ingest counters; model once those are fixed` | none |
