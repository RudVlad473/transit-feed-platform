# Phase 1: Thin path - Context

**Gathered:** 2026-11-25
**Status:** Ready for planning
**Source:** ADR Ingest Express Path (`docs/adr/tech/*.md`, format `madr`, 17 ADRs, all `accepted`)

> Parser note: the `madr` parser maps each ADR's "Decision Drivers" bullets into `decisions[]` and
> leaves the real decision in the ADR title. The decisions below are taken from each ADR's title and
> its `(chosen)` option, not from the parser's `decisions[]`.

<domain>
## Phase Boundary

A cluster started with one command shows live vehicles on the map from the raw topic, the Testcontainers
end-to-end test passes, and the one-way doors are fixed before any consumer depends on them.

Components in this phase: k3d cluster, Strimzi Kafka, Schema Registry, `hfp-feed-ingest` (Python),
`console-server` (Spring Boot), `console-client` (React). Requirements: see ROADMAP.md Phase 1.
</domain>

<decisions>
## Implementation Decisions (locked: ADR status `accepted`)

- **ADR 0001 - Apache Kafka 4.3.2, KRaft combined controller and broker, as the event log.** Replication factor 1 everywhere, internal topics included. Avoid 4.3.0. The record key is the topic's `operator_id` plus `vehicle_number`, never the payload's `oper`. Topics, key and partition count are one-way doors fixed in this phase.
- **ADR 0002 - Avro with the Confluent Schema Registry (community, self-managed).** Subjects named per topic; the Drill lane has its own subject; compatibility mode set explicitly per subject, with a CI check. Avro schemas must regenerate for Java and Python with no diff.
- **ADR 0003 - Kafka Streams (Java), pinned to broker version 4.3.2.** The processor itself is Phase 2; the `kafka-clients` pin to 4.3.2 is enforced by CI in this phase.
- **ADR 0009 - Spring Boot 4.2.0, MVC with `SseEmitter` on virtual threads, as the serving gateway (`console-server`).** Bounded send pool, heartbeats, drop policy for slow clients, sends to one emitter serialised. Kafka client version pinned to the broker version in the gateway build (Boot's dependency management pulls 4.4.0 clients, so override it). ASVS V8, level 2 carried from the architecture.
- **ADR 0010 - React with `react-map-gl` 8.1.3 (maplibre entry), `@deck.gl/maplibre` (deck.gl 9.4) and MapLibre GL JS 5 or 6, for `console-client`.** Do not use `@deck.gl/mapbox`. With MapLibre v6 and a bundler the worker URL must be set explicitly. WCAG 2.2 AA carried: the same vehicles are also shown as a text table, colour is never the only carrier of Delay.
  - Superseded 2026-11-29: the overlay rendering mode and the overlay package named above were replaced by a DeckGL root with a non-interleaved Map; see ADR-tech-0010 (amended 2026-11-29) and gap G-01-1 in 01-UAT.md.
- **ADR 0011 - OpenFreeMap public instance for basemap tiles.** Required attribution text "OpenFreeMap (c) OpenMapTiles Data from OpenStreetMap" is visible on the map. The style URL is configuration, not code. The browser reaches only `console-server` for data.
- **ADR 0012 - k3d (k3s in Docker) with Traefik and metrics-server disabled.** Kubernetes 1.32 or newer (Strimzi requirement). Ingress is deferred, so the browser reaches the gateway through a mapped port. Manifests are plain Kubernetes.
- **ADR 0013 - Strimzi operator 1.3.1, one `KafkaNodePool` with controller and broker roles, replication factor 1.** Kafka stays at 4.3.2 until Strimzi supports 4.4.
- **ADR 0017 - Boundary contracts tested with provider-driven artifacts held in the repository:** OpenAPI for the REST surface, JSON Schema files for the push-stream messages, model contracts on the summary tables, a JDBC test against a real PostgreSQL. Each boundary also gets one test against the real other side in the local cluster, never a mock. Phase 1 owns the push-stream JSON Schema.

### Claude's Discretion

- Ingest libraries: not decided by an ADR; SPIKE-01 names them and its result must be recorded before `hfp-feed-ingest` is written.
- Partition count and event-log retention in days: come from the recorded SPIKE-02 result.
- Repository layout, build tooling, CI mechanism: governed by `docs/engineering-practices/CONSTITUTION.md`, a hard constraint for tasks touching scaffolding, tooling, CI or deploy config.
</decisions>

<canonical_refs>
## Canonical References

- `docs/adr/tech/0001-event-log-kafka.md`
- `docs/adr/tech/0002-schema-registry-confluent.md`
- `docs/adr/tech/0003-live-stream-processor-kafka-streams.md`
- `docs/adr/tech/0009-serving-gateway-spring-boot.md`
- `docs/adr/tech/0010-console-frontend-and-map-stack.md`
- `docs/adr/tech/0011-basemap-tiles-openfreemap.md`
- `docs/adr/tech/0012-local-cluster-k3d.md`
- `docs/adr/tech/0013-kafka-deployment-strimzi.md`
- `docs/adr/tech/0017-boundary-contract-tests.md`
- `docs/engineering-practices/CONSTITUTION.md`, `docs/engineering-practices/ENGINEERING_PREFERENCES.md`, `CLAUDE.md`
- `.planning/ROADMAP.md` (Phase 1), `.planning/REQUIREMENTS.md`, `.planning/PROJECT.md`
</canonical_refs>

<specifics>
## Specific Ideas and Success Criteria

From ADR consequences, mapped to checkable outcomes:

- The `0055/01216` producer test shows the key is `operator_id` plus `vehicle_number`, not `oper` (ADR 0001).
- Compatibility is set per subject and its CI check passes; the Drill subject is named and recorded (ADR 0002).
- A CI check fails on a `kafka-clients` version other than 4.3.2, in both the processor and gateway builds (ADR 0001, 0003, 0009).
- Gateway sending uses a bounded pool, heartbeats and a drop policy (ADR 0009).
- Map shows the OpenFreeMap attribution; a Playwright-style assertion can find the element (ADR 0011).
- A text table presents the same vehicles as the map (ADR 0010).
- The boundary tests run against the real other side in the local cluster (ADR 0017).

## Risk Summary (ADR negative consequences)

- Replication factor 1: a lost disk loses the log; replay needs the Feed recorded elsewhere (history arrives in Release 2).
- Schema Registry memory and k3d idle memory are unmeasured on this 8 GB host; unwind triggers: Karapace (ADR 0002), kind with the same manifests (ADR 0012).
- Frame rate with about 320 moving vehicles in interleaved mode is unmeasured (ADR 0010).
- OpenFreeMap has no SLA and may be discontinued; self-host is the unwind (ADR 0011).
- Schema-valid is weaker than compatible; JSON Schema checks alone miss an incompatible but valid change (ADR 0017).
- Spring Boot 4.2 dependency management pulls Kafka 4.4.0 clients, which differ from the broker pin (ADR 0009).
</specifics>

<deferred>
## Deferred Ideas

ADRs for later phases, not in scope here:

- ADR 0014 (GlobalKTable reference data) - Phase 2
- ADR 0016 (Bucket4j abuse protection on Drill endpoints) - Phase 4
- ADR 0004 (PySpark and Iceberg writer), 0005 (SeaweedFS), 0006 (dbt Core and DuckDB), 0007 (PostgreSQL marts), 0008 (Airflow), 0015 (timetable Parquet) - Release 2, gated behind the Phase 5 acceptance test
</deferred>

<scope_fence>
## Scope Fence

Do not plan: the live processor, Delay computation, message outcomes, health panel, Drills, replay, history capture, marts, scheduler or Planner console. Ingress, authentication and accounts are not in this phase.
</scope_fence>

**Source:** ADR Ingest Express Path (`docs/adr/tech/*.md`)
