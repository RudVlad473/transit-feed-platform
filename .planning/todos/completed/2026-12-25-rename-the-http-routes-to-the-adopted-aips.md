---
created: 2026-12-25T13:00:00.000Z
title: Rename the HTTP routes to the adopted AIPs
area: api
severity: minor
resolves_phase: 6
files:
  - services/console-server/src/main/java/dev/transitfeed/console/adapter
  - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
  - contracts
  - services/console-client/src
  - docs/adr/tech/0023-history-read-path.md
completed: 2026-12-25
status: completed
---

## Problem

The user chose on 2026-12-25 to adopt AIP naming for every route (`X-09` in `docs/engineering-practices/ENGINEERING_PREFERENCES.md`). The history routes are not released yet, so they are to be renamed before Phase 6's release.

## Solution

| Now | Becomes |
| --- | --- |
| `/api/v1/history-moments?at=` | `/api/v1/snapshots:lookup?at=` (and `local_time=`) |
| `/api/v1/history-gaps` | `/api/v1/recordingHistory` |
| `/api/v1/server-time` | `/api/v1/serverTime` |
| `/api/v1/vehicle-positions/stream` | `/api/v1/vehiclePositions:stream` |

The last two are live on prod, and a tab opened before a release keeps asking for the old paths. Decide whether `console-server` answers both for one release.

Add a check for `X-09` checks 1 and 2 to the architecture tests of both services, so that only the judgment checks are left to a reviewer. The contract files and generated types follow the new names.
