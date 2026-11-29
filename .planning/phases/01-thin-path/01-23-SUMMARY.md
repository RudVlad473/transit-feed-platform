---
phase: 01-thin-path
plan: 23
subsystem: console-client
tags: [playwright, mutation-flip, csp, attribution, gate, osv-scanner, trivy]

requires:
  - phase: 01-thin-path
    provides: plan 01-22's page, its live checks and its cluster build
provides:
  - red evidence (one flip each) for the policy-violation live test and the attribution hit test
  - a restored cluster build and a green 11-test live spec
  - a read of `gate.fish --fast` (green) and `gate.fish --scan` (one out-of-scope finding) on the committed tree
affects: [01-24, 01-25, 01-26, 01-27]

plan_head_before: 82852e0ba5e657be56b4d794a2f35c787a6ad0cb
plan_head_after: 82852e0ba5e657be56b4d794a2f35c787a6ad0cb

actuals:
  tokens: 540    # chars/4 over the realized diff: the 2,189-byte deferred-items.md entry (no source file changed net)
  tasks: 2
  commits: 0     # MEASURED at SUMMARY write: git rev-list --count 82852e0..HEAD; the docs commit of this plan follows the SUMMARY

tech-stack:
  added: []
  patterns: ["a mutation flip made on the committed tree, proven restored by `git diff --exit-code`, then a restored rebuild"]

key-files:
  created: []
  modified: []

key-decisions:
  - "No package override: the scan found no advisory in a package plan 01-22 added; the one finding (a Debian base-image package of hfp-feed-ingest) is named and left to the user"

requirements-completed: [SERVE-03, SERVE-10]

duration: 26min
completed: 2026-11-29
status: complete
---

# Phase 01 Plan 23: Flips and gates for the trips-example page Summary

**Two live checks that had no red-before were each shown red under one flip and green after the restore; the tree and the cluster are as plan 01-22 committed them. `gate.fish --fast` passed (17 steps); `gate.fish --scan` found nothing in the packages plan 01-22 installed and failed on one HIGH Debian package (`libzstd1`) in the hfp-feed-ingest base image, which is named and left to the user.**

## Performance

- **Duration:** 26 min (14:29:07Z to 14:55:08Z)
- **Tasks:** 2 of 2
- **Files modified:** none net (two flipped and restored, see below); `deferred-items.md` gained one entry
- **Commits by the tasks:** 0, as the plan intends

## Task 1: the flips

**Baseline** (cluster as plan 01-22 left it, `pnpm --dir tests/browser exec playwright test --grep "trails run without|attribution links"`): both green, 2 passed in 44 s. The unit suite printed 137 passed before any flip.

**The flipped build** (both lines in one build, as Design decision 1 allows):

1. `services/console-client/src/map/VehicleMap.tsx`: the line `core: { worker: false },` removed from `BUILDING_LOAD_OPTIONS` (its comment was left in place).
2. `services/console-client/src/styles.css`: a rule `.map-attribution { pointer-events: none; }` added before `.map-attribution a`.

Then `pnpm run build` (exit 0), `docker build`, `k3d image import`, `rollout restart deploy/console-server`, `rollout status` (rolled out). `/config.json` still showed the dark style; the new pod was 25 s old when the tests ran. Both tests were run with `--retries=0` and both went red:

| Test | Flipped line | What it said |
| ---- | ------------ | ------------ |
| the attribution links are not covered by the map canvas | `.map-attribution { pointer-events: none }` | expected `/:link$/`, received `"div#view-default-view.:other"`: the element at the first link's centre was the DeckGL view div, not the link |
| the trails run without a console error, page error or policy violation | `core: { worker: false }` removed | "page errors while the trails animate" and "console errors while the trails animate" both failed. Page errors: `Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at 'https://unpkg.com/@loaders.gl/mvt@4.5.5/dist/mvt-worker.js' failed to load.` Console errors (20 in the first run): the same message, `Worker exception: Error: Failed to load worker mvt (#1, #2, #3 of 3) from https://unpkg.com/@loaders.gl/mvt@4.5.5/dist/mvt-worker.js`, and the matching stack lines |

**Line flipped for each test file (CLAUDE.md, Test tasks):** the worker option for the policy test, the pointer-events rule for the hit test. The two tests were red in the same run, each with a message naming the mechanism of its own flip, so I did not repeat either flip alone: the pointer-events rule cannot make a worker load, and a worker load cannot move the element at an attribution link. That is an argument from the two failure messages, not a separate run of each flip.

**Restore.** Both lines were put back with the exact reverse edits (the Edit tool, no script). `git diff --exit-code -- services/console-client/src/map/VehicleMap.tsx services/console-client/src/constants.ts services/console-client/src/styles.css` exited 0, and `rg -n 'worker: false'` over `VehicleMap.tsx` and `constants.ts`, comments excluded, printed 1 line. The restored build was rebuilt and rolled the same way; the pod was 41 s old at the check, `/config.json` showed `https://tiles.openfreemap.org/styles/dark`, and the served bundle changed from `index-DWpI8B5F.js` (flipped) to `index-BiI2AgFJ.js` (restored). The whole live spec on it: **11 passed (3.1 min)**, no retries, including both flipped tests. No kustomize apply was made.

## Task 2: the gates

Both run once, in the background, on the committed tree, with nothing running beside them.

| Gate | Wall time | Exit | Steps |
| ---- | --------- | ---- | ----- |
| `fish scripts/checks/gate.fish --fast` | 12 min 20 s (14:38:46Z to 14:51:06Z; 9 min 19 s of it is gitleaks reading the git-ignored `data/` recordings, the item logged in `deferred-items.md` under 01-13) | 0 | 17 of 17 PASS: ruff, mypy, gitleaks, uv-lock-workspace, uv-lock-hfp-feed-ingest, python-pins, image-digests, test-map, workload-local-operators, workload-local, workload-local-services, exposed-services, service-accounts, event-log-registry, hadolint, actionlint, trivy-config |
| `fish scripts/checks/gate.fish --scan` | 2 min 43 s (14:51:18Z to 14:54:01Z; the image build was mostly cached) | 1 | PASS osv-scanner, PASS trivy-fs, PASS build-images, **FAIL trivy-images** |

`--fast` does not lint TypeScript, so its PASS says no secret and no static rule was broken, not that the console works.

**Advisories.** `osv-scanner` read `services/console-client/pnpm-lock.yaml` (326 packages, including the packages plan 01-22 installed) and printed "No issues found"; `trivy fs` reported 0 for the lockfiles. **No advisory exists in `@deck.gl/react`, `@deck.gl/widgets`, `preact`, `@floating-ui/*` or `@loaders.gl/mvt`**, so no override was made and no package file changed. The only finding of the scan:

| Image | Package | Advisory | Severity | Installed | Fixed in |
| ----- | ------- | -------- | -------- | --------- | -------- |
| `hfp-feed-ingest:dev` (debian 12.15) | `libzstd1` | CVE-2026-124851 (zstd: Zstandard information disclosure via uninitialized buffer) | HIGH | 1.5.4+dfsg2-5 | 1.5.4+dfsg2-5+deb12u1 |

It is an operating-system package of the `python:3.13.18-slim-bookworm` base image of a service this plan set does not touch, and the plan forbids edits under `services/` other than the console-client. It is named here and in `deferred-items.md` and left to the user; Constitution Section 4 says a fixed version is upgraded, so the fix (a newer base-image digest, an `apt-get upgrade` of the package, or a reasoned accept in the trivy config) is the owner's to choose. The console-server image has 0 findings. The first image table (probably console-client, by the order of the Dockerfiles; I did not confirm it) printed `-` for every target, meaning trivy found nothing to scan in it, so the image scan says nothing about the npm packages and the OSV scan is what covers them. `--scan` was not re-run, as the plan only re-runs it after an override.

**Suite and build on the committed tree:** `pnpm --dir services/console-client run test` prints 137 passed (10 files) and `run build` exits 0.

## Deviations from Plan

### Auto-fixed Issues

**1. [Orchestrator note, carried from 01-22] The attribution flip targets `.map-attribution`**
- **Issue:** the plan's flip (ii) names `.maplibregl-ctrl-attrib`, a selector plan 01-22 removed from the page.
- **Fix:** the pointer-events rule was added to `.map-attribution`, the element above the deck.gl canvas.
- **Files modified:** `services/console-client/src/styles.css` (flipped and restored; no net change)

**2. [Plan expectation not met] The policy test went red through page errors and console errors, not through the violations assertion**
- **Found during:** Task 1, flipped run
- **Issue:** the plan expected a violation naming a worker script address off the page's origin. The test's `Content-Security-Policy violations` assertion did not fail; the failures were the `importScripts` page error and the console errors above.
- **Reading:** `https://unpkg.com/@loaders.gl/mvt@4.5.5/dist/mvt-worker.js` answers HTTP 200 from this machine, and the served header holds `script-src 'self'` and `worker-src 'self' blob:` with no unpkg entry, so the CSP most likely refused it. A worker's violation is reported in the worker's scope, which the page's `securitypolicyviolation` listener does not see. I did not observe the CSP report itself, so "CSP refused it" is an inference. The test is red under the flip, which is what the project rule asks, and is left as it is.

### Out of scope, logged

**3. `trivy-images` fails on `libzstd1` in the hfp-feed-ingest base image** (see Task 2). Logged in `.planning/phases/01-thin-path/deferred-items.md`, not fixed.

## Known stubs

None.

## Threat Flags

None. T-01-64 (a flipped image left serving): the restore guard exited 0, the restored image is serving (pod age 41 s at the check, bundle name changed), and the live spec is green on it. T-01-SC: the scan was read; no advisory in the new packages.

## Not run, not shown

- Not run: `gate.fish --full`, `gate.fish --e2e`, `/review-tests`, `/rushmore review` (verify-phase runs the last two), the user's look, the frame rate.
- The attribution test is red under a pointer-events flip on `.map-attribution`; a flip of the z-index rule would be a different mutation and was not made.
- **UAT items 1 and 8 are not claimed**; they stay open for the user's second look.

## Self-Check: PASSED

Checked after writing: `git diff --exit-code` over the three flipped files exits 0 (HEAD `82852e0`); `deferred-items.md` holds the 01-23 entry; `git rev-list --count 82852e0..HEAD` is 0 at write time, matching `commits: 0` (a docs commit follows). The task commits the plan names do not exist because the plan makes none.
