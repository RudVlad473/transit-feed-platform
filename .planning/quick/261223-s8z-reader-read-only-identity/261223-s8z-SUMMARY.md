---
phase: quick-261223-s8z
plan: 01
subsystem: security
tags: [seaweedfs, iceberg, kubernetes, identity, history-reader]
status: complete
requires:
  - phase: 06-history-in-the-ui
    provides: the history reader Deployment and the SeaweedFS history store
provides:
  - identity history-reader on the history store, which reads the bucket history and changes nothing in it
  - Secret history-reader-credentials, made by the nonprod deploy and by prod:bootstrap
  - integration test that holds the refusals against the pinned image and the deployed identity file
affects: [06-09, 06-11, 06-14, prod release of Phase 6]
key-files:
  created:
    - deploy/base/seaweedfs/s3.json
    - services/refinement-processor/src/refinement_processor/tests/integration/test_history_store_identity_integration.py
  modified:
    - deploy/base/seaweedfs/deployment.yaml
    - deploy/base/seaweedfs/kustomization.yaml
    - deploy/base/seaweedfs/networkpolicy.yaml
    - deploy/base/refinement-processor/deployment-history-reader.yaml
    - deploy/base/refinement-processor/networkpolicy-history-reader.yaml
    - deploy/base/refinement-processor/kustomization.yaml
    - scripts/cluster/lifecycle/history_store.fish
    - scripts/cluster/lifecycle/deploy.fish
    - scripts/cluster/lifecycle/prod_bootstrap.fish
    - services/refinement-processor/src/refinement_processor/tests/integration/conftest.py
    - docs/engineering-practices/SECURITY.md
    - docs/engineering-practices/PROD.md
    - docs/engineering-practices/NONPROD.md
    - docs/engineering-practices/CONSTITUTION.md
key-decisions:
  - "The history reader has its own identity with two actions, Read:history and s3tables:GetTable:history, and no account field"
  - "The store reads the reader's two variables as optional, so a missing Secret locks out the reader alone and not the store"
duration: 1h45m
completed: 2026-12-24
actuals:
  tokens: 6562
  tasks: 3
  commits: 4
commits: 4
plan_head_before: 9cea93e80e38587f2eb51b46741b57934054e960
plan_head_after: 384c68ac888a750f2f9a371818048411a1ab7818
---

# Quick 261223-s8z: The history reader's read-only identity Summary

The history reader now has keys of its own on SeaweedFS that load tables and read the bucket `history`; on nonprod its
table commit, table create, PUT and DELETE were each answered 403, while the processor and the upkeep write as before.

A defect found on the way, older than this work, needs a decision before Phase 6 is pushed: the reader stops answering
when its catalog token expires (first item under "For the coordinator").

## Commits

| Task | Commit | What |
| ---- | ------ | ---- |
| 1 | 0eccf4c5 | the identity file, its mount and argument, the integration test |
| 2 | 342b7bbf | the reader's Secret, both Secrets in `history_store.fish`, the reader's Deployment |
| 3 | a5b12bdd | SECURITY, PROD, NONPROD, CONSTITUTION, the open Phase 6 plans, the todo moved to completed |
| review | 384c68ac | what the reviews named in comments and in one runbook paragraph |

## Task 1: the test fails without the identity and with each widening

| State of the deployed file | Result of the 9 cases |
| --- | --- |
| keys and port in the fixture, no file and no argument | 9 of 9 failed (2 failed, 7 errors): the reader's token request 401, S3 read 403 |
| as committed | 9 passed |
| with `s3tables:*` added | 4 failed, 5 passed (commit, create, drop, refused commit) |
| with `Write:history` added | 3 failed, 6 passed (put, delete, refused put) |

A security finding relayed during the run reported `s3tables:*` in `s3.json`. That was the plan's deliberate temporary
step for the third row. It was removed before the commit: the committed file holds `Read:history` and
`s3tables:GetTable:history` only. The test failed with the wildcard and passed without it, so it covers table writes.

## Task 2: proof on nonprod (2026-12-24)

- Deploy of the working tree: exit 0 after 142 s.
- The admin's Secret kept the same UID and resourceVersion 405500. The two Secrets hold different key ids. A second run
  of `create_history_credentials` over both ended 0 and changed neither.
- The reader's pod was Ready and its Deployment names `history-reader-credentials` alone.
- An old moment (vehicle 9000/90628 at 2026-12-24T14:22:17Z) was answered with the identical entry before and after. A
  second vehicle published after the restart (9000/90419) was answered too. Plan 06-08 has not landed, so there was no
  270 s wait.
- With the reader's keys: table load 200, metadata file read 200, commit 403, create 403, PUT 403, DELETE 403. The
  admin's reads afterwards: metadata location unchanged, property absent, probe object 404, probe table 404.
- Upkeep for 2026-12-23: the rerun Job completed in 2m13s with every step for both tables and no 401 or 403. The
  processor's and the reader's logs held no authorization error at that time.
- A scan for the four key values found no line under `build/` or in tracked files.

## Checks

- `gate:fast` passed after each task, and again after the review fixes.
- refinement-processor unit suite: 151 passed, 46 deselected.
- `gate.fish --full --part processor-integration`, whole suite, after the review fixes (seed 178167430): **failed**, 14
  failed and 32 passed in 43 min. The failures are one case of `test_history_coupling_integration.py` and 13 of
  `test_history_integration.py`, all with Spark's `Python worker failed to connect back`; the load average was 7 to 12 on
  4 CPUs near the end. The same message is in `.planning/phases/05-history-capture/deferred-items.md` (2026-12-14, cause
  unknown) and in quick 261220's gate-speed summary.
- Rerun of those two files alone (seed 1847900115): 15 passed in 8 min. The 14 failed cases are among them, so each of
  the 46 has passed with this change, but not all in one run. The cause of the worker failure was not found, and the
  whole suite was not run on the base commit to compare.

## Further write paths (tried, not held by a test)

18 more write requests with the reader's test keys against the pinned image and the deployed file. None changed anything.

- S3, 10: batch delete answered 200 with AccessDenied for the key and the object stayed; multipart start, copy, object
  tag, object ACL, bucket policy, lifecycle, versioning, new bucket and bucket delete answered 403.
- Catalog, 8: rename, register, multi-table commit, drop with purge, create namespace and create view answered 403. Drop
  namespace and namespace properties answered 404; the admin's read afterwards showed the namespace without the property.

## Review

**rushmore review, over 9cea93e8..a5b12bdd:** no BLOCKER or ERROR finding.

| Finding | State |
| --- | --- |
| X-03 (WARNING): the refusal case holds two writes, the reader's and the admin's, in one act | kept: the plan counts a refusal only beside the admin's success with the same request |
| EP-17: `HISTORY_READER_ENVIRONMENT` in `conftest.py` has no user until 06-09 | kept: the plan asks for it |
| EP-08: one `noqa` reason cut to "http" | fixed, 384c68ac |
| EP-03: PROD.md stated the forgotten-bootstrap case as fact though untried | fixed, 384c68ac |

**review-tests** (Depth Full, Mode Tagged, `docs/stack/CONVENTIONS.md`; calibration: the strong-suite verdict and the
parsimony examples), on a disposable copy that was removed afterwards:

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1 black box | PASS | statuses and the catalog's own answers only |
| 2 negative to positive | PASS | 7 runtime cases refused to 2 allowed |
| 3 boundaries | PARTIAL | no case pins that `Read` is scoped to the bucket `history`; the store holds that one bucket |
| 4 mutation | NOT APPLICABLE | no production function changed; the config was widened by hand twice (table above) |
| 5 assertion depth | PASS | literal statuses |
| 6 independence | PASS | 9 passed in fixed order and with seeds 3150674025 and 3060640095 |
| 7 oracle provenance | PASS | the refused-commit case compares with the location read before the act, a before/after check |

Parsimony, judged by reading, pattern `^\s*def test_`: B=5, S=0, M=0, D=0. No simulation suite (the real pinned image),
no parametrisable group. One behaviour test per case, shape pinned once per document. Cost: C1 fails on the letter (each
S3 request starts a `curl`, each catalog request logs in); the file ran in 13 to 38 s, so it was left. C2 to C4 pass, C5
does not apply.

**review-comments, against 9cea93e8:** 25 units graded inline by claude-sonnet-5-6; one `rewrite` (rule 7, port numbers
copied into a docstring), applied. The skill does not parse fish: the three fish files were read by hand and the header of
`history_store.fish` was rewritten. The rewritten units were not re-recorded in the skill's ledger, so its `verify` step
did not finish.

## Deviations from Plan

1. **[Rule 3 - Blocking] ruff S310 on the test's HTTP requests.** `get_from_processor` was split into `answer_to` plus
   the GET, so the test reuses one helper, with a `noqa` and its reason on each line. Commit 0eccf4c5.
2. **[Rule 2 - Missing check] The refusal cases could pass vacuously.** A `readable_table` fixture first shows the reader
   can load and read that table, so a 403 refuses the write and not the reader. Commit 0eccf4c5.
3. **[Rule 3 - Blocking] The reading before the deploy answered 503** (the expired token below). `history-reader` was
   restarted on nonprod, then the reading was taken.
4. **[Rule 3 - Blocking] gitleaks failed once** on a Kubernetes UID in a log of this run. The log was trashed.
5. **Extra check** for "with the reader's Secret missing the store still starts": the pinned image with `s3.json` and no
   reader variables served the admin (login, namespace, table and PUT 200), answered 401 to the reader's test keys and to
   the unexpanded reference strings as keys (403 to a signed GET with them), and warned that it dropped the credential.
6. PROD.md also says what happens to the `services` and `front` stages if the bootstrap is forgotten.

**One breach of the Keys rule.** The store's startup log on nonprod prints the admin's access key id, and I displayed
that log once without redacting it. The secret access key was not shown. No key was written to a file or passed as an
argument.

## Changed on nonprod

The working tree was deployed (before 384c68ac, which changes comments and documents only), `history-reader` was
restarted once before that, the Secret `history-reader-credentials` now exists, three test vehicles were published
(9000/91629, 90628, 90419) and the upkeep ran for 2026-12-23. `live-feed` was not switched on. `hsl-prod` was not touched,
`prod:bootstrap` was not run and nothing was pushed.

## Not verified

- Prod's `prod:bootstrap` step, and anything on `hsl-prod`.
- CI: its `curl` version differs from this machine's, and nothing is pushed.
- A Kubernetes start with the reader's Secret missing: tried only with the image in Docker.
- The bucket scope of `Read:history` against a second bucket.

## For the coordinator

1. **Defect, not fixed here (the plan allows no Python change): the history reader's catalog token is never renewed.**
   Reproduced on 2026-12-24: the reader pod started at 14:24:23Z, with its new keys, answered
   `/api/v1/history-moments` with HTTP 503 at 15:26:01Z and logged `Unauthorized_401 "Bearer token is invalid or
   expired"`. The pod stayed Ready with 0 restarts, so Kubernetes does not restart it. The reader started on 2026-12-23
   with the admin keys, before any change here, failed the same way. SeaweedFS gives the token 3600 s and DuckDB takes it
   once, at ATTACH. Every history request of a reader older than that fails, in prod too once Phase 6 is pushed; the
   refresh thread planned in 06-11 would use the same catalog connection (read from the plan, not tried). Nonprod's
   reader is in this state now. Suggested todo: "[reliability] The history reader renews its catalog token, or attaches
   again when it expires, with a test that fails on an expired token. Before Phase 6 is pushed."
2. Before Phase 6 is pushed, run `mise run prod:bootstrap` once, or the history reader's pod will not start in prod.
3. STATE.md: the pending-todo line "[2026-12-23] [security] Give the history reader a read-only identity on the history
   store" (line 641) is done by quick 261223-s8z; the todo file is now under `.planning/todos/completed/`.
4. STATE.md quick-task row: `261223-s8z | Give the history reader a read-only identity on the history store |
   2026-12-24 | 384c68ac`.
5. STATE.md decisions: the two entries of `key-decisions` above.
6. `BATCH.json` is left uncommitted. The todo `split-the-refinement-processor-by-pod` was modified by someone else during
   the run and is in bb90d9f7, which is not a commit of this item.

## Self-Check: PASSED

The created files and the moved todo exist, and 0eccf4c5, 342b7bbf, a5b12bdd and 384c68ac are ancestors of HEAD. This
checks that they are there; the failed whole-suite run above stands.
