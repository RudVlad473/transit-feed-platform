---
created: 2026-11-29T17:01:44.871Z
title: Make the ingest producer recover after a Kafka broker restart
area: ingest
severity: major
files:
  - services/hfp-feed-ingest/hfp_feed_ingest/record.py
  - services/hfp-feed-ingest/hfp_feed_ingest/settings.py
  - deploy/base/hfp-feed-ingest/deployment.yaml
---

## Problem

After the Kafka pod `hsl-dual-0` restarted, `hfp-feed-ingest` never delivered again: every log line read `delivery_failed ... _MSG_TIMED_OUT`, console-server's SSE stream carried heartbeats only, and the page showed an empty table. Only `kubectl --context k3d-hsl -n hsl-platform rollout restart deploy/hfp-feed-ingest` brought events back. Seen 2026-11-29 in plan 01-26's live smoke (its SUMMARY, deviation 1); full entry in `.planning/phases/01-thin-path/deferred-items.md` (01-26). With host memory as tight as it is, broker restarts recur, and every live run after one fails in a way that looks like a console bug. The cause was not investigated; the file list above is where to start reading, not a diagnosis.

## Solution

TBD. Two directions named when it was found: find whether the producer's delivery timeout or retry settings leave it unable to reconnect, or add a liveness check that fails while deliveries keep failing so Kubernetes restarts the pod. Suggested home: Phase 2 (Live map hardening).
