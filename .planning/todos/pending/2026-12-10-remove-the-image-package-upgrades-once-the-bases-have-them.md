---
created: 2026-12-10T00:00:00.000Z
title: Remove the service images' package upgrades once their base images have them
area: images
severity: minor
files:
  - services/console-server/Dockerfile
  - services/hfp-feed-ingest/Dockerfile
  - services/refinement-processor/Dockerfile
---

## Problem

The three images upgrade packages of their pinned bases to fix HIGH findings (CVE-2026-136270 in glibc and, in the
two Python images, CVE-2026-53613 in util-linux, beside the older ones their comments name). On 2026-12-10 the
newest `python:3.13.18-slim-bookworm` and `eclipse-temurin:21-jre-jammy` did not hold the fixes. The user chose to
upgrade in the build over leaving CI red.

## Solution

When a base image with those versions or newer is pinned, remove the upgraded packages, and in `console-server` the
whole layer.
