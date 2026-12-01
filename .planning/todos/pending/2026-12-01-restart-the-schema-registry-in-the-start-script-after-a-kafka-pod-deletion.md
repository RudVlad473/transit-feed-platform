---
created: 2026-12-01T17:30:00.000Z
title: Restart the Schema Registry in the start script after a Kafka pod deletion
area: cluster
severity: minor
files:
  - scripts/cluster/up_cluster.fish
  - scripts/cluster/manage_schema_registry.py
  - docs/engineering-practices/CONSTITUTION.md
---

## Problem

Found in phase 01.1 plan 10 (`.planning/phases/01.1-observability-floor/01.1-MEASUREMENTS.md`, "Kafka pod
deletion"). The local overlay keeps Kafka's data on an emptyDir, so deleting `hsl-dual-0` empties every topic,
`_schemas` included. The Schema Registry is not restarted by that deletion and keeps reading a `_schemas` topic
that no longer exists (`unknown topic or partition error in fetch for partition _schemas-0`, in a loop). Step 7 of
`scripts/cluster/up_cluster.fish` (`register-all`) then times out, twice in that run, because the registry cannot
write. It was fixed by hand: stop the script, `kubectl rollout restart deploy/schema-registry` (the registry
re-creates the topic at start), run the script again, which then registered both subjects.

The loop also wrote 100 MB of log in a minute to the Fluent Bit files (a rotated file of 100 MB in the log
volume), which is the quickest way to spend the logs' 2.1 GB cap.

## Solution

TBD. Hints, none verified:

1. Make step 7 restart `deploy/schema-registry` and wait for its rollout when `register-all` fails once, or
   always before the first `register-all`, and check which one keeps a fresh start fast (a fresh start took 59 s on
   the second run of plan 10).
2. Or make the registry survive a broker restart (the same root as the todo "Make the ingest producer recover after a
   Kafka broker restart": neither client recovers).
3. Run the Kafka pod deletion again and read that the start script completes without a hand step.

Not fixed in phase 01.1.
