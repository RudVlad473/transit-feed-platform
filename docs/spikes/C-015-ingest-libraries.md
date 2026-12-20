<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike C-015: ingest client libraries

Closed 2026-11-25. Requirements SPIKE-01 and PLAT-06 (the Python client pin).

## Question

From `docs/stack/SPIKES.md`: subscribe to the live feed with `paho-mqtt` 2.x and produce Avro through the chosen registry's client with `confluent-kafka`, using `scripts/sample_hfp.py` (since replaced by `mise run feed:sample`) as the starting point. Pass observation: the callback API and the Avro serializer behave as recalled, with no message loss over a 10-minute run at the measured rate; if either library fails, name the replacement.

Neither library failed, so no replacement is named.

## Setup

- Run date: 2026-11-25, started at about 19:11:40 Europe/Helsinki (17:11:40 UTC), an evening sample.
- Host: 2117 MB available (`free -m`, available column) at the start, with the spike stack up and the freehire, datastore and changedetection containers running. `docker stats` after the run: Kafka 572.7 MiB of its 1 GiB limit, registry 322 MiB of its 512 MiB limit.
- Broker image: `apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7` (multi-arch index digest, as printed by `docker pull`).
- Registry image: `confluentinc/cp-schema-registry:8.4.1@sha256:fbc6b579ae0df2a978871653f868f6a6c398ebb305e53745a7b36dd13b8adc87` (linux/amd64). 8.4.1 was the newest Confluent Community tag on Docker Hub on 2026-11-25.
- Stack: `scripts/spike_stack.compose.yaml`, one KRaft node with both roles, replication factor 1 everywhere, ports on 127.0.0.1 only.
- Script: `scripts/spike_ingest_libraries.py`, deleted in the commit that adds this file. Recover it with `git show 5b0cbd8:scripts/spike_ingest_libraries.py`.
- Command: `uv run scripts/spike_ingest_libraries.py --seconds 600 --expect-zero-loss` (exit 0).
- Subscription: `/hfp/v2/journey/ongoing/vp/+/+/+/+/+/+/+/+/+/#` on `mqtt.hsl.fi:1883`, QoS 0, automatic reconnect on, subscribed from `on_connect`.
- Topic `spike.hfp.vehicle-position`, one partition, subject `spike.hfp.vehicle-position-value`. The topic already held about 100,000 records from three earlier 30-second runs, so the script records the high watermark before producing and reads back from that offset.

## Result

One JSON summary line from the 600-second run:

```json
{"mqtt_received": 663884, "unparseable": 0, "produced_ok": 663884, "produced_failed": 0, "buffer_errors": 0, "mqtt_disconnects": 0, "callback_max_ms": 12649.3, "callbacks_over_100ms": 25, "consumed": 663884, "bad_keys": 0, "loss": 0, "seconds": 600.0, "rate_per_s": 1106.4, "versions": {"paho.mqtt": "2.2.0", "confluent_kafka": "2.16.2", "librdkafka": ["2.16.0", 34603263], "fastavro": "1.13.1", "python": "3.14.7"}}
```

| Measure                         | Value                          |
| ------------------------------- | ------------------------------ |
| Messages received from MQTT     | 663,884                        |
| Delivered to Kafka (ok, failed) | 663,884 and 0                  |
| Read back and decoded           | 663,884                        |
| Loss                            | 0                              |
| Bad keys                        | 0                              |
| `BufferError`s                  | 0                              |
| Unparseable payloads            | 0                              |
| Unexpected MQTT disconnects     | 0                              |
| Observed rate                   | 1106.4 messages/s over 600.0 s |

A bad key is one that does not match `^\d{4}/\d{5}$` or differs from the decoded record's `operator_id/vehicle_number`.

The observed rate is 37% above the 810 messages/s planning figure in `docs/stack/SPIKES.md` (C-019). It is one sample at about 19:12 to 19:22 Helsinki time on a Wednesday, not an average. The three 30-second runs read 1112.6, 1117.7 and 1124.9 messages/s.

What "loss" covers: it is counted from the moment paho hands a message to the callback to the moment it is read back from Kafka. A message that the HSL broker never delivered to this client (QoS 0 gives no acknowledgement) is not visible to this measurement.

## Decision

Pass. `hfp-feed-ingest` uses these four, with exactly these versions:

| Role              | Library and version                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| MQTT client       | `paho-mqtt` 2.2.0, callback API `CallbackAPIVersion.VERSION2`, `loop_start()`, `reconnect_delay_set` |
| Kafka producer    | `confluent-kafka` 2.16.2 (`confluent_kafka.Producer`, librdkafka 2.16.0)                             |
| Avro serializer   | `confluent_kafka.schema_registry.avro.AvroSerializer` from `confluent-kafka[avro]` 2.16.2            |
| Avro codec        | `fastavro` 1.13.1 (the serializer imports `schemaless_writer`, `schemaless_reader`, `expand_schema`) |

`scripts/sample_hfp.py` pinned `paho-mqtt==2.1.0`; the spike ran 2.2.0 and the service should use 2.2.0.

The vehicle key was built from the topic split on `/`, which gives a leading empty string and these zero-based indexes: 5 event type, 6 mode, 7 `operator_id`, 8 `vehicle_number`. The positions were read off live topics (for example `/hfp/v2/journey/ongoing/vp/bus/0018/01063/...` where the payload's `oper` was 6). The digitransit.fi documentation page answered 403 to curl on 2026-11-25 and its web.archive.org copy answered 429, so the page was not re-read in this plan; ADR domain 0001 records the 2026-11-23 reading.

## Python Kafka client pin

- Client: `confluent-kafka` 2.16.2, written `confluent-kafka[avro]==2.16.2`.
- Bundled librdkafka: 2.16.0, as reported by `confluent_kafka.libversion()` at runtime.
- Broker: it produced to the Kafka 4.3.2 broker above without loss in this run (663,884 messages, idempotent producer, one partition). Not exercised: consumer groups and rebalancing (the read-back used `assign`), transactions, and more than one partition.
- Rule replacing the Gradle constraint for this service: every Python dependency is `name==version` in the service's `pyproject.toml`, with extras kept in the same line, and `uv lock --check` fails on drift (plans 01-05 and 01-09). Changing the client version is a deliberate edit to that line.
- `kafka-clients` as a Java artifact is not part of this service. A Gradle `kafka-clients` constraint in the Java services does not reach it, and the Java and Python clients are kept compatible through the one broker version (ADR 0001), not through a shared pin.

## Notes

- The paho callback thread stalled. `callback_max_ms` was 12,649 and 25 of 663,884 callbacks took more than 100 ms. The first two 30-second runs showed maxima of 508 ms and 2,355 ms, the third 26 ms. Nothing was lost and the MQTT connection did not drop (paho's default keepalive is 60 s), and `buffer_errors` was 0, so these were not a full producer queue. The cause was not isolated: the script times the whole callback, not the serializer and `produce` separately. The stalls coincide with two bursts of librdkafka warnings (`new leader-1 not found in cache`, 17:12:35 to 17:12:36 and 17:16:52 to 17:16:54 UTC), and the broker log has 19 lines `Unable to send a heartbeat because the RPC got timed out before it could be sent` between 17:07 and 17:18 UTC. The broker did not restart or hit its memory limit (`OOMKilled` false, 0 restarts). A stall longer than 60 s on paho's network thread would break the MQTT keepalive, so plan 01-09 should decide whether produce work stays in the callback. Whether the host (8 GB, swap in use) or the 1 GiB limit with a 512 MB heap causes the broker stalls is not verified.
- Memory samples from single `docker stats` readings: Kafka 459.8 MiB on a fresh stack, 579.6 MiB before the run, 572.7 MiB after it; registry 299.8 MiB fresh, 309.2 MiB before, 322 MiB after. The registry figure is the first measurement ADR 0002 asked for ("its memory is unmeasured") and sits near its 512 MiB limit; it is one sample.
- The script ran under Python 3.14.7 because `uv` picks the newest interpreter that satisfies `requires-python = ">=3.13"`. Python 3.13, the floor in `ruff.toml`, was not exercised.
- The `avro` extra resolves 20 transitive packages beyond the three named ones, including `avro` 1.12.2 (the Apache package, not used by the serializer modules read), `requests`, `authlib`, `cryptography` and `httpx2` 2.16.2 (published by the pydantic organisation on PyPI, first release 2026-05-11). Plan 01-01 reviewed the three named packages, not these; `uv.lock` holds them. The `schema-registry` extra plus an explicit `fastavro` pin would avoid `avro` and `requests`; that combination was not tried.
- `auto.register.schemas` was on, as the plan said. The product schema and its compatibility rules are plan 01-07's.
- The registry image has no `curl`, so the stack's registry healthcheck asks over bash's `/dev/tcp` and requires an HTTP 200.
