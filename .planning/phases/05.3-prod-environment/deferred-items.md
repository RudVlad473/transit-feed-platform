## Deferred Items

- `prod:bootstrap` on a just-restarted cluster applies the working tree's Flux stage to prod
  status: open
  **What:** seen by plan 09 on 2026-12-20: the bootstrap stopped and started `hsl-prod` to resize it, then found the Kustomization `release` not Ready and applied `deploy/overlays/prod/0-flux` from the working tree with `--force-conflicts`. That tree matched `origin/main` under `deploy/overlays`, so nothing differed. With an uncommitted change there, it would have reached prod until the next reconcile.

- SeaweedFS in prod is OOM killed at its container limit of 768 MiB
  status: open
  **What:** found by plan 09 on 2026-12-20: killed at 2026-12-19 21:11:21 and 2026-12-20 04:20:42 UTC (`05.3-MEASUREMENTS.md`, "OOM kills, read again"). The node's cap has no part in it. It held 738 MiB at the upkeep of 2026-12-20. Raising the limit changes `deploy/`, so it needs a push, and it adds to the node's working set the cap was sized from. What the killed writes lost was not checked.

- The remote image scan (`mise run gate:remote-images`) fails on third-party images this plan did not add
  status: open
  **What:** on 2026-12-18 it reported HIGH findings with a fix in seaweedfs 4.57, cp-schema-registry 8.4.1, Flipt v2.14.2, Fluent Bit 5.2.1, Traefik v3.8.2, Prometheus v3.17.0-rc.0 and the Strimzi 1.3.1 Kafka and operator images (10 images scanned; the two Flux images reported none). The push gate does not run this scan, so releases are not blocked; the weekly `supply-chain` workflow does, and its run of 2026-12-14 had already failed (its cause was not read).
