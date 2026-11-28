---
phase: "01"
slug: thin-path
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
block_on: high
created: "2026-11-27"
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Register authored at plan time (all 18 PLAN files carry a `<threat_model>`). Verified by `gsd-security-auditor` on 2026-11-27 against the tree at the time of the run; plan 01-18's threats T-01-46 to T-01-50 were verified on 2026-11-28 (see the dated audit block at the end). The auditor ran the gate scripts (`check_image_digests.py` 45 references, `check_workload_spec.py` 3 overlays, `check_event_log_registry.py`, check test-suite 266 passed), the rendered-overlay exposure query (and an injected NodePort/Ingress/external listener, which it flagged), and gitleaks 8.30.1 (123 commits, tree: no leaks). It did **not** run Gradle (`verifyKafkaClients`), the e2e suite, the browser suite or a live cluster; rows that depend on those are verified by code presence only.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Public HFP feed → hfp-feed-ingest | MQTT payloads from the public feed | vehicle positions, public, no personal data |
| hfp-feed-ingest → Kafka / schema registry | in-cluster, plaintext, unauthenticated (ASVS 1, single-tenant) | Avro events |
| Kafka → console-server → browser | SSE push; only `console-server` is exposed (NodePort, host `127.0.0.1:18473`) | JSON vehicle events |
| Browser → public basemap | style URL from `config.json`; no SLA (ADR 0011) | map tiles |
| Developer host → k3d / Docker / CI | tool installs, images, workflows | lockfiles, images, no secrets |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-01 | Tampering | pip/npm package names | high | mitigate | human-reviewed package list (`01-01-SUMMARY.md`), exact pins, hashed lockfiles (`uv.lock`, pnpm locks); review covered names, not contents | closed |
| T-01-02 | Tampering | mise tool binaries | medium | mitigate | exact pins `mise.toml:5-19`; aqua checksum verification not independently checked | closed |
| T-01-03 | Info disclosure | spike compose ports | medium | mitigate | loopback bind in the (now deleted) spike compose; no spike container remains | closed |
| T-01-04 | Tampering | spike feed payloads | low | accept | public feed, spike script deleted | closed (accepted) |
| T-01-05 | Tampering | Gradle resolution | medium | mitigate | `build.gradle.kts:26-28`, lockfiles, wrapper sha256 `gradle-wrapper.properties:3` | closed |
| T-01-06 | Tampering | kafka-clients drift | high | mitigate | override `build.gradle.kts:41-45`, `verifyKafkaClients` `:128-162` wired into `check`; Gradle not run | closed |
| T-01-07 | Tampering | silently passing gate | high | mitigate | exit-2 floors in the check scripts, failing-direction tests (266 pass); default floor of 1 is weak but present | closed |
| T-01-08 | Info disclosure | credentials in manifests | high | mitigate | `check_workload_spec.py:30-31,70-76,108-118`, gitleaks clean | closed |
| T-01-09 | DoS | capture filling disk | low | accept | fixed duration, `data/` gitignored | closed (accepted) |
| T-01-10 | Info disclosure | recorded feed data | low | accept | no personal data, `data/` gitignored | closed (accepted) |
| T-01-11 | Tampering | incompatible schema change | high | mitigate | BACKWARD_TRANSITIVE per subject (`contracts/event-log.json`), regenerate-and-diff in the gate | closed |
| T-01-12 | Tampering | push fields rendered as HTML | medium | mitigate | closed schema, React text nodes `VehicleTable.tsx:41-47`, CSP; browser-side validation leg removed (see D1) | closed (deviation D1) |
| T-01-13 | Info disclosure | Kafka/registry exposure | high | mitigate | internal listener only, ClusterIP, one NodePort (`console-server`), host map `127.0.0.1:18473:30080` | closed |
| T-01-14 | Tampering | unpinned images | high | mitigate | 45 references digest-pinned; "operator runs only Kafka 4.3.2" not achieved (see D2) | closed (deviation D2) |
| T-01-15 | DoS | memory exhaustion | medium | mitigate | requests/limits pass `check_workload_spec.py`; preflight `up_cluster.fish:79-85` | closed |
| T-01-16 | Elevation | wrong kubectl context | medium | mitigate | every kubectl call passes `--context k3d-hsl` | closed |
| T-01-17 | Spoofing | unauthenticated Kafka/registry clients | low | accept | ASVS 1, internal single-tenant, public data | closed (accepted) |
| T-01-18 | Tampering | hostile feed payloads | high | mitigate | `feed_payload.py:122-172` (8192 cap, strict model, named failures), no `except Exception` | closed |
| T-01-19 | Spoofing | payload `oper` as identity | high | mitigate | `normalize.py:118-119`, divergent-`oper` test `test_normalize.py:114-117` | closed |
| T-01-20 | Info disclosure | health endpoint | low | accept | no Service for `hfp-feed-ingest`, one-word answer | closed (accepted) |
| T-01-21 | Tampering | unreviewed schema registered | medium | mitigate | `record.py:106` `auto.register.schemas: False` | closed |
| T-01-22 | DoS | unbounded SSE connections | high | mitigate | `VehicleStreamBroadcaster.java` cap, drop-oldest, semaphore, watchdog, lifetime, heartbeats; 503 in controller; slow-client test | closed |
| T-01-23 | Info disclosure | actuator and error pages | medium | mitigate | `application.yml:12-25`; `SecurityHeadersFilterTest.java:69-87` | closed |
| T-01-24 | Tampering | script injection via pushed data | medium | mitigate | CSP `script-src 'self'` `SecurityHeadersFilter.java:30`, applied on error dispatch | closed |
| T-01-25 | DoS | undecodable record stops consumer | medium | mitigate | `VehiclePositionConsumer.java:186-190`; not exercised against a broker | closed |
| T-01-26 | Tampering | injection through pushed field | high | mitigate | React text nodes, no HTML sink in `console-client/src`, hostile-input test `VehicleTable.test.tsx:132-135`, CSP; browser validation leg removed (see D1) | closed (deviation D1) |
| T-01-27 | DoS | public basemap unavailable | low | accept | ADR 0011, table still renders | closed (accepted) |
| T-01-28 | Tampering | npm supply chain | high | mitigate | exact pins, `--frozen-lockfile` in image build and gate | closed |
| T-01-29 | Tampering | unpinned test images | medium | mitigate | `check_image_digests.py:31,137-146`; implicit Ryuk image outside it (see W2) | closed |
| T-01-30 | Elevation | Docker socket in tests | low | accept | single-user host, no privileged container | closed (accepted) |
| T-01-31 | Tampering | malformed payload poisons pipeline | high | mitigate | `ThinPathNegativeEndToEndIT.java:30-53`; not executed in this audit | closed |
| T-01-32 | Tampering | overstated spike sample | medium | mitigate | sample, timing and limits stated in `docs/spikes/C-019-partitions-and-retention.md` | closed |
| T-01-33 | Info disclosure | spike stack ports | low | accept | loopback, stack removed | closed (accepted) |
| T-01-34 | Tampering | bypassing the local hook | medium | accept | CI runs the same gate; local hook not installed in this checkout (`core.hooksPath` unset) and CI execution on GitHub not confirmed | closed (accepted, partly unverified) |
| T-01-35 | Elevation | job token, unpinned actions | high | mitigate | `permissions: contents: read` in all 3 workflows, 14 `uses:` pinned to commit hashes, `persist-credentials: false` | closed |
| T-01-36 | Tampering | partitions/retention without evidence | high | mitigate | `check_event_log_registry.py:62-127`, human decision in `event-log.json:23-30` | closed |
| T-01-37 | Tampering | subject on weak compatibility | high | mitigate | `manage_schema_registry.py:188-226`, run by cluster start and e2e | closed |
| T-01-38 | Spoofing | unauthenticated registry writes | low | accept | ClusterIP only, producers cannot auto-register | closed (accepted) |
| T-01-39 | Info disclosure | Service exposed outside cluster | high | mitigate | `gate.fish:91-111,246`; negative case shown red by the auditor | closed |
| T-01-40 | Elevation | root / privilege escalation | medium | mitigate | hardened-workload component; rendered pods show uid 10001, non-root, no escalation, read-only root, drop ALL, RuntimeDefault seccomp | closed |
| T-01-41 | Info disclosure | credentials in manifests/images/repo | high | mitigate | no credential env in any rendered Deployment, workload-spec check, gitleaks clean | closed |
| T-01-42 | Tampering | unpinned base images | high | mitigate | every `FROM` digest-pinned in all 3 Dockerfiles; first-party images `pull=Never` | closed |
| T-01-43 | Info disclosure | page contacts unexpected origin | high | mitigate | `cluster-smoke.spec.ts:92-117` (`@live` only, point in time); CSP `connect-src 'self'` plus map origin at runtime; not executed here | closed |
| T-01-44 | Elevation | playwright apt as root | low | accept | developer tool, narrower than planned | closed (accepted) |
| T-01-45 | DoS | basemap unavailable in check | low | accept | `retries: 1`, `@live` only | closed (accepted) |
| T-01-46 | Tampering | the 92 packages `@deck.gl/geo-layers` 9.4.2 adds to `pnpm-lock.yaml` (plan 01-18) | high | mitigate | exact pin `package.json:14`; the lockfile gained 92 entries and all 92 are in the review table of `01-18-SUMMARY.md` (set comparison); a walk of the lockfile graph from geo-layers reaches 92 of 92; no `requiresBuild`, no tarball or git source, sha512 on 321 of 321; frozen installs at `Dockerfile:13` and `gate.fish:259`; 8 registry rows re-queried by the auditor, integrity equal to the lockfile | closed |
| T-01-47 | Tampering | `fflate` 0.7.4 and `image-size` 0.7.4, HIGH advisories with fixes (plan 01-18) | high | mitigate | exact overrides 0.7.5 and 2.0.3 in `pnpm-workspace.yaml:4-8`, copied before the frozen install (`Dockerfile:12-13`); `osv-scanner` over the lockfile exit 0 and `trivy fs --scanners vuln` 0 vulnerabilities (run by the auditor); a temp copy with 0.7.4 reinjected made osv-scanner report both advisories; no ignore entry; neither package is in the served bundle | closed |
| T-01-48 | Info disclosure | third-party fetch or code load at run time from loaders.gl or other geo-layers code (plan 01-18) | medium | mitigate | CSP unchanged (`SecurityHeadersFilter.java:29-41`; no diff against `3d07726` in `services/console-server`, `contracts`, `deploy`); the live header equals the source string; `SecurityHeadersFilterTest.java:58-64`; origin test `cluster-smoke.spec.ts:139-164` and violation test `:223-260`; the only CDN string in the bundle is the loaders.gl default, never called from `src` | closed |
| T-01-49 | DoS | unbounded trail memory, and an unparseable event time fixing the timeline origin at NaN (plan 01-18) | medium | mitigate | `TRAIL_SECONDS` and `TRAIL_MAX_POINTS` 120 (`vehicleStore.ts:4-6`, cap at `:82-88`); one `Map` entry per vehicle key; non-finite time skipped before the origin is set (`:62-65`), pinned by `vehicleStore.test.ts:206-234` with literal expected values; residual accepted as AR-15 | closed |
| T-01-50 | DoS | a visitor without WebGL2: MapLibre and deck.gl cannot start (plan 01-18) | low | accept | probe in `01-18-SUMMARY.md:311-313`: no canvas, no table rows, an uncaught error; the requirement predates the plan (`MapLibreOverlay` interleaved at `3d07726`); SERVE-09 in Phase 2 owns the degrade; accepted as AR-14 | closed (accepted) |
| T-01-SC | Tampering | npm/pip/cargo installs | high | mitigate | package gate (`01-01-SUMMARY.md`), `uv sync --frozen`, `pnpm install --frozen-lockfile`, `uv lock --check`; re-verified for the 92 packages of plan 01-18 (T-01-46) | closed |
| W1 (flag) | Info disclosure | Testcontainers ports (`ThinPathStack.java:75-102`, anonymous Mosquitto) | low | unregistered flag | no loopback binding in `tests/e2e`; random host ports on all interfaces for one test run on a dev host; not measured | open — below high threshold (non-blocking) |
| W2 (flag) | Tampering | Ryuk image pulled by tag (`testcontainers/ryuk:0.14.0`) | low | unregistered flag | no `ryuk.container.image` override; `check_image_digests.py` cannot see it | open — below high threshold (non-blocking) |
| F3 (flag) | Info disclosure | k3d API server host binding | medium | unregistered flag | `deploy/k3d/cluster.yaml:13-14` `kubeAPI.hostIP: 127.0.0.1`; live `docker port` not re-read (cluster down) | closed |
| F4 (flag) | Tampering | CSP `worker-src 'self' blob:` | low | unregistered flag | same origin already allowed by `script-src 'self'`; pinned by `SecurityHeadersFilterTest.java:64` | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above `block_on` count toward `threats_open`*

### Deviations from the declared mitigation (accepted by the user, 2026-11-27)

- **D1 — T-01-26, T-01-12:** the plans and the 01-11 SUMMARY say every message is validated against the closed JSON Schema in the browser. Commit `faea83c` removed it (recorded in `01-17-SUMMARY.md` and `STATE.md`): Ajv's `new Function` blanked the page under `script-src 'self'`, and `useVehicleStream.ts:31` now casts the parsed JSON. Both threats stay closed because the injection vector is the render sink, not the shape: values render as React text nodes, no HTML sink exists, the CSP limits scripts to the page's origin, and the schema has no pattern on string fields, so validation would not have rejected HTML in `designation`. Types are enforced upstream by the ingest's strict pydantic models, Avro and the typed Java record. The plan text for T-01-26 and T-01-12 is stale.
- **D2 — T-01-14:** "the operator can run only Kafka 4.3.2" was not achieved (the operator crashed at start with one version). Six versions, 4.2.0 to 4.3.2, are configured, all digest-pinned; the Kafka resource runs 4.3.2 (`kafka.yaml:10-12`). The threat (unpinned or moved images) is held.

### Noticed, not in the register and not assessed

- `astral-sh/setup-uv` carries no `version:` input in the workflows, so uv appears unpinned in CI.
- `sudo apt-get install -y fish` is unpinned in CI; T-01-SC covers pip, npm and cargo only.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01 | T-01-04 | public payloads, spike script deleted | plan 01-03 | 2026-11-27 |
| AR-02 | T-01-09 | fixed capture duration, `data/` gitignored | plan 01-06 | 2026-11-27 |
| AR-03 | T-01-10 | no personal data, `data/` gitignored | plan 01-06 | 2026-11-27 |
| AR-04 | T-01-17 | ASVS 1, internal single-tenant cluster, public data | plan 01-08 | 2026-11-27 |
| AR-05 | T-01-20 | no Service for ingest, one-word answer | plan 01-09 | 2026-11-27 |
| AR-06 | T-01-27 | ADR 0011, no SLA, table survives tile failure | plan 01-11 | 2026-11-27 |
| AR-07 | T-01-30 | single-user host, no privileged test container | plan 01-12 | 2026-11-27 |
| AR-08 | T-01-33 | loopback, stack removed | plan 01-13 | 2026-11-27 |
| AR-09 | T-01-34 | CI runs the same gate; local hook not installed here, CI on GitHub unconfirmed | plan 01-14 | 2026-11-27 |
| AR-10 | T-01-38 | registry ClusterIP only, no auto-register | plan 01-15 | 2026-11-27 |
| AR-11 | T-01-44 | developer tool, run once | plan 01-17 | 2026-11-27 |
| AR-12 | T-01-45 | ADR 0011, `@live` only | plan 01-17 | 2026-11-27 |
| AR-13 | D1, D2 | deviations above | user | 2026-11-27 |
| AR-14 | T-01-50 | a visitor without WebGL2 gets a blank page, with no map and no vehicle table, because an uncaught error from the map tree takes the page down (probe 2026-11-28); the WebGL2 requirement predates plan 01-18; SERVE-09 in Phase 2 owns the degrade | plan 01-18 | 2026-11-28 |
| AR-15 | T-01-49 (residual) | a vehicle that stops reporting keeps its faded trail in memory until reload; the number of trails is bounded by the fleet and each trail by 120 points; SERVE-08 in Phase 2 removes silent vehicles | plan 01-18 | 2026-11-28 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-11-27 | 46 (+4 flags) | 46 (+2 flags) | 0 blocking; 2 flags open below threshold | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-11-27; re-verified for plan 01-18 (T-01-46 to T-01-50) on 2026-11-28

## Security Audit 2026-11-28

| Metric | Count |
|---|---|
| Threats found | 6 |
| Closed | 6 |
| Open | 0 |
