---
created: 2026-12-20T19:30:00Z
title: Find why the vehicle stream unmount test fails under load
area: testing
severity: reliability
files:
  - services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts
  - services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts
---

## Problem

"closes the stream when the component unmounts" failed once on 2026-12-20 while the processor's integration suite
ran beside `gate.fish --full --part other`: `expect(vi.getTimerCount()).toBe(0)` got 1, after the server's
response had closed. It passed in the sequential full run before. The cause is unknown: which timer was left is not
in the output. The log is `build/261220-gate-speed/side1.rest.log` (git-ignored).

## Solution

Reproduce it under CPU load and find which timer remains.
