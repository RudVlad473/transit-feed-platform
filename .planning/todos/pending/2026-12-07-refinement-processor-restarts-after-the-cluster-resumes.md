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

## Solution

TBD. Inference, not tested: `HealthState.is_live` compares the clock with the last progress event, and after a pause that gap exceeds `LIVENESS_TIMEOUT` before the query has had a chance to report.
