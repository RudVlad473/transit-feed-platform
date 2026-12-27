---
schema_version: 1
open_count: 12
waived_count: 4
fixed_count: 11
total_count: 27
last_updated: 2026-12-27T03:56:26.916Z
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
| 4 | 02 | unmet-truth | scripts/checks/gate.fish |  | 02-15: gate --remote-images exits 1: HIGH findings with a distro fix in fluent-bit 5.2.1 (libssl3t64) and the strimzi 1.3.1 images (json-glib); no newer release found, nothing accepted | waived | user decision 2026-12-05: CVE-2026-107494, CVE-2026-124709 (fluent-bit 5.2.1) and CVE-2026-120194 (strimzi 1.3.1 kafka and operator) accepted in .trivyignore.yaml until 2027-05-27, no fixed release published; gate --remote-images exits 0 | 2026-12-04T18:35:42.119Z | 2026-12-05T00:09:05.229Z |
| 5 | 02 | unmet-truth | tests/browser/cluster-smoke.spec.ts | 450 | 02-15: the live case 'a building tile already received is not requested again' fails (63 repeats); the page thread fetched no tile twice, so the spec counts worker requests too | fixed |  | 2026-12-04T18:35:42.244Z | 2026-12-04T22:12:08.510Z |
| 6 | 03 | unrun-verify | .planning/phases/03-refinement-processor-live-path/03-11-PLAN.md |  | 03-11 Task 2 human-check (map across a console-server restart) not done; and cluster-smoke 'the map zooms in under the pointer' failed in the full run, passed alone | fixed |  | 2026-12-06T20:21:39.850Z | 2026-12-07T17:25:56.154Z |
| 7 | 03 | unrun-verify | tests/browser/feed-burst.spec.ts |  | 03-12: stack specs (feed-burst, feed-properties) never ran to a result; the host ran out of memory and the cluster would not stay healthy | fixed |  | 2026-12-06T22:17:28.061Z | 2026-12-07T15:05:41.330Z |
| 8 | 03 | unrun-verify | tests/browser/feed-properties.spec.ts |  | 03-12: Clean-log property not run against the stack, same cause as feed-burst.spec.ts | fixed |  | 2026-12-06T22:17:28.211Z | 2026-12-07T15:05:41.462Z |
| 9 | 04 | unrun-verify | tests/browser/feed-burst.spec.ts |  | 04-12: feed-burst.spec.ts did not pass as written (4 runs, Kafka reads and pipeline timed out on a memory-starved machine); only a copy without the log reads passed | fixed |  | 2026-12-08T12:59:13.799Z | 2026-12-08T23:49:00.707Z |
| 10 | 04 | deviation | tests/browser/cluster-smoke.spec.ts | 387 | 04-12: the smoke case that bans a scatterplot shader fails since the halt ring; plan 13 replaces it | fixed |  | 2026-12-08T12:59:13.953Z | 2026-12-12T16:27:21.009Z |
| 11 | 04 | unrun-verify | tests/browser/accessibility.spec.ts |  | 04-16: the banner-down axe test did not pass on the final build (6 attempts, publishes to the test broker stalled); its 4 of 4 pass was one CSS value earlier | fixed |  | 2026-12-08T17:48:13.868Z | 2026-12-08T23:49:00.868Z |
| 12 | 04.2 | unmet-truth | pnpm-lock.yaml |  | 04.2-02: the resolved package set of tests/browser is not identical after the lockfile merge (@types/estree 1.0.11 to 1.0.10, jiti 2.7.0 added) | waived | The user accepted the two differences on 2026-12-11 (replied 1 to the 04.2-02 decision); the requirement is now: no newly locked version, client package set identical. Both hold. | 2026-12-11T14:08:34.847Z | 2026-12-11T14:17:20.829Z |
| 13 | 04.2 | unrun-verify | scripts/server/harden.sh |  | Firewall rollback restoring /etc/nftables.conf is reviewed only, never run on a server (plan 04.2-04) | waived | Accepted by the user 2026-12-12: the rollback was tested in a container with real nft and stubbed systemd, never on the server | 2026-12-11T14:45:09.797Z | 2026-12-12T16:38:11.736Z |
| 14 | 04.2 | deviation | services/console-client/src/pages/live-vehicles/latency/server-time-request.ts |  | 04.2-09: the stream path and the server-time path, which console-server also declares, moved into client config objects and not into project.toml: they are routes, not values to tune | waived | Accepted by the user 2026-12-12: the stream and server-time paths are routes, not values to tune | 2026-12-11T15:50:38.558Z | 2026-12-12T16:38:11.890Z |
| 15 | 04.2 | unmet-truth | tests/browser/specs/scenario-map/feed-latency.spec.ts | 32 | feed-latency spec fails on nonprod (Received to screen 1.6 to 2.5 s, floor 3 s), with and without plan 04.2-21; see deferred-items.md | fixed |  | 2026-12-11T19:03:59.110Z | 2026-12-12T13:15:14.941Z |
| 16 | 05 | deviation | scripts/checks/gate.fish |  | gate:remote-images exits 1 since 2026-12-14 on Schema Registry, Strimzi Kafka, Strimzi operator and Fluent Bit images (not touched by 05-05; Flipt image clean); see phase 05 deferred-items.md | open |  | 2026-12-14T00:47:51.440Z |  |
| 17 | 05 | unrun-verify | docs/spikes/SPIKE-05-iceberg-seams.md |  | 05-14: the upkeep was measured beside live load at 8 GiB on a partition of about 1.2M rows, not a day-sized one (70M rows in SPIKE-05); whether the stall during expire_snapshots recurs at that size is unread | open |  | 2026-12-15T16:45:39.626Z |  |
| 18 | 05 | unrun-verify | services/refinement-processor/src/refinement_processor/adapters/outbound/history_upkeep.py |  | 05: orphan file removal runs without error but no run has been seen removing a file; accepted as open by the user 2026-12-15 | open |  | 2026-12-16T00:26:39.143Z |  |
| 19 | 05 | unrun-verify | .planning/phases/05-history-capture/05-VERIFICATION.md |  | 05: flipping live-feed in Flipt's page and the public page resuming after a console-server restart not done in the user's own browser; accepted as open by the user 2026-12-15 | open |  | 2026-12-16T00:26:39.323Z |  |
| 20 | 05 | unrun-verify | services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumer.java |  | 05: registry retry backoff (doubling, reset) has no test; accepted by the user 2026-12-16, test is Phase 05.1 criterion 7 | open |  | 2026-12-16T00:29:13.824Z |  |
| 21 | 05 | unrun-verify | scripts/cluster |  | 05: nonprod:run refusal while live-feed is on or unreadable is seen only in the executor's record; accepted by the user 2026-12-16 | open |  | 2026-12-16T00:29:14.027Z |  |
| 22 | 05 | unrun-verify | scripts/checks/gate.fish |  | 05: no check holds: no scenario publish while live-feed is on (05-05), no public URL before the HSL credit (05-06), SeaweedFS's other ports closed (05-07); accepted by the user 2026-12-16 | open |  | 2026-12-16T00:29:14.172Z |  |
| 23 | 05 | unrun-verify | services/refinement-processor |  | 05: mutation left open: survivor _load_written_time__mutmut_6, _lake_catalog and archive_query_name without unit cases, ingest, Java and TypeScript mutation not decided or not run; accepted by the user 2026-12-16 | open |  | 2026-12-16T00:29:14.323Z |  |
| 24 | 06 | stub | services/refinement-processor/src/refinement_processor/domain/past_moment.py |  | 06-07: the history reader's halts and ended_halts are always empty, it reads no stop event (closed by 06-09) | open |  | 2026-12-23T18:39:29.276Z |  |
| 25 | 06 | unmet-truth | contracts/history-moment.schema.json |  | 06-07: the contract says ingest_time_ms is never after at and a Vehicle silent past the age limit is not listed; the reader does neither yet (closed by 06-09) | open |  | 2026-12-23T18:39:29.461Z |  |
| 26 | 06.1 | unrun-verify | docs/engineering-practices/PERFORMANCE.md |  | 06.1-11: the finished console page was not judged on a real desktop or phone, and its smoothness against the page before is not settled (headless reading, visible reading under load); backdrop blur kept | open |  | 2026-12-26T17:12:40.356Z |  |
| 27 | 06.2 | unrun-verify | docs/engineering-practices/PROD.md |  | 06.2-03: prod's Vercel page not opened on the user's desktop or phone; PROD.md's dashboard repair and revert rollback not tried | open |  | 2026-12-27T03:56:26.916Z |  |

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
  },
  {
    "id": 4,
    "kind": "unmet-truth",
    "phase": "02",
    "file": "scripts/checks/gate.fish",
    "line": null,
    "description": "02-15: gate --remote-images exits 1: HIGH findings with a distro fix in fluent-bit 5.2.1 (libssl3t64) and the strimzi 1.3.1 images (json-glib); no newer release found, nothing accepted",
    "status": "waived",
    "reason": "user decision 2026-12-05: CVE-2026-107494, CVE-2026-124709 (fluent-bit 5.2.1) and CVE-2026-120194 (strimzi 1.3.1 kafka and operator) accepted in .trivyignore.yaml until 2027-05-27, no fixed release published; gate --remote-images exits 0",
    "recorded_at": "2026-12-04T18:35:42.119Z",
    "resolved_at": "2026-12-05T00:09:05.229Z",
    "milestone": "v1.0"
  },
  {
    "id": 5,
    "kind": "unmet-truth",
    "phase": "02",
    "file": "tests/browser/cluster-smoke.spec.ts",
    "line": 450,
    "description": "02-15: the live case 'a building tile already received is not requested again' fails (63 repeats); the page thread fetched no tile twice, so the spec counts worker requests too",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-04T18:35:42.244Z",
    "resolved_at": "2026-12-04T22:12:08.510Z",
    "milestone": "v1.0"
  },
  {
    "id": 6,
    "kind": "unrun-verify",
    "phase": "03",
    "file": ".planning/phases/03-refinement-processor-live-path/03-11-PLAN.md",
    "line": null,
    "description": "03-11 Task 2 human-check (map across a console-server restart) not done; and cluster-smoke 'the map zooms in under the pointer' failed in the full run, passed alone",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-06T20:21:39.850Z",
    "resolved_at": "2026-12-07T17:25:56.154Z",
    "milestone": "v1.0"
  },
  {
    "id": 7,
    "kind": "unrun-verify",
    "phase": "03",
    "file": "tests/browser/feed-burst.spec.ts",
    "line": null,
    "description": "03-12: stack specs (feed-burst, feed-properties) never ran to a result; the host ran out of memory and the cluster would not stay healthy",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-06T22:17:28.061Z",
    "resolved_at": "2026-12-07T15:05:41.330Z",
    "milestone": "v1.0"
  },
  {
    "id": 8,
    "kind": "unrun-verify",
    "phase": "03",
    "file": "tests/browser/feed-properties.spec.ts",
    "line": null,
    "description": "03-12: Clean-log property not run against the stack, same cause as feed-burst.spec.ts",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-06T22:17:28.211Z",
    "resolved_at": "2026-12-07T15:05:41.462Z",
    "milestone": "v1.0"
  },
  {
    "id": 9,
    "kind": "unrun-verify",
    "phase": "04",
    "file": "tests/browser/feed-burst.spec.ts",
    "line": null,
    "description": "04-12: feed-burst.spec.ts did not pass as written (4 runs, Kafka reads and pipeline timed out on a memory-starved machine); only a copy without the log reads passed",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-08T12:59:13.799Z",
    "resolved_at": "2026-12-08T23:49:00.707Z",
    "milestone": "v1.0"
  },
  {
    "id": 10,
    "kind": "deviation",
    "phase": "04",
    "file": "tests/browser/cluster-smoke.spec.ts",
    "line": 387,
    "description": "04-12: the smoke case that bans a scatterplot shader fails since the halt ring; plan 13 replaces it",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-08T12:59:13.953Z",
    "resolved_at": "2026-12-12T16:27:21.009Z",
    "milestone": "v1.0"
  },
  {
    "id": 11,
    "kind": "unrun-verify",
    "phase": "04",
    "file": "tests/browser/accessibility.spec.ts",
    "line": null,
    "description": "04-16: the banner-down axe test did not pass on the final build (6 attempts, publishes to the test broker stalled); its 4 of 4 pass was one CSS value earlier",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-08T17:48:13.868Z",
    "resolved_at": "2026-12-08T23:49:00.868Z",
    "milestone": "v1.0"
  },
  {
    "id": 12,
    "kind": "unmet-truth",
    "phase": "04.2",
    "file": "pnpm-lock.yaml",
    "line": null,
    "description": "04.2-02: the resolved package set of tests/browser is not identical after the lockfile merge (@types/estree 1.0.11 to 1.0.10, jiti 2.7.0 added)",
    "status": "waived",
    "reason": "The user accepted the two differences on 2026-12-11 (replied 1 to the 04.2-02 decision); the requirement is now: no newly locked version, client package set identical. Both hold.",
    "recorded_at": "2026-12-11T14:08:34.847Z",
    "resolved_at": "2026-12-11T14:17:20.829Z",
    "milestone": "v1.0"
  },
  {
    "id": 13,
    "kind": "unrun-verify",
    "phase": "04.2",
    "file": "scripts/server/harden.sh",
    "line": null,
    "description": "Firewall rollback restoring /etc/nftables.conf is reviewed only, never run on a server (plan 04.2-04)",
    "status": "waived",
    "reason": "Accepted by the user 2026-12-12: the rollback was tested in a container with real nft and stubbed systemd, never on the server",
    "recorded_at": "2026-12-11T14:45:09.797Z",
    "resolved_at": "2026-12-12T16:38:11.736Z",
    "milestone": "v1.0"
  },
  {
    "id": 14,
    "kind": "deviation",
    "phase": "04.2",
    "file": "services/console-client/src/pages/live-vehicles/latency/server-time-request.ts",
    "line": null,
    "description": "04.2-09: the stream path and the server-time path, which console-server also declares, moved into client config objects and not into project.toml: they are routes, not values to tune",
    "status": "waived",
    "reason": "Accepted by the user 2026-12-12: the stream and server-time paths are routes, not values to tune",
    "recorded_at": "2026-12-11T15:50:38.558Z",
    "resolved_at": "2026-12-12T16:38:11.890Z",
    "milestone": "v1.0"
  },
  {
    "id": 15,
    "kind": "unmet-truth",
    "phase": "04.2",
    "file": "tests/browser/specs/scenario-map/feed-latency.spec.ts",
    "line": 32,
    "description": "feed-latency spec fails on nonprod (Received to screen 1.6 to 2.5 s, floor 3 s), with and without plan 04.2-21; see deferred-items.md",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-11T19:03:59.110Z",
    "resolved_at": "2026-12-12T13:15:14.941Z",
    "milestone": "v1.0"
  },
  {
    "id": 16,
    "kind": "deviation",
    "phase": "05",
    "file": "scripts/checks/gate.fish",
    "line": null,
    "description": "gate:remote-images exits 1 since 2026-12-14 on Schema Registry, Strimzi Kafka, Strimzi operator and Fluent Bit images (not touched by 05-05; Flipt image clean); see phase 05 deferred-items.md",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-14T00:47:51.440Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 17,
    "kind": "unrun-verify",
    "phase": "05",
    "file": "docs/spikes/SPIKE-05-iceberg-seams.md",
    "line": null,
    "description": "05-14: the upkeep was measured beside live load at 8 GiB on a partition of about 1.2M rows, not a day-sized one (70M rows in SPIKE-05); whether the stall during expire_snapshots recurs at that size is unread",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-15T16:45:39.626Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 18,
    "kind": "unrun-verify",
    "phase": "05",
    "file": "services/refinement-processor/src/refinement_processor/adapters/outbound/history_upkeep.py",
    "line": null,
    "description": "05: orphan file removal runs without error but no run has been seen removing a file; accepted as open by the user 2026-12-15",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-16T00:26:39.143Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 19,
    "kind": "unrun-verify",
    "phase": "05",
    "file": ".planning/phases/05-history-capture/05-VERIFICATION.md",
    "line": null,
    "description": "05: flipping live-feed in Flipt's page and the public page resuming after a console-server restart not done in the user's own browser; accepted as open by the user 2026-12-15",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-16T00:26:39.323Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 20,
    "kind": "unrun-verify",
    "phase": "05",
    "file": "services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumer.java",
    "line": null,
    "description": "05: registry retry backoff (doubling, reset) has no test; accepted by the user 2026-12-16, test is Phase 05.1 criterion 7",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-16T00:29:13.824Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 21,
    "kind": "unrun-verify",
    "phase": "05",
    "file": "scripts/cluster",
    "line": null,
    "description": "05: nonprod:run refusal while live-feed is on or unreadable is seen only in the executor's record; accepted by the user 2026-12-16",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-16T00:29:14.027Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 22,
    "kind": "unrun-verify",
    "phase": "05",
    "file": "scripts/checks/gate.fish",
    "line": null,
    "description": "05: no check holds: no scenario publish while live-feed is on (05-05), no public URL before the HSL credit (05-06), SeaweedFS's other ports closed (05-07); accepted by the user 2026-12-16",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-16T00:29:14.172Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 23,
    "kind": "unrun-verify",
    "phase": "05",
    "file": "services/refinement-processor",
    "line": null,
    "description": "05: mutation left open: survivor _load_written_time__mutmut_6, _lake_catalog and archive_query_name without unit cases, ingest, Java and TypeScript mutation not decided or not run; accepted by the user 2026-12-16",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-16T00:29:14.323Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 24,
    "kind": "stub",
    "phase": "06",
    "file": "services/refinement-processor/src/refinement_processor/domain/past_moment.py",
    "line": null,
    "description": "06-07: the history reader's halts and ended_halts are always empty, it reads no stop event (closed by 06-09)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-23T18:39:29.276Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 25,
    "kind": "unmet-truth",
    "phase": "06",
    "file": "contracts/history-moment.schema.json",
    "line": null,
    "description": "06-07: the contract says ingest_time_ms is never after at and a Vehicle silent past the age limit is not listed; the reader does neither yet (closed by 06-09)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-23T18:39:29.461Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 26,
    "kind": "unrun-verify",
    "phase": "06.1",
    "file": "docs/engineering-practices/PERFORMANCE.md",
    "line": null,
    "description": "06.1-11: the finished console page was not judged on a real desktop or phone, and its smoothness against the page before is not settled (headless reading, visible reading under load); backdrop blur kept",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-26T17:12:40.356Z",
    "resolved_at": null,
    "milestone": "v1.0"
  },
  {
    "id": 27,
    "kind": "unrun-verify",
    "phase": "06.2",
    "file": "docs/engineering-practices/PROD.md",
    "line": null,
    "description": "06.2-03: prod's Vercel page not opened on the user's desktop or phone; PROD.md's dashboard repair and revert rollback not tried",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-27T03:56:26.916Z",
    "resolved_at": null,
    "milestone": "v1.0"
  }
]
````
