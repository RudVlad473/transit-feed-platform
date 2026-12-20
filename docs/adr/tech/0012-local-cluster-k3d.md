# Run the platform on Kubernetes using k3d with Traefik and metrics-server disabled

Status: accepted 2026-11-23, amended 2026-12-20. Source proposition: P-013 (C-013).

## Decision Drivers

- Every component runs as a Kubernetes workload (user-imposed: "i want k8s become it's going to help us manage all the services").
- One WSL2 host of about 8 GB; Release 1 is estimated at about 3.7 GB.
- Strimzi 1.3.1 needs Kubernetes 1.32 or newer (ADR 0013).

## Considered Options

- **k3d (k3s in Docker) with Traefik and metrics-server disabled (chosen).**
  - Pros: bundles a local-path storage provisioner and a service load balancer; cluster creation 32 to 36 s in one 2026 WSL2 test; smallest node image (378 MB).
  - Cons: the memory evidence conflicts (423 MiB in a 2024 single-node test, 1,053 MiB for two nodes with Traefik and metrics-server in a 2026 test) and none was measured on this host.
- **k3s installed directly on the WSL2 host (added 2026-11-25; the first pass did not list it and recorded no reason).** Pros: the same k3s distribution without the Docker layer; bundles local-path storage and ServiceLB; this host already runs systemd and Docker. Cons: runs on containerd, so Docker-built images must be imported; a reset is an uninstall and reinstall of a system service; no creation-time figure was found. Scored 34 of 50 against k3d's 40 (`docs/stack/PROPOSITIONS.md` P-013).
- **kind.** Pros: upstream kubeadm Kubernetes; 708 MiB for two nodes in the 2026 test. Cons: no load balancer and no ingress by default.
- **minikube (Docker driver).** Pros: addons; 652 MiB in the 2026 test. Cons: slowest creation (86 to 100 s) and the heaviest node image (1.89 GB).

## Consequences

- Ingress is deferred (C-042), so Traefik stays disabled; the browser reaches the gateway through a mapped port.
- The Kubernetes version is whatever k3s ships at 1.32 or newer.
- Unwind trigger: measured idle memory on this host is above the budget (spike C-022): switch to kind with the same manifests.
- Exit cost: manifests are plain Kubernetes; switching distribution changes cluster creation and image loading commands. Estimated hours.
- 2026-12-09, amended in place (user's answer of 2026-12-08 at the plan 04.1-01 checkpoint, as `04.1-01-SUMMARY.md` records it; the file keeps its name because links point to it): the k3d cluster no longer runs on the WSL2 host. It runs on the nonprod server netcup-hsl, always on and in test mode, capped at 6 GiB, with every published port on the server's loopback, reached from this machine through an SSH tunnel. This machine deploys to it with Skaffold, with the images built on the server's Docker and pushed to a registry beside the cluster. k3d, the k3s image and the Kustomize overlays stay. The drivers above that name "one WSL2 host of about 8 GB" are the context the cluster left, and this amendment does not weigh the options again. The unwind trigger now reads: measured idle memory of the node is above its 6 GiB cap, then switch to kind with the same manifests. It has not fired on what was measured (plan 04.1-09, 2026-12-09: the node held 4.385 to 4.518 GiB over five idle samples taken in four minutes, which is not a day). The exit cost is unchanged, and now also covers the server bootstrap in `scripts/server/bootstrap.sh`, which installs k3d.
- 2026-12-14, amended in place (user's decision at plan 05-09's checkpoint, D-04): the node's cap is 8 GiB, not 6 GiB, and the unwind trigger above now reads against 8 GiB. The reading it rests on is rule 6 of [SPIKE-05](../../spikes/SPIKE-05-iceberg-seams.md).
- 2026-12-15, amended in place (phase 5, D-15): ingress is decided for nonprod ([ADR-tech-0020](0020-public-front-traefik.md), closing C-042), so the first Consequences line no longer holds. The Traefik bundled with k3s stays disabled; Traefik is installed by the deploy in its own namespace, and ports 80 and 443 are published on the server's public address, which the 2026-12-09 line's "every published port on the server's loopback" does not cover. The cluster starts in test mode, and the flag `live-feed` ([ADR-tech-0019](0019-feature-flags-flipt-openfeature.md)) switches the ingest to HSL's broker while it runs.
- 2026-12-18, amended in place (phase 05.3, D-01 and D-03): a second k3d cluster, `hsl-prod`, runs prod on the same server (`deploy/server/k3d/cluster-prod.yaml`), so that Kubernetes, operator and Traefik changes are tried on nonprod first. Both share the server's memory, CPU and reboots. It reads HSL's live feed only and takes its releases from Flux ([ADR-tech-0022](0022-gitops-flux-oci-releases.md)). Ports 80 and 443 belong to a front proxy outside both clusters ([ADR-tech-0021](0021-front-proxy-traefik-passthrough.md)). The unwind trigger now reads per node: a node's measured idle memory is above that node's cap.
- 2026-12-20, amended in place (phase 05.3 plan 09): prod's cap is 8448 MiB: its highest working set on the live feed, 7.366 GiB at the upkeep of 2026-12-19, over 0.9, with no weekday peak read yet. The server does not hold both caps (8448 and 8192 MiB against 15.6 GiB), and with both nodes live their highest readings plus the host's own use are 92.9% of its memory, over the 90% rule; that is open ([05.3-MEASUREMENTS.md](../../../.planning/phases/05.3-prod-environment/05.3-MEASUREMENTS.md), Memory cap).

Sources:
- https://webcodingcenter.com/kubernetes/local-kubernetes-clusters-compared--resource-footprints-on-a-four-cpu-host.html — fetched 2026-11-23 (independent, own measurements).
- https://oilbeater.com/en/2024/02/22/minikube-vs-kind-vs-k3d/ — fetched 2026-11-23 (independent, own measurements).
- https://kubpoint.com/kind-vs-minikube-vs-k3d/ — fetched 2026-11-23 (independent).
- https://strimzi.io/downloads/ — fetched 2026-11-23 (primary-docs).
- https://docs.k3s.io/reference/resource-profiling — fetched 2026-11-25 (primary-docs).
- https://docs.k3s.io/installation/requirements — fetched 2026-11-25 (primary-docs).
- https://learn.microsoft.com/en-us/windows/wsl/wsl-config — fetched 2026-11-25 (primary-docs).
