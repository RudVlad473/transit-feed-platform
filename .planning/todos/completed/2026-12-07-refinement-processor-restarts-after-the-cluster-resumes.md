---
created: 2026-12-07T16:30:33.926Z
title: Stop the refinement processor restarting after the cluster resumes
area: refinement-processor
severity: major
files:
  - services/refinement-processor/src/refinement_processor/health.py
  - deploy/base/refinement-processor/deployment.yaml
---

## Problem

On 2026-12-07, just after `cluster.fish open` unpaused the cluster, the processor's liveness probe answered 503 and Kubernetes restarted the container (exit code 1). The pod showed 10 restarts in 17 hours; only this one was traced.

2026-12-09, on nonprod (phase 04.1 plan 09): nonprod is never paused, so the pause this describes cannot happen. Over
five idle samples a minute apart (13:06 to 13:10 UTC) the processor's restart count stayed 0, and it had 0 since
its start at 2026-12-08T20:54:26Z. A reboot of netcup-hsl then gave it 7 restarts in about 16 min, with last
termination `Error`, exit code 1: not the liveness 503 of this todo but `SchemaRegistryError: Subject
'hfp.vehicle-position.v1-value' not found (HTTP 404, SR code 40401)`, because Kafka's emptyDir was lost and the
subjects with it (see the todo of 2026-12-01). So restarts without a pause have a reading of their own, and the
todo stays until the liveness cause is shown or ruled out. Readings and commands: `04.1-09-SUMMARY.md`, "Reboot".

## Solution

TBD. Inference, not tested: `HealthState.is_live` compares the clock with the last progress event, and after a pause that gap exceeds `LIVENESS_TIMEOUT` before the query has had a chance to report.

## Closed 2026-12-18: the pause no longer happens

Neither cluster is paused any more, so the trigger of the Problem cannot occur. At prod's reboot of 2026-12-18 the
processor restarted 6 times with exit code 1. The two ended containers whose logs were kept failed on
`httpx2.ConnectError: Connection refused`, the Schema Registry not yet answering, and no event read
`Liveness probe failed`. It then stayed up and prod was healthy inside the 30 minute limit
(`05.3-MEASUREMENTS.md`, "Reboot"). The inference about `HealthState.is_live` was never tested.

Nonprod's restarts after a reboot come from the subjects its `emptyDir` loses, and its recovery stays a deploy
(`docs/engineering-practices/NONPROD.md`, "Known limits").
