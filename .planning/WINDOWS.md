---
schema_version: 1
open_count: 0
waived_count: 0
fixed_count: 3
total_count: 3
last_updated: 2026-12-04T15:52:41.359Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01.1 | unrun-verify | tests/browser/debug-readout.spec.ts |  | the @live debug-readout spec is linted and listed, not run; plan 10 runs it against the cluster and shows it red | fixed |  | 2026-12-01T13:21:21.836Z | 2026-12-01T19:06:08.896Z |
| 2 | 01.1 | unmet-truth | .planning/phases/01.1-observability-floor/01.1-MEASUREMENTS.md |  | 01.1-11: the second Prometheus memory reading at 3 h uptime is pending, due 2026-12-01T18:55:41Z (user chose not to wait) | fixed |  | 2026-12-01T17:16:02.686Z | 2026-12-01T19:06:02.717Z |
| 3 | 02 | unmet-truth | services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDispatchTest.java |  | 02-13: dispatch_historyRecordBeforeAClientConnects_putsTheVehicleInItsBacklog was not seen red; the plan's flip (swap remember and publish) leaves it green because publish also keeps the report, and no other flip was run | fixed |  | 2026-12-04T15:50:19.293Z | 2026-12-04T15:52:41.359Z |

````json
[
  {
    "id": 1,
    "kind": "unrun-verify",
    "phase": "01.1",
    "file": "tests/browser/debug-readout.spec.ts",
    "line": null,
    "description": "the @live debug-readout spec is linted and listed, not run; plan 10 runs it against the cluster and shows it red",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-01T13:21:21.836Z",
    "resolved_at": "2026-12-01T19:06:08.896Z",
    "milestone": "v1.0"
  },
  {
    "id": 2,
    "kind": "unmet-truth",
    "phase": "01.1",
    "file": ".planning/phases/01.1-observability-floor/01.1-MEASUREMENTS.md",
    "line": null,
    "description": "01.1-11: the second Prometheus memory reading at 3 h uptime is pending, due 2026-12-01T18:55:41Z (user chose not to wait)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-01T17:16:02.686Z",
    "resolved_at": "2026-12-01T19:06:02.717Z",
    "milestone": "v1.0"
  },
  {
    "id": 3,
    "kind": "unmet-truth",
    "phase": "02",
    "file": "services/console-server/src/test/java/dev/transitfeed/console/kafka/VehiclePositionDispatchTest.java",
    "line": null,
    "description": "02-13: dispatch_historyRecordBeforeAClientConnects_putsTheVehicleInItsBacklog was not seen red; the plan's flip (swap remember and publish) leaves it green because publish also keeps the report, and no other flip was run",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-04T15:50:19.293Z",
    "resolved_at": "2026-12-04T15:52:41.359Z",
    "milestone": "v1.0"
  }
]
````
