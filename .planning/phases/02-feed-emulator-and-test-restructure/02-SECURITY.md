---
phase: "2"
slug: feed-emulator-and-test-restructure
status: verified
threats_open: 0
asvs_level: 1
created: 2026-12-04
---

# Phase 2 Security

Verified 2026-12-04 by `gsd-security-auditor` over the plans' STRIDE registers, block on `high`. Test suites, the full gate and the cluster were not rerun; where evidence is an earlier log or a SUMMARY, the check rests on it.

## Threat register

The components and mitigations are in each plan's `<threat_model>`.

| Threats | Disposition | Status |
|---------|-------------|--------|
| T-02-01, 02, 04, 06 to 12, 14 to 18, 21, 22, 24, 26, 29 to 43 as declared `mitigate`, and every plan's T-02-SC | mitigate | closed (50 of 50) |
| T-02-03, 05, 13, 19, 20, 23, 25, 27, 28 | accept | closed by the log below |

## Accepted risks

Each was declared `accept` in its plan; the audit found the rationale holds against the code.

| Threat | Severity | Rationale |
|--------|----------|-----------|
| T-02-03 | low | The anonymous listener exists only while the test overlay is applied; ClusterIP, no node port. |
| T-02-05 | low | The log line holds host, port and the test flag. |
| T-02-13 | low | `log_event` JSON-escapes rejected input. |
| T-02-19 | low | The publisher defaults to loopback; another broker is an explicit choice. |
| T-02-20 | low | Developer-run tool; the message count is unbounded. |
| T-02-23 | low | Test events use fresh identities and expire with 2 days of retention. |
| T-02-25 | low | Generated burst sizes are bounded. |
| T-02-27 | low | Test containers use random ports and generated data and are removed. Ports bind Docker's default interfaces (not measured). |
| T-02-28 | medium | Ryuk holds the Docker socket only during a test session. |

## Residuals, not counted as open threats

1. A published topic that is not UTF-8 raises `UnicodeDecodeError` out of `MqttFeed.run()` (`adapters/mqtt_feed.py:55`), which `__main__` does not catch. Probed against a stand-in broker; whether a real broker relays such a topic is not verified. T-02-12 covers payload integers and timestamps only (D-09). Also in `deferred-items.md`.
2. `cluster_state.fish` runs `kafka-get-offsets.sh` in the broker pod without a heap cap.
3. `core.hooksPath` is unset in this checkout and no workflow had run a phase 2 commit at audit time.
4. CI no longer starts the built images or runs the feed-to-map path (02-11).
5. Java tests pull ryuk by tag; the digest pin covers the Python tests.
6. SIGHUP, SIGKILL or a reboot leaves test mode on. A failing restore was never tried.

## Security Audit 2026-12-04

| Metric | Count |
|--------|-------|
| Threats found | 59 |
| Closed | 59 |
| Open | 0 |
