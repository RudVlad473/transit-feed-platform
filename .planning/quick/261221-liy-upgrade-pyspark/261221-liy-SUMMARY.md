---
phase: quick-261221-liy
plan: 01
subsystem: refinement-processor
tags: [pyspark, spark-4.1.4, socket-leak, supply-chain]
status: complete
key-files:
  modified:
    - services/refinement-processor/pyproject.toml
    - uv.lock
    - services/refinement-processor/Dockerfile
    - services/refinement-processor/src/refinement_processor/tests/integration/test_cleaning_integration.py
    - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress.py
    - shared/configs/supply-chain/.trivyignore.yaml
    - docs/stack/CONVENTIONS.md
    - docs/rushmore/entity-router.md
    - docs/adr/tech/0004-historical-writer-pyspark-iceberg.md
    - docs/adr/tech/0018-live-cleaning-pyspark.md
actuals:
  tokens: 6419
  tasks: 5
  commits: 1
commits: 1
plan_head_before: a8d8e6baf3cc7e249ac2981d4ab252db54530164
plan_head_after: 0c73d981567dc8455d520392533be878c2fd19f8
metrics:
  completed: 2026-12-21
---

# Quick 261221-liy: upgrade PySpark to 4.1.4 Summary

The processor runs PySpark 4.1.4, which closes the socket that `transformWithState`'s state server left open on every batch (SPARK-58932). Deployed to nonprod; not pushed, not on prod.

## Commit

- `0c73d981` fix: pin, lock, connector jars, test, accepted findings, version statements, debug note

## Adopted versions

Adopted under the conditions of `docs/engineering-practices/SECURITY.md`, "Adopting a new version".

| Artifact | Old to new | Source, released | Checked against |
| --- | --- | --- | --- |
| `pyspark` | 4.1.3 to 4.1.4 | PyPI, 2026-10-27 | PyPI sha256 `bcbd5e18...`, also in `uv.lock` |
| `spark-sql-kafka-0-10_2.13` | 4.1.3 to 4.1.4 | Maven Central, 2026-10-22 | Central `.sha1`, Apache `.asc` |
| `spark-avro_2.13` | 4.1.3 to 4.1.4 | Maven Central, 2026-10-22 | Central `.sha1`, Apache `.asc` |
| `spark-token-provider-kafka-0-10_2.13` | 4.1.3 to 4.1.4 | Maven Central, 2026-10-22 | Central `.sha1`, Apache `.asc` |

The `.asc` signatures verify against `downloads.apache.org/spark/KEYS`; the signing key is not certified in a local web of trust.

- JIRA SPARK-58932: Resolved, Fixed, fix versions 4.3.0, 4.2.1, 4.1.4. The `v4.1.3...v4.1.4` diff of the state server closes the accepted socket.
- The sdist's 286 top-level jars equal 4.1.3's apart from the Spark version, so the Dockerfile's list of replaced jars is unchanged. `py4j` is unchanged.

## Verification

- Red: the new case on an image of 4.1.3 (built from `a8d8e6ba`) failed with `17 == 0`. Green: the same case on 4.1.4 passed.
- Unit suite: 141 passed. Integration suite: 36 passed. After it, the new case was reworded to also require an established loopback socket; the 8 cleaning cases then passed again.
- `mise run gate:fast` and the pre-commit hook passed.
- `gate.fish --scan`: `osv-scanner`, `trivy-fs`, `trivy-licences`, `build-images` and `trivy-images` passed. `trivy-remote-images` **failed**, see Open.
- Nonprod: deployed, pod reports PySpark 4.1.4. Live feed on 15:13:16 to 15:19:44 UTC.

| UTC | Batch | CLOSE_WAIT | Open files |
| --- | --- | --- | --- |
| 15:13:21 | 6 | 0 | 381 |
| 15:14:17 | 21 | 0 | 379 |
| 15:15:14 | 39 | 0 | 382 |
| 15:16:10 | 58 | 0 | 376 |
| 15:17:06 | 77 | 0 | 375 |
| 15:18:03 | 96 | 0 | 374 |
| 15:18:59 | 116 | 0 | 377 |

- Live cleaning took 18 to 21 batches and about 87,000 to 91,000 rows a minute after the first two minutes, mean batch 2.8 to 3.3 s.
- No ERROR, exception or traceback in the pod's log; no restart. One startup warning, `TransformWithStateInPySparkStateServer: No more data to read from the socket`, a line 4.1.4 does not add.
- Afterwards: `live-feed` false, ingest on `mosquitto`, the switch-off timer `pyspark-trial-off` stopped.

## Not verified

- Batch time staying flat over hours. The run was about 6 minutes of live feed. The check for after release is in the debug note: on the live feed for 6 h, `wal_commit_ms`, `commit_offsets_ms` and `trigger_execution_ms` stay flat.
- Anything on prod. Prod still runs 4.1.3 and still leaks.

## Open

- `trivy-remote-images` reports fixable HIGH findings in third-party images (SeaweedFS, Schema Registry, Flipt, Fluent Bit, Traefik, Prometheus, Strimzi Kafka and operator). This task changed none of those images or their accepted entries. The same step was not run on the earlier commit.
- `build/261221-falls-behind/` is kept: the debug note says to delete it once the fix is verified, which the hours-long run would do.

## Deviations from Plan

- `.trivyignore.yaml`: the accepted findings for shaded jars named `spark-core` and `spark-network-common` 4.1.3 files; they now name 4.1.4, which shades the same Jetty 11.0.26.
- **The reviews were not independent.** This executor had no tool for starting subagents, so the same agent wrote and reviewed. A second reviewer is open.
  - `rushmore` review: 0 findings (X-01 to X-08, EP-01 to EP-17, Section 1; no production unit added).
  - `review-comments`: 5 comments graded, all `keep`, by `claude-sonnet-5-5`. The case's comments were reworded afterwards and judged by reading.
  - `review-tests`: only the new case, by reading; no mutation run and no parsimony ledger. Rule 4 not applicable (no production function changed). It led to the established-socket precondition.

## Self-Check: PASSED

- FOUND: `0c73d981` is an ancestor of HEAD.
- FOUND: the listed files are in that commit's diff.
