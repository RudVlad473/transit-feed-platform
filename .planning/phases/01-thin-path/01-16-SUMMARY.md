---
phase: 01-thin-path
plan: 16
subsystem: infra
tags: [k3d, kustomize, kubernetes, console-server, hfp-feed-ingest, one-command-start, exposure-gate]
requires:
  - phase: 01-thin-path
    provides: the cluster, registry and topic manifests (01-08, 01-15), the ingest (01-09), console-server (01-10), console-client (01-11), the gate (01-14)
provides:
  - hfp-feed-ingest and console-server Deployments, the console-server NodePort Service (30080), and the local-services overlay
  - fish scripts/cluster/up_cluster.fish takes a host with no cluster to the running platform, with the page at http://127.0.0.1:18473
  - a gate step that fails unless console-server is the only thing reachable from outside the cluster
affects: [01-17]
actuals:
  tokens: 5900
  tasks: 2
  commits: 4
plan_head_before: 09c958ebefb1529a7c535f291d67ed4eba7ca955
plan_head_after: a96ccc6004bb6035af1f41b3ba950dade21f9a00
tech-stack:
  added: []
  patterns: [console-client as init containers of the console-server pod filling a shared emptyDir, images built before the cluster exists, a gate step that lists what is exposed and compares it to one name]
key-files:
  created:
    - deploy/base/hfp-feed-ingest/kustomization.yaml
    - deploy/base/hfp-feed-ingest/deployment.yaml
    - deploy/base/console-server/kustomization.yaml
    - deploy/base/console-server/deployment.yaml
    - deploy/base/console-server/service.yaml
    - deploy/base/console-server/config.json
    - deploy/overlays/local-services/kustomization.yaml
  modified:
    - scripts/cluster/build_images.fish
    - scripts/cluster/up_cluster.fish
    - scripts/checks/gate.fish
    - deploy/base/schema-registry/deployment.yaml
    - deploy/base/strimzi-operator/kustomization.yaml
key-decisions:
  - "console-client is not a pod: its image runs as an init container of the console-server pod and fills a shared emptyDir that console-server serves read-only; a second init container of the same image copies config.json (from a ConfigMap) next to the assets."
  - "The images are built before the cluster is created, because npm and Gradle builds beside the starting Kafka made probes time out and pods restart."
  - "The map style is https://tiles.openfreemap.org/styles/liberty; the CSP extra origin is https://tiles.openfreemap.org."
requirements-completed: [PLAT-01, PLAT-07, PLAT-09, SERVE-01, SERVE-02, SERVE-03, ACC-01]
duration: about 2h30min (most of it five cold starts of 6 to 14 minutes each)
completed: 2026-11-27
status: complete
---

# Phase 1 Plan 16: Services in the one-command cluster start Summary

`fish scripts/cluster/up_cluster.fish` now takes a host with no cluster to Kafka, the registry, the topic, both subjects, `hfp-feed-ingest`, `console-server` and the browser assets; live HSL Position reports reach the host over `http://127.0.0.1:18473/api/v1/vehicle-positions/stream`, and `gate.fish` fails unless `console-server` is the only thing exposed outside the cluster.

## What was built

- `deploy/base/hfp-feed-ingest`: one replica, strategy `Recreate`, image `hfp-feed-ingest:dev` with `imagePullPolicy: Never`, configuration from a ConfigMap generated from literals (the eight variables of the plan, no credential), resources 100m/128Mi to 500m/256Mi, probes on `/healthz/ready` and `/healthz/live`, non-root uid 10001, no escalation, read-only root filesystem, capabilities dropped, RuntimeDefault seccomp.
- `deploy/base/console-server`: the Deployment (init containers `client-assets` and `client-config`, resources, startup, readiness and liveness probes, the same security settings, an emptyDir at `/tmp`), the NodePort Service on 30080 (mapped to `127.0.0.1:18473` by `deploy/k3d/cluster.yaml`), and `config.json` generated into a ConfigMap.
- `deploy/overlays/local-services`: namespace `hsl-platform`, the two bases. It renders 2 Deployments, 1 Service (NodePort `console-server`) and 2 ConfigMaps; `check_workload_spec.py` (2 workloads), `check_image_digests.py` (45 references) and `kubeconform` (5 resources valid) all pass.
- `scripts/cluster/build_images.fish`: the third image, `console-client:dev`.
- `scripts/cluster/up_cluster.fish`: ten stages: preflight, images, cluster, operator, platform, waits, registry subjects, image import, services (apply, rollout wait), state.
- `scripts/checks/gate.fish --fast`: step `workload-local-services` and step `exposed-services` (`check_exposed_services`: renders `local` and `local-services`, lists Services of type NodePort or LoadBalancer, every Ingress and every Kafka listener that is not `internal`, and requires the list to be exactly `console-server`).

## Verification

- `kustomize build deploy/overlays/local-services`: the three automated checks above pass.
- **Cold start**, `k3d cluster delete hsl` then `fish scripts/cluster/up_cluster.fish`: exit 0, **381 s** (the final run; the run before it took 382 s). Docker's layer cache already held the image layers from earlier runs, so this does not include the first-time npm, Gradle and base-image downloads: a first run on a clean host takes longer by an amount I did not measure. Available memory at start was about 3.9 GB.
- **Second run on the running cluster**: exit 0, 56 s, every pod's age and restart count unchanged afterwards. Caveat: a changed image is imported but its Deployment does not restart, because `imagePullPolicy: Never` and an unchanged manifest give Kubernetes nothing to roll; `kubectl rollout restart` is needed after a code change. I did not add that.
- `kubectl get pods`: all six pods (`console-server`, `hfp-feed-ingest`, `hsl-dual-0`, `hsl-entity-operator`, `schema-registry`, `strimzi-cluster-operator`) `1/1 Running`, **0 restarts**, after the final cold start and after the second run.
- From the host: `GET /actuator/health/readiness` 200; `GET /` contains `id="root"`; `GET /config.json` returns `{"map_style_url":"https://tiles.openfreemap.org/styles/liberty"}`; the stream delivered `event:vehicle-position` frames with live HSL data (for example `operator_id 0018`, `event_time` 2026-11-27T13:37:57Z) on every run, each within the 60 s window.
- **Node memory with the whole stack up**: `docker stats --no-stream k3d-hsl-server-0` read 2.455 GiB (2.411 GiB at an earlier sample), against plan 01-08's idle 1.974 GiB. One sample each, taken about two minutes after the services became ready, with one stream client open for a few seconds; not a distribution. The plan's 3.5 GB figure was an estimate; the measured node is lower. The host's `free` showed about 2.3 GB available with the cluster up.
- `k3d cluster list` shows no cluster `hsl` at the end.
- **The gate**: `gate.fish --fast` exit 0, `--full` exit 0 (all 23 steps PASS), `--e2e` exit 0 (`build-images` and `e2e` PASS, run after the cluster was deleted, so the two never ran together).
- **Test task, the flip** (CLAUDE.md "Test tasks"): the one new check is `exposed-services`. Line flipped: `type: ClusterIP` to `type: NodePort` in `deploy/base/schema-registry/service.yaml`. `gate.fish --fast` then exited **1** with `check_exposed_services: exposed outside the cluster: 'schema-registry console-server', expected exactly 'console-server'` and `FAIL exposed-services`, with every other step still PASS. I restored the line (`git status` showed no change to that file) and `--fast` exited 0 again. The expected value `console-server` is a literal in the gate, not read from a manifest. I did not flip the Ingress and Kafka-listener branches of the check; they are untested.

## Deviations from Plan

**1. [Rule 1 - Bug] `config.json` cannot be mounted with `subPath` inside the read-only assets mount.** First run: `console-server` in CrashLoopBackOff, `runc ... make mountpoint "/srv/console-client/config.json": read-only file system`. Fix: a second init container `client-config` (same `console-client:dev` image, command `cp /config/config.json /target/config.json`, the ConfigMap mounted at `/config`) copies the file into the shared volume; the main container's mount stays read-only. Commit 54d2b65.

**2. [Rule 1 - Bug] The plan's stream check never matches.** Spring writes `event:vehicle-position` with no space after the colon (valid SSE); the plan's `grep -m1 'event: vehicle-position'` matches nothing (0 matches on a stream that was delivering frames). I used `grep -m1 'event: *vehicle-position'`. Plan 01-17 should not copy the spaced form.

**3. [Rule 3 - Blocking] Image builds moved before the cluster.** The plan puts the build after the registration step. With that order the npm and Gradle builds starved the node while Kafka started: the Kafka liveness probe, the registry and the operator probes timed out and the registry and operator restarted (events at 13:31 to 13:33). Stage 2 now builds, stage 8 imports. Commit a96ccc6.

**4. [Rule 1 - Bug] `schema-registry` restarted once on every cold start** (found in the cold start logs: its image's start script runs `kafka-ready` and exits 1 when no broker answers). Fix: an init container `wait-for-kafka` (same digest-pinned image, `bash` loop on `/dev/tcp/hsl-kafka-bootstrap/9092`, resources and security context declared). The three automated checks still pass on `local`. Commit 8c9076b. This edits plan 01-08's manifest.

**5. [Rule 1 - Bug, in plan 01-15's stage] The registration failed once with `500 {"error_code":50004,"message":"Failed to update compatibility level"}`** on a cold start (`UnknownLeaderException: Update config request failed since leader is unknown`): `GET /subjects` answers before the registry has a leader. `up_cluster.fish` now retries the `register-all` plus `check-compat` pair up to six times, 10 s apart (both are idempotent). The retry never fired on the last two cold starts, so I saw it work only as far as the failing run before it was added: it is untested as a retry. Commit a96ccc6.

**6. [Rule 1 - Bug] The Strimzi operator restarted twice on every cold start** (liveness `connection refused` on `/healthy` for about 100 s while the Kafka JVM starts beside it; it restarted 3, 3 and 2 times on three earlier cold starts). Fix: a `startupProbe` on `/healthy` (period 10 s, failure threshold 30) added by a JSON patch in `deploy/base/strimzi-operator/kustomization.yaml`, the vendored file untouched. Zero restarts on the final cold start and the second run, one run each. Commit 8c9076b. This edits plan 01-08's manifest and makes the operator wait longer rather than cheaper to start.

**7. [Plan wording] `readOnlyRootFilesystem` for the ingest needed no emptyDir:** the process was run for real and connected to MQTT with the root filesystem read-only, so none was added.

**8. [Plan wording] Map style.** `https://tiles.openfreemap.org/styles/liberty` answers 200 as `application/json`, is a MapLibre style (version 8, sources `ne2_shaded` raster and `openmaptiles` vector) with `fill-extrusion` layers (the 3D buildings), and the attribution is carried by its vector source's TileJSON (`https://tiles.openfreemap.org/backup_planet`): "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", the required text. So the named style exists and was used. ADR 0011 says the 3D style was not opened or measured; this was opened (HTTP and JSON only), not rendered or measured.

## Not verified, and open

- **A first-time cold start on a clean host** (no Docker layer cache, no k3s image): not measured, see Verification.
- **The browser** was not used: no map, attribution text, marker movement or page load in a real browser. Plan 01-17 owns that. The CSP header was read with `curl -I` and names `https://tiles.openfreemap.org` in `img-src`, `font-src` and `connect-src`.
- **The retry of deviation 5** and **the Ingress and Kafka-listener branches** of the exposure check, see above.
- **`/review-tests`** was not run: this plan adds no test file, only a gate step, shown to fail by the flip above.
- The pre-commit hook is not installed in this checkout (as plans 01-14 and 01-15 recorded); I ran the gate by hand.
- The ingest logged one `BrokenPipeError` traceback from its health server (a probe closing the connection before the response was written) during a CPU-starved run. Not investigated.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: kube-api-all-interfaces | deploy/k3d/cluster.yaml | `docker port k3d-hsl-serverlb` shows `6443/tcp -> 0.0.0.0:34263`: k3d publishes the Kubernetes API server on all host interfaces, beside the loopback-only `127.0.0.1:18473`. It was set by plan 01-08, not changed here, and the API needs a client certificate, but it contradicts "the host port is bound to 127.0.0.1" for the cluster as a whole. `kubeAPI.hostIP: 127.0.0.1` in the k3d config would bind it to loopback. Not fixed: outside this plan's files and it needs another cold start to verify. |

## Self-Check: PASSED

Created files exist (the seven manifests, the three modified scripts and this file) and commits ad5c93c, 54d2b65, 8c9076b and a96ccc6 are ancestors of HEAD.

## Rushmore warnings

From `01-RUSHMORE-REVIEW.md` (2026-12-02), attributed to this plan by `git blame` of the cited lines; not re-checked against later code.

- EP-04: a dated claim without a re-checking test (`deploy/overlays/local/kustomization.yaml`).
