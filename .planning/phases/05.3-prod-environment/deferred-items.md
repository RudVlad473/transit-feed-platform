## Deferred Items

- The remote image scan (`mise run gate:remote-images`) fails on third-party images this plan did not add
  status: open
  **What:** on 2026-12-18 it reported HIGH findings with a fix in seaweedfs 4.57, cp-schema-registry 8.4.1, Flipt v2.14.2, Fluent Bit 5.2.1, Traefik v3.8.2, Prometheus v3.17.0-rc.0 and the Strimzi 1.3.1 Kafka and operator images (10 images scanned; the two Flux images reported none). The push gate does not run this scan, so releases are not blocked; the weekly `supply-chain` workflow does, and its run of 2026-12-14 had already failed (its cause was not read).
