# Use Traefik in the nonprod cluster as the public front, with IngressRoute objects

Status: accepted 2026-12-15, amended 2026-12-18. Phase 5 decisions D-09, D-15, D-16 and D-17, made by the user on 2026-12-12. Closes C-042 of `docs/stack/DEFERRED.md`.

## Context

The nonprod console was reached only through the SSH tunnel, and C-042 deferred public hosting because no hosted URL was wanted. Phase 5 wants one: a visitor opens `https://nonprod.hsl-rudvlad473.duckdns.org/` with no password and no cookie (D-09), over a Let's Encrypt certificate, with a limit on the request rate and on the number of open streams, since `console-server`'s stream is a long-lived connection. Only the console is public. Flipt's page, the test broker and Prometheus stay behind the tunnel (D-10).

The first plan was nginx and certbot on the server host, approved in plan 05-01. The user replaced it with a front inside the cluster (D-15), and one Duck DNS name that further services get host names under, because the account holds few names.

## Considered Options

- **Traefik in its own namespace, with IngressRoute objects and its own ACME (chosen).** Pros: one place for the certificate, the routes and the limits, all in manifests that the deploy applies; middlewares for the request rate and for streams per visitor and in total; no software added to the host. Cons: a new third-party image and a vendored CRD file to keep in step; the visitor's address needs the PROXY protocol (below).
- **nginx and certbot on the server host.** The recommendation approved in plan 05-01, replaced by the user (D-15). It would have added two Debian packages to the host, with six nginx advisories that Debian has not fixed for trixie, one of them applying to any TLS termination.
- **k3s's bundled Traefik.** Disabled in `deploy/server/k3d/cluster.yaml`; enabling it changes the server's arguments and needs a cluster recreate, which drops the claims.
- **Publishing on the server node.** Also needs a cluster recreate.
- **Traefik through Gateway API instead of IngressRoute.** Traefik's built-in ACME issues no certificate for Gateway API listeners; its documentation says to use cert-manager for those (checked against the Traefik documentation on 2026-12-15). That would add a controller for no gain here.

## Decision

Traefik 3.8.2, pinned by digest, runs in the namespace `hsl-front`. Its custom resource definitions are the vendored file `deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml` of the same tag, applied by each environment's `1-operators`. The front is `deploy/stacks/front/`, which each environment's front stage builds on with its own routes: `nonprod/4-front/` and, since 2026-12-18, `prod/5-front/`.

- **Namespace and reach.** Traefik reaches `console-server` through a Service of type ExternalName in `hsl-front`, which names `console-server.hsl-platform.svc.cluster.local`, so it holds no right in `hsl-platform`. Its Role is namespaced to `hsl-front`, and a NetworkPolicy limits what it can reach. Plan 05-18 read that from the Traefik pod `console-server` answers and Flipt and the Schema Registry do not.
- **Routes.** An IngressRoute with three rules: the stream, a past moment and everything else. The limits are Traefik middlewares; their numbers stay in [ADR-tech-0016's amendment](0016-abuse-protection-bucket4j.md#amendment-2026-12-14-the-limits-are-traefik-middlewares), which this record links and does not repeat.
- **Certificate.** Let's Encrypt over HTTP-01, with ACME storage in `/data/acme.json` on the claim `traefik-acme`, so a restart and a deploy keep it (plan 05-18 compared the serial and the file's hash before and after both). A `k3d cluster delete` drops the claim, and Let's Encrypt allows 5 identical certificates a week.
- **Ports.** The server's firewall accepts SSH only, and ports 80 and 443 are the exception, because Docker publishes them past its input chain. Since 2026-12-18 the front proxy `hsl-front-proxy` publishes them, in place of the k3d serverlb, and reaches Traefik's node ports 30180 and 30443 over a Docker network for each cluster (`hsl-front-nonprod`, `hsl-front-prod`), shared with that cluster's node only (`deploy/server/front-proxy/networks.yaml`). Every other published port stays on `127.0.0.1`.
- **The visitor's address.** The front proxy sends it by PROXY protocol v2 (`deploy/server/front-proxy/routes.yaml`), which replaced the template the deploy wrote into the k3d serverlb. Each Traefik trusts the PROXY protocol only from the proxy's two fixed addresses, one on each cluster's network. A PROXY line sent by hand from a client made the connection fail (read on 2026-12-18, `05.3-05-SUMMARY.md`; prose only, no test re-checks it).

## Consequences

- The per-visitor limits are the connection's address, which is the visitor's only because the front proxy sends the PROXY protocol (until 2026-12-18 the k3d serverlb did).
- 2026-12-18, amended in place (phase 05.3, D-01 and D-02): a second cluster for prod shares the server, so ports 80 and 443 moved from nonprod's serverlb to the front proxy, a container outside both clusters, and the serverlb template is gone. Traefik in each cluster stays as decided here. The front proxy itself is decided in [ADR-tech-0021](0021-front-proxy-traefik-passthrough.md).
- 2026-12-18, amended in place (phase 05.3, D-19): the front proxy left the two k3d networks, from which it reached nonprod's registry, for a network of its own for the public ports and one for each cluster, shared with that cluster's node. Traefik's trust, until then the whole range `172.16.0.0/12`, was narrowed to the proxy's two addresses.
- A Traefik bump replaces the vendored CRD file with the one of the same tag and is a new artifact that the user approves, with its scan. 3.8.2 was chosen over 3.8.1, which had three fixable HIGH findings.
- Nonprod is public with no authentication. Addresses behind one NAT share their limits, and thirteen addresses can hold all 50 streams (ADR-tech-0016's amendment).
- Traefik's memory limit is 128Mi; its peak under plan 05-18's readings was 76.6 MiB.
- C-042 is decided for nonprod: `docs/stack/TRIAGE.md` points here. A prod environment and GitOps, deferred when this was written, are decided since 2026-12-18 ([ADR-tech-0021](0021-front-proxy-traefik-passthrough.md), [ADR-tech-0022](0022-gitops-flux-oci-releases.md)).
- Unwind trigger: Traefik's ACME or its CRDs change in a way that a bump of the pin cannot absorb, or a second Traefik replica is run (each counts its limits on its own): reopen the choice, with cert-manager as the first thing to weigh.
- Exit cost: the front is one stage of manifests. Replacing Traefik changes the route and middleware objects and the certificate source; the ports stay with the front proxy, which replaced the serverlb on them. Estimated hours to a day.

Sources:
- <https://github.com/traefik/traefik/blob/master/docs/content/setup/kubernetes.md> — read 2026-12-15 through Context7 (vendor docs, the Gateway API and ACME statement).
- `.planning/phases/05-history-capture/05-06-SUMMARY.md` and `05-18-SUMMARY.md` — the evidence for the image and the CRD file, the approval, and the readings of the certificate, the limits and the isolation (this repository).
- `.planning/phases/05-history-capture/05-CONTEXT.md`, D-09, D-10, D-15 to D-17 — the user's decisions (this repository).
