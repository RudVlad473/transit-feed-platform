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
