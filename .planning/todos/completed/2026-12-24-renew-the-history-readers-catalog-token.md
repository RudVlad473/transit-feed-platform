---
created: 2026-12-24T16:00:00Z
title: Renew the history reader's catalog token before it expires
area: refinement-processor
severity: blocker
resolves_phase: 6
files:
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/attach_lake.sql
---

## Problem

The history reader answers 503 `Bearer token is invalid or expired` once it has run for about an hour, while its pod stays Ready, so Kubernetes does not restart it. SeaweedFS gives the catalog token 3600 s and DuckDB takes it once, at ATTACH. Reproduced on nonprod on 2026-12-24, with the admin keys as well as with the reader's own.

## Solution

Renew the token, or attach again when it expires, with a test that fails on an expired token. Check first what DuckDB's Iceberg extension offers for this. Plan 06-11's refresh thread would use the same catalog connection, so it does not fix it by itself (read from the plan, not tried).

Settle this before Phase 6 is pushed. Source: `.planning/quick/261223-s8z-reader-read-only-identity/261223-s8z-SUMMARY.md`.
