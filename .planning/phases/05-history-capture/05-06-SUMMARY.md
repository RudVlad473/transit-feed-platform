---
phase: 05-history-capture
plan: 06
subsystem: infra
tags: [traefik, ingressroute, proxy-protocol, k3d, acme, networkpolicy, rbac, duckdns]

requires:
  - phase: 05-history-capture
    provides: "05-03's HSL credit on the page (D-13); 05-05's nonprod deploy"
provides:
  - "Traefik 3.8.2 in namespace hsl-front, serving https://nonprod.hsl-rudvlad473.duckdns.org/ with a Let's Encrypt staging certificate"
  - "Ports 80 and 443 public on netcup-hsl, with the visitor's address carried to Traefik by PROXY protocol"
  - "Per-visitor rate, per-visitor stream cap and total stream cap on the public routes"
  - "Gate step workload-front and an exposure check that covers the IngressRoute"
affects: [05-15, 05-18]

# Same scale as the estimate (chars/4 over the diff outside .planning). 74,865 of these are the
# vendored CRD file; the hand-written part is 9,393.
actuals:
  tokens: 84258
  tasks: 3
  commits: 3
plan_head_before: 54f4a06d130a340cfb7a1725476af2a74857e278
plan_head_after: f3312e180a64a23543a8af10aee89287cd26785d

tech-stack:
  added: ["Traefik 3.8.2 (image by digest)", "Traefik v3.8.2 CRDs (vendored YAML)"]
  patterns:
    - "A public workload gets its own namespace with a namespaced Role, and reaches its backend through an ExternalName Service"
    - "The deploy writes the serverlb's template and leaves it alone when it already matches"

key-files:
  created:
    - deploy/base/traefik-crds/kubernetes-crd-definition-v1.yml
    - deploy/base/traefik/deployment.yaml
    - deploy/base/traefik/rbac.yaml
    - deploy/base/traefik/service.yaml
    - deploy/base/traefik/networkpolicy.yaml
    - deploy/overlays/nonprod/4-front/routes.yaml
    - deploy/overlays/nonprod/4-front/middlewares.yaml
    - deploy/k3d/serverlb-nginx.tmpl
  modified:
    - scripts/cluster/lifecycle/deploy.fish
    - scripts/checks/gate.fish
    - deploy/k3d/cluster.yaml
    - .trivyignore.yaml
    - scripts/server/harden.sh
    - mise.toml

key-decisions:
  - "Traefik 3.8.2 instead of the plan's 3.8.1, which has 3 fixable HIGH CVEs; approved by the user (the reply was 'approved', read as Q1 1 and Q2 1)"
  - "The host-only public route refuses any path with ';', because console-server ignores ';...' and such a path reached the stream without the stream caps"
  - "The deploy publishes the ports and writes the serverlb template after it has written the kubeconfig context, since both wait for the API through it"

requirements-completed: [SC-8]

coverage:
  - id: D1
    description: "Evidence rows for the Traefik image and CRD file, with digest or SHA-256, source and scan result, and the DNS reading"
    verification:
      - kind: other
        ref: "rg -n 'sha256:[0-9a-f]{64}' 05-06-SUMMARY.md && rg -n '62\\.83\\.180\\.214' 05-06-SUMMARY.md"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user's approval of the artifact and of publishing ports 80 and 443"
    verification: []
    human_judgment: true
    rationale: "The reply was the single word 'approved'; 'Q1 1 and Q2 1' is a reading of it."
  - id: D3
    description: "The public name answers 200 through Traefik over HTTPS with a staging certificate, and a GET on http:// answers 301 to https:// with no port"
    requirement: "SC-8"
    verification:
      - kind: other
        ref: "curl -ksS https://nonprod.hsl-rudvlad473.duckdns.org/ (200); curl -kv (issuer STAGING); curl -s -D - http://nonprod.hsl-rudvlad473.duckdns.org/ (301)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Traefik's access log holds the visitor's address, and a forged PROXY or X-Forwarded-For header from a client does not change it"
    verification:
      - kind: other
        ref: "access log ClientHost against SSH_CONNECTION on netcup-hsl; a hand-sent PROXY line answered 400"
        status: pass
    human_judgment: false
  - id: D5
    description: "The routes carry the request rate, the per-visitor stream cap and the total stream cap"
    requirement: "SC-8"
    verification:
      - kind: other
        ref: "six streams at once from one address: four 200, two 429"
        status: pass
    human_judgment: true
    rationale: "Only the per-visitor stream cap was exercised. The rate and the total cap are in the applied manifests and were not driven past their limits; plan 05-18 does that."
  - id: D6
    description: "Only 80 and 443 became public, and Traefik can list no Secret outside its own namespace"
    verification:
      - kind: other
        ref: "nc from this machine on 13 ports; ss on netcup-hsl; kubectl auth can-i list secrets -n hsl-platform (no)"
        status: pass
    human_judgment: false
  - id: D7
    description: "gate:fast fails on a route to another backend and on a route that lets ';' through"
    verification:
      - kind: other
        ref: "check_exposed_services run with a temporary rule to flipt (exit 1), with a temporary open rule (exit 1) and clean (exit 0)"
        status: pass
    human_judgment: false
  - id: D8
    description: "deploy/k3d/cluster.yaml declares the two public ports as the running serverlb has them"
    verification: []
    human_judgment: true
    rationale: "The declared lines were compared with the running bindings; no cluster was created from the file."

duration: 22min
completed: 2026-12-14
status: complete
---

# Phase 5 Plan 6: Traefik as the public front

**Nonprod's console is public at https://nonprod.hsl-rudvlad473.duckdns.org/ through Traefik 3.8.2 in the cluster, with a staging certificate, the visitor's address intact and the limits attached; only ports 80 and 443 were added to what netcup-hsl shows.**

All 3 tasks are done. `gate:fast` passes. `gate:remote-images` still exits 1, on four images this plan did not touch.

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

## What Task 1 did and did not do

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

## Task 3 readings

All on 2026-12-14, times UTC.

### Before and after the deploy

| Reading | Before (12:55) | After |
| --- | --- | --- |
| Claim `hsl-platform/data-prometheus-0` | `8c98a4e8-af0e-450f-b6b6-1b58f0ad8ddd` | same |
| Claim `hsl-platform/flipt-flags` | `2a3fd00e-2fd6-4995-bd37-a3e8f8b68c79` | same |
| Claim `hsl-platform/fluent-bit-logs` | `81dff2ba-3e30-4e01-86d7-3ffcfb61fcae` | same |
| Claim `hsl-front/traefik-acme` | none | `bda7f140-378d-4807-83f8-32399519e09a` |
| serverlb port bindings | `127.0.0.1:18473->30080`, `127.0.0.1:6550->6443` | those two, `0.0.0.0:80->30180`, `0.0.0.0:443->30443` |
| `k3d-hsl-server-0` memory | 4.208 GiB of 6 GiB | 4.451 to 4.458 GiB (3 readings) |

The k3d network is `172.18.0.0/16`, inside the trusted `172.16.0.0/12`.

### The visitor's address (D-16)

netcup-hsl sees this machine as `<this machine's address>` (`SSH_CONNECTION`).

| Reading | When | `ClientHost` in Traefik's access log |
| --- | --- | --- |
| First, stock serverlb | 13:01:16 | `172.18.0.2`, the serverlb |
| Second, `proxy_protocol on` for 30180 and 30443 | 13:03:15 | `<this machine's address>`, this machine |

With the template in place, a hand-sent `PROXY TCP4 1.2.3.4 ...` line on port 80 answered 400, and a request with `X-Forwarded-For: 1.2.3.4` was still logged as `<this machine's address>`.

### The public front

- `https://nonprod.hsl-rudvlad473.duckdns.org/` answers 200; the issuer is `(STAGING) Ersatz Emmer YR2`, expiring 2027-02-16. The page's 5 assets answer 200 and the stream delivers its backlog frame.
- A GET on `http://` answers 301 with `Location: https://nonprod.hsl-rudvlad473.duckdns.org/`. HEAD and POST answer 308 (see Deviations).
- Six streams at once from one address: four 200, two 429.
- After a `rollout restart` of Traefik the storage file `acme-staging.json` is still mode 600 and the certificate is the same one, so `fsGroupChangePolicy: OnRootMismatch` holds.
- The ACME registration was accepted with no e-mail address.

### What is reachable

- `ssh netcup-hsl "docker ps --format '{{.Ports}}'"`: the only `0.0.0.0` ports are 80 and 443.
- `ss` on netcup-hsl: listening beyond loopback are 22, 80 and 443.
- From this machine, `nc` connects to 22, 80 and 443 and fails on 6550, 5111, 18473, 30180, 30443, 6443, 8080, 8082, 9090 and 30080.
- `mise run nonprod:open` still serves the console on `127.0.0.1:18473` (200).
- `auth can-i list secrets` as `system:serviceaccount:hsl-front:traefik`: `no` in `hsl-platform` and `kube-system`, `yes` in `hsl-front`, which holds no Secret.
- Requests this plan did not send arrived within 2 minutes of the front starting: `/files/` and `/downloads/` (404), and at 13:02:34 `/` from `104.28.192.94` (404).

### Path spellings from outside

console-server itself (asked through the tunnel) serves the stream for `stream;x=1`, `/api;x=1/...`, `/api/v1;/...` and `%73tream`. Through Traefik:

| Spelling | Route taken | Answer |
| --- | --- | --- |
| `stream`, `%73tream`, `st%72eam`, `./stream`, `x/../stream`, `%2e` forms, doubled slashes | the stream route, with its caps | 200 |
| any form with a literal `;` | none | 404 from Traefik |
| `stream%3Bx`, `stream/` | the other route | 404 from console-server |

### Gate

- `mise run gate:fast`: exit 0, all 36 steps PASS (run before the commit and again by the pre-commit hook).
- `mise run gate:remote-images`: exit 1. Traefik has 0 findings. The failures are the four images of [deferred-items.md](deferred-items.md): Schema Registry 8.4.1 (8 HIGH), Strimzi Kafka 1.3.1 (10 HIGH and 1 more in its second target), Strimzi operator 1.3.1 (10 HIGH), Fluent Bit 5.2.1 (1 HIGH). Nothing was bumped or accepted.
- The check of `gate.fish`, `check_exposed_services`: a temporary rule to `flipt` gave exit 1, a temporary rule without the `;` condition gave exit 1, the clean tree exit 0.
- Browser: `specs/page-load/cluster-smoke.spec.ts` against nonprod through the tunnel, 6 passed.

### Deploys

| Run | Result |
| --- | --- |
| 1, ports and front, no template | exit 0, 90 s |
| 2, template | exit 1: the image check refused; nothing was changed on the serverlb |
| 3, template | exit 0, template written, serverlb restarted |
| 4 and 5 | exit 0, same serverlb container ID and start time, no port edit, no restart |

Run 5 used the committed script.

## Task Commits

1. **Task 1: Collect the evidence for Traefik and check the name, installing nothing** - `5238806` (docs)
2. **Task 2: The user approves Traefik by name and the publishing of ports 80 and 443** - `fa5e88b` (docs)
3. **Task 3: One HTTPS request from the internet reaches the console through Traefik, with the visitor's address and the limits** - `f3312e1` (feat)

## Decisions Made

Traefik 3.8.2 and the publishing of ports 80 and 443 are approved (see Approvals). The two choices made during Task 3 are under Deviations.

## Deviations from Plan

**1. [Rule 2 - Missing information] 3.8.2 is proposed over 3.8.1**
- **Found during:** Task 1
- **Issue:** the plan prefers an image at least 7 days old, which is 3.8.1, but it has 3 fixable HIGH CVEs that the repository's scan policy does not let pass.
- **Fix:** scanned both releases, put both in the table and recommend the clean one. The choice stays the user's (Q1).
- **Files modified:** this file only.

**2. [Rule 2 - Missing critical] A path with `;` skipped the stream caps (T-05-14)**
- **Found during:** Task 3, before the first deploy
- **Issue:** the plan's two rules are an exact `Path` for the stream and the host alone for the rest. console-server ignores `;...` in a path segment, so `/api/v1/vehicle-positions/stream;x=1` reached the stream (measured) through the second rule, which has no stream cap.
- **Fix:** the second rule is `Host(...) && !PathRegexp(`;`)`, and `check_exposed_services` fails when a rule has neither an exact `Path` nor that condition. The console uses no `;` in a path.
- **Files modified:** `deploy/overlays/nonprod/4-front/routes.yaml`, `scripts/checks/gate.fish`
- **Verification:** the spellings table above; the violating gate run. The check holds the rule's text; only a request from outside shows the routing, so plan 05-18's limit checks should send one `;` spelling.
- **Committed in:** `f3312e1`

**3. [Rule 1 - Bug] The template step refused the serverlb that the port edit had made**
- **Found during:** Task 3, second deploy
- **Issue:** the image check read `.Config.Image`, which on a container made by `k3d node edit` is an image ID, not `ghcr.io/k3d-io/k3d-proxy:5.9.0`.
- **Fix:** read the image's own tags.
- **Files modified:** `scripts/cluster/lifecycle/deploy.fish`
- **Verification:** deploy 3 wrote the template.
- **Committed in:** `f3312e1`

**4. [Rule 1 - Bug] The two serverlb steps sit after the kubeconfig context is written**
- **Found during:** Task 3, reading the diff
- **Issue:** the plan puts them right after the balancer check. Both wait for the API through the context `hsl-nonprod`, which a new cluster or a new machine does not have yet at that point, so the deploy would have failed after 120 s.
- **Fix:** they run after the context is written and before the node wait.
- **Files modified:** `scripts/cluster/lifecycle/deploy.fish`
- **Verification:** deploy 5 passed. The new-cluster case that motivated it was reasoned from the code and not run.
- **Committed in:** `f3312e1`

**5. [Rule 3 - Blocking] A fourth Trivy finding to accept**
- **Found during:** Task 3
- **Issue:** the plan expected three findings on `4-front.yaml`; `trivy config` also reports KSV-0108 (HIGH) on the ExternalName Service the plan asks for.
- **Fix:** an entry in `.trivyignore.yaml` with its statement and the expiry of its neighbours, 2027-05-27. The Secret finding's ID here is KSV-0113.
- **Files modified:** `.trivyignore.yaml`
- **Committed in:** `f3312e1`

**6. [Plan text] HEAD gets 308, not 301**
- **Found during:** Task 3
- **Issue:** the acceptance line `curl -sI http://...` expects 301. `-I` sends HEAD, and Traefik answers 308 for any method but GET.
- **Fix:** none. A GET answers 301 with the expected `Location`, which is what the truth in the plan is about. A later check that uses `curl -I` will see 308.

**Total deviations:** 6 (2 bugs in the new deploy steps, 1 missing protection, 1 blocking scan finding, 1 version proposal, 1 plan expectation that does not hold).
**Impact on plan:** no new scope. Deviation 2 adds a condition to a route and a check to the gate.

## Issues Encountered

- **A window in which a visitor could choose their address.** Between the first front deploy (about 13:00) and the template (13:02:15) the public front ran behind the stock serverlb. Traefik trusts PROXY headers from the k3d network, and the stock serverlb passes a client's bytes through, so a client could have sent a forged one; every other visitor was counted as `172.18.0.2`. The plan's first reading needs this state. It returns, for the seconds between the two steps, whenever the serverlb container is replaced.
- **Not tried:** putting the stock template back, a cluster created from `cluster.yaml` with the two ports, a server reboot.
- **Not checked by the deploy:** if nginx rejects a changed template over an earlier one of ours, the earlier configuration stays, the two directives are still there, and the step passes.
- `docs/engineering-practices/ENGINEERING_PREFERENCES.md` holds an uncommitted change that is not from this plan (it adds `EP-17`); it was left as it was.

## User Setup Required

None.

## Next Phase Readiness

- Plan 05-18 can drive the limits and switch to the production CA. The staging storage file is `/data/acme-staging.json` on the claim `traefik-acme`.
- Plan 05-15 updates the Constitution: its lines "No workload mounts a service account token except the vendored Strimzi operator and Prometheus", "reached only over SSH" and the loopback-only list are now out of date. `NONPROD.md` line 11 says every published port is on loopback.
- `gate:remote-images` stays red until the user decides on the four images, and the scheduled scan workflow would fail on them.

## Threat Flags

None beyond the plan's register.

## Self-Check: PASSED

Commits `5238806`, `fa5e88b` and `f3312e1` are ancestors of HEAD, and every file under `key-files` exists.

## Review warnings

Traced to this plan by `git blame` on the lines `05-REVIEW.md` names; the text of each is there.

- WR-05: open
