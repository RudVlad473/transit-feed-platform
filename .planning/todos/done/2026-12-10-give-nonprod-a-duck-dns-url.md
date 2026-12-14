---
created: 2026-12-10T00:00:00.000Z
title: Give nonprod a Duck DNS URL for UAT and tests (Phase 5)
area: cluster
severity: feature
resolves_phase: 5
---

## Problem

Reaching the console on nonprod needs the SSH tunnel (`mise run nonprod:open`), and tests have no URL of their own.

## Request

User, 2026-12-10: "for phase 5, let us wire a url that would route us to nonprod for our app using duck dns' url so
it's easier for us to UAT nonprod without having to write custom wiring plus we'd have an actual url to expose to
tests".

## To settle when planning

- Who may reach it. Today only SSH is reachable from outside netcup-hsl (checked in plan 04.1-09), and nonprod is
  permanently in test mode, so a public URL changes what is exposed. The repository is public.
- HTTPS, and how the certificate is issued and renewed.
- Which tests use the URL, and whether the test broker stays behind SSH.

## Resolution (plans 05-06 and 05-18, 2026-12-14)

The URL is https://nonprod.hsl-rudvlad473.duckdns.org/.

- **Who may reach it:** anyone, with no password, behind rate and stream limits (D-09). Only `console-server`'s port
  8080 is behind it: the console, its two `GET` endpoints and `/livez` and `/readyz`. Flipt's page, the test broker and
  Prometheus stay behind SSH (D-10).
- **HTTPS:** Traefik in the cluster gets a certificate from Let's Encrypt over HTTP-01 and keeps it on the claim
  `traefik-acme`. The one issued on 2026-12-14 ends on 2027-03-14. Renewal is Traefik's own and has not been seen yet.
- **Tests:** `CONSOLE_BASE_URL` points the browser projects at another address than the tunnel. The `page-load`
  project passed there (11 of 11, no 429). The scenario projects stay on the tunnel, since they need the test broker.
- **Readings:** the limits, the stream, the isolation and the memory are in
  `.planning/phases/05-history-capture/05-18-SUMMARY.md`; the decision is in `ADR-tech-0016`'s amendment.
