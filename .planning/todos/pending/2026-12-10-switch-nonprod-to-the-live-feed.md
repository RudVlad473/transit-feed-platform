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
sets it to true. Suggested shape, not decided: `mise run nonprod:live on|off`, with every deploy going back to test mode.

## To settle when planning

- Tests publish to the test broker, so they cannot run while the switch is on.
- Whether the server has room for the daytime rate. Unmeasured on netcup-hsl.
- Whether the server can reach HSL's broker. Not checked.
- It changes the 2026-12-08 decision that live readings wait for prod.
