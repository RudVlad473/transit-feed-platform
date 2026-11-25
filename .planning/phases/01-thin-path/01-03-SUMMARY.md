---
phase: 01-thin-path
plan: 03
subsystem: ingest
tags: [spike, paho-mqtt, confluent-kafka, avro, schema-registry, kafka, docker-compose]
requires: [01-01, 01-02]
provides:
  - digest-pinned Kafka 4.3.2 and Confluent Schema Registry 8.4.1 compose stack (scripts/spike_stack.compose.yaml)
  - SPIKE-01 result with exact ingest client library versions (docs/spikes/C-015-ingest-libraries.md)
  - the rule that pins the Python Kafka client (PLAT-06 open item)
affects: [01-05, 01-07, 01-08, 01-09, 01-12, 01-13]
tech-stack:
  added: [paho-mqtt 2.2.0, confluent-kafka 2.16.2, fastavro 1.13.1, apache/kafka 4.3.2, cp-schema-registry 8.4.1]
  patterns: [name==version in pyproject.toml held by uv lock --check replaces the Gradle kafka-clients constraint for Python]
key-files:
  created: [scripts/spike_stack.compose.yaml, docs/spikes/C-015-ingest-libraries.md]
  modified: []
key-decisions:
  - "Ingest libraries: paho-mqtt 2.2.0 (callback API VERSION2), confluent-kafka 2.16.2 with librdkafka 2.16.0, AvroSerializer from confluent-kafka[avro], fastavro 1.13.1; no replacement needed"
  - "Registry release 8.4.1 chosen as the newest Confluent Community tag on 2026-11-25; digest recorded below"
  - "Python Kafka client pin: confluent-kafka[avro]==2.16.2 in pyproject.toml, held by uv lock --check"
requirements-completed: [SPIKE-01, PLAT-06]
duration: ~28min (start not recorded; estimated from the first live sample at 17:02Z)
completed: 2026-11-25
status: complete
actuals:
  tokens: 5500
  tasks: 3
  commits: 3
plan_head_before: f5ad8747fc39abdac918ec2d1463bdff2e05615b
plan_head_after: dc042a7a2cfdebe8e40e28a19e6882a3f921d634
---

# Phase 1 Plan 03: Spike C-015 ingest libraries Summary

paho-mqtt 2.2.0 into confluent-kafka 2.16.2 Avro through Confluent Schema Registry 8.4.1 lost no message over a 10-minute live run (663,884 received, 663,884 read back, 1106.4 messages/s), and the result and the Python client pin rule are in `docs/spikes/C-015-ingest-libraries.md`.

## Images for plans 01-08 and 01-12 (T-01-03, D-01)

| Service         | Reference                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| Kafka           | `apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7`                      |
| Schema Registry | `confluentinc/cp-schema-registry:8.4.1@sha256:fbc6b579ae0df2a978871653f868f6a6c398ebb305e53745a7b36dd13b8adc87`   |

The Kafka digest is the multi-arch index digest printed by `docker pull`; the registry digest was printed by `docker pull` and `docker image inspect` reports linux/amd64. `docker buildx` is not installed, so the plan's `docker buildx imagetools inspect` command could not be used.

## Tasks

1. Compose stack: commit `e4880cc`. `docker compose up -d --wait` returned healthy for both services and `curl http://127.0.0.1:8081/subjects` printed `[]`.
2. Spike script: commit `5b0cbd8`. Three 30-second runs with `--expect-zero-loss` exited 0 (33,533, 33,755 and 33,387 messages, loss 0). `ruff check` and `ruff format --check` exit 0 on the file.
3. 10-minute run, document, cleanup: commit `dc042a7`. Run exit 0, loss 0. The script is deleted from the working tree and present at `5b0cbd8`; the stack is down (`docker ps` lists no container named `spike` or `scripts-`); `markdownlint-cli2` reports 0 issues on the document.

## Verification

- `ruff check . && ruff format --check .` exit 0 at the end ("All checks passed!", "70 files already formatted").
- No path under `hfp-feed-ingest/` exists.
- Every `image:` line carries `@sha256:`; both `ports:` entries start with `127.0.0.1:`; neither `4.3.0` nor `4.4.0` appears in the compose file.
- Not verified: the HFP topic level positions against the digitransit.fi documentation page (403 to curl, 429 from the web.archive.org copy). They were read off live topics instead and the 663,884 keys all matched `^\d{4}/\d{5}$` and the decoded record.
- Not verified: Python 3.13 (the floor in `ruff.toml`); `uv` ran the script under 3.14.7.
- Not verified: the cause of the paho callback stalls (see below).

## Findings that bear on later plans

- The paho network thread stalled for up to 12.6 s (25 of 663,884 callbacks over 100 ms) with no loss and no MQTT disconnect; the broker logged heartbeat time-outs and librdkafka logged `new leader-1 not found in cache` bursts at the same times. Plan 01-09 should decide whether produce work stays in the callback. Cause not isolated.
- Registry memory, the first measurement ADR 0002 asked for: 322 MiB after the run against a 512 MiB limit (one `docker stats` sample). Kafka 573 MiB against 1 GiB.
- The `avro` extra pulls 20 transitive packages not named in plan 01-01's review, including `httpx2` 2.16.2 (pydantic organisation on PyPI). `uv.lock` will hold them; the `schema-registry` extra plus an explicit `fastavro` pin was not tried.
- The observed rate (1106.4 messages/s, evening, one sample) is 37% above the 810 messages/s planning figure.

## Deviations from Plan

**1. [Rule 3 - Blocking] Registry healthcheck without curl**
- **Found during:** Task 1
- **Issue:** `confluentinc/cp-schema-registry:8.4.1` has no `curl`, so the healthcheck failed and `up --wait` reported the registry unhealthy while it answered on the loopback port.
- **Fix:** the healthcheck uses bash's `/dev/tcp` to request `/subjects` and requires HTTP 200.
- **Files modified:** `scripts/spike_stack.compose.yaml`
- **Commit:** `e4880cc`

**2. [Rule 3 - Blocking] Digest lookup without buildx**
- **Found during:** Task 1
- **Issue:** `docker buildx imagetools inspect` does not exist on this host.
- **Fix:** digests taken from `docker pull` output and `docker image inspect`.
- **Commit:** `e4880cc`

**3. [Rule 3 - Blocking] markdownlint default line length**
- **Found during:** Task 3
- **Issue:** the repository has no markdownlint config, and the default MD013 (80 columns, applied to tables and code blocks too) fails every prose line, as it does on the existing ADRs. The plan's verify command requires a clean exit.
- **Fix:** a `markdownlint-disable MD013` directive at the top of the new document, with the reason in a second comment. No repository-wide config was added, because a lint rule change belongs to the Constitution's owners.
- **Commit:** `dc042a7`

**4. [Rule 2 - Missing critical functionality] Script reads back from a recorded baseline offset**
- **Found during:** Task 2
- **Issue:** the plan reads the topic "from the earliest offset", but the topic is reused across the 30-second and 600-second runs, so earlier records would make `loss` negative.
- **Fix:** the script records the high watermark before producing and reads from there; it also counts `unparseable`, `mqtt_disconnects`, `callback_max_ms` and `callbacks_over_100ms`, and `--expect-zero-loss` also fails on a nonzero `unparseable`.
- **Commit:** `5b0cbd8`

## Known Stubs

None.

## Threat Flags

None. The stack accepts unauthenticated clients on loopback only (T-01-03) and was stopped at the end of the plan.

## Self-Check: PASSED

- FOUND: `scripts/spike_stack.compose.yaml`
- FOUND: `docs/spikes/C-015-ingest-libraries.md`
- MISSING as intended: `scripts/spike_ingest_libraries.py` (deleted in `dc042a7`, present at `5b0cbd8`)
- FOUND commits: `e4880cc`, `5b0cbd8`, `dc042a7`
