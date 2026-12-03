# Normalize at the bridge: UTC, positive-is-late Delay, Direction 0 or 1

Status: accepted 2026-11-23.

The Feed's conventions clash with the Timetable's and with how people read a delay: `dl` is negative when late, and Direction is 1 or 2 against the Timetable's 0 or 1. We convert once, on the way in. Delay becomes positive-is-late and Direction becomes 0 or 1, so nothing downstream converts again. All instants stay UTC (the Feed's `tst`, `ttarr` and `ttdep` already are). Conversion to Europe/Helsinki happens in two places only: resolving a Trip from the Feed's Helsinki-local `oday` and `start`, and bucketing hours and weekdays for the console. The cost: the stored Delay does not match the raw HSL field, so a raw message and its record have opposite signs.

Observed 2026-11-25: the HSL page types `stop` as a String, but the live feed sends an integer for most messages (7908 of 19312), so the bridge accepts both shapes.
