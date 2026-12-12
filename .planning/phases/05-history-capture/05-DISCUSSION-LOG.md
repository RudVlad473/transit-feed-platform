# Phase 5: History capture - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-12
**Phase:** 5-History capture
**Areas discussed:** what the history holds and for how long; live data and the one-day measurement; the public
nonprod URL; what a restart or an outage may lose

---

## What the history holds and for how long

| Question | Options | Chosen |
|----------|---------|--------|
| Keep stop events too? | positions and stop events; positions only | positions and stop events |
| How many days? | 7; 2; 14 (30 was withdrawn after the disk was read) | 7 |
| What starts the cleanup? | Kubernetes CronJob; Airflow; manual command | CronJob |
| May the 6 GiB cap be raised? | to 8 GiB if needed; keep 6 GiB | raise if needed |

**Notes:** the user asked what disk the server has, and why not Airflow.

## Live data and the one-day measurement

| Question | Options | Chosen |
|----------|---------|--------|
| What is the measured day for? | move to Phase 7; measure now without a watermark | move to Phase 7 |
| A test run while the flag is on? | refuse; flip and restore | refuse |
| Test data in the history? | both, marked; both, unmarked; live only | both, marked |
| What does a deploy do to the flag? | keep it; reset to test mode | keep it |

**Notes:** the user asked what a watermark is, whether everything received is kept, and why the day is measured.
The first recommendation (measure, drop the watermark) changed to moving the measurement.

## The public nonprod URL

| Question | Options | Chosen |
|----------|---------|--------|
| Who may open it? | cookie and rate limit; password; password then cookie; open with a rate limit | open with a rate limit (user's own) |
| Where is the flag flipped from? | SSH tunnel; public with an IP allow list; public with a password | SSH tunnel |

**Notes:** the user asked how to limit the API to the frontend, how a cookie would work, and whether an IP allow
list is possible.

## What a restart or an outage may lose

| Option | Chosen |
|--------|--------|
| Permanent checkpoint on a volume | ✓ |
| Resume from the history's own offsets | |
| Save the position in Kafka | |
| Iceberg Kafka Connect sink instead of Spark | |
| Make nonprod's Kafka permanent too | |
| Accept gaps | |

**Notes:** the user asked whether Kafka's consumer positions could be used, and how the checkpoint looks and is
defined in k3d.

## Claude's Discretion

The rate limit's numbers, the flag service, HTTPS, the source marking and the table layout.

## Deferred Ideas

Cookie-based guarding of the history endpoints.
