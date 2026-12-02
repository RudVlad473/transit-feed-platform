---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: open
    title: "An exception from `record()` leaves paho's loop, ends the process and skips the flush"
  - id: WR-02
    severity: warning
    disposition: open
    title: "A refused CONNACK is treated as a connect: the service reports ready and subscribes"
  - id: WR-03
    severity: warning
    disposition: open
    title: "The producer has no `enable.idempotence`, so a retried batch can reorder one Vehicle's records"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "A second `up_cluster.fish` run does not roll the pods onto rebuilt `:dev` images"
  - id: WR-05
    severity: warning
    disposition: open
    title: "Runtime image of `hfp-feed-ingest` pins exact Debian package versions and runs `apt-get` in the final stage"
  - id: WR-06
    severity: warning
    disposition: open
    title: "Liveness treats upstream silence as a hung process, so a feed or broker outage restarts the pod in a loop"
  - id: WR-07
    severity: warning
    disposition: open
    title: "Impossible-state guard: `HealthState._has_producer` can never be observed false"
  - id: WR-08
    severity: warning
    disposition: open
    title: "`runRegistryCommand` reads the whole output before waiting, so its 60-second timeout can never fire"
  - id: WR-09
    severity: warning
    disposition: open
    title: "The end-to-end start registers schemas once, although the repo's own cluster script records that this call fails in a start-up window"
  - id: WR-10
    severity: warning
    disposition: open
    title: "Two negative end-to-end tests can pass without the system ever having received the report they claim was rejected"
  - id: WR-11
    severity: warning
    disposition: open
    title: "\"Vehicles move\" samples the first 20 table rows, which are the same lowest-numbered vehicles on every run"
  - id: WR-12
    severity: warning
    disposition: open
    title: "`load_recorded_hfp.py produce` deletes and recreates whatever topic `--topic` names"
  - id: WR-13
    severity: warning
    disposition: open
    title: "README states things the repository contradicts"
  - id: WR-14
    severity: warning
    disposition: open
    title: "One vehicle's event time ahead of the rest moves the playhead past every other trail, for the rest of the session"
  - id: WR-15
    severity: warning
    disposition: open
    title: "The trail constants form one concept in four top-level constants in two files (EP-13), and a shared tunable lives beside one of its users (EP-10)"
  - id: WR-16
    severity: warning
    disposition: open
    title: "New tests interleave acts and assertions and name several behaviours in one case (X-03)"
  - id: WR-17
    severity: warning
    disposition: open
    title: "The hook test runs against a hand-written `FakeEventSource`, and spies on `console.warn` (EP-01)"
  - id: WR-18
    severity: warning
    disposition: open
    title: "The 405 test claims \"NoSubscriber\" without asserting it, and hangs instead of failing if the endpoint streams"
  - id: IN-01
    severity: info
    disposition: open
    title: "Content-Security-Policy `child-src blob:` permits blob iframes the page never uses"
  - id: IN-02
    severity: info
    disposition: open
    title: "`schemas/StopEvent.avsc` and its generated classes have no consumer in Phase 1"
  - id: IN-03
    severity: info
    disposition: open
    title: "Docker build contexts and the ingest runtime image carry material they do not need"
  - id: IN-04
    severity: info
    disposition: open
    title: "Both workflows run twice per pull-request push, and `apt-get install` has no `update`"
  - id: IN-05
    severity: info
    disposition: open
    title: "The end-to-end topic has three partitions and is created by the test, while production has one from the manifest"
  - id: IN-06
    severity: info
    disposition: open
    title: "The map's origin is stated twice and nothing checks the two agree"
  - id: IN-07
    severity: info
    disposition: fixed
    title: "`loadClientConfig` documents \"Never rejects\" and contains a `throw`"
  - id: IN-08
    severity: info
    disposition: open
    title: "`VehicleStore` never removes a vehicle, so ended trips stay on the map and in the table"
  - id: IN-09
    severity: info
    disposition: open
    title: "The schema-compatibility baseline is the schema itself on every push build"
  - id: IN-10
    severity: info
    disposition: open
    title: "`load_recorded_hfp.py produce --dry-run --duration` below 1 crashes"
  - id: IN-11
    severity: info
    disposition: open
    title: "The README \"Highlights\" list reads as a showcase"
  - id: IN-12
    severity: info
    disposition: open
    title: "The Schema Registry accepts schema writes from any pod, so the producer-side \"cannot register\" control is advisory"
  - id: IN-13
    severity: info
    disposition: open
    title: "`extendTrail` guards an event time that console-server can never send unparseable"
  - id: IN-14
    severity: info
    disposition: open
    title: "No test pins the trail-window boundary"
  - id: IN-15
    severity: info
    disposition: open
    title: "The comment above `HELSINKI` names a check that does not exist"
  - id: IN-16
    severity: info
    disposition: open
    title: "`useMemo` in `VehicleMap` cannot hit once data has arrived"
  - id: IN-17
    severity: info
    disposition: open
    title: "`down_cluster.fish` reads Docker's answer through an unquoted substitution and reports a failed `k3d` call as \"does not exist\""
open: 35
total: 35
recorded: 2026-11-28T19:09:20.549Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | open | - |
| WR-04 | warning | fixed | `up_cluster.fish` stage 9 restarts the deployments whose image changed (2026-12-02; checked: a run with changed images restarted both, a run with none restarted nothing) |
| WR-05 | warning | open | - |
| WR-06 | warning | open | - |
| WR-07 | warning | open | - |
| WR-08 | warning | open | - |
| WR-09 | warning | open | - |
| WR-10 | warning | open | - |
| WR-11 | warning | open | - |
| WR-12 | warning | open | - |
| WR-13 | warning | open | - |
| WR-14 | warning | open | - |
| WR-15 | warning | open | - |
| WR-16 | warning | open | - |
| WR-17 | warning | open | - |
| WR-18 | warning | open | - |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-07 | info | fixed | module deleted (2026-12-02, quick 261202-soa) |
| IN-08 | info | open | - |
| IN-09 | info | open | - |
| IN-10 | info | open | - |
| IN-11 | info | open | - |
| IN-12 | info | open | - |
| IN-13 | info | open | - |
| IN-14 | info | open | - |
| IN-15 | info | open | - |
| IN-16 | info | open | - |
| IN-17 | info | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
