---
phase: 05-history-capture
plan: 07
subsystem: infra
tags: [seaweedfs, iceberg-rest, s3, networkpolicy, kubernetes, duckdb]

requires:
  - phase: 05-history-capture
    provides: "05-01: approval of SeaweedFS 4.57 by digest (Q3); D-18's waiver of the age rule"
provides:
  - "Deployment and Service seaweedfs in hsl-platform: S3 on 8333, Iceberg REST catalog on 8181, data on the claim seaweedfs-data"
  - "Secret seaweedfs-credentials and table bucket history, each created by the deploy when absent"
  - "NetworkPolicy seaweedfs that admits 8333 and 8181 only"
  - "docs/spikes/SPIKE-05-iceberg-seams.md, started: question and storage readings"
affects: [05-08, 05-09, 05-12, 05-13]

# Same estimateTokens scale (chars/4 of the diff of the three task commits).
actuals:
  tokens: 4856
  tasks: 2
  commits: 3
commits: 3
plan_head_before: 3ecff95fe18c632ae558c8f3a49d07ad4e19bf39
plan_head_after: 4dd38fe58321d904d11986e88a473315a95f5a45

tech-stack:
  added: ["chrislusf/seaweedfs 4.57 (pinned by digest)"]
  patterns:
    - "A runtime credential is made by the deploy when its Secret is absent, and piped to kubectl"
    - "A NetworkPolicy closes a port that no bind flag keeps inside the pod"

key-files:
  created:
    - deploy/base/seaweedfs/deployment.yaml
    - deploy/base/seaweedfs/service.yaml
    - deploy/base/seaweedfs/pvc.yaml
    - deploy/base/seaweedfs/serviceaccount.yaml
    - deploy/base/seaweedfs/networkpolicy.yaml
    - deploy/base/seaweedfs/kustomization.yaml
    - docs/spikes/SPIKE-05-iceberg-seams.md
  modified:
    - deploy/overlays/nonprod/2-platform/kustomization.yaml
    - scripts/cluster/lifecycle/deploy.fish

key-decisions:
  - "A NetworkPolicy admits only 8333 and 8181 to SeaweedFS: -s3.ip.bind also opens the S3 gateway's gRPC on 18333 and 4.57 has no flag that binds it apart"
  - "The bucket step matches the line 'Name: history' of s3tables.bucket -list and creates only when it is missing, because creating an existing bucket exits 1"

# Copied from the plan. Neither is complete: later plans declare both.
requirements-completed: [HIST-01, SPIKE-05]

coverage:
  - id: D1
    description: "SeaweedFS runs on nonprod with deploy-time keys and the bucket history; DuckDB attaches s3://history through a port-forward"
    requirement: "HIST-01"
    verification:
      - kind: other
        ref: "mise run nonprod:deploy (exit 0)"
        status: pass
      - kind: manual_procedural
        ref: "duckdb -bail: ATTACH 's3://history' and SHOW ALL TABLES through kubectl port-forward (exit 0; wrong secret exit 1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A second deploy creates no key and no bucket"
    requirement: "SPIKE-05"
    verification:
      - kind: manual_procedural
        ref: "second mise run nonprod:deploy; Secret UID and resourceVersion unchanged; s3tables.bucket -list shows history once"
        status: pass
    human_judgment: false
  - id: D3
    description: "From another pod only 8333 and 8181 of SeaweedFS answer"
    requirement: "HIST-01"
    verification:
      - kind: manual_procedural
        ref: "kubectl exec deploy/mosquitto -- nc -z -w 3, with the NetworkPolicy and with it deleted"
        status: pass
    human_judgment: false
  - id: D4
    description: "The spike record holds its question, the image digest, the port check, the bucket check, restarts and idle memory"
    requirement: "SPIKE-05"
    verification:
      - kind: other
        ref: "rg -n '^## Question' docs/spikes/SPIKE-05-iceberg-seams.md"
        status: pass
    human_judgment: false

duration: 21min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 7: SeaweedFS on nonprod with the history bucket Summary

**One `weed server` 4.57 process serves S3 and its Iceberg REST catalog on nonprod with keys made at deploy and the table bucket `history`; DuckDB attaches it through a port-forward, and a NetworkPolicy closes a third port the planned bind flags left open.**

## Performance

- **Duration:** 21 min
- **Started:** 2026-12-14T13:52:47Z
- **Completed:** 2026-12-14T14:13:48Z
- **Tasks:** 2 of 2
- **Files modified:** 9

## Accomplishments

- The deploy went from 12 to 13 stages: the Secret `seaweedfs-credentials` before the platform apply, the rollout wait, then "history bucket". The first deploy printed `secret/seaweedfs-credentials created` and the bucket's ARN.
- **DuckDB attach:** DuckDB 1.5.6 through `kubectl port-forward` of `svc/seaweedfs` (8181, 8333), keys read from the Secret into the one command's environment, `duckdb -bail` with `ATTACH 's3://history' AS lake (TYPE iceberg, ...)` and `SHOW ALL TABLES`: **exit 0**, 0 tables. With a wrong secret it exited 1 (`Unauthorized_401`). An unsigned `GET` answered 403 on both ports.
- **Second deploy:** the "history bucket" stage printed `the table bucket history exists` and created nothing; `weed shell`'s list holds `history` once; the Secret's UID and resourceVersion did not change.
- **Ports from the Mosquitto pod:** 8333 open, 8181 open, 9333 not open, 8888 not open, 8080 not open, 18888 not open. Also 19333 and 18080 not open, and 18333 not open.
- **Page-load project:** exit status 0, 11 passed (53.5 s), after a deploy.
- **Idle memory** at 14:06:13 UTC: working set 182,546,432 bytes, resident 70,234,112, `memory.peak` 215,613,440, limit 512Mi, 0 restarts.

## Task Commits

1. **Task 1: SeaweedFS on nonprod with its keys and the history bucket** - `03bee62` (feat)
2. **Task 2: idempotency, port check and the spike record** - `03b2191` (docs), `4dd38fe` (docs: restart readings)

**Plan metadata:** the commit that adds this file.

## Verification

| Check | Result |
| --- | --- |
| `mise run nonprod:deploy` | exit 0, three times |
| `mise run gate:fast` | passed, before and in the hook of each commit |
| `mise run gate:remote-images` | **exit 1**: SeaweedFS 4.57 has 0 findings; the failures are the four images already recorded (Schema Registry 8, Fluent Bit 1, Strimzi Kafka 10 and 1, Strimzi operator 10). Nothing bumped or accepted |
| `kustomize build .../2-platform \| rg -c 'kind: Secret'` | prints nothing, exit 1 |
| Its guard mutation (a Secret with `stringData` appended to the render) | `rg -c` prints 1 and `check_workload_spec.py` exits 1 |
| `rg -n seaweedfs-credentials scripts/cluster/lifecycle/deploy.fish` | 3 lines |
| `rg -n '^## Question' docs/spikes/SPIKE-05-iceberg-seams.md` | line 8 |
| `mise run browser:page-load` | exit 0 |

The tracer feedback gate (the Task 1 verify, run again by the second deploy) passed before Task 2.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing security control] Port 18333 was reachable from other pods**
- **Found during:** Task 1, in a local probe of the pinned digest before the deploy
- **Issue:** `-s3.ip.bind=0.0.0.0` also opens the S3 gateway's gRPC on 18333. The research said only 8181 and 8333 answer, and the plan's port list did not name 18333. Its admin methods refused a remote caller (gRPC status 16, read locally), so this was an open port and not an open admin interface.
- **Fix:** `deploy/base/seaweedfs/networkpolicy.yaml` admits 8333 and 8181 only.
- **Verification:** on nonprod 18333 is not open with the policy and **is open** with it deleted. The policy was deleted for a few seconds for that reading and applied again as the deploy applies it.
- **Committed in:** `03bee62`

**Total deviations:** 1 auto-fixed (Rule 2).
**Impact on plan:** one manifest more than planned; no scope change.

### Done beyond the plan

- The image was run locally first (same digest, throwaway keys) to read the bucket command's output and exit codes. The image stays in this machine's Docker store.
- The SeaweedFS pod was restarted twice on nonprod to see that the bucket survives (below).

## Issues Encountered

- **A deleted pod fails twice before it is ready.** After `kubectl delete pod`, the replacement started while the old process still held the filer store's lock and exited 255 twice (`resource temporarily unavailable`); it was ready on the third start. A `kubectl rollout restart` (`Recreate`) gave 0 restarts. The bucket was there after both. Left as it is and recorded in the spike record, since plans 05-09 and 05-12 kill processes.
- The closed ports fail after about 1 s with the NetworkPolicy, not with an instant refusal; without it the loopback ports refuse instantly, so the bind flags close them on their own.

## Not verified

- The `rushmore` review and `review-comments` of this diff were done by the author, not by an independent reviewer: 0 findings of ERROR or above; comments rewritten as graded, and the Fish comments graded by hand (no parser).
- That 18333's admin methods refuse a remote caller was read in a local container, not on nonprod.
- No table has been created or written, so nothing here says that Spark can commit through this catalog.
- A server reboot, and a failing bucket list or create, were not tried.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- Plan 05-08 reaches the store at `http://seaweedfs:8181` and `http://seaweedfs:8333` with the two keys of `seaweedfs-credentials`.
- HIST-01 and SPIKE-05 stay open: the decision rules and the measured run are plan 05-09's.
- At phase close `rushmore update` is due for the new workload; `docs/engineering-practices/NONPROD.md`'s list of claims does not name `seaweedfs-data` yet.
- The four failing remote images are still the user's call (`deferred-items.md`, WINDOWS entry 16).

## Self-Check: PASSED

The seven created files exist, and `03bee62`, `03b2191` and `4dd38fe` are ancestors of `HEAD`.

---
*Phase: 05-history-capture*
*Completed: 2026-12-14*

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-04: NetworkPolicy half fixed in quick 261215-sb3; the read-only identity is open
