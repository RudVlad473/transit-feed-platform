# Triage

Classified from `docs/architecture/HIGH-LEVEL-ARCHITECTURE.md`, `CONTEXT.md`, the domain ADRs, `PROTOTYPE.md`
(`docs/architecture/hsl-event-platform-prototype.md`). No searching was done. A row marked
**author-chosen** is a technology the architecture's Known Constraints record as the author's choice: it is classed by
how consequential the slot is, and Phase 2 only has to confirm it is still current, not find a replacement.

| ID    | Decision                                                                 | Class        | Why (one line)                                                                                          |
|-------|--------------------------------------------------------------------------|--------------|---------------------------------------------------------------------------------------------------------|
| C-001 | Event log and broker (author-chosen: Kafka, KRaft mode)                  | Decide       | every service reads or writes it; key, partitions and topic names are one-way doors                      |
| C-002 | Event schemas, serialization and registry (author-chosen: Avro + registry) | Decide     | `[boundary-spanning]` contract between ingest and every consumer; compatibility mode is hard to change  |
| C-003 | Live stream processor (author-chosen: Kafka Streams, Java)               | Decide       | holds dedup, grace and window state; exactly-once and restart behaviour depend on it                     |
| C-004 | Historical writer (author-chosen: Spark Structured Streaming, PySpark)   | Decide       | owns checkpoint and history-table commits; Release 2                                                     |
| C-005 | Table format and catalog product (author-chosen format: Iceberg)         | Decide       | one-way for the history data; catalog product is still open                                              |
| C-006 | Object store for the history (author-chosen: MinIO)                      | Decide       | stateful, holds the history; licence and maintenance status are unverified; Release 2                    |
| C-007 | Summary build tool and engine (author-chosen: dbt on DuckDB)             | Decide       | defines the marts and their rerun guarantees; engine seam is untested; Release 2                         |
| C-008 | Marts store (author-chosen: PostgreSQL)                                  | Decide       | `[boundary-spanning]` column contract with the console server; Release 2                                 |
| C-009 | Scheduler for batch jobs (author-chosen: Airflow)                        | Decide       | backfill-by-logical-date semantics are built on it; Release 2                                            |
| C-010 | Serving gateway and push protocol (author-chosen: Spring Boot, SSE)      | Decide       | `[boundary-spanning]` browser contract; the only public surface (ASVS V8 L2, V4 L2)                      |
| C-011 | Console frontend and map stack (author-chosen: React, MapLibre, deck.gl) | Decide       | rewrite-level once screens exist; accessibility tag (WCAG 2.2 AA)                                        |
| C-012 | Basemap tile and 3D building source                                      | Decide       | terms of use unread, attribution may be required, no SLA on the free candidate                           |
| C-013 | Container orchestration and local cluster distribution (author-chosen: Kubernetes) | Decide | whole platform runs on it; the local distribution and its resource limits are still open      |
| C-014 | Kafka deployment on the cluster (operator or plain StatefulSet)          | Decide       | stateful, storage and upgrade path hard to change once data exists                                       |
| C-015 | Ingest implementation: language and client libraries (author-chosen: Python)  | Decide→spike | the spec says library behaviour is "from memory, not tried"; run it against the live feed          |
| C-016 | Vehicle key (ADR 0001, still proposed)                                   | Decide       | one-way door; needs HSL's definitions read, which a person must do                                       |
| C-017 | Timetable-to-processor reference data path (trip table, routes, stops)   | Decide       | the full stop-times file is 12.9M rows and cannot go through a compacted topic; the join is the one non-key join |
| C-018 | Timetable-to-marts path (which route the dimension rows take)            | Decide       | the spec left it "open"; decides what the daily job writes and where                                     |
| C-019 | Partition count and retention of the event log                           | Decide→spike | measured rate (~810/s) and disk (21 GB/day) decide it; Kafka cannot reduce partitions                    |
| C-020 | Grace period, dedup window and watermark values                          | Decide→spike | tune from one measured day of Event time against Ingest time                                             |
| C-021 | Iceberg-on-DuckDB read and DuckDB-to-PostgreSQL write seams              | Decide→spike | the prototype lists both as untried; learn it before building on them; Release 2                          |
| C-022 | Capacity benchmark: load generator and what it measures                  | Decide→spike | replay at 1x, 5x, 10x on the real host; the answer is a number                                           |
| C-023 | Abuse protection and rate limiting on the public Drill endpoints         | Decide       | any visitor can reach it; ASVS V8 L2; the Drill lane's isolation (ADR 0004) depends on it                |
| C-024 | Test layer: unit and logic (JVM and Python)                              | Default      | two-way; the runner follows the language the stream and ingest code is written in                        |
| C-025 | Test layer: topology tests of stream logic with no broker                | Default      | follows the stream processor's own test driver; already named in the architecture's Verification         |
| C-026 | Test layer: integration through real containers                          | Default      | the architecture names one end-to-end test with containers; the library follows the language             |
| C-027 | Test layer: shallow component tests for the console                      | Default      | two-way; follows the frontend stack                                                                      |
| C-028 | Test layer: end-to-end in a real browser                                 | Default      | two-way; the browser tool follows the frontend stack                                                     |
| C-029 | Test layer: boundary contracts (ingest and consumers, browser and server, marts and server) | Decide | `[boundary-spanning]`; mocking across it is never the silent default            |
| C-030 | Coverage verification tool and threshold                                 | Default      | each language's standard tool; threshold set when real code exists                                       |
| C-031 | Replay determinism check in CI                                           | Default      | the architecture requires it; it is a rerun and a diff, not a product choice                             |
| C-032 | Metrics, dashboards and the SLI computation (Micrometer, Prometheus, Grafana) | Default | two-way; the SLI is a ratio query over counters                                                        |
| C-033 | Logging format and where logs go                                         | Default      | structured lines to standard output; the cluster collects them                                           |
| C-034 | Secrets handling in the cluster                                          | Default      | ASVS V13 L2; the cluster's own secret objects; no key exists for the Feed or tiles                       |
| C-035 | Container image build and base-image pinning                             | Default      | two-way; pin by digest per the architecture's Delivery                                                   |
| C-036 | Manifest tooling (plain files, a template layer or a chart)              | Default      | two-way; kept plain Kustomize when GitOps came ([ADR-tech-0022](../adr/tech/0022-gitops-flux-oci-releases.md)) |
| C-037 | JVM build tool and Python dependency tooling                             | Default      | two-way; exact pins required for Python by repository rule                                               |
| C-038 | Accessibility checks in CI                                               | Default      | WCAG 2.2 AA; an automated checker plus a manual keyboard pass                                            |
| C-039 | CI system for the repository                                             | Default      | two-way; no remote exists yet, so the first gate may be local                                            |
| C-040 | Cloud footprint, infrastructure as code, keyless CI and the cloud warehouse run | Defer | starts a 30-day credit clock; trigger is Release 2 running end to end locally                    |
| C-041 | GitOps delivery of the manifests                                         | Decide       | decided in phase 05.3: Flux in prod, [ADR-tech-0022](../adr/tech/0022-gitops-flux-oci-releases.md)      |
| C-042 | Public hosting, ingress and TLS for a hosted URL                         | Decide       | nonprod: [ADR-tech-0020](../adr/tech/0020-public-front-traefik.md); prod: [ADR-tech-0021](../adr/tech/0021-front-proxy-traefik-passthrough.md) |
| C-043 | Path reconciliation job (Live path against Historical path)              | Defer        | needs both paths; Release 2                                                                              |
| C-044 | History upkeep: compaction and snapshot expiry                           | Defer        | needs the history store; Release 2                                                                       |
| C-045 | Alerting, bunching and the alert delivery channel                        | Defer        | outside the first release; the terms are not in the language yet                                         |
| C-046 | History read path: hand-off, reach and the reader's limits               | Decide→spike | D-17 to D-20 chose the shape; whether it holds on this server, and its numbers, are measured ([record](../spikes/C-046-history-read-path.md)) |
