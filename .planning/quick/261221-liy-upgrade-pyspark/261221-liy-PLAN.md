---
phase: quick-261221-liy
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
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
autonomous: true
---

# Quick 261221-liy: upgrade PySpark 4.1.3 to 4.1.4

## Objective

Stop the processor's JVM leaking two sockets per micro-batch (SPARK-58932), which makes its batches slower the longer it runs. Diagnosis: `.planning/debug/processor-falls-behind-feed.md`.

## Tasks

1. Confirm that Apache published 4.1.4 and that it holds the fix.
2. Add an integration test on the built image that counts loopback sockets in CLOSE_WAIT after five micro-batches. See it fail on 4.1.3.
3. Raise the pin and `uv.lock`, the three Spark connector jars and their checksums, the accepted-finding paths that name a Spark jar, and the live version statements. See the test pass.
4. Run the unit and integration suites, the image scan and `mise run gate:fast`, then commit.
5. Deploy to nonprod and watch the live feed for a few minutes: batches progress, no errors, CLOSE_WAIT flat.

No push, nothing on prod.
