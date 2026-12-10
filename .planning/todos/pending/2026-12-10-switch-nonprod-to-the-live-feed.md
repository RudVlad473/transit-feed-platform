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
