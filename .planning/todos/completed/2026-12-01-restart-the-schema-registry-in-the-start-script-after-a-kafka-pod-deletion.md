---
created: 2026-12-01T17:30:00.000Z
title: Restart the Schema Registry in the start script after a Kafka pod deletion
area: cluster
severity: minor
files:
  - scripts/cluster/lifecycle/deploy.fish
  - scripts/cluster/deploy/registry_subjects.fish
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

2026-12-09, on nonprod (phase 04.1 plan 09): the trigger stays, because nonprod keeps Kafka on an emptyDir as well.
A reboot of netcup-hsl recreated `hsl-dual-0` about 5 min 30 s after the boot and the end offset of
`hfp.vehicle-position.v1` went from 3018 to 0, so `_schemas` was empty too. This run did not show the stuck
registry of the Problem text: the registry pod was recreated with the node and came up on its own (it waited in
`Init:0/1` on `wait-for-kafka`). What it showed instead was `hfp-feed-ingest` and `refinement-processor` in
CrashLoopBackOff on `Subject 'hfp.vehicle-position.v1-value' not found (HTTP 404, SR code 40401)` until
`cluster.fish deploy` registered the subjects again. That deploy registered all four subjects without a hand step,
then failed at its services stage (Skaffold's status check, both pods still in back-off); the pods were ready within
6 min without help. Readings and commands: `04.1-09-SUMMARY.md`, "Reboot".

## Solution

TBD. Hints, none verified:

1. Make step 7 restart `deploy/schema-registry` and wait for its rollout when `register-all` fails once, or
   always before the first `register-all`, and check which one keeps a fresh start fast (a fresh start took 59 s on
   the second run of plan 10).
2. Or make the registry survive a broker restart (the same root as the todo "Make the ingest producer recover after a
   Kafka broker restart": neither client recovers).
3. Run the Kafka pod deletion again and read that the start script completes without a hand step.

Not fixed in phase 01.1.

## Closed 2026-12-18: cannot arise in prod, nonprod keeps its recovery

Prod keeps Kafka's data on a persistent claim. On 2026-12-18 `hsl-dual-0` was deleted in prod and nothing else was
done: the offsets, the sampled records and the subjects were unchanged, the registry logged no loop on `_schemas`, no
pod restarted and live events returned 46 s after the deletion (`05.3-MEASUREMENTS.md`, "Kafka pod deletion").

Nonprod keeps its `emptyDir` by design, so a lost Kafka pod there still empties `_schemas`, and its recovery stays a
deploy (`docs/engineering-practices/NONPROD.md`, "Known limits").
