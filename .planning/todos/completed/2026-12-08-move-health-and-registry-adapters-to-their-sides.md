---
created: 2026-12-08
title: Move the health servers to inbound and the schema registry to outbound in the Python services
area: ingest, refinement-processor
files:
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/health_server.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/health_server.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/schema_registry.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/spark_session.py
---

## Problem

The hexagonal preset's "Which side" table (custom-ai-skills, 2026-12-08, user's choice) says a request the unit
answers is inbound and a lookup it makes is outbound. Plans 04-03 and 04-07 placed these the other way, and
`spark_session.py` is shared setup that belongs directly in `adapters/`.

## Solution

Move the four modules, update the import contracts, READMEs, Constitution and D-14's wording in 04-CONTEXT.md.
The user asked for this after the running plan.
