---
phase: 05-history-capture
plan: 06
subsystem: infra
tags: [supply-chain, approvals, traefik, crd, trivy, duckdns]

requires:
  - phase: 05-history-capture
    provides: "05-03's HSL credit on the page (D-13); 05-05's nonprod deploy"
provides:
  - "Evidence table for the Traefik image and CRD file, collected without adding either anywhere"
  - "DNS reading for nonprod.hsl-rudvlad473.duckdns.org against the server's address"
affects: [05-18]

actuals:
  tokens: 2245
  tasks: 1
  commits: 0
plan_head_before: 54f4a06d130a340cfb7a1725476af2a74857e278
plan_head_after: 54f4a06d130a340cfb7a1725476af2a74857e278

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/05-history-capture/05-06-SUMMARY.md
  modified: []

key-decisions: []

# Filled when the plan completes; Tasks 2 and 3 are not done.
requirements-completed: []

coverage:
  - id: D1
    description: "Evidence rows for the Traefik image and CRD file, with digest or SHA-256, source and scan result, and the DNS reading"
    verification:
      - kind: other
        ref: "rg -n 'sha256:[0-9a-f]{64}' 05-06-SUMMARY.md && rg -n '62\\.83\\.180\\.214' 05-06-SUMMARY.md"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user's answers to Q1 (the artifact) and Q2 (publishing ports 80 and 443)"
    verification: []
    human_judgment: true
    rationale: "Only the user can answer; blocking-human checkpoint, not yet answered."

duration: 5min
completed: 2026-12-14
status: in-progress
---

# Phase 5 Plan 6: Traefik as the public front (stopped at the approval checkpoint)

**Traefik 3.8.1, the planned candidate, now has 3 HIGH CVEs with fixes in its Alpine packages; 3.8.2 scans with none, so 3.8.2 is proposed. Nothing is installed or published.**

Task 1 of 3 is done. Task 2 waits for the user, and Task 3 has not started.

## Evidence

Collected 2026-12-14, about 12:50 UTC. Image findings are HIGH and CRITICAL from Trivy 0.76.2 (vulnerability DB of 2026-12-13, Java DB of 2026-12-13), with the repository's `trivy.yaml`, and counted a second time with unfixed findings included and no ignore file. Both counts were equal for both images.

| Artifact and version | Registry and release date | Source repository | Checksum or digest | How checked | Scan findings |
| --- | --- | --- | --- | --- | --- |
| **Image, proposed:** `docker.io/library/traefik:v3.8.2` | GitHub release 2026-12-10 17:55 (3 days old). Docker Hub tag last pushed 2026-12-12 14:10 (under 2 days); its amd64 manifest 2026-12-10 20:09 | github.com/traefik/traefik (tag commit `70218401`); image recipe github.com/traefik/traefik-library-image (revision `85a5089a`) | `sha256:2726607832a1f9475c4b011547ccc27bba3d29bca70841696e46fd3f3cdaf267` (index; has linux/amd64 `sha256:46854f008e3e93eddbaaa5c8becee4e69cae62a019455f155a4c995e8263c429`) | registry API and Docker Hub API give the same two digests; `trivy image --image-src remote` | **0**, unfixed included; 0 secrets (Alpine 3.25.0, 18 apk packages; 369 Go modules, stdlib 1.27.5) |
| Image, the plan's candidate: `docker.io/library/traefik:v3.8.1` | GitHub release 2026-12-07 07:47 (7 days old). Docker Hub tag pushed 2026-12-07 20:12 (7 calendar days, 6 days 17 hours by the clock) | same (tag commit `7f6c3967`; recipe revision `91bbbd5c`) | `sha256:e7db1d52872c35deece0a5094549bd49ff8f63f940b88b92b9fc6a48a80c729a` (index; has linux/amd64 `sha256:e1d45b296671d073a266f249c184794d4eae5cfead1abdd91ac2625725f7cc97`) | same | **3 HIGH CVEs (7 package rows), all with a fix**, unfixed included (Alpine 3.24.4, stdlib 1.27.4) |
| **CRD file, proposed:** `kubernetes-crd-definition-v1.yml` at tag v3.8.2 | GitHub, the release of 2026-12-10 | github.com/traefik/traefik, `docs/content/reference/dynamic-configuration/` | sha256 `738e117f2ef0b8301c12eb05046515a7466c6d95bc46b1365f6801cfa39dbaeb`, 293391 bytes | `gh api` raw content; local git blob id equals the API's (`85748f8b`) | `trivy config`: 0 failures at any severity. 10 CRDs |
| CRD file at tag v3.8.1 | the release of 2026-12-07 | same | sha256 `bd5d1fe7fd51d2c16c03fb102b13c83f6e0286d76ab5d0d6d097445c4133a483`, 292213 bytes | same (`9f0a1259`) | `trivy config`: 0 failures. 10 CRDs |
| RBAC reference file `kubernetes-crd-rbac.yml`, identical at both tags (not applied) | the same releases | same | sha256 `01e592c73d42c225351fe41b40162fc77ec5239773e7d7be81d40bba08f65f27`, 1563 bytes | same (`eb3f708b`) | `trivy config`: 1 CRITICAL (KSV-0041, a ClusterRole reading Secrets). The plan writes a namespaced Role in its place |

CRD kinds, both tags: IngressRoute, IngressRouteTCP, IngressRouteUDP, Middleware, MiddlewareTCP, ServersTransport, ServersTransportTCP, TLSOption, TLSStore, TraefikService.

### The findings in 3.8.1

| CVE | Packages | Fixed in | What it is |
| --- | --- | --- | --- |
| CVE-2026-107494 | `libcrypto3`, `libssl3` 3.5.9-r0 | 3.5.10-r0 | OpenSSL denial of service, QUIC frame queueing |
| CVE-2026-124709 | `libcrypto3`, `libssl3` 3.5.9-r0 | 3.5.9-r2 | OpenSSL denial of service, QUIC stream memory leak |
| CVE-2026-140044 | `busybox`, `busybox-binsh`, `ssl_client` 1.37.0-r31 | 1.37.0-r32 | BusyBox HTTP daemon information disclosure |

`gate:remote-images` would fail on them, and [SECURITY.md](../../../docs/engineering-practices/SECURITY.md) says a finding with a fix is fixed, not accepted.

### Advisories

- Neither 3.8.1 nor 3.8.2 is in an affected range: OSV and GitHub's global advisory database return none for either, and no range in the repository's advisories published since 2026-09-01 includes them.
- The newest four (2026-12-09 to 12-11, all HIGH) are fixed in 3.8.1.
- The 3.8.2 release notes list no CVE. Its migration notes add TLS options on backend connections and a log warning for TLS settings that allow non-post-quantum key exchange; I saw nothing that changes the plan's design.

### Tools in the image

`busybox`, `busybox-binsh` and `ssl_client` are in the package list of both scans, and the base layer of each (digest checked after download, listed, not run) holds `/bin/sh`, `/bin/cat` and `/usr/bin/wget` as links to busybox. Plan 05-18's checks can use them. The image declares no `USER`; the hardened-workload component sets 10001.

## Name check

Read 2026-12-14 12:51 UTC for `nonprod.hsl-rudvlad473.duckdns.org`.

| Source | A | AAAA |
| --- | --- | --- |
| `dig @1.1.1.1` | 62.83.180.214 | empty answer (status NOERROR) |
| `dig @8.8.8.8` | 62.83.180.214 | empty answer (status NOERROR) |
| netcup-hsl, `ip -4 -o addr show eth0` | 62.83.180.214/22 | not read |

The name points at the server.

## What this task did and did not do

- Added to a manifest, installed or run in the cluster: nothing. `rg -c 'library/traefik' deploy` prints nothing. On the server, one read-only `ip addr` call.
- `trivy` was run directly, not through `gate.fish`, as the plan asks and 05-01 did: the gate scans only images an overlay renders.
- Scratch downloads in `build/approvals-05-06/` were removed with `trash-put`.
- Not verified: image signatures, and that the binary in the image is built from the tagged source.
- `gate:remote-images` was not run for this task. Its last recorded result is exit 1 on four other images ([deferred-items.md](deferred-items.md), 2026-12-14), so Task 3's gate check cannot pass until the user decides those.

## Questions put to the user

Option 1 is the recommendation in each.

- **Q1, the Traefik artifact:**
  1. Approve `traefik:v3.8.2@sha256:27266078...f267` with the CRD file of tag v3.8.2. 0 findings; the image is under 2 days old, so D-17's waiver of the 7-day wait (written when 3.8.1 was the reading) applies to it. (recommended)
  2. Refuse. The plan stops and 05-18 waits with it.
  3. Approve 3.8.1 by digest with the CRD file of tag v3.8.1 instead. Older image, 3 fixable HIGH CVEs, which need `.trivyignore.yaml` entries and a new recorded exception to "fix, never accept".
- **Q2, publishing ports 80 and 443 on netcup-hsl's public address:**
  1. Go; D-09 and D-15 decided the exposure. (recommended)
  2. Wait. The plan stops and 05-18 waits with it.

## Approvals

The orchestrator put two questions to the user. Q1: which Traefik image (1. 3.8.2, recommended, digest `sha256:2726607832a1...`, with the CRD file of tag v3.8.2, installed at once under the D-17 waiver; 2. refuse; 3. 3.8.1). Q2: publish ports 80 and 443 publicly (1. go, recommended; 2. wait).

The user's reply, verbatim, on 2026-12-14:

> approved

**Reading (the orchestrator's, not the user's words):** Q1 1 and Q2 1. The orchestrator told the user that reading.

So Task 3 uses `docker.io/library/traefik:v3.8.2` at the index digest of the table above and the CRD file of tag v3.8.2 at the table's SHA-256, wherever the plan says 3.8.1. The approval covers Task 3 as the plan writes it (the deploy to nonprod, the two public ports, the serverlb template) and nothing beyond that.

## Task Commits

1. **Task 1: Collect the evidence for Traefik and check the name, installing nothing** - `5238806` (docs).

## Decisions Made

Traefik 3.8.2 and the publishing of ports 80 and 443 are approved (see Approvals).

## Deviations from Plan

**1. [Rule 2 - Missing information] 3.8.2 is proposed over 3.8.1**
- **Found during:** Task 1
- **Issue:** the plan prefers an image at least 7 days old, which is 3.8.1, but it has 3 fixable HIGH CVEs that the repository's scan policy does not let pass.
- **Fix:** scanned both releases, put both in the table and recommend the clean one. The choice stays the user's (Q1).
- **Files modified:** this file only.

**Total deviations:** 1 (information added; nothing installed).

## Issues Encountered

None.

## Next Phase Readiness

Task 3 needs Q1 and Q2 recorded here. It uses the version, digest and CRD SHA-256 of the row the user approves.
