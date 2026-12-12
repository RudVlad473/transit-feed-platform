---
phase: 05-history-capture
plan: 01
subsystem: infra
tags: [supply-chain, approvals, trivy, openfeature, iceberg, seaweedfs, flipt, nginx, certbot]

requires: []
provides:
  - "Evidence table for the eight new artifacts of phase 5, collected without installing any of them"
affects: [05-04, 05-05, 05-06, 05-07, 05-08]

actuals:
  tokens: 2800
  tasks: 1
  commits: 0
plan_head_before: 01ec6ecb4410177b3cb300f8863b342bb29391b6
plan_head_after: 01ec6ecb4410177b3cb300f8863b342bb29391b6

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/05-history-capture/05-01-SUMMARY.md
  modified: []

key-decisions: []

# Empty: this plan collects approvals and completes no requirement by itself.
requirements-completed: []

coverage:
  - id: D1
    description: "Evidence row for each of the eight artifacts: release date, source repository, checksum or digest, scan findings"
    verification:
      - kind: other
        ref: "rg -c 'openfeature-sdk|openfeature-provider-ofrep|iceberg-spark-runtime|iceberg-aws-bundle|seaweedfs|flipt|nginx|certbot' 05-01-SUMMARY.md (8 or more)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user's answer for each artifact and the Flipt line (Q1 to Q5)"
    verification: []
    human_judgment: true
    rationale: "Only the user can answer; answered 2026-12-12, recorded under Approvals."

duration: 6min
completed: 2026-12-12
status: complete
---

# Phase 5 Plan 1: Evidence for the new artifacts and the user's approvals

**All eight artifacts check out against their registries; open HIGH findings remain in the Iceberg runtime jar (6) and Flipt v2.14.2 (10), and nginx has six MEDIUM advisories with no Debian fix.**

## Evidence

Collected 2026-12-12 (UTC). Findings are HIGH and CRITICAL from Trivy 0.76.2 (vulnerability DB of 2026-12-12, Java DB of 2026-12-10), with the repository's `trivy.yaml`, and counted a second time with unfixed findings included and no ignore file. No CRITICAL was found in any of the eight.

| Artifact and version | Registry and release date | Source repository | Checksum or digest | How checked | Scan findings |
| --- | --- | --- | --- | --- | --- |
| `openfeature-sdk` 0.11.0 | PyPI, 2026-11-30 | github.com/open-feature/python-sdk | wheel `3e59e4943e6a9077de722da110ebfb0efe0e9510c63185a10931807a82fb4b55`; sdist `117bdd8f742bbf9e433816e63f4eaf6db48ab64409855b6d5eb79f686b67e16c` | PyPI JSON and integrity APIs; hashes as PyPI publishes them, files not downloaded | 0 (OSV has no advisory) |
| `openfeature-provider-ofrep` 0.3.0 | PyPI, 2026-05-07 | github.com/open-feature/python-sdk-contrib | wheel `7d12cba212a863aa837fa56019281e19c484cf922c5962a24dc041eda32d0672`; sdist `aab6f08a56008b338b24de1c180130db902df7d5b702ed37e961e2f1ad73e0fb` | same | 0 (OSV has no advisory) |
| `org.apache.iceberg:iceberg-spark-runtime-4.1_2.13` 1.12.0 | Maven Central, 2026-09-25 | github.com/apache/iceberg | sha256 `3123c3798af642dd537230923548e013ef41cc28b6626e5225808cf5670a0f82` | downloaded; computed SHA-256 equals the research's and Central's `.sha256`, SHA-1 equals `.sha1`; good PGP signature by a key in Apache Iceberg's KEYS; `trivy rootfs` | **6 HIGH**, all fixable upstream, all shaded: guava CVE-2026-102554; jackson-core CVE-2026-89407, -89425; jackson-databind CVE-2026-68497, -91776, -91777 |
| `org.apache.iceberg:iceberg-aws-bundle` 1.12.0 | Maven Central, 2026-09-25 | github.com/apache/iceberg | sha256 `dd7e49ffa4ac9b215bed846581991259e3aec9bb2fa08d6cec029c46cd66d957` | same, equal on all counts | 0 (68 packages read from the jar) |
| `chrislusf/seaweedfs` 4.57 | Docker Hub, 2026-12-07 23:43 | github.com/seaweedfs/seaweedfs (image label, revision `7ccf7edd`) | `sha256:ac75168c58bd25cb9a01ae7e41647373c53a20894ed5696f3aa2d17f12a29e6f` (index; has linux/amd64) | tag resolves to this digest in the registry and the Hub API; `trivy image --image-src remote` | 0, unfixed included (Alpine 3.25.0; OSV agrees for its 22 apk source packages) |
| `docker.flipt.io/flipt/flipt` v2.14.2 | Docker Hub `flipt/flipt`, 2026-11-18 | github.com/flipt-io/flipt (image label, revision `8e168c86`) | `sha256:121830e237c3a0d2b875f73905944d6ff301fdd7881c5abdec5f24f5549537e8` (index; has linux/amd64) | registry and Hub API digests match; `trivy image` of the local copy (see below) | **10 HIGH**: 9 fixable (OpenSSL CVE-2026-107494, -124709 in `libcrypto3` and `libssl3`; busybox CVE-2026-140044 in three packages; `klauspost/compress` CVE-2026-116591; `golang.org/x/net` CVE-2026-78661) and 1 unfixed (`go-jose/v3` CVE-2026-116587) |
| `nginx` 1.26.3-3+deb13u12 | Debian `trixie-security`, 2026-12-02 (snapshot.debian.org) | salsa.debian.org/nginx-team/nginx | `.deb` sha256 `d35f63f6c1ab7fc6a5f0cae08fa9b3af00820d46cfb6f1ca7cc6b6e8c2d85695` | `apt-cache policy` and `show` on netcup-hsl; `trivy sbom` and OSV `Debian:13` | 0 HIGH. **6 MEDIUM with no trixie fix** (below), 2 LOW marked unimportant |
| `certbot` 4.0.0-2+deb13u1 (with `python3-certbot` of the same version) | Debian `trixie/main`, 2026-05-04 | salsa.debian.org/letsencrypt-team/certbot/certbot | `.deb` sha256 `728eb7204fc23505bb7e7782e656c41fa325a2a84403c7f37db640409b7cb34b`; `python3-certbot` `afdcbce59897f716934189b072cbcf482aa1b9dc12c9a6a62ea20da62d938fda` | same | 0 |

### PyPI packages

- Both files of both releases carry a publisher attestation naming the expected repository, workflow `release.yml`, environment `publish`. I read it from PyPI's integrity API and did not verify the signature myself.
- Owner on PyPI is the `openfeature` account; author `OpenFeature <openfeature-core@groups.io>`; no separate maintainer; Apache-2.0; neither release is yanked. `openfeature-sdk` has 30 releases, the provider 4.
- `openfeature-sdk` declares no dependency. The provider needs `openfeature-sdk>=0.8.2` and `requests>=2.27.0`; `uv.lock` already holds `requests` 2.34.2.

### apt packages

- `apt-get install --simulate nginx certbot` lists 14 packages: the two, `nginx-common`, `python3-certbot`, 8 more Python libraries, and by Recommends `libicu76` and `python3-icu` (12 without Recommends). All 14 were scanned: 0 HIGH or CRITICAL. A control run with `nginx` 1.26.3-3+deb13u1 gave 18, so the scan does match Debian packages.
- None of the three named packages is installed on the server.
- The six nginx advisories, fixed in Debian `unstable` (1.30.6-8) and not in trixie, with no trixie backport:

| Advisory | Applies only with |
| --- | --- |
| CVE-2026-141128 (CVSS 6.5, unauthenticated worker restart) | **any TLS termination, so it applies to this front** |
| CVE-2026-137663 | subrequests (`auth_request`, `mirror`, SSI, `addition`) |
| CVE-2026-141132 | `underscores_in_headers` with FastCGI, uWSGI or SCGI |
| CVE-2026-141133 | `root` or `alias` built from a variable |
| CVE-2026-141135 | HTTP/3 with OCSP |
| CVE-2026-141138 | the `mp4` module |

  A search of 05-06-PLAN.md for those directives found none. That plan also installs both packages **held** (`apt-mark hold`, as for Docker), so a later Debian fix arrives only by a deliberate version bump.

## Flipt licence (for Q4)

- v2.14.2's `LICENSE` is FCL-1.0-MIT (Fair Core License, MIT Future License). Self-hosted internal use is permitted; offering it in a competing commercial product or service is not, and its license-key functionality must not be circumvented.
- v1.62.1's `LICENSE` is GPL-3.0.
- v1.62.1 was scanned here as well (`sha256:75d7c228cecbf7c35517f421786eae411096cb9788ca2b21995456c1212f294b`, pushed 2026-11-18): **8 HIGH**, 7 fixable (the same OpenSSL and busybox ones) and the unfixed `go-jose/v3`. D-14 accepts v2.14.2's findings only, so choosing v1.62.1 needs its own acceptance.

## SeaweedFS age rule

4.57 was pushed 2026-12-07 23:43 UTC, so it passes the project's 7-day age rule from 2026-12-15. No plan pins it before then (05-07 has that date as a precondition). The research probed 4.56, not 4.57.

## Differences from the research

- Versions, digests, jar hashes and release dates match.
- Flipt v2.14.2 has one more HIGH than reported (9): the unfixed `go-jose/v3`, which `ignore-unfixed` hides from the gate.
- Flipt v1.62.1, "not scanned" there, now is. Its line still gets releases (v1.62.0 on 2026-10-23, v1.62.1 on 2026-11-18), so "v2 is the line with new releases" is too strong.
- The nginx advisories are not in the research.

## What this task did and did not do

- Installed, pinned and added to a manifest: nothing. `uv.lock` holds no `openfeature` entry and no repository file outside this one changed.
- The local Docker store already held `seaweedfs` 4.56 and both Flipt images before this task, from the research's probes. No image was added by it.
- `docker.flipt.io` refused the remote scan (unauthenticated pull rate limit), so both Flipt scans read those local copies, addressed by repository digest.
- Scratch downloads in `build/approvals-05/` and `/tmp` were removed with `trash-put`.
- Not verified: image signatures (cosign) were not checked; the PyPI files' contents were not inspected.

## Questions put to the user

Option 1 is the recommendation in each. Plans that stop if an artifact is refused are in brackets.

- **Q1, the two OpenFeature packages** [05-04]: 1. approve both; 2. refuse (criterion 9 then needs another reader).
- **Q2, the two Iceberg jars with D-14's accepted findings** [05-08, and 05-07]: 1. approve; 2. refuse.
- **Q3, SeaweedFS 4.57 by digest, pinned no earlier than 2026-12-15** [05-07, 05-08]: 1. approve; 2. refuse.
- **Q4, the flag service** [05-05, 05-04]: 1. Flipt v2.14.2 (FCL, newer line, 10 HIGH, accepted by D-14); 2. Flipt v1.62.1 (GPL-3.0, 8 HIGH, needs acceptance; 05-05 then asks again).
- **Q5, nginx and certbot from Debian at these versions on netcup-hsl** [05-06]: 1. approve, knowing CVE-2026-141128 stays open until Debian ships a fix; 2. refuse.

Later, plan 05-06 asks for the Duck DNS subdomain (created by the user on duckdns.org, pointing at the server's address) and for the go-ahead to open ports 80 and 443.

## Approvals

Recorded 2026-12-12. The user answered Q1 to Q5, each put with option 1 as the recommendation, with: "approved".

| Question | Answer |
| --- | --- |
| Q1, the two OpenFeature packages | 1, approve both |
| Q2, the two Iceberg jars with D-14's accepted findings | 1, approve |
| Q3, SeaweedFS 4.57 by digest, no earlier than 2026-12-15 | 1, approve |
| Q4, the flag service | 1, Flipt v2.14.2 |
| Q5, nginx and certbot from Debian at the listed versions | 1, approve, with CVE-2026-141128 open until Debian ships a fix |

The go-ahead to open ports 80 and 443 and the Duck DNS name are not covered: plan 05-06 asks for both.

Superseded by D-15 (2026-12-12): the Q5 approval of nginx and certbot is withdrawn and neither is installed. The front is Traefik in the cluster; plan 05-06 collects its evidence and asks for its approval and for the go-ahead to publish the two ports. The Duck DNS name is chosen (D-15).

## Task Commits

1. **Task 1: Collect the evidence for each new artifact, installing nothing** - the commit that adds this file (`docs(05-01)`).
2. **Task 2: The user approves each artifact by name and chooses the Flipt line** - answered 2026-12-12, recorded under Approvals.

## Decisions Made

The user's answers, under Approvals.

## Deviations from Plan

**1. [Rule 2 - Missing information] Scanned more than the plan asked**
- **Found during:** Task 1
- **Issue:** Q4's second option had no scan, and the gate's `ignore-unfixed` hides open findings from the person approving.
- **Fix:** Scanned Flipt v1.62.1, counted unfixed findings too, and scanned the apt dependency list.
- **Files modified:** this file only.

**2. [Rule 3 - Blocking] Flipt scanned from the local image store**
- **Found during:** Task 1
- **Issue:** the registry's pull rate limit refused the remote scan.
- **Fix:** `trivy image --image-src docker` on the same repository digest.

## Issues Encountered

None beyond the two above.

## Next Phase Readiness

All five artifacts questions are approved, so plans 05-04 to 05-08 can install them. 05-07 still waits for 2026-12-15.

---
*Phase: 05-history-capture*
*Evidence collected: 2026-12-12*
