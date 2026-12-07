---
phase: 03-refinement-processor-live-path
plan: 02
subsystem: infra
tags: [pyspark, structured-streaming, transformWithState, rocksdb, trivy, k3d, spike]

requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 01's pruned refinement-processor image and the one-report cluster spike
provides:
  - "refinement-processor image that passes the trivy gate: 24 shaded-jar findings accepted by path with expiry, the rest removed or swapped"
  - "SPIKE-06 record with Verdict: PASS, two 10-minute runs at 1,200 reports/s"
  - "ADR 0018: PySpark 4.1.3 with transformWithState and the RocksDB state store for live cleaning"
affects: [03-03, 03-07, refinement-processor, constitution]

actuals:
  tokens: 10700
  tasks: 3
  commits: 9
plan_head_before: 984c46ba6cddbe2aa88ef4cafc2c6690f5895837
plan_head_after: 758605f40efb599a8598744ddc5d579715a07c24

tech-stack:
  added: [at.yawk.lz4:lz4-java 1.11.4 (replaces 1.8.1 and org.lz4 1.8.0), guava 33.7.2-jre]
  patterns: ["jar set pinned by ADD --checksum, no downloader", "same-artifact bump rule for approved jars"]

key-files:
  created:
    - docs/spikes/SPIKE-06-pyspark-live-cleaning.md
    - docs/adr/tech/0018-live-cleaning-pyspark.md
  modified:
    - .trivyignore.yaml
    - docs/engineering-practices/CONSTITUTION.md
    - services/refinement-processor/Dockerfile
  deleted:
    - scripts/spikes/ (six files; recover with git show b50bf18:scripts/spikes/<file>)

key-decisions:
  - "Verdict PASS: processor settings are local[2], driver memory 640m, 1 shuffle partition, RocksDB state store, no JVM flags, pod 2Gi request and limit"
  - "lz4-java 1.8.1 -> 1.11.4 (CVE-2025-66566, CVE-2026-106451), adopted under the same-artifact bump rule, 2026-12-06"
  - "Backlog is derived as reports sent minus rows consumed, because Spark's maxOffsetsBehindLatest reads 0 whenever no maxOffsetsPerTrigger is set"
  - "Shaded-jar findings in the refinement-processor image are accepted per D-19 with paths and expiry 2027-05-27"

patterns-established:
  - "A lag measure that a framework reports as 0 by construction is replaced by sent-minus-consumed from the load generator's own rate"

requirements-completed: [SPIKE-06]

coverage:
  - id: D1
    description: "The processor image passes trivy image and OSV-Scanner; each accepted finding is narrowed by paths and expires; the Constitution records the exception"
    requirement: SPIKE-06
    verification:
      - kind: other
        ref: "trivy image --quiet --scanners vuln,secret refinement-processor:dev (exit 0); osv-scanner scan source --config osv-scanner.toml -L uv.lock (exit 0); yq narrowed check printed narrowed-ok"
        status: pass
    human_judgment: false
  - id: D2
    description: "PySpark memory, backlog and latency measured as a pod with the whole stack running at 1,200 reports/s for 10 minutes, twice, ending in Verdict: PASS"
    requirement: SPIKE-06
    verification:
      - kind: other
        ref: "fish scripts/cluster/cluster.fish run -- fish scripts/spikes/live_cleaning_spike.fish load (two runs, verdict=PASS each, exit 0); docs/spikes/SPIKE-06-pyspark-live-cleaning.md"
        status: pass
    human_judgment: false
  - id: D3
    description: "ADR 0018 records PySpark for live cleaning with the measured figures, and the spike code is removed"
    requirement: SPIKE-06
    verification:
      - kind: other
        ref: "grep Verdict line, test -f the ADR, git ls-files scripts/spikes empty: spike-recorded printed"
        status: pass
    human_judgment: false

duration: 65min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 02: SPIKE-06 live cleaning Summary

**PySpark 4.1.3 with transformWithState and RocksDB cleans the live stream at 1,200 reports/s in 1.32 to 1.34 GB (bar 1.5 GB) with a flat backlog and p95 latency of 4.0 to 4.4 s; two runs, no tuning, Verdict: PASS, recorded in SPIKE-06 and ADR 0018.**

## Performance

- **Duration:** about 65 min in this continuation (earlier continuations did Task 1's first half and the load subcommand)
- **Completed:** 2026-12-06
- **Tasks:** 3 of 3
- **Files modified:** 11 outside `.planning/` (412 insertions, 664 deletions over the plan's range, which includes two unrelated commits below)

## Accomplishments

- The refinement-processor image scans clean: `trivy image` and OSV-Scanner both exit 0, and all 16 `.trivyignore.yaml` entries for the image name `refinement-processor` carry `paths`, a `statement` and `expired_at` 2027-05-27 (check printed `narrowed-ok`).
- Finding counts for Task 1, taken from the commit messages of the earlier continuations and not recounted: 42 findings with a fix on the pruned image; 16 removed by deleting `connect-repl/`; 2 fixed by swapping guava 33.4.8 to 33.7.2-jre and lz4-java 1.8.0 to a patched release; 24 accepted in 16 entries (hadoop-client-runtime, parquet-jackson, spark-core, spark-network-common). Base layers (Debian 12.15) report 0, and OSV-Scanner on `uv.lock` reports no issues. After this plan's last scan: 0 findings.
- SPIKE-06 measured twice with identical settings. Run 1: `memory.peak` 1,315,422,208 B, working set 1,238,122,496 B, backlog 3,966 at minute 1 and 2,502 at minute 10, p95 4,376 ms. Run 2: 1,339,289,600 B, 1,257,897,984 B, 3,208 and 2,386, p95 3,997 ms. Send rate 1,200.0 reports/s both times, no restart of the live ingest or console-server pod.
- ADR 0018 written and the six spike files removed in one commit; `clean` ran with exit 0 first and left no spike topic, subject or pod.

## Task Commits

1. **Task 1: Accept what cannot be fixed in the Spark image (D-19)** - `bda49c7` (connect-repl deleted, 24 findings accepted, Constitution Section 4), `3e39188` (orchestrator: jars pinned by `ADD --checksum`, downloader deleted), `6dc418b` (guava and lz4 swap), `31086dd` (lz4-java 1.8.1 to 1.11.4)
2. **Task 2: Measure memory, lag and latency under load** - `cac9ec2` (`load` subcommand, load pod, latency reader), `b50bf18` (backlog reading fixed after run 1)
3. **Task 3: Record the spike, write ADR 0018, remove the spike code** - `758605f`

The plan's range (`plan_head_before` to `plan_head_after`) also contains `827d638` and `0d70981`, two `docs(todo)` commits made outside this plan; `commits: 9` is the measured count of the range, 7 of which belong to the plan.

**Plan metadata:** the docs commit that adds this file and the state updates.

## Files Created/Modified

- `docs/spikes/SPIKE-06-pyspark-live-cleaning.md` - the measurement, both runs, the definitions, the verdict line and the settings the processor takes over
- `docs/adr/tech/0018-live-cleaning-pyspark.md` - the engine decision with the figures and the unwind trigger
- `.trivyignore.yaml`, `docs/engineering-practices/CONSTITUTION.md` - the accepted shaded-jar findings and the Section 4 exception
- `services/refinement-processor/Dockerfile` - connect-repl removed, patched guava and lz4-java 1.11.4 pinned by checksum

## Decisions Made

- PASS on the first settings: the processor starts from `local[2]`, `--driver-memory 640m`, one shuffle partition, `RocksDBStateStoreProvider`, no JVM flags, a 2Gi request and limit.
- lz4-java moves to 1.11.4 under the standing same-artifact bump rule the user approved on 2026-12-06 (same group and name, same registry, release at least 7 days old, hash-pinned, scanned clean, recorded old to new with the reason). Central's Last-Modified for the jar is 2026-09-25 (72 days); SHA-256 `58c8e0b8...e17325` matched Central's `.sha1`; trivy showed 0 HIGH/CRITICAL; the one-report run read a record with `rule_version`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The load run's lag reading was always 0**
- **Found during:** Task 2, after run 1 printed `verdict=PASS`
- **Issue:** The script read Spark's `maxOffsetsBehindLatest`, which is 0 in all 249 batches. With no `maxOffsetsPerTrigger` a batch ends at the latest offset fetched when it is planned (my reading, not separately tested), so the plan's "backlog growth at most 2,400" test could not fail.
- **Fix:** The `load` subcommand now derives the backlog per minute as 1,200 times the seconds since the replay started (capped at the total) minus the rows each batch read, using the log's sub-second timestamps, and prints Spark's reading beside it. Run 1's figures were recomputed from its saved log with the same formula and are labelled as derived in the record; run 2 printed them directly.
- **Files modified:** `scripts/spikes/live_cleaning_spike.fish` (deleted later in the same plan)
- **Verification:** run 2 printed 3,208, 3,589, 2,935, 3,085, 3,127, 3,093, 2,773, 3,068, 2,938 and 2,386; the derived run 1 row agrees in level and trend.
- **Committed in:** `b50bf18`
- **Regression test:** none; the script was throwaway code removed in the same plan, so a test would outlive what it holds.

**2. [Rule 3 - Blocking, resolved by the user's decision] lz4-java 1.8.1 still carries two CVEs**
- **Found during:** Task 1
- **Issue:** The approved 1.8.1 jar has CVE-2025-66566 and CVE-2026-106451; a patched standalone jar exists (1.11.4), outside plan 01's approval.
- **Fix:** returned a decision checkpoint; the user approved 1.11.4 under the same-artifact bump rule (see Decisions Made). Rebuilt, rescanned (image clean) and re-ran the one-report job.
- **Files modified:** `services/refinement-processor/Dockerfile`
- **Committed in:** `31086dd`

**3. [Plan wording] Six spike files were deleted, not four**
- The plan names four files under `scripts/spikes/`; the load work added a latency reader and a load pod manifest. The task's own verify (`git ls-files scripts/spikes` empty) needs all six gone.
- **Committed in:** `758605f`

---

**Total deviations:** 3 (1 Rule 1, 1 Rule 3 resolved by the user, 1 scope note)
**Impact on plan:** None on the verdict. Deviation 1 changed what the PASS rests on for lag and added a second run, which also gave the only measure of run-to-run spread.

## Issues Encountered

- A smoke attempt in an earlier continuation died with "Python worker failed to connect back" while the cluster was being paused. It did not recur in either counted run, each of which ran inside one `cluster.fish run` call.
- The 20 s smoke run's p95 of about 14 s was JVM start-up and the first batches; the 10-minute runs read 4.0 to 4.4 s.
- Run 1's script verdict rested on the vacuous zero lag reading (Deviation 1); the PASS holds on the derived backlog, which is why the record says so in the same place as the figures.

## Known Stubs

None. The only throwaway code, `scripts/spikes/`, is deleted.

## Threat Flags

None. The spike pod ran the hardened baseline, exposed no Service and was removed (`clean` exit 0); T-03-04 to T-03-06 and T-03-SC are met by the narrowed expiring acceptances, the memory precondition (4,159 and 4,670 MB available) and the single approved bump.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 03 and later can write `refinement-processor` against the engine ADR 0018 fixes and the settings in the record.
- Two concerns, both in the record: memory has 160 to 185 MB of margin (about 11%) before the real processor adds reference data, metrics and real schemas; and p95 latency to the output topic of 4.0 to 4.4 s leaves 0.6 to 1.0 s of D-09's 5 s for the console-server leg, which was not measured.
- Phase verification still owes `/review-tests`, `/rushmore review` and `/review-comments` over the phase's diff, and `rushmore update` before shipping (the plan touched deploy tooling, the Dockerfile and Constitution Section 4).

## Self-Check: PASSED

Files found: the record, ADR 0018 and this summary; `scripts/spikes/` is gone. Commits found on HEAD: `bda49c7`, `3e39188`, `6dc418b`, `31086dd`, `cac9ec2`, `b50bf18`, `758605f`.

---
*Phase: 03-refinement-processor-live-path*
*Completed: 2026-12-06*

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W17: ADR-tech-0018, exit cost, still says the processor is not written yet.
