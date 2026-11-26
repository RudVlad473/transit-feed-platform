---
phase: 01-thin-path
plan: 08
subsystem: platform
tags: [k3d, kustomize, strimzi, kafka, schema-registry, fish]
requires: [01-02, 01-03, 01-05]
provides:
  - deploy/k3d/cluster.yaml, the k3d cluster hsl (Traefik and metrics-server off, k3s 1.35.5 by digest)
  - the vendored, digest-pinned Strimzi 1.3.1 operator
  - Kafka 4.3.2 single dual-role node and Confluent Schema Registry 8.4.1 manifests
  - scripts/up_cluster.fish, the one-command start (idempotent)
affects: [01-15, 01-16]
tech-stack:
  added: [Strimzi 1.3.1, Kafka 4.3.2 (strimzi image), cp-schema-registry 8.4.1, k3s 1.35.5]
  patterns: [two Kustomize overlays (operators, then platform) applied with server-side apply]
key-files:
  created:
    - deploy/k3d/cluster.yaml
    - deploy/base/strimzi-operator/kustomization.yaml
    - deploy/base/strimzi-operator/namespace.yaml
    - deploy/base/strimzi-operator/strimzi-cluster-operator-1.3.1.yaml
    - deploy/base/kafka/kustomization.yaml
    - deploy/base/kafka/kafka.yaml
    - deploy/base/kafka/nodepool.yaml
    - deploy/base/schema-registry/kustomization.yaml
    - deploy/base/schema-registry/deployment.yaml
    - deploy/base/schema-registry/service.yaml
    - deploy/overlays/local-operators/kustomization.yaml
    - deploy/overlays/local/kustomization.yaml
    - scripts/up_cluster.fish
  modified: []
key-decisions:
  - "k3s image is v1.35.5-k3s1 (k3d 5.9.0's default), inside kubectl 1.36's skew and Strimzi's 1.32 to 1.37; k3d accepted the tag@digest reference"
  - "The vendored operator file is edited in place for digests, because check_image_digests.py reads source files, not rendered output"
  - "Namespace of the vendored RoleBinding subjects is set by Kustomize replacements from namespace.yaml"
requirements-completed: [PLAT-01, PLAT-02, PLAT-03, PLAT-07]
duration: 2h
completed: 2026-11-25
status: complete
actuals:
  tokens: 30000
  tasks: 3
  commits: 3
plan_head_before: b1fd29bca8c0ee7345d8e9045f6110a64232e912
plan_head_after: 1eafc3bb1b511773eb4496da845c84dc66cf90fd
---

# Phase 1 Plan 08: Cluster, Strimzi, Kafka 4.3.2 and Schema Registry Summary

`fish scripts/up_cluster.fish` creates the k3d cluster hsl and brings up the Strimzi 1.3.1 operator, one dual-role Kafka 4.3.2 node and Schema Registry 8.4.1 from digest-pinned manifests. It was verified on this host with a temporary host port, because the committed port 8080 is held by another container (see Deviation 4).

`commits:` counts the three task commits; the SUMMARY commit follows them.

## Tasks

1. k3d config and vendored, digest-pinned Strimzi 1.3.1 operator: commit `f985d42`.
2. Kafka 4.3.2 dual-role node and Schema Registry manifests: commit `785f3d6`.
3. `scripts/up_cluster.fish` and the bring-up: commit `1eafc3b`.

## Verification (what ran)

- `kustomize build deploy/overlays/local-operators` and `deploy/overlays/local` pass `check_workload_spec.py` (1 and 3 workloads, exit 0), `kubeconform -ignore-missing-schemas` reports 0 invalid and 0 errors on both, and `check_image_digests.py --root deploy --min-refs 5` exits 0 ("checked 29 references").
- The rendered local overlay has no NodePort, LoadBalancer or Ingress; services are `hsl-kafka-bootstrap`, `hsl-kafka-brokers` and `schema-registry`, all ClusterIP.
- `fish -n scripts/up_cluster.fish` clean. Every `kubectl` call in the script carries `--context k3d-hsl` (the only other mentions are a tool-name list and two messages).
- Bring-up with the host port temporarily set to 18080: Kafka `hsl` Ready True, `status.kafkaVersion` 4.3.2; `kafka-topics.sh --list` inside `hsl-dual-0` printed `__consumer_offsets` and `_schemas` (no other topic, auto creation off); `GET /subjects` inside the registry pod returned HTTP 200 and `[]`.
- Second run on the running cluster: exit 0 in 4 s, nothing changed.
- `ruff check . && ruff format --check .`: "All checks passed!", "86 files already formatted". `uv run --project scripts pytest scripts/tests -q`: 222 passed.
- Cluster deleted at the end: `k3d cluster list` shows no cluster, no `k3d` container or network remains. Gradle was not started.

## Measurements

- Idle memory of the whole node `k3d-hsl-server-0`: 1.974 GiB (one `docker stats --no-stream` sample, about 7 minutes after the cluster was Ready, with the operator, entity operator, Kafka and registry running). `k3d-hsl-serverlb` 9.5 MiB. First data point for ADR 0012's unwind trigger; one sample, not a distribution.
- Cold start: 667 s for the run that produced the verified state. It is not a clean figure: it includes about 4 minutes of the operator crash loop and its fix (Deviation 3) and image pulls on this network (the operator image alone took 75 s). Available memory at start was 3637 MB.
- The earlier attempt reached cluster creation in 23 s.

## Deviations from Plan

**1. [Rule 3 - Blocking] Digests are edited into the vendored file; `image-digests.patch.yaml` not created**
- **Issue:** `check_image_digests.py` scans every YAML under `deploy/` as source. A Kustomize patch leaves the vendored file's own references undigested, so the plan's own verify command could not pass with a patch.
- **Fix:** every image reference in the operator Deployment (container image and the `*_IMAGE`/`*_IMAGES` env values) carries its digest in the vendored file; the header comment says so. `image-digests.patch.yaml`, listed in the plan's files, does not exist. Digests came from the quay.io registry API (`Docker-Content-Digest`), not `docker buildx` (absent on this host).
- **Commits:** `f985d42`, `1eafc3b`.

**2. [Rule 1 - Bug] Kustomize's namespace transformer left the RoleBinding subjects on `myproject`**
- **Found during:** Task 1, reading the rendered output as the plan asked.
- **Issue:** 7 ServiceAccount subjects still named `myproject`, which would leave the operator without rights.
- **Fix:** `replacements` in `deploy/base/strimzi-operator/kustomization.yaml` copy the namespace from `namespace.yaml` into those subjects. `namespace: myproject` now occurs 0 times in the rendered output.
- **Acceptance wording not met literally:** `kustomize build deploy/overlays/local-operators | grep -c myproject` prints 2, not 0. Both are upstream CRD description prose (`my-cluster-kafka-0.my-cluster-kafka-brokers.myproject.svc`), not namespace references.
- **Commit:** `f985d42`.

**3. [Plan's own fallback] The operator needs an image for every supported Kafka version**
- **Issue:** with `STRIMZI_KAFKA_IMAGES` reduced to the single 4.3.2 line, the operator crashed at startup (`No image for version 4.2.0`).
- **Fix:** all six version lines (4.2.0 to 4.3.2) restored in the three `*_IMAGES` variables, each pinned by digest. The truth "the operator can run no other Kafka version" is therefore **not** achieved: the version run is the one `kafka.yaml` names (4.3.2, `status.kafkaVersion` 4.3.2), and 4.3.0 is never configured by this repository, but the operator is able to start it if a resource asks.
- **Commit:** `1eafc3b`.

**4. [Rule 3 - Blocking] Host port 8080 is held by `freehire-fork-app-1` on this host**
- **Issue:** the first `k3d cluster create` failed with `Bind for 0.0.0.0:8080 failed: port is already allocated` and k3d rolled the cluster back. The precondition did not anticipate a published port, only memory. I did not stop the container (not mine, and another agent may be using it).
- **Fix:** `up_cluster.fish` now reads the port from `deploy/k3d/cluster.yaml` and exits 1 with the holder's name before touching k3d when it is taken (Rule 2). For verification only, I changed the port to 18080 in the working tree, ran everything, and restored 8080 before the commit. The committed config maps `127.0.0.1:8080:30080` as the plan and plan 01-16 require.
- **Consequence:** with the committed config, the script cannot create the cluster on this host while `freehire-fork-app-1` runs. Not verified: a cold start with the committed port 8080 (needs that container stopped).

**5. [Rule 2 - Missing critical functionality] `switchCurrentContext: false` in the k3d config**
- Keeps a developer's current kubectl context when the cluster is created (T-01-16). Not verified: this host's kubeconfig had no other context, so the effect was not observable.
- **Commit:** `1eafc3b`.

**6. [Rule 1 - Bug] Running check in the script read the wrong field**
- The first version of the "already running" test used `{{.Status}}` on the load balancer container, so the second run tried to start a running cluster and stopped on the port check. Fixed to `{{.State.Status}}` and the second run then exited 0 in 4 s.

## Not verified

- Cold start from nothing with the committed bytes: the verified run used the temporary 18080 port, and the operator Deployment was re-applied by hand once during the run after Deviation 3 (the script was already waiting on it). The files at commit differ from the verified state only in the port number and a header comment.
- `securityContext` `runAsNonRoot` on the registry: it started and became Ready, which shows the image's user 1000 works; nothing beyond that was tested.
- The memory figure above is one sample.

## Known Stubs

None.

## Threat Flags

None. No port is published except the loopback mapping to console-server's future NodePort (T-01-13). Every image reference carries a digest (T-01-14).

## Self-Check: PASSED

- FOUND: `deploy/k3d/cluster.yaml`, `deploy/base/strimzi-operator/{kustomization.yaml,namespace.yaml,strimzi-cluster-operator-1.3.1.yaml}`, `deploy/base/kafka/{kustomization.yaml,kafka.yaml,nodepool.yaml}`, `deploy/base/schema-registry/{kustomization.yaml,deployment.yaml,service.yaml}`, `deploy/overlays/local-operators/kustomization.yaml`, `deploy/overlays/local/kustomization.yaml`, `scripts/up_cluster.fish`.
- MISSING as decided (Deviation 1): `deploy/base/strimzi-operator/image-digests.patch.yaml`.
- FOUND commits: `f985d42`, `785f3d6`, `1eafc3b`.
