<!-- markdownlint-disable MD013 -->
<!-- The repository's documents keep one paragraph per line. -->

# Phase 6 deferred items

Found while executing this phase's plans, outside their scope, and not fixed.

## Prod's processor was evicted twice after release 0.32.0 (found by 06-01, 2026-12-22)

Read on prod, read-only: `refinement-processor-584b759d99-qfbzl` (created 2026-12-21T15:37Z) and `-rjnpf` (created 2026-12-22T00:32Z) both ended `Evicted`, "Usage of EmptyDir volume \"checkpoint\" exceeds the limit \"512Mi\"". `rjnpf` was evicted at 11:56:01Z on 12-22 and `-mkblj` replaced it. No cause was looked for, and no alert exists for it (C-045).

## A Critical advisory against console-server's Tomcat fails the full gate (found by 06-07, 2026-12-23)

`gate.fish --full` fails on `osv-scanner` and `trivy-fs` with one finding: `tomcat-embed-core` 11.0.27 in `services/console-server/gradle.lockfile`, CVE-2026-118028 (GHSA-hjgg-fgrg-v37h, 9.1), fixed in 11.0.29. The lockfile has not changed since 2026-12-19, so no plan of this phase brought it. The version is Spring Boot 4.2.0's managed one. Whether the console's configuration is exposed was not looked into; the advisory's title names `RewriteValve`. The push workflow runs the same scans, so a push is expected to fail on it.

## console-server's buffer can claim to cover a moment whose reports it does not all hold (found by 06-08 by reading, 2026-12-24)

`RecentPositionsBuffer.covers` follows 06-08's definition, which does not know whether the Kafka replay has finished. While a replay runs, one partition's old reports can arrive before the other's, so a moment can be answered without some Vehicles. A consumer that is rebuilt in the same process after a Kafka failure and whose replay times out seeks to the end, which leaves a hole that `covers` still claims. Neither was reproduced. `StreamBacklogBuffer.momentAt` has no caller yet, so nothing shows it to a user; the plan that first serves it has to decide.

**Settled by 06-12 (2026-12-25):** the buffer covers no moment while a replay runs, and a rebuilt consumer starts its coverage over, so both cases go to the reader (`736c9630`, `06-12-SUMMARY.md`).

## The full gate refuses a worktree under `.worktrees/` (found by 06-12, 2026-12-25)

`no-ignored-source` in `scripts/checks/gate.fish` asks git for ignored files under `services/*/src/**` and `shared/**/src/**`, and git lists a second worktree under `.worktrees/` as `.worktrees/<name>/` in that answer. Every commit is refused while one exists. 06-12 removed its worktree and went on.

## A history-reader integration case failed once on the live path's 30 s deadline (found by 06-11, 2026-12-25)

`test_a_past_moment_holds_the_points_the_live_path_kept` waits `REPORT_TIMEOUT_SECONDS` (30 s) for its last report on the Clean topic. In one run through `gate.fish --full --part processor-integration` the report did not come out; the processor's log shows micro-batches of up to 46 s, and a mutation run of 06-11 shared the machine. The same file then passed 3 of 3 with nothing else running (121 s), on the same image. The wait is 06-09's; whether it should be longer was not looked into.

## `checkstyleMain` fails on three comment blocks of console-server (found by the route rename, 2026-12-25)

`gradlew :console-server:check` stops on "Comment block over 8 lines" in `HaltedVehiclesBuffer.java` (line 20), `RecentPositionsBuffer.java` (line 15) and `BacklogSettingsRecord.java` (line 8), so `gate.fish --full` part `java` fails until they are shortened. The rename did not touch these files; the other checks of `check` passed with `checkstyleMain` excluded.
