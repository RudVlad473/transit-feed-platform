---
created: 2026-12-18T00:00:00.000Z
title: Fix the failing weekly scan of third-party images
area: security
severity: security
---

## Problem

On 2026-12-18 `mise run gate:remote-images` reported HIGH findings with a fix in seaweedfs 4.57,
cp-schema-registry 8.4.1, Flipt v2.14.2, Fluent Bit 5.2.1, Traefik v3.8.2, Prometheus v3.17.0-rc.0 and the Strimzi
1.3.1 Kafka and operator images. The weekly `supply-chain` run of 2026-12-14 had already failed; its cause was not
read. The push gate does not run this scan.

## Solution

Read the failed run, then move each image to its fixed version or record why not. Each new version is an approval.
