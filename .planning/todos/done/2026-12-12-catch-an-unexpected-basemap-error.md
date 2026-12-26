---
created: 2026-12-12T00:00:00.000Z
title: Give the live page an error boundary for an unexpected basemap error (Phase 6)
area: console-client
severity: minor
resolves_phase: 6
---

## Problem

An unexpected error from the basemap style fetch is rethrown to React, and the page has no error boundary, so the
page could go blank. Not reproduced in a browser (04.2-FINDINGS.md, open item 2; code review IN-01).

## Request

Accepted as it is at the close of Phase 4.2 (user, 2026-12-12); fix it when Phase 6 reworks the live page.

## Resolution (plan 06.1-07, 2026-12-26)

An error boundary stands around the map: a panel says the map stopped and offers a reload, and the rest of the page
stays (CH-31 in `.planning/phases/06.1-history-cursor-in-the-console/06.1-DECISIONS.md`). A component test throws
inside it.
