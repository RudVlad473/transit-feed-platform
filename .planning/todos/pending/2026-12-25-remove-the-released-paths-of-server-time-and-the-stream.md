---
created: 2026-12-25T15:40:00Z
title: Remove the released paths of the server time and stream routes
area: api
severity: minor
files:
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/ServerTimeController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamController.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/ServerTimeControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
  - deploy/overlays/nonprod/4-front/ingressroute.yaml
  - deploy/overlays/prod/5-front/ingressroute.yaml
---

## Problem

`/api/v1/server-time` and `/api/v1/vehicle-positions/stream` became `/api/v1/serverTime` and
`/api/v1/vehiclePositions:stream` (`X-09`). Both old paths were live on prod, so `console-server` answers both for
one release, for the tabs opened before it.

## Solution

Once the release that carries the new names has been on prod and a further release is due:

- drop the old path from the two `@GetMapping`s, and their two `…releasedPath…` test cases,
- drop `RELEASED_PATHS` from `ArchitectureTest`,
- drop the second `Path` from the stream rule of both IngressRoutes, and the sentence about it in the nonprod
  file's comment. The other rule keeps refusing `%3A`.

Read prod's access log first for requests of the old paths.
