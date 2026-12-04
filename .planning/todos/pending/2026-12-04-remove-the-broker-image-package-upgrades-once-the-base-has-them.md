---
created: 2026-12-04T00:00:00.000Z
title: Remove the broker image's package upgrades once the base image has them
area: mosquitto
severity: minor
files:
  - services/mosquitto/Dockerfile
---

## Problem

`services/mosquitto/Dockerfile` upgrades five packages of its pinned base to fix the base's HIGH
findings. The upgrades are only needed while the base is older than those versions.

## Solution

Remove the upgrades when a base image with those versions or newer is pinned.
