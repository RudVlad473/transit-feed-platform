# Put a Traefik front proxy on the server's ports 80 and 443, passing TLS through to each cluster by host name

Status: accepted 2026-12-18. Phase 05.3 decisions D-02, D-04 and D-19, made by the user on 2026-12-18; the choice of proxy was left to the plan. Extends [ADR-tech-0020](0020-public-front-traefik.md), whose Traefik in each cluster stays.

## Context

The server netcup-hsl has one public address and now holds two k3d clusters, nonprod's `hsl` and prod's `hsl-prod` (D-01). Only one process can hold ports 80 and 443, and until now that was the k3d serverlb of nonprod. Prod takes the bare host name and nonprod keeps `nonprod.` under it (D-04).

Each cluster's Traefik counts its request-rate and stream limits by the address of the connection ([ADR-tech-0016](0016-abuse-protection-bucket4j.md#amendment-2026-12-14-the-limits-are-traefik-middlewares)), so whatever sits in front has to hand it each visitor's own address (D-02).

## Considered Options

- **Traefik as a plain Docker container, TLS passed through by SNI, straight to each cluster's node (chosen).** Pros: the image is the one the clusters already run, so no new artifact to approve or scan; each cluster keeps its certificate, routes and limits; going to the node removes the template the deploy wrote into the serverlb. Cons: one more thing outside both clusters, which no release and no nonprod deploy keeps up to date.
- **HAProxy.** A short configuration with PROXY protocol v2 on both ports. Not taken: a new image to approve, pin, scan and patch. Not tried.
- **nginx in stream mode.** Not taken: by the phase's research, routing port 80 by `Host` there needs extra modules. Not checked and not tried.
- **TLS ended at the front.** Not taken: the certificates and their ACME client would move out of the clusters, and the visitor's address would become a request header. No gain.
- **Proxying to each cluster's serverlb instead of its node.** Not taken: the serverlb needs a rewritten template to pass the visitor's address on.
- **The same container run by `docker compose up -d`.** It makes the same create-or-recreate decision from a file. Not taken: compose is not on netcup-hsl, and adding it is a new pinned package in `scripts/server/bootstrap.sh`, so a new approval, for one container. A label on the container holding the sha256 of its image and run arguments makes that decision instead (`scripts/cluster/lifecycle/front_proxy.fish`).

## Decision

The container `hsl-front-proxy` on netcup-hsl is the one publisher on the public address.

- **Image and container.** The Traefik image pinned in `deploy/base/traefik/deployment.yaml`, read from there, so there is one pin. `--restart unless-stopped`, a read-only root, every capability dropped, `no-new-privileges`, uid 10001, 256 MiB with no swap, logs capped at three files of 10 MB, and no API, dashboard or certificate resolver.
- **Routes.** `deploy/server/front-proxy/routes.yaml`, copied to the server and mounted read-only and watched, so a route change needs no new container. HTTPS is routed by SNI and passed through; plain HTTP is routed by `Host`, and the cluster's Traefik redirects it and answers its HTTP-01 challenge. There is no catch-all route.
- **The visitor's address.** A TCP `serversTransport` sends PROXY protocol v2 to Traefik's node port 30443.
- **Networks (D-19).** Three, in `deploy/server/front-proxy/networks.yaml`: `hsl-front-public`, which the proxy alone joins and which carries its published ports and default route, and the internal `hsl-front-nonprod` and `hsl-front-prod`, each shared with one cluster's node only. It is on neither k3d network: from those it reached nonprod's registry, which asks for no credential.
- **Trust.** Each cluster's Traefik believes a PROXY header only from the proxy's two fixed addresses, one on each cluster's network. The gate step `front-proxy-trust` holds the flags equal to the networks file.
- **Who runs it.** `mise run prod:bootstrap` creates or repairs the proxy and its networks and checks their members. `mise run nonprod:deploy` connects nonprod's node to its front network when it is not on it.

## Consequences

- The serverlb template is gone, and nonprod's serverlb publishes on loopback only.
- Either public URL needs `mise run prod:bootstrap` on a fresh server, after nonprod's node exists (`nonprod:deploy`).
- One proxy carries both environments: while it is down or being made again, neither URL answers. A change of its image or run arguments makes it again, and a Traefik bump is such a change.
- A PROXY line sent by a client fails the connection, and a header sent from the server itself is ignored by both Traefiks (read on 2026-12-18, `05.3-05-SUMMARY.md` and `05.3-11-SUMMARY.md`; prose only, no test re-checks either). The gate holds the flags, not the behaviour.
- Whoever takes the proxy over still reaches both nodes' ports and can claim any visitor address. The list is in [SECURITY.md](../../engineering-practices/SECURITY.md#published-ports).
- Unwind trigger: prod moves to a server of its own, so nothing is left to route by host name, or the proxy's outages, which take both environments down at once, stop being acceptable.
- Exit cost: one container, two files and one script. Without it one cluster's serverlb publishes 80 and 443 again, and the other cluster has no public URL until it has an address of its own. For nonprod, on the server: `docker rm -f hsl-front-proxy`, then `k3d node edit k3d-hsl-serverlb --port-add 0.0.0.0:80:30180 --port-add 0.0.0.0:443:30443`. That serverlb passes no PROXY protocol, so Traefik would count its limits by the serverlb's address, not the visitor's. Estimated hours.

Sources:
- `.planning/phases/05.3-prod-environment/05.3-RESEARCH.md`, "Alternatives Considered" and "Pattern 1" (this repository).
- `.planning/phases/05.3-prod-environment/05.3-05-SUMMARY.md` and `05.3-11-SUMMARY.md`: the cutovers, the readings of the visitor's address, the limits and the reach of the proxy (this repository).
- `.planning/phases/05.3-prod-environment/05.3-CONTEXT.md`, D-02, D-04 and D-19: the user's decisions (this repository).
