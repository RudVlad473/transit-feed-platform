---
created: 2026-12-10T00:00:00.000Z
title: A switch that shows live HSL vehicles on nonprod (Phase 5)
area: cluster
severity: feature
resolves_phase: 5
---

## Request

User, 2026-12-10: "would it be easy to wire some kind of switch to display live events for nonprod if i want to?",
then, to where it goes: "phase 5".

## What exists

`hfp-feed-ingest` connects to `mqtt.hsl.fi` when `TEST_ENVIRONMENT` is false
(`services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py`); `deploy/overlays/nonprod/3-services/kustomization.yaml`
sets it to true.

## Shape

User, 2026-12-10: "what solutions do there exist for hosting feature flags? we could use that to allow human to easily
flip them something that we could potentially host too?", then "add" to making it part of this switch. So the switch is
a feature flag, flipped in the UI of a self-hosted flag service and read through OpenFeature. This replaces the
one-command idea.

## To settle when planning

- Which service. Flipt was suggested (one binary, a UI, no database); its license and memory need were not confirmed
  from its own docs. About 425 MiB of the node's memory limit was unassigned on 2026-12-10.
- `hfp-feed-ingest` reads its broker only at startup, so it has to watch the flag and reconnect.
- Whether a deploy resets the flag to test mode.

- Tests publish to the test broker, so they cannot run while the switch is on.
- Whether the server has room for the daytime rate. Unmeasured on netcup-hsl.
- Whether the server can reach HSL's broker. Not checked.
- It changes the 2026-12-08 decision that live readings wait for prod.

## Resolution (plans 05-04, 05-05 and 05-16, 2026-12-15)

- **The switch:** the flag `live-feed` in Flipt v2.14.2 (`deploy/base/flipt/`), read through OpenFeature's OFREP provider. The
  ingest reads it every 3 s (`FLAG_POLL_SECONDS`) and switches brokers while running (plan 05-04); a failed read keeps the
  current broker. A person flips it in Flipt's page, which `mise run nonprod:open` forwards to `127.0.0.1:18080` (plan 05-05).
- **A deploy keeps the flag**, and the flag is created off only when it is absent.
- **Tests:** `mise run nonprod:run` refuses while the flag is on or cannot be read.
- **Live vehicles on the console:** the console's stream carried HSL vehicles with the flag on (plan 05-05, D1).
- **The decision of 2026-12-08** that live readings wait for prod is replaced: nonprod reads HSL's feed when the flag is on.
  Every archived row carries its source (`feed_source`, live or test).
- **Not settled by this todo:** whether the server has room for a full day's rate at the daytime load; plan 05-14 read the
  archive and the upkeep beside live load, on a partition far smaller than a day.
