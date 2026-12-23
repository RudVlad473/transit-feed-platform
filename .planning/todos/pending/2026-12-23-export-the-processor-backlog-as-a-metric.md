---
created: 2026-12-23T17:30:00Z
title: Export how far behind the processor is as a metric and a log field
area: refinement-processor
severity: major
files:
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/progress_log.py
  - deploy/base/prometheus/prometheus.yml
---

## Problem

Nothing reports how far behind the Kafka queries are. On 2026-12-21 the map was 11 minutes old and the backlog was worked out by hand: offset reads, checkpoint reads and about 8 throwaway scripts.

## Solution

Read `progress.sources[0].metrics["maxOffsetsBehindLatest"]`, add it to the `query_progress` line and as a gauge per query, and add the name to the processor's keep list. An alert is a separate decision.

Unconfirmed: ADR-tech-0018 and STATE.md say this Spark figure reads 0. That was before `maxOffsetsPerTrigger` was set; Spark 4.1.0's source suggests it now reports the real backlog. Confirm on nonprod first, then correct those lines.

Source: `build/script-audit-2026-12-23.md`, candidate 1.
