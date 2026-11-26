# Run the platform on Kubernetes using k3d with Traefik and metrics-server disabled

Status: accepted 2026-11-23. Source proposition: P-013 (C-013).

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

Sources:
- https://webcodingcenter.com/kubernetes/local-kubernetes-clusters-compared--resource-footprints-on-a-four-cpu-host.html — fetched 2026-11-23 (independent, own measurements).
- https://oilbeater.com/en/2024/02/22/minikube-vs-kind-vs-k3d/ — fetched 2026-11-23 (independent, own measurements).
- https://kubpoint.com/kind-vs-minikube-vs-k3d/ — fetched 2026-11-23 (independent).
- https://strimzi.io/downloads/ — fetched 2026-11-23 (primary-docs).
- https://docs.k3s.io/reference/resource-profiling — fetched 2026-11-25 (primary-docs).
- https://docs.k3s.io/installation/requirements — fetched 2026-11-25 (primary-docs).
- https://learn.microsoft.com/en-us/windows/wsl/wsl-config — fetched 2026-11-25 (primary-docs).
