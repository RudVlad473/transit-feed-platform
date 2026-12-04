---
phase: 02-feed-emulator-and-test-restructure
plan: 01
status: complete
completed: 2026-12-03
requirements-completed: []
---

# 02-01: one report through the test broker, live feed restored

## Approval (Task 2)

The user answered the checkpoint with "apprved", relayed to a subagent, which refused to act on a relayed approval.
Asked again in the main session to confirm all three picks, the user answered "1": approve every artifact below, the
ingest integration tests run the patched `mosquitto:dev` (D-13), and jetCheck is the Java property-testing library.

| Artifact | Approved | Used by |
|---|---|---|
| image `eclipse-mosquitto:2.0.23@sha256:6a332cc7a8dbe011cbc076180cbb76b37c6f0f55809682ea08e7980ef0112ad9` | base of `mosquitto:dev` | 01, 09 |
| Alpine busybox, busybox-binsh, ssl_client 1.37.0-r32; libcrypto3, libssl3 3.5.10-r0 | yes | 01 |
| PyPI hypothesis 6.170.27 (sortedcontainers 2.4.0) | yes | 04 |
| PyPI import-linter 2.17 (grimp 3.20, click 8.5.1, rich 15.0.0, markdown-it-py 4.3.0, mdurl 0.1.2) | yes | 12 |
| PyPI testcontainers 4.15.0 (docker 7.2.0, wrapt 2.5.2, pywin32 312 on Windows) | yes | 09 |
| npm fast-check 4.11.0, pure-rand 8.4.2 | yes | 08 |
| Maven org.jetbrains:jetCheck:0.3.0 (annotations) | yes | 03 |
| Maven org.testcontainers:testcontainers-kafka:2.0.5 (testcontainers 2.0.5, docker-java 3.7.1, jna 5.18.1, duct-tape 1.0.8) | yes | 03 |
| image testcontainers/ryuk 0.14.0 `sha256:7c1a8a9a47c780ed0f983770a662f80deb115d95cce3e2daa3d12115b8cd28f0` | yes | 09 |

## Built

`Settings.test_environment` and `broker_address()`, the `broker_selected` startup log, `services/mosquitto/Dockerfile`,
`deploy/base/mosquitto/`, `deploy/overlays/test/`, `mosquitto` in the image build, the cluster import and the digest
check's first-party names.

## Evidence

- Ingest tests 214 passed; digest check tests 47 passed; mypy, hadolint, workload check on the test render passed.
- Deploy through the wrapper: up in 475 s. `trivy image mosquitto:dev`: 0 vulnerabilities.
- Tracer: key `9000/41022` on the topic and the vehicle in the console stream (`tracer-ok`). Restore: no `mosquitto`
  deployment and the ingest log names `mqtt.hsl.fi` (`restored-ok`). The tracer check's time was not measured.
- `gate.fish --fast` exit 0. Cluster left paused.

## Shown failing

- `test_settings.py`: the condition in `Settings.broker_address` inverted, two cases red, restored. The
  invalid-flag case was red before the field existed and was not flipped separately.
- `test_check_image_digests.py`: run before `"mosquitto"` was in `FIRST_PARTY_YAML`, the new case red.

## Observed

- `kafka-console-consumer.sh --max-messages 5` logs a `TimeoutException` when fewer messages exist; it still prints
  them and the check passes.
- `strimzi-cluster-operator` had 8 restarts and was not ready 31 s after the restore. Not investigated.
- `deploy/overlays/test` is not yet in the gate's scan overlays; that belongs to plan 02-02.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-13: `TEST_BROKER_HOST` and `TEST_BROKER_PORT` (`services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py:24-25`) are one group written as two constants.
