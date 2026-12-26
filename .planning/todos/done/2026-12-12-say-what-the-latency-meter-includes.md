---
created: 2026-12-12T00:00:00.000Z
title: Correct the latency meter's statement about the playback delay (Phase 6)
area: console-client
severity: minor
resolves_phase: 6
---

## Problem

The latency meter says both of its figures include the 3 s playback delay. That is false for a report the playhead
has already passed (04.2-FINDINGS.md, open item 1).

## Request

Accepted as it is at the close of Phase 4.2 (user, 2026-12-12); fix it when Phase 6 reworks the live page.

## Resolution (plan 06.1-07, 2026-12-26)

The meter reads "Averages over 60 s. Both include the 3 s playback delay, except for a report that arrives after it."
(CH-28 in `.planning/phases/06.1-history-cursor-in-the-console/06.1-DECISIONS.md`).
