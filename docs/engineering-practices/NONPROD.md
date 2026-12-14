<!-- markdownlint-disable MD013 -->

# The nonprod cluster

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 6. This file describes the cluster they apply to.

## What it is

- The cluster `hsl` is a k3d cluster on the rented server netcup-hsl (the SSH alias), always on and permanently in test mode.
- One server node capped at 8 GiB of memory and swap (`ADR-tech-0012` as amended 2026-12-14), Traefik and metrics-server disabled, and a registry container `hsl-registry` beside it (`deploy/k3d/cluster.yaml`, `ADR-tech-0012` as amended 2026-12-09).
- Every published port (the console on 18473, the Kubernetes API on 6550, the registry on 5111) is on the server's loopback and is reached from the developer's machine through one SSH tunnel, on the same port numbers there as here.
- The server was set up once by `scripts/server/harden.sh` and then `scripts/server/bootstrap.sh` (Constitution Section 4). The first deploy creates the cluster.
- The PVCs `data-prometheus-0` and `fluent-bit-logs` are local-path volumes on the server: they survive a pod deletion and a restart of the node but not `k3d cluster delete`. How to read what they hold is in [PERFORMANCE.md](PERFORMANCE.md), "Reading the live readings".

## Using it

- The two local ports are `console_port` and `test_broker_port` of the `[nonprod]` table in `project.toml`, read by the fish scripts with `yq -p toml` and by the Python scripts with `tomllib`.
- `mise run nonprod:run -- <command>` runs a command against a healthy cluster with the test broker at `127.0.0.1:18883`.
- `mise run nonprod:open` opens the tunnel, leaves it open and prints the console URL, `http://127.0.0.1:18473`, until `mise run nonprod:close`.
- The broker is fed from a scenario (Constitution Section 1), through the forward `cluster.fish run` opens.

## Known limits

None of these is fixed.

- `nonprod/2-platform` keeps Kafka's data on an `emptyDir` (a development patch the base does not carry), so a Kafka pod deletion or a reboot of the server empties every topic and `_schemas` with it; a deploy registers the subjects again.
- A Schema Registry that keeps reading the missing topic may time out the subjects stage until `deploy/schema-registry` is restarted by hand (seen on the local cluster, not on nonprod).
- After a server reboot the cluster did not recover by itself: Kafka came back with its topics empty and one `cluster.fish deploy` plus a wait made it healthy.
- Nothing recovers nonprod without a deploy; whether that is acceptable is the user's open call (todos of 2026-12-01, 2026-12-03, 2026-12-07).

## Deferred

A prod environment and GitOps are deferred. Prod comes when the app is to be public (phase 04.1 CONTEXT), and the live HSL feed waits for it. Measurements that need live vehicles wait for it too (the user's answer of 2026-12-08, `04.1-01-SUMMARY.md`).
