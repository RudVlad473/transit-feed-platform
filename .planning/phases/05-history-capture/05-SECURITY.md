---
phase: "05"
slug: history-capture
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-17"
---

# Phase 05 — Security

The threat register was written at plan time (the `<threat_model>` blocks of plans 05-01 to 05-18) and verified on
2026-12-17 by `gsd-security-auditor` at ASVS level 1. The verification was read-only: repository evidence, plus reads of
the running nonprod system for T-05-10, 14, 15, 16, 19, 44, 45 and 47. No load test or test suite was re-run; where a
mitigation rests on one, the evidence is the recorded result.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Internet to Traefik | ports 80 and 443; the only route behind it is console-server | visitor requests and addresses, live vehicle stream |
| Traefik to the cluster API | the proxy runs in its own namespace `hsl-front` with a namespaced Role | routing objects, no platform Secrets |
| Pods inside the cluster | Flipt, SeaweedFS, registry and broker are ClusterIP only | feature flags, history data, S3 keys |
| Package registries to the build | Python, Maven, image and CRD artifacts | third-party code |
| HSL broker to the ingest | external feed | untrusted message bytes |

---

## Threat Register

All rows are `closed`. Mitigation column: the control the auditor found. There is no T-05-18.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-05-01 | Tampering | openfeature packages | high | mitigate | approval in `05-01-SUMMARY.md`; pins and hashes in `uv.lock` | closed |
| T-05-02 | Tampering | Iceberg jars | medium | mitigate | `ADD --checksum` in the processor Dockerfile | closed |
| T-05-03 | Denial of service | consumer retry | medium | mitigate | only network and 5xx causes retried, others skipped | closed |
| T-05-04 | Denial of service | retry backoff | low | mitigate | capped doubling (`Backoff.java`); a stop ends the wait | closed |
| T-05-05 | Denial of service | stream reconnect | low | mitigate | one reopen per 3000 ms | closed |
| T-05-06 | Repudiation | HSL data licence credit | medium | mitigate | credit rendered on the map and the fallback, held by the smoke spec | closed |
| T-05-07 | Tampering | `feed_source` header | medium | mitigate | source bound to the receiving MQTT client; integration test | closed |
| T-05-08 | Denial of service | flag unreadable | medium | mitigate | a failed read keeps the current broker | closed |
| T-05-09 | Tampering | Flipt API without authentication | low | accept | AR-05-01 | closed |
| T-05-10 | Elevation of privilege | Flipt exposure | high | mitigate | ClusterIP only, forward on 127.0.0.1, gate exposed-services step | closed |
| T-05-11 | Tampering | Flipt reachable from every pod | low | accept | AR-05-02 | closed |
| T-05-12 | Spoofing | test vehicles beside live ones | medium | mitigate | `run` refuses while the flag is on or unreadable | closed |
| T-05-13 | Tampering | Flipt image findings | medium | mitigate | `.trivyignore.yaml` entries expiring 2027-03-31 | closed |
| T-05-14 | Denial of service | stream connections | high | mitigate | Traefik rate and in-flight limits, live specs equal the manifests; recorded 429 results | closed |
| T-05-15 | Information disclosure | internal services | high | mitigate | only console-server routed; 17 private ports closed from outside; NetworkPolicy | closed |
| T-05-16 | Spoofing | visitor to server traffic | medium | mitigate | Let's Encrypt TLS; port 80 redirects | closed |
| T-05-17 | Information disclosure | visitor addresses in access log | low | accept | AR-05-03 | closed |
| T-05-19 | Elevation of privilege | SeaweedFS unauthenticated ports | high | mitigate | bound to 127.0.0.1 in the pod; Service lists 8333 and 8181; NetworkPolicy covers 18333 | closed |
| T-05-20 | Information disclosure | S3 keys in a public repository | high | mitigate | generated at deploy; gitleaks in the fast gate | closed |
| T-05-21 | Spoofing | unauthenticated catalog calls | medium | mitigate | SigV4; unsigned namespace list answers Forbidden | closed |
| T-05-22 | Tampering | Iceberg jars | high | mitigate | `ADD --checksum` and the pin test | closed |
| T-05-23 | Information disclosure | S3 keys in config or logs | high | mitigate | `secretKeyRef` and `SecretStr`; no key in any ConfigMap | closed |
| T-05-24 | Tampering | shaded jackson and guava | medium | accept | AR-05-04 | closed |
| T-05-25 | Denial of service | node memory | medium | mitigate | node capped at 8 GiB; readings in SPIKE-05 | closed |
| T-05-26 | Repudiation | spike code taken for the archive | low | mitigate | spike lives only in the patch file | closed |
| T-05-27 | Tampering | archive decode of untrusted bytes | medium | mitigate | result kept only when the frame matches; otherwise raw bytes | closed |
| T-05-28 | Repudiation | record missing from history | high | mitigate | no row filter; null, short, foreign and uniqueness cases | closed |
| T-05-29 | Denial of service | archive catch-up | medium | mitigate | micro-batch bound and trigger from the spike | closed |
| T-05-30 | Denial of service | live map when storage fails | high | mitigate | archive failures restarted with backoff, never leave `main` | closed |
| T-05-31 | Repudiation | loss after topic recreation | high | mitigate | checkpoint per topic id; both ids logged | closed |
| T-05-32 | Tampering | rows read before wipe detection | low | accept | AR-05-05 | closed |
| T-05-33 | Repudiation | trimmed records | medium | mitigate | `offsets_lost` reported per batch | closed |
| T-05-34 | Tampering | duplicate rows after restart | high | mitigate | Iceberg sink with checkpoint on a claim; restart and replay cases | closed |
| T-05-35 | Tampering | deletion of kept days | high | mitigate | pure cutoff rule, boundary tests | closed |
| T-05-36 | Tampering | duplicates after expiry | high | mitigate | `retain_last => 100`; replay-after-upkeep case | closed |
| T-05-37 | Denial of service | upkeep beside the pipeline | medium | mitigate | one closed day per run; job memory limit | closed |
| T-05-38 | Elevation of privilege | CronJob pod | high | mitigate | hardened baseline; live uid 10001, read-only root, no token | closed |
| T-05-39 | Tampering | rerun for a wrong date | medium | mitigate | `upkeep.fish` refuses malformed, today and later | closed |
| T-05-40 | Denial of service | two upkeep runs | medium | mitigate | `concurrencyPolicy: Forbid` and the cluster lock (see residuals) | closed |
| T-05-41 | Repudiation | stale statements in documents | medium | mitigate | the search prints nothing | closed |
| T-05-42 | Repudiation | failure closed without evidence | medium | mitigate | dispositions in `05-17-SUMMARY.md` | closed |
| T-05-43 | Repudiation | pre-phase statements left | medium | mitigate | the three searches print nothing | closed |
| T-05-44 | Elevation of privilege | compromised proxy reading Secrets | high | mitigate | `auth can-i` answers no outside `hsl-front` | closed |
| T-05-45 | Spoofing | forged PROXY or forwarding header | medium | mitigate | PROXY trusted from the Docker range only; node ports not published | closed |
| T-05-46 | Denial of service | serverlb edit | medium | mitigate | bindings recorded, API check, template restore (restore path never exercised) | closed |
| T-05-47 | Denial of service | certificate re-ordering | medium | mitigate | `acme.json` mode 600 on a claim; serial unchanged across pod replacement | closed |
| T-05-48 | Denial of service | stream cap split by Host header | medium | mitigate | constant header as the cap key | closed |
| T-05-SC | Tampering | installs across the phase | high | mitigate | approvals recorded; images pinned by digest; CRD SHA-256 matches | closed |

---

## Accepted Risks Log

"Plan time" means the plan set the disposition `accept`; no separate sign-off is recorded. Each premise was checked on
2026-12-17 and holds.

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-05-01 | T-05-09 | Flipt has no authentication but is ClusterIP with no public route | plan time | 2026-12-17 |
| AR-05-02 | T-05-11 | no workload runs untrusted code; no NetworkPolicy guards Flipt, so console-server can reach it | plan time | 2026-12-17 |
| AR-05-03 | T-05-17 | visitor addresses stay in the node's container log; Fluent Bit tails `hsl-platform` only. Rotation settings not checked | plan time | 2026-12-17 |
| AR-05-04 | T-05-24 | findings listed on the exact jar, expiring 2027-03-31, under `SECURITY.md`'s processor-jar exception | plan time | 2026-12-17 |
| AR-05-05 | T-05-32 | 30 s topic id check bounds the window; the one-trigger bound was never measured | plan time | 2026-12-17 |

---

## Residuals under closed threats

- **T-05-40:** a scheduled run and a manual rerun can overlap. `Forbid` counts only the CronJob's own Jobs, the CronJob
  takes no developer-machine lock, and the script releases its lock after 1800 s while the Job runs on (the one measured
  run took 1781 s). This would be open at ASVS level 2.
- **T-05-08:** an ingest restarted while Flipt is unreachable starts on the test broker even with the flag on.
- **T-05-13:** two Flipt entries are narrowed to the binary path, not the image digest, so a repinned image would still
  ignore them until expiry.
- **T-05-14:** the request limit is per route, so one address gets 10 r/s on the stream and 10 r/s on the rest.
- **T-05-37:** upkeep beside live load was measured only on a day far smaller than a real one.
- **T-05-45:** a replaced serverlb container trusts a forged PROXY line until the template is rewritten.

## Unregistered flag

**Flipt page third-party request (05-05), low, non-blocking.** The Flipt page fetches
`https://app.formbricks.com/api/packages/website` and injects the response as an inline script;
`telemetry_enabled: false` does not stop it. No code runs today (the vendor answers 404 without a CORS header, and
Flipt's script policy lacks `'unsafe-inline'`, read from the header, not tried in a browser). The request still leaks the
operator's address and user agent. Public visitors are not affected. Re-check at each Flipt bump.

## Noted outside the register, not investigated

- `VehicleReportConsumer`'s stop latch is never reset, so a restarted consumer retries without waiting.
- `python -m refinement_processor.upkeep --date` accepts a future date, which would delete days meant to be kept; only
  the fish script guards it.
- Four third-party images had HIGH advisories at phase close, accepted by the user (`05-17-SUMMARY.md`).

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-17 | 48 | 48 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-17
