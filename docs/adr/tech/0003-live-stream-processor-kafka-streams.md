# Use Kafka Streams (Java) as the live stream processor

Status: accepted 2026-11-23. Source proposition: P-003 (C-003).

ABSENCE: Java admits `null` for any reference type, and `Optional` is a library convention, not enforced by the compiler; nullness is checked at build time only if a tool such as NullAway is added.

## Decision Drivers

- Dedup, grace-period and windowed-delay state with exactly-once processing and restart safety (`HIGH-LEVEL-ARCHITECTURE.md`, Concurrency and Correctness).
- A 1 GB memory budget for the processor (architecture's resource estimate).
- The Streams client must match the broker version (ADR 0001).

## Considered Options

- **Kafka Streams, Java, pinned to the broker version 4.3.2 (chosen).** Author-chosen skeleton.
  - Pros: state stores and changelog topics built in; GlobalKTable for reference data (ADR 0014); an opt-in transactional state store arrives in 4.4 (KIP-892).
  - Cons: RocksDB native memory must be bounded by explicit configuration (default block cache 50 MB per store); Spring Boot 4.2.0's dependency management would pull Kafka 4.4.0 clients, so the processor must not inherit it.
- No other engine was researched: the processor is the author's chosen skeleton. The historical path uses a different engine (ADR 0004).

## Consequences

- The processor is a plain Java service with its own Gradle build, not a Spring Boot application, so it keeps its own Kafka version pin.
- RocksDB memory is bounded through a shared cache and write-buffer manager, and measured in the capacity spike (C-022).
- Unwind trigger: measured RocksDB or heap memory exceeds the 1 GB budget with bounding applied: split state across more instances or reduce the grace window.
- Exit cost: Streams topologies and state are Kafka Streams specific; moving engines means rewriting the dedup and window logic against the clean stage's tests. Estimated weeks.

Sources:
- https://kafka.apache.org/42/streams/developer-guide/dsl-api/ — fetched 2026-11-23 (primary-docs).
- https://docs.confluent.io/platform/current/streams/developer-guide/memory-mgmt.html — fetched 2026-11-23 (vendor docs for Kafka Streams).
- https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/ — fetched 2026-11-23 (primary-docs).
