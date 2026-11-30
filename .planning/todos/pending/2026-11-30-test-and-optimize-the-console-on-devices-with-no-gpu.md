---
created: 2026-11-30T13:34:15.000Z
title: Test and optimize the console on devices with no GPU
area: ui
severity: major
files:
  - services/console-client/src/pages/live-vehicles/ui/vehicle-map.tsx
  - tests/browser/perf/frame-baseline.mjs
  - docs/engineering-practices/LESSONS_LEARNED.md
  - .planning/REQUIREMENTS.md (SERVE-09)
---

## Problem

The user's request (2026-11-30): "we must test how our website behaves on devices without any gpu at all and
optimize for that too conditionally". Every frame-time number so far is from a real GPU (GTX 1660 Ti through
Mesa d3d12); nothing has been measured on a device that draws WebGL in software (SwiftShader, llvmpipe), which
is what a visitor with no GPU, a remote desktop or a locked-down browser gets. What is known:

- On this host, Chromium's default is software rendering, and it is the only way the page ran before 2026-11-30
  (Chrome for Testing 159, `--use-angle=swiftshader`). The page rendered there, but no frame time was taken, and
  a software-rendered number says nothing about a GPU page, and nothing yet says how the page behaves for a
  visitor who has no GPU.
- The page needs WebGL2. With it off the page throws and the vehicle list does not render (STATE.md concern
  of plan 01-18); SERVE-09 ("degrades when the graphics context is unavailable") owns that and is Pending.
- On the GPU, the full OpenFreeMap dark style (47 layers) drops frames while zooming (122 and 136 of about 200
  frames over 33 ms in a zoom cycle; 0 and 6 with only the background layer). On software rendering the cost
  of the same layers is unmeasured and is likely larger.

## Solution

TBD. Measure on software rendering first, then decide a conditional lean mode. Hints, none verified:

1. Measure first. `tests/browser/perf/frame-baseline.mjs` refuses to run unless the renderer names NVIDIA; add a
   deliberate software mode (a flag that asserts `SwiftShader` or `llvmpipe` instead) and record opening view,
   motion and zoom, with the renderer line, as the procedure in `docs/engineering-practices/PERFORMANCE.md` ("How to measure") already requires.
2. Detect "no GPU" in the page: `UNMASKED_RENDERER_WEBGL` containing `SwiftShader` or `llvmpipe`, or
   `failIfMajorPerformanceCaveat: true` on the WebGL context, or a measured frame time over a threshold for a few
   seconds. Decide which signal is trustworthy before using it.
3. A conditional lean mode when software rendering is detected: for instance a trimmed basemap style, shorter
   trails, no 3D buildings, a lower pixel ratio, a lower update rate. What each costs the visitor is a decision for the
   user, and the zoom-lag decision of 2026-11-30 (trimmed basemap) is the same question for the GPU case.
4. When there is no WebGL at all, SERVE-09's degrade (a table or list of vehicles) applies; the vehicle table was
   removed on 2026-11-29 ("there is no reason to support it"), so that decision has to be reopened or the degrade
   defined another way.
