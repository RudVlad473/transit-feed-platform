---
phase: 05-history-capture
plan: 08
subsystem: infra
tags: [iceberg, pyspark, seaweedfs, iceberg-rest, sigv4, trivy, kubernetes, secrets]

requires:
  - phase: 05-history-capture
    provides: "05-01: approval of the two Iceberg jars (Q2, D-14); 05-07: SeaweedFS with the history bucket and the Secret seaweedfs-credentials"
provides:
  - "iceberg-spark-runtime-4.1_2.13 and iceberg-aws-bundle 1.12.0 in the processor image, pinned by SHA-256 and held to pyspark by a test"
  - "create_session(settings): the Iceberg REST catalog lake when CATALOG_URI is set, with the keys taken from the environment by the AWS SDK"
  - "Processor pod on nonprod with CATALOG_URI, S3_ENDPOINT, both keys from the Secret and the claim refinement-processor-archive"
  - "Commit seam of SPIKE-05 recorded: one row written through the catalog and read by DuckDB"
affects: [05-09, 05-10, 05-11, 05-13]

# estimateTokens scale: chars/4 of the diff from plan_head_before, .planning excluded.
actuals:
  tokens: 8133
  tasks: 3
  commits: 6
commits: 6
plan_head_before: a401665d3edd1be2c01f42cd754cba909e89d2a7
plan_head_after: 067dbdd334463796610152c97f341f49c147637e

tech-stack:
  added: ["org.apache.iceberg:iceberg-spark-runtime-4.1_2.13 1.12.0", "org.apache.iceberg:iceberg-aws-bundle 1.12.0"]
  patterns:
    - "A secret never becomes a Spark option: PySpark puts every option on the JVM's command line, so the SDK reads keys from the environment"

key-files:
  created:
    - services/refinement-processor/src/refinement_processor/tests/test_iceberg_pins.py
    - services/refinement-processor/src/refinement_processor/tests/test_session_secrets_integration.py
    - services/refinement-processor/src/refinement_processor/adapters/tests/test_spark_session.py
    - deploy/base/refinement-processor/pvc.yaml
  modified:
    - services/refinement-processor/Dockerfile
    - services/refinement-processor/src/refinement_processor/adapters/spark_session.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/tests/test_settings.py
    - services/refinement-processor/README.md
    - deploy/base/refinement-processor/deployment.yaml
    - deploy/base/refinement-processor/kustomization.yaml
    - .trivyignore.yaml
    - docs/spikes/SPIKE-05-iceberg-seams.md

key-decisions:
  - "The lake catalog gets no key options: Iceberg's SigV4 signer and S3FileIO read AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY from the inherited environment; the settings still require both when CATALOG_URI is set"
  - "Settings.archive_checkpoint_dir is not added: nothing reads it yet (EP-17); plan 05-10 adds it with its first reader"

# Copied from the plan. Neither is marked complete: 05-17 also declares HIST-04 and 05-09 SPIKE-05.
requirements-completed: [HIST-04, SPIKE-05]

coverage:
  - id: D1
    description: "The two Iceberg jars are in the image by checksum and cannot drift from the pyspark pin unnoticed"
    requirement: "HIST-04"
    verification:
      - kind: unit
        ref: "services/refinement-processor/src/refinement_processor/tests/test_iceberg_pins.py"
        status: pass
      - kind: other
        ref: "mise run gate:images (exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The session knows the lake catalog, and one row committed through nonprod's catalog is read back by DuckDB"
    requirement: "SPIKE-05"
    verification:
      - kind: unit
        ref: "tests/test_settings.py and adapters/tests/test_spark_session.py"
        status: pass
      - kind: manual_procedural
        ref: "docs/spikes/SPIKE-05-iceberg-seams.md, section Commit seam (Spark and DuckDB 0 then 1)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Neither key of the history store is on the JVM's command line"
    requirement: "HIST-04"
    verification:
      - kind: integration
        ref: "tests/test_session_secrets_integration.py#test_the_session_keeps_the_store_keys_off_the_jvm_command_line"
        status: pass
      - kind: manual_procedural
        ref: "kubectl exec deploy/refinement-processor: 0 key values on the JVM command line"
        status: pass
    human_judgment: false
  - id: D4
    description: "The pod on nonprod reaches the store by its configured addresses, mounts the archive claim, and the live path still works"
    requirement: "SPIKE-05"
    verification:
      - kind: e2e
        ref: "mise run browser:page-load (11 passed)"
        status: pass
      - kind: manual_procedural
        ref: "kubectl get pvc: Bound; TCP connects from the pod to 8181 and 8333; 8 vehicle-position events for a published scenario"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 8: Iceberg in the processor and the commit seam Summary

**The processor image carries Iceberg 1.12.0 pinned to pyspark's Spark minor, its session commits through nonprod's SeaweedFS catalog with DuckDB reading the same rows, the store's keys stay off the JVM's command line, and the pod has the archive claim.**

## Performance

- **Duration:** 40 min
- **Started:** 2026-12-14T14:15:16Z
- **Completed:** 2026-12-14T14:55:00Z
- **Tasks:** 3 of 3
- **Files modified:** 15

## Accomplishments

- Both jars are added with `ADD --checksum` and the hashes approved in 05-01. The runtime jar's six shaded findings (jackson five, guava one) are accepted in `.trivyignore.yaml` until 2027-03-31 (D-14). No other new finding appeared.
- **Pin test, failing direction:** on the unchanged Dockerfile all three cases failed (no runtime jar). Over scratch copies it failed with `'4.0' == '4.1'`, `'2.12' == '2.13'` and `'1.11.0' == '1.12.0'`.
- **Commit seam:** from the built image through a port-forward, Spark and DuckDB 1.5.6 both read 0 rows from `lake.spike.seam` before the insert and 1 after.
- **On nonprod:** the processor pod is 1/1 Running with 0 restarts, `refinement-processor-archive` is Bound (2Gi), the pod connects to both store ports and its JVM holds neither key value. The live query's checkpoint stays an `emptyDir`.
- **Live path:** with `burst-with-duplicates.json` published (10 messages), the console stream carried 8 `vehicle-position` events. The console reads the processor's clean topic.
- **Page-load project:** exit status 0, 11 passed.

## Task Commits

1. **Task 1: pinned jars and the pin test** - `e7fe050` (test), `5930a91` (feat)
2. **Task 2: the lake catalog and the commit seam** - `ed85ab6` (feat), `b7cd499` (fix: keys off the command line)
3. **Task 3: addresses, keys and the archive claim** - `ac51c17` (feat)
4. **Review of the plan's diff** - `067dbdd` (test)

**Plan metadata:** the commit that adds this file.

## Verification

| Check | Result |
| --- | --- |
| `mise run gate:images` | exit 0 |
| `mise run gate:fast` | exit 0 |
| Processor unit suite | 91 passed |
| Processor integration suite, whole | 11 passed (184 s) |
| `mise run nonprod:deploy` | exit 0 |
| `mise run nonprod:stream` | exit 0 (see Issues) |
| `mise run browser:page-load` | exit 0 |
| `rg -c 'org/apache/iceberg/'` on the Dockerfile | 2 |
| `rg -c 'spark.sql.catalog.lake'` on `spark_session.py` | 11 (at least 10 required) |
| `rg -n emptyDir` on the Deployment | 2 lines |

The tracer feedback gate passed: the Task 2 `<verify>` commands ran again before Task 3.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Security] The store's secret was on the JVM's command line**
- **Found during:** after Task 2, by the automated commit security review (MEDIUM, CWE-214), passed on by the orchestrator
- **Issue:** the plan's "keys from Settings" made four builder options, which PySpark passes to the JVM as `--conf` arguments. Confirmed with marker values: secret and key id twice each in the running JVM's `/proc/<pid>/cmdline`.
- **Fix:** the four options are gone; the AWS SDK's default chain reads the two environment variables. The check that both are present stays.
- **Verification:** the new integration test failed on the unfixed image and passed on the fixed one. Against the real store the fixed session dropped the earlier spike table, created it again, inserted and read; the real values were on the command line 0 times. The chain worked at the first try.
- **Other places checked:** `deploy.fish` pipes the keys on standard input, both Deployments use `secretKeyRef`, and plan 05-13 reaches the keys through `create_session`. Nothing was deployed with the key options.
- **Committed in:** `b7cd499`

**2. [Rule 2 - Missing validation] An incomplete catalog configuration is refused**
- **Found during:** Task 2; its case was added by the test review
- **Fix:** `CATALOG_URI` without `S3_ENDPOINT` or either key raises before a session starts. The case fails for all three with the check disabled.
- **Committed in:** `ed85ab6`, `067dbdd`

### Changed against the plan

**3. `Settings.archive_checkpoint_dir` was not added.** The plan lists it, but nothing reads it in this plan and EP-17 (applied 2026-12-14, after the plan was written) refuses that. The claim is mounted at the planned path. **Plan 05-10 must add the field** when it starts the first archive query.

### Outside `files_modified`

The service README (settings table and the statement that the processor holds no secret), and the two new test files of items 1 and 2.

---

**Total deviations:** 2 auto-fixed (both Rule 2), 1 plan item left out.
**Impact on plan:** one security fix and its test; no scope change.

## Issues Encountered

- **The plan's stream check cannot pass as written.** Nonprod is in test mode, so `mise run nonprod:stream 10` alone showed a backlog event, a heartbeat and no `vehicle-position` line. It was run again for 60 s while `feed:publish` sent a scenario. Later plans that use this check need a publisher beside it.

## Review

Both passes were done by the author, not by an independent reader.

- **rushmore review:** fixed X-06 in `test_settings.py`. Left as warnings: `RUNTIME_URL` and `BUNDLE_URL` are two loose constants in one test file (EP-13), and `HISTORY_WAREHOUSE` is a setting nobody overrides (EP-17, kept as the plan gives it).
- **review-comments:** 16 comments graded, 5 rewritten, `verify` exit 0.
- **review-tests, Light depth:** 11 declarations, all behaviour cases by reading; no mutation tool ran, so rule 4 is `PARTIAL`.

## Not verified

- The deployed pod has the catalog configured but nothing in it has used the catalog: no archive query exists. The commit seam ran on the developer's machine.
- The streaming write, a restart, load and memory are plan 05-09's.

## Notes for later plans

- `05-RESEARCH.md` "Spark catalog configuration" still lists the four key options. Do not copy them.
- DuckDB takes the keys inside `CREATE SECRET`; send that SQL on standard input, not with `-c`.
- `lake.spike.seam` (one row) is left in the history bucket.
- `rushmore update` is due at phase close for the new claim and settings.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

Plan 05-09 can run its archive queries inside the processor on nonprod: the jars, the catalog settings and the claim are in place.

## Self-Check: PASSED

The four created files exist, and `e7fe050`, `5930a91`, `ed85ab6`, `b7cd499`, `ac51c17` and `067dbdd` are ancestors of `HEAD`.

---
*Phase: 05-history-capture*
*Completed: 2026-12-14*

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-04: NetworkPolicy half fixed in quick 261215-sb3; the read-only identity is open
