# Use Apache Kafka 4.3.2 in KRaft mode as the event log

Status: accepted 2026-11-23 (user confirmed at the stack walkthrough). Source proposition: P-001 (C-001).

## Decision Drivers

- Every service reads or writes the event log; the key, partition count and topic names are one-way doors (`PROTOTYPE.md`).
- One person and one host of about 8 GB (Known Constraints).
- The deployment method (ADR 0013) caps the broker at the versions Strimzi supports; Strimzi 1.3.1 supports Kafka up to 4.3.2.
- The vehicle key is HSL's owning operator plus vehicle number: the topic's `operator_id` is "the unique ID of the operator that owns the vehicle" and `operator_id/vehicle_number` "uniquely identifies the vehicle".

## Considered Options

- **Apache Kafka 4.3.2, KRaft combined controller and broker (chosen).** Author-chosen skeleton.
  - Pros: ZooKeeper is gone since 4.0, so one process; 4.3.1 fixed a critical Kafka Streams native memory leak (KAFKA-20616), so 4.3.2 includes it; two supported release lines are current (4.4.0 on 2026-10-22, 4.3.2 on 2026-10-23).
  - Cons: a single node needs replication factor 1 everywhere, including internal topics, so there is no fault tolerance; 4.3.0 must be avoided.
- **Kafka 4.4.0.** Pros: newest. Cons: Strimzi 1.3.1 does not support it yet (it is in the 1.4.0 changelog), which would force the plain-StatefulSet method.
- No other broker was researched: the broker is the author's chosen skeleton.

## Consequences

- Topics, key and partition count are fixed in the first path. The record key is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`.
- The record key is a one-way door: a different key re-places every Vehicle's records on other partitions and breaks per-Vehicle ordering for data already in the topic.
- Replication factor 1 means a lost disk loses the log; replay needs the Feed to be recorded elsewhere, which the history (Release 2) provides.
- Unwind trigger: Strimzi 1.4.0 ships with Kafka 4.4.0 support, or a security fix lands only in a newer line: upgrade the Kafka version through the operator.
- Exit cost: Kafka protocol clients are portable to any compatible broker, but topics, offsets and the Kafka Streams state are Kafka-specific; moving off Kafka means rewriting the processors and re-ingesting from the Feed. Estimated weeks.

Sources:
- https://kafka.apache.org/community/downloads/ — fetched 2026-11-23 (primary-docs).
- https://kafka.apache.org/44/getting-started/upgrade/ — fetched 2026-11-23 (primary-docs).
- https://digitransit.fi/en/developers/apis/5-realtime-api/vehicle-positions/high-frequency-positioning/ — fetched 2026-11-23 (primary-docs).
