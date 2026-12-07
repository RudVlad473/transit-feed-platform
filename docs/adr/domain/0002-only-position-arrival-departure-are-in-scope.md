# Only Position reports, Arrivals and Departures enter the platform

Status: accepted 2026-11-23. Superseded in part by [0005](0005-the-event-log-takes-ars.md): the event set.

The Feed carries 14 event types. Every planned screen and metric needs only position reports, arrivals and departures, so the other eleven are Ignored: dropped and counted, never sent to the dead-letter topic, because they are valid and merely out of scope. A wider set later needs a new ADR, since each extra type needs its own schema.
