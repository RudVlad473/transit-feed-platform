# Use Traefik in the nonprod cluster as the public front, with IngressRoute objects

Status: accepted 2026-12-15. Phase 5 decisions D-09, D-15, D-16 and D-17, made by the user on 2026-12-12. Closes C-042 of `docs/stack/DEFERRED.md`.

## Context

The nonprod console was reached only through the SSH tunnel, and C-042 deferred public hosting because no hosted URL was wanted. Phase 5 wants one: a visitor opens `https://nonprod.hsl-rudvlad473.duckdns.org/` with no password and no cookie (D-09), over a Let's Encrypt certificate, with a limit on the request rate and on the number of open streams, since `console-server`'s stream is a long-lived connection. Only the console is public. Flipt's page, the test broker and Prometheus stay behind the tunnel (D-10).

The first plan was nginx and certbot on the server host, approved in plan 05-01. The user replaced it with a front inside the cluster (D-15), and one Duck DNS name that further services get host names under, because the account holds few names.

## Considered Options

- **Traefik in its own namespace, with IngressRoute objects and its own ACME (chosen).** Pros: one place for the certificate, the routes and the limits, all in manifests that the deploy applies; middlewares for the request rate and for streams per visitor and in total; no software added to the host. Cons: a new third-party image and a vendored CRD file to keep in step; the visitor's address needs the PROXY protocol (below).
- **nginx and certbot on the server host.** The recommendation approved in plan 05-01, replaced by the user (D-15). It would have added two Debian packages to the host, with six nginx advisories that Debian has not fixed for trixie, one of them applying to any TLS termination.
- **k3s's bundled Traefik.** Disabled in `deploy/k3d/cluster.yaml`; enabling it changes the server's arguments and needs a cluster recreate, which drops the claims.
- **Publishing on the server node.** Also needs a cluster recreate.
- **Traefik through Gateway API instead of IngressRoute.** Traefik's built-in ACME issues no certificate for Gateway API listeners; its documentation says to use cert-manager for those (checked against the Traefik documentation on 2026-12-15). That would add a controller for no gain here.

## Decision

Traefik 3.8.2, pinned by digest, runs in the namespace `hsl-front`. Its custom resource definitions are the vendored file `deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml` of the same tag, applied by `nonprod/1-operators`. The front is the stage `deploy/overlays/nonprod/4-front/`.

- **Namespace and reach.** Traefik reaches `console-server` through a Service of type ExternalName in `hsl-front`, which names `console-server.hsl-platform.svc.cluster.local`, so it holds no right in `hsl-platform`. Its Role is namespaced to `hsl-front`, and a NetworkPolicy limits what it can reach. Plan 05-18 read that from the Traefik pod `console-server` answers and Flipt and the Schema Registry do not.
- **Routes.** IngressRoute objects, two of them: the stream and everything else. The limits are Traefik middlewares; their numbers stay in [ADR-tech-0016's amendment](0016-abuse-protection-bucket4j.md#amendment-2026-12-14-the-limits-are-traefik-middlewares), which this record links and does not repeat.
- **Certificate.** Let's Encrypt over HTTP-01, with ACME storage in `/data/acme.json` on the claim `traefik-acme`, so a restart and a deploy keep it (plan 05-18 compared the serial and the file's hash before and after both). A `k3d cluster delete` drops the claim, and Let's Encrypt allows 5 identical certificates a week.
- **Ports.** The server's firewall accepts SSH only, and ports 80 and 443 are the exception, because Docker publishes them past its input chain. `deploy/k3d/cluster.yaml` names them: `0.0.0.0:80` to Traefik's node port 30180 and `0.0.0.0:443` to 30443. Every other published port stays on `127.0.0.1`.
- **The visitor's address.** The k3d serverlb is an nginx that forwards the two ports. Its stock template hides the visitor's address behind its own, and every visitor would share one limit. The deploy writes `deploy/k3d/serverlb-nginx.tmpl` into the serverlb, which is the stock template of `ghcr.io/k3d-io/k3d-proxy:5.9.0` with one change: the server of each public port sends the PROXY protocol. Traefik trusts the PROXY protocol only from `172.16.0.0/12`, the Docker network the serverlb sits on, and a PROXY line sent by hand from a client was refused (plan 05-06).

## Consequences

- The per-visitor limits are the connection's address, which is the visitor's only because the serverlb sends the PROXY protocol. A serverlb replaced by hand loses the template until the next deploy writes it again, and until then every visitor shares one address.
- The template edits a file internal to k3d, which a k3d bump can change. A change of the k3d pin rechecks `deploy/k3d/serverlb-nginx.tmpl` against the new proxy image's template (the Constitution's How to Maintain).
- A Traefik bump replaces the vendored CRD file with the one of the same tag and is a new artifact that the user approves, with its scan. 3.8.2 was chosen over 3.8.1, which had three fixable HIGH findings.
- Nonprod is public with no authentication. Addresses behind one NAT share their limits, and thirteen addresses can hold all 50 streams (ADR-tech-0016's amendment).
- Traefik's memory limit is 128Mi; its peak under plan 05-18's readings was 76.6 MiB.
- C-042 is decided for nonprod: `docs/stack/DEFERRED.md` and `docs/stack/TRIAGE.md` point here. A prod environment and GitOps stay deferred (C-041).
- Unwind trigger: Traefik's ACME or its CRDs change in a way that a bump of the pin cannot absorb, or a second Traefik replica is run (each counts its limits on its own): reopen the choice, with cert-manager as the first thing to weigh.
- Exit cost: the front is one stage of manifests and one template. Replacing Traefik changes the route and middleware objects and the certificate source; the ports and the serverlb stay. Estimated hours to a day.

Sources:
- <https://github.com/traefik/traefik/blob/master/docs/content/setup/kubernetes.md> — read 2026-12-15 through Context7 (vendor docs, the Gateway API and ACME statement).
- `.planning/phases/05-history-capture/05-06-SUMMARY.md` and `05-18-SUMMARY.md` — the evidence for the image and the CRD file, the approval, and the readings of the certificate, the limits and the isolation (this repository).
- `.planning/phases/05-history-capture/05-CONTEXT.md`, D-09, D-10, D-15 to D-17 — the user's decisions (this repository).
