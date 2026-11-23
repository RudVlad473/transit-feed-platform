# Join the live stream to reference data with GlobalKTables over compacted topics

Status: accepted 2026-11-23. Source proposition: P-017 (C-017).

## Decision Drivers

- The Feed has no trip id: a Journey's Trip is found by route, Direction, start time and Operating day, a key that differs from the Vehicle key.
- The full `stop_times` file is 12.9 million rows and cannot go through a compacted topic.
- The daily timetable refresh must not need a restart; the processor has a 1 GB budget.

## Considered Options

- **GlobalKTable over compacted topics for Routes, Stops and a per-Operating-day resolved Trip table (chosen).**
  - Pros: needs no co-partitioning and supports lookups by a field of the record value (Kafka Streams docs); updates apply without a restart.
  - Cons: every instance holds the whole topic (more local storage and broker load); a restart restores a RocksDB-backed table by reading the topic again, and one independent report saw the main consumer's fetch rate stay low afterwards with a 500 MB table; the size of one Operating day's trip table is unverified.
- **Co-partitioned KTable keyed by the Trip lookup key.** Pros: smaller local state. Cons: the Vehicle-keyed stream must be repartitioned by the lookup key.
- **External lookup service called per event.** Pros: no local state. Cons: a network call per event at about 810 events/s, plus one more service.
- **In-memory map loaded from a file at start-up.** Pros: simple. Cons: a restart to pick up a refresh.

## Consequences

- Only the Operating days in play (today and tomorrow) are published as resolved trips, never the full 444,330-trip set.
- A Journey whose Trip is not found, or found more than once, is Flagged "unmatched trip" or "ambiguous trip" and is never guessed (`CONTEXT.md`).
- Unwind trigger: the resolved Trip table is too large for the 1 GB budget in the capacity spike (C-022): move to the co-partitioned KTable with a repartition.
- Exit cost: the topics are the contract and stay; the join step in the topology changes. Estimated days.

Sources:
- https://kafka.apache.org/42/streams/developer-guide/dsl-api/ — fetched 2026-11-23 (primary-docs).
- https://developer.confluent.io/courses/kafka-streams/joins/ — fetched 2026-11-23 (vendor docs for Kafka Streams).
- https://forum.confluent.io/t/kafka-streams-main-consumer-fetch-rate-stays-low-after-globalktable-rocksdb-restore/38126 — fetched 2026-11-23 (independent, one report).
