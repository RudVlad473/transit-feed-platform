---
id: SEED-261207-um7
status: dormant
planted: 2026-12-07
planted_during: v1.0, phase 04
trigger_when: "ignored messages of mode ubus or robot show up, or the vehicle modes or map colours are next changed"
scope: Small
---

# SEED-261207-um7: Decide whether to map the HFP vehicle modes `ubus` and `robot`

## Why This Matters

The Feed has two vehicle modes the platform does not map. Their messages are not broken, so they belong in
Ignored and not in `hfp.dlq.v1`: the dead-letter topic is for messages that were expected to work and did not
(user, 2026-12-07). Mapping them would put those vehicles on the map.

## When to Surface

**Trigger:** ignored messages of mode `ubus` or `robot` show up, or the vehicle modes or map colours are next changed.

## Scope Estimate

**Small:** the Avro `mode` descriptions change and the console needs a colour for each.

## Breadcrumbs

- `docs/adr/domain/0005-the-event-log-takes-ars.md` (records the open question)
- `services/hfp-feed-ingest/src/hfp_feed_ingest/domain/mode.py`
- Phase research: none of either mode in 5.65 million recorded position reports or two short live samples
