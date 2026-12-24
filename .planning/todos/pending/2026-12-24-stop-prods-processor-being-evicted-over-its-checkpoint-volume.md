---
created: 2026-12-24T00:00:00Z
title: Stop prod's processor being evicted over its checkpoint volume
area: refinement-processor
severity: major
files:
  - deploy/base/refinement-processor/deployment.yaml
---

## Problem

Prod's refinement-processor is evicted for outgrowing the 512Mi `checkpoint` emptyDir. A read of prod on 2026-12-23 at 13:58Z found six `Failed` pods, created between 12-21 and 12-23, and the running one with 1 restart. Each eviction drops the live query's state, and nothing alerts on it.

## Solution

Measure what fills the volume and how fast before choosing between a larger limit and keeping less state. The cause has not been looked for.

Source: `.planning/quick/261223-s8v-prod-metric-and-status/261223-s8v-SUMMARY.md`; also `.planning/phases/06-history-in-the-ui/deferred-items.md`.
