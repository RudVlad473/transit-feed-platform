---
schema_version: 1
open_count: 1
waived_count: 0
fixed_count: 0
total_count: 1
last_updated: 2026-12-01T13:21:21.836Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01.1 | unrun-verify | tests/browser/debug-readout.spec.ts |  | the @live debug-readout spec is linted and listed, not run; plan 10 runs it against the cluster and shows it red | open |  | 2026-12-01T13:21:21.836Z |  |

````json
[
  {
    "id": 1,
    "kind": "unrun-verify",
    "phase": "01.1",
    "file": "tests/browser/debug-readout.spec.ts",
    "line": null,
    "description": "the @live debug-readout spec is linted and listed, not run; plan 10 runs it against the cluster and shows it red",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-01T13:21:21.836Z",
    "resolved_at": null,
    "milestone": "v1.0"
  }
]
````
