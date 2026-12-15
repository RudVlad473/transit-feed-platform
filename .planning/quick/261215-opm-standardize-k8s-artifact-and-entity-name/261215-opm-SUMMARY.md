---
phase: quick-261215-opm
plan: 01
subsystem: deploy
tags: [kustomize, naming, rushmore, router]
requires: []
provides:
  - Kubernetes and script-variable naming rows in docs/rushmore/entity-router.md
  - ports, volumes, middleware, manifest files and two script variables named to one standard
affects: [deploy, scripts/cluster, docs/rushmore, docs/engineering-practices]
tech-stack:
  added: []
  patterns: [manifest file is its kind in lowercase, port named for protocol]
key-files:
  created: [deploy/base/traefik/rolebinding.yaml]
  modified:
    - docs/rushmore/entity-router.md
    - docs/engineering-practices/CONSTITUTION.md
    - deploy/base/traefik/role.yaml
    - deploy/overlays/nonprod/4-front/middleware.yaml
    - deploy/overlays/nonprod/4-front/ingressroute.yaml
    - scripts/cluster/deploy/waits.fish
    - scripts/cluster/lifecycle/run.fish
decisions:
  - "Port health became http, traefik volume data became acme, middleware stream-cap-key became total-streams-key, fluent-bit volume varlog became host-logs"
  - "Twelve departing manifest files renamed to <kind>.yaml; rbac.yaml split into role.yaml and rolebinding.yaml"
  - "ns/cmd in waits.fish spelled namespace/command; stop_requested became cluster_stop_requested"
  - "Router rows for port, second port, script global and workload label dropped: the outline check flags the first three as derived rows, and the label is a Kubernetes-defined name (notes bullets instead)"
metrics:
  duration: "about 45 min (not timed; the first commit is 17:08Z, the last 17:27Z)"
  completed: 2026-12-15
status: complete
actuals:
  tokens: 8800
  tasks: 3
  commits: 4
plan_head_before: 2b4902dcefe6f5c029689b86055bca6fa3ca7cb2
plan_head_after: 812756b7ad8d1c5ae81763f2c969e5e486ec1e59
---

# Phase quick-261215-opm Plan 01: Standardize Kubernetes names Summary

Kubernetes object, file and script-variable names under `deploy/` and `scripts/cluster/` follow one counted standard each, the standards sit in the entity router, and a before/after kustomize render of all five overlays shows only the mapped renames. Nothing was deployed, applied or deleted on the cluster.

## Commits

| Task | Commit | What |
| --- | --- | --- |
| 1 | 463df89 | router rows, Kustomize pin, Kubernetes names notes |
| 2 | 6ad2eb0 | ports, volumes and the middleware renamed with every reference |
| 3 | 5b5f8ac | 12 manifest files renamed (rbac split), two script variables spelled out |
| 3 (rushmore update) | 812756b | Constitution Section 6 overlay bullet points at the router row |

`commits: 4` is measured: `git rev-list --count 2b4902d..HEAD` before this SUMMARY commit.

## Inventory (counted from the HEAD 2b4902d renders; commands: `yq -N` on each render, `rg --files deploy`, `rg` over scripts/cluster)

| Kind | Population | Result |
| --- | --- | --- |
| workloads / main containers | 11 / 11 | all the unit's words |
| init containers | 2 | `wait-for-kafka`, `client-assets`: 1:1 tie, kept |
| Services | 11 | `<unit>` 8, `<unit>-metrics` 3 |
| ServiceAccounts, ConfigMaps | 10, 6 | unit words, `<unit>-config` 6 of 6 |
| PVCs / claim-backed volumes | 5 / 5 | volume is the claim's suffix 4 of 5 (traefik was the one) |
| other volumes | 17 | content nouns; `varlog` the one departure |
| container ports | 14 | `http` 5, `health` 2, others by protocol or purpose |
| Traefik middlewares | 4 | `<scope>-<limit>` 3 of 4 |
| labels | 11 of 11 workloads | `app.kubernetes.io/name: <unit>` |
| manifest files | 78 | `<kind>.yaml` 55, `<kind>-<qualifier>.yaml` 3, departing 12, exempt application names 8 |
| fish globals / locals | 38 / 101 | `cluster_` 31, `stage_` 5; abbreviations `ns` and `cmd` only |
| exported env vars | 7 | whole words with a concern prefix, none renamed |
| mise variables | none | `mise.toml` has no `[vars]` or `[env]` |

No override of the planner's default map. Full tables were in the scratch inventory, now deleted.

## Final rename map

| Row | Old | New |
| --- | --- | --- |
| R1 | port `health` (hfp-feed-ingest, refinement-processor: container port, probes, `-metrics` Service name and targetPort) | `http` |
| R2 | traefik volume `data` (claim `traefik-acme` unchanged) | `acme` |
| R3 | Middleware `stream-cap-key` | `total-streams-key` |
| R4 | fluent-bit hostPath volume `varlog` | `host-logs` |
| F | `pvc.yaml` x5, `kafka/nodepool.yaml`, `kafka/topics.yaml`, `4-front/middlewares.yaml`, `4-front/routes.yaml`, `4-front/console-server-service.yaml`, `baseline/baseline.yaml`, `traefik/rbac.yaml` | `persistentvolumeclaim.yaml`, `kafkanodepool.yaml`, `kafkatopic.yaml`, `middleware.yaml`, `ingressroute.yaml`, `service.yaml`, `workloadbaseline.yaml`, `role.yaml` + `rolebinding.yaml` |
| V1 | `ns`, `cmd` in `waits.fish` | `namespace`, `command` |
| V2 | `stop_requested` in `run.fish` | `cluster_stop_requested` |

## Router rows added (reject any one you disagree with; the edit is a plain revert)

The brief's instruction stood in for rushmore's per-row approval.

1. unit config map: `<unit>` + `config` -> `<unit>-config`
2. metrics Service: `<unit>` + `metrics` -> `<unit>-metrics`
3. volume claim: `<workload> <volume>` -> `<workload>-<volume>`
4. nonprod overlay: `<order> <stage>` -> `<n>-<stage>`
5. Traefik middleware: `<scope> <limit>` -> `<scope>-<limit>`
6. manifest file: `<kind>` -> `<kind>.yaml`

Plus `Kustomize 5.8.3` in the Platform stack list and a `### Kubernetes names` Notes block (exempt names, kept names, port and volume rule, script globals, manifest file qualifier, env vars, source). Rows 3 and 5 are plain kebab joins of two words; the outline check does not flag them, and I kept them because the plan listed them, but a reviewer may call them derived.

## Diffs and the direction each was run

- Task 2: `diff -r expected after-objects` over all five overlays is empty after both sides go through one canonical order; `diff -rq before after-objects` is non-empty (72 changed lines in the canonical form, the renamed lines plus the middleware reorder below). Both directions run.
- Task 3: `diff -r after-objects after-files` is empty (byte-identical, all five overlays). Run in the empty direction only; I did not mutate a `resources:` list to see it turn non-empty.
- Rule 1 map check: `diff -rq before expected` exits 1, so the sed map does something.
- The 3-services `op: test` patches on container names still hold (the render exit codes are 0).

## Deviations from Plan

**1. [Rule 1 - plan defect] The Task 2 diff needed a canonical order.** Kustomize emits objects of one kind sorted by name, so renaming `stream-cap-key` to `total-streams-key` moves that Middleware after `total-streams`. The mapped sed alone cannot equal the after render: a plain `diff -r expected after-objects` shows exactly that swap and nothing else. Both sides are therefore passed through `yq ea '[.] | sort_by(.kind, .metadata.name) | .[] | split_doc'` before the diff, which is empty. The R2 sed (`data` -> `acme`) is also scoped to the 4-front render, since seaweedfs and prometheus have their own `data` volumes.

**2. [Rule 1 - rows the outline check refuses] Fewer router rows than the plan expected.** `check_outline.py` reported `derived-row` for port, second port and script global, so those three became Notes bullets. The workload label is named by Kubernetes, so it is listed as exempt.

**3. Rushmore update.** It changed one bullet only: Section 6's overlay bullet spelled the name that the router row holds, so it now keeps the folder and the apply order and points at the row. How to Maintain is unchanged, because its triggers already cover manifests, overlays and "a name the Router cannot spell". Outline, markdownlint and prettier pass on both files.

## Cluster objects whose name changed (not run; for you after the next deploy)

- Middleware `stream-cap-key` in `hsl-front` is left unreferenced: `kubectl --context hsl-nonprod -n hsl-front delete middleware stream-cap-key`.
- At the next deploy the port renames roll the `hfp-feed-ingest` and `refinement-processor` Deployments, the volume rename rolls `traefik`, and `host-logs` rolls the `fluent-bit` DaemonSet, each in place. No claim, namespace or selector changed, and no other object is renamed, so there is nothing else to prune.

## Left out

- Environment variable keys read by service code (`HEALTH_PORT`, `CLEAN_TOPIC`, ...): a service-code change.
- The init container tie (`wait-for-kafka`, `client-assets`).
- The `app.kubernetes.io/name` label on non-workload objects: adding a label is not a rename.
- Browser specs, `gate:browser` and every `nonprod:*` and `kubectl` command: the brief forbids a deploy. The browser specs are therefore not run, and nothing about the live cluster was verified.
- A mutation of a `resources:` list to see the Task 3 diff turn non-empty.
- The Task 2 sweep regex also matched a different local `cmd` in `scripts/dev/log_command.fish` and a Python `stop_requested` in `refinement_processor/__main__.py`; they are outside the scripts/cluster scope and untouched.
- `/review-tests` and `/rushmore review` are phase-verification steps, not run here; this plan adds no test files.

## Known Stubs

None.

## Threat Flags

None. No file added at a trust boundary; no kind, group or annotation of the hardened-workload selectors changed, and the canonical render diff shows no unmapped hunk (T-261215-01).

## Self-Check: PASSED

Commits 463df89, 6ad2eb0, 5b5f8ac and 812756b are ancestors of HEAD; `deploy/base/traefik/rolebinding.yaml`, `role.yaml` and the other renamed files exist; no `rbac.yaml`, `pvc.yaml`, `nodepool.yaml`, `topics.yaml`, `middlewares.yaml`, `routes.yaml`, `console-server-service.yaml` or `baseline.yaml` is left under `deploy/`; `gate:fast` exited 0 before each commit.
