---
created: 2026-12-25T13:30:00.000Z
title: Adopt OpenAPI and RFC 9457 problem details for the REST routes
area: api
severity: minor
resolves_phase: 7
files:
  - contracts
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web
  - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
  - scripts/checks/gate.fish
---

## Problem

The user chose both on 2026-12-25 and bound them to Phase 7.

- No OpenAPI document exists, although ADR-tech-0017 chose one for the REST routes and `CONTRACT-02` is open.
- An error answers with a status (and `Retry-After` on a 503) and nothing that says why.

## Solution

- An OpenAPI document for the REST routes of both services, with a gate step that fails on a breaking change. Its linter can take over the mechanical checks of `X-09`.
- Error bodies as RFC 9457 `application/problem+json`. No exception message goes into a body (threat T-06-21 of Phase 6). `X-09` lists the AIP error body as not adopted, and this does not change that.

The errors of the history routes will have been released without a body by then, so check what reads them before changing their shape.
