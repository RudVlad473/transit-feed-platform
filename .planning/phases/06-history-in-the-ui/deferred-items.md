<!-- markdownlint-disable MD013 -->
<!-- The repository's documents keep one paragraph per line. -->

# Phase 6 deferred items

Found while executing this phase's plans, outside their scope, and not fixed.

## Prod's processor was evicted twice after release 0.32.0 (found by 06-01, 2026-12-22)

Read on prod, read-only: `refinement-processor-584b759d99-qfbzl` (created 2026-12-21T15:37Z) and `-rjnpf` (created 2026-12-22T00:32Z) both ended `Evicted`, "Usage of EmptyDir volume \"checkpoint\" exceeds the limit \"512Mi\"". `rjnpf` was evicted at 11:56:01Z on 12-22 and `-mkblj` replaced it. No cause was looked for, and no alert exists for it (C-045).

## A Critical advisory against console-server's Tomcat fails the full gate (found by 06-07, 2026-12-23)

`gate.fish --full` fails on `osv-scanner` and `trivy-fs` with one finding: `tomcat-embed-core` 11.0.27 in `services/console-server/gradle.lockfile`, CVE-2026-118028 (GHSA-hjgg-fgrg-v37h, 9.1), fixed in 11.0.29. The lockfile has not changed since 2026-12-19, so no plan of this phase brought it. The version is Spring Boot 4.2.0's managed one. Whether the console's configuration is exposed was not looked into; the advisory's title names `RewriteValve`. The push workflow runs the same scans, so a push is expected to fail on it.
