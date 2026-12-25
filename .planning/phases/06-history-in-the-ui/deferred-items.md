<!-- markdownlint-disable MD013 -->
<!-- The repository's documents keep one paragraph per line. -->

# Phase 6 deferred items

Found while executing this phase's plans, outside their scope, and not fixed.

## Prod's processor was evicted twice after release 0.32.0 (found by 06-01, 2026-12-22)

Read on prod, read-only: `refinement-processor-584b759d99-qfbzl` (created 2026-12-21T15:37Z) and `-rjnpf` (created 2026-12-22T00:32Z) both ended `Evicted`, "Usage of EmptyDir volume \"checkpoint\" exceeds the limit \"512Mi\"". `rjnpf` was evicted at 11:56:01Z on 12-22 and `-mkblj` replaced it. No cause was looked for, and no alert exists for it (C-045).

Read again by 06-14 on 2026-12-25 16:09: seven `Evicted` pods of the same kind were there (started 12-21 to 12-24), so it goes on.

## console-server's image can no longer be built from a clean cache (found by 06-14, 2026-12-25)

The final stage of `services/console-server/Dockerfile` pins `libc6`, `libc-bin` and `locales` at `2.35-0ubuntu3.19`, and Ubuntu's mirrors no longer serve that version: `2.35-0ubuntu3.20` replaced it (jammy-security, 2026-12-23T21:45:06Z). On GitHub `gate`'s `images` job and its three `processor-integration` shards fail on it (run 51810574412), so no push to `main` can release. This machine still builds from its cached layer. The pin was not moved: `3.20` was two days old, under the 7 days of [SECURITY.md](../../../docs/engineering-practices/SECURITY.md#adopting-a-new-version).

**Resolved (2026-12-25):** the three packages are pinned at `3.20`, recorded in SECURITY.md as an exception to the adoption age (`05c95f4d`: `docker build --no-cache` passes, trivy 0 findings). Not yet run on GitHub: nothing has been pushed since.

## Two Critical advisories against the processor image's `kafka-clients` fail `gate:images` (found by 06-14, 2026-12-25)

`trivy-images` on `refinement-processor:dev`: CVE-2026-111108 and CVE-2026-111115 in `pyspark/jars/kafka-clients-3.9.2.jar`, fixed in 4.2.2 and 4.3.2, with no 3.9 release listed. Apache's [CVE list](https://kafka.apache.org/community/cve-list/) describes both as a broker running out of memory while it parses a request; the processor uses the jar as a client. Nothing was swapped or accepted: [SECURITY.md](../../../docs/engineering-practices/SECURITY.md#exceptions-to-fix-never-accept) says a standalone jar with a patched release is swapped, the swap is a new major version that needs approval, and whether Spark 4.1.4's Kafka connector works with a 4.x client was not tried. The same list names CVE-2026-114349, whose advice also sets `max.decompressed.message.bytes` on the broker; whether this cluster's brokers set it was not looked at.

**Resolved (2026-12-25):** the jar is swapped for `kafka-clients` 4.3.2 (`0cf54151`: `docker build --no-cache` passes, trivy 0 findings). What the swap leaves open is under "No test keeps the old offset fetching off" below. The broker setting of CVE-2026-114349 is still not looked at.

## One processor adapter module is outside the independence contract (found by 06-14, 2026-12-25)

`adapters/outbound/query_progress/offsets_behind.py` (added by quick task 261223-s8u, `a8475811`) is not listed in the `adapters are independent` contract of `services/refinement-processor/pyproject.toml`. `progress_log.py` imports from it, so listing it as it is would break the contract.

## A Critical advisory against console-server's Tomcat fails the full gate (found by 06-07, 2026-12-23)

`gate.fish --full` fails on `osv-scanner` and `trivy-fs` with one finding: `tomcat-embed-core` 11.0.27 in `services/console-server/gradle.lockfile`, CVE-2026-118028 (GHSA-hjgg-fgrg-v37h, 9.1), fixed in 11.0.29. The lockfile has not changed since 2026-12-19, so no plan of this phase brought it. The version is Spring Boot 4.2.0's managed one. Whether the console's configuration is exposed was not looked into; the advisory's title names `RewriteValve`. The push workflow runs the same scans, so a push is expected to fail on it.

**Resolved (2026-12-25):** Tomcat 11.0.29 is taken (`b0e988c9`).

## console-server's buffer can claim to cover a moment whose reports it does not all hold (found by 06-08 by reading, 2026-12-24)

`RecentPositionsBuffer.covers` follows 06-08's definition, which does not know whether the Kafka replay has finished. While a replay runs, one partition's old reports can arrive before the other's, so a moment can be answered without some Vehicles. A consumer that is rebuilt in the same process after a Kafka failure and whose replay times out seeks to the end, which leaves a hole that `covers` still claims. Neither was reproduced. `StreamBacklogBuffer.momentAt` has no caller yet, so nothing shows it to a user; the plan that first serves it has to decide.

**Settled by 06-12 (2026-12-25):** the buffer covers no moment while a replay runs, and a rebuilt consumer starts its coverage over, so both cases go to the reader (`736c9630`, `06-12-SUMMARY.md`).

## The full gate refuses a worktree under `.worktrees/` (found by 06-12, 2026-12-25)

`no-ignored-source` in `scripts/checks/gate.fish` asks git for ignored files under `services/*/src/**` and `shared/**/src/**`, and git lists a second worktree under `.worktrees/` as `.worktrees/<name>/` in that answer. Every commit is refused while one exists. 06-12 removed its worktree and went on.

## A history-reader integration case failed once on the live path's 30 s deadline (found by 06-11, 2026-12-25)

`test_a_past_moment_holds_the_points_the_live_path_kept` waits `REPORT_TIMEOUT_SECONDS` (30 s) for its last report on the Clean topic. In one run through `gate.fish --full --part processor-integration` the report did not come out; the processor's log shows micro-batches of up to 46 s, and a mutation run of 06-11 shared the machine. The same file then passed 3 of 3 with nothing else running (121 s), on the same image. The wait is 06-09's; whether it should be longer was not looked into.

## The stream's unmount test failed once on GitHub (found at the phase close, 2026-12-25)

`use-vehicle-stream.test.ts`, "closes the stream when the component unmounts", failed once on GitHub and passed 10 of 10 runs locally. Its cause is not known; the earlier failure under load has a [todo](../../todos/pending/2026-12-20-vehicle-stream-unmount-test-fails-under-load.md).

## No test keeps the old offset fetching off (found by the `kafka-clients` swap, 2026-12-25)

With `spark.sql.streaming.kafka.useDeprecatedOffsetFetching` on, the Spark connector calls `Consumer.poll(long)`, which `kafka-clients` 4.3.2 lacks. It is off by default and nothing sets it; only a comment in `services/refinement-processor/Dockerfile` says to leave it off.

## A reader answer with `"vehicles":[null]` may become a 500 (found at the phase close by reading, 2026-12-25)

From reading `console-server`'s handling of the reader's answer only: not reproduced, and no case sends such an answer. The history reader is not known to produce one.

## One upkeep case stays over 3 minutes (`EP-14`, 2026-12-25)

`test_one_upkeep_run_compacts_the_seven_days_up_to_its_date_and_tidies_both_tables` took 262 s run alone, was profiled, and takes 207 s since the two tables' snapshots are made at once. What is left is the containers, the archive, 101 snapshots a table and the upkeep run; 110 s of it is the test body. It runs in `gate.fish --full` only, and its 1500 s limit stays.

## Review warnings left unfixed (06-REVIEW.md and 06-FIX-REVIEW.md, 2026-12-25)

WR-03 and WR-05 to WR-10 of [06-REVIEW.md](06-REVIEW.md), and WR-02 to WR-05 of [06-FIX-REVIEW.md](06-FIX-REVIEW.md). Each is listed in the SUMMARY of the plan that caused it.
