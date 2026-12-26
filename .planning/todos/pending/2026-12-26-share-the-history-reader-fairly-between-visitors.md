---
created: 2026-12-26T04:30:00Z
title: Stop one visitor from holding up past moments for everyone
area: console-server
severity: minor
files:
  - .planning/phases/06-history-in-the-ui/06-SECURITY.md
---

## Problem

Found by the phase 6 security audit, inferred from the settings and the code, not load tested:

- The history reader answers one moment at a time, and one address can ask again as soon as it is answered, so one visitor can hold up older past moments for the others. The live map is not affected.
- `/api/v1/recordingHistory` has the rate limit and the reader's cap of 4, but `console-server` neither caches nor caps it, and no plan's threat model names it.

## Solution

Not decided. Candidates: a short cache of the gaps answer in `console-server`, and a per-address bound on moment requests that are in flight.
