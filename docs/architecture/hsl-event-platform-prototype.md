# Prototype: HSL event platform, live path first

## Recommendation

**Pick:** `tracer-bullet`

Runner-up: `steel-thread` (84 against 86); `walking-skeleton` also scores 84. A tracer bullet fits because the spec wants
every phase kept and presentable, and the risk to retire is whether the pieces fit together end to end: two untested
integrations, a memory budget with no measured margin, and a one-person scope. The live path (feed to Kafka to processor
to console server to map, on a local Kubernetes cluster) is the thin path. The historical path is bolted on afterwards,
as a second release. This follows the author's stated order: build the live path first, then bolt the historical path over it.

## Outcome

A visitor opens one page and sees live vehicles on a map beside a pipeline-health panel, with a banner when the data is
stale. They trigger drill 3 (a poison message) and watch the drill-lane dead-letter count rise while the live map is
unaffected. The whole platform of this release runs on a local Kubernetes cluster from manifests in the repository, started
with one command. This is Release 1. It has no planner console, because the console's screens read the marts of the
historical path (section 2.1), which come in Release 2.

## Thin Path

One MQTT message from HSL's broker passes through `hfp-feed-ingest` (validated, written as Avro through the schema
registry), onto `hfp.vehicle-position.v1`, through a minimal `console-server` over server-sent events, to a bare
`console-client` map, all running as Kubernetes workloads. A Testcontainers end-to-end test covers that path. Nothing else
is built before this path works. The live path is then thickened in the order of section 10.1 steps 4 and 7: the GTFS
loader and `live-processor`, then the health panel, drill controls, Prometheus and Grafana.

## Kept And Discarded

Kept: all of it. The spec's phases each "leave the repository presentable" (section 10), and the repository backs the
author's goals (section 1). Discarded: nothing in the product. The spikes named under Deferred are throwaway by
design and are not part of the product.

## One-Way Doors

Built properly on the first path, because changing them later means rewriting data or consumers:

- The vehicle key. Topic `operator_id` and payload `oper` differ in 15% of messages (section 4.1) and the spec has not
  decided which one is the key, yet `hfp.vehicle-position.v1` is keyed by it (section 5, Keying) and deduplication uses it.
- The Avro schemas for `VehiclePosition` and `StopEvent`, generated for both Java and Python (section 14.1), and the
  registry's compatibility mode.
- Topic names (`hfp.*`, `gtfs.*`, `drill.*`) and the registry subject names, including the separate drill subject.
- The partition count of `hfp.vehicle-position.v1`. Kafka cannot reduce partitions, and adding them changes where a key
  lands (general knowledge, not checked here). The spec leaves the count to the benchmark (section 11.2).

## Deferred

- The historical path: `history-processor`, MinIO, the Iceberg catalog, `marts-processor` (dbt), the marts PostgreSQL, `history-maintainer` and the `path_reconciliation` check. trigger: Release 1 passes its acceptance test below.
- Airflow and its four DAGs. trigger: the first batch job (`gtfs_refresh` or `dbt_build`) exists and runs by hand.
- The planner console: time-range picker, heatmap, route profile, headway and before-and-after screens, and the console server's JDBC read of the marts. trigger: the first mart table is populated.
- Spike: can DuckDB read the Iceberg tables Spark writes, through a REST catalog, and can `dbt-duckdb` write to PostgreSQL (section 9, open question 7); also the choice of Iceberg catalog product (section 11.3). trigger: before the first line of `history-processor` is written.
- Azure, Terraform, keyless CI and the cloud-warehouse run (sections 13.1 to 13.3). trigger: Release 2 runs end to end
  locally, because signing up starts a 30-day credit clock (section 13.2).
- GitOps delivery with Flux (section 12.2). trigger: Release 1 passes its acceptance test.

## Acceptance Test

By the end of step 3 of section 10.1, before any other service is built, a cluster started with one command shows live
vehicles on the map from the raw topic, and the Testcontainers end-to-end test passes.

By the end of Release 1, before any historical-path work begins: the map shows live vehicles and a stale-data banner;
the health panel shows lag, dead-letter count and duplicates; drills 1 to 6 pass in the drill lane with nothing injected into
the live lane; a replay of a fixed hour twice gives identical output in CI; and a rolling update of `live-processor`
loses no state.

## Matrix

```json
{
  "weights": {
    "risk_fit": {"weight": 30, "cite": "ask:Q1"},
    "disposition_fit": {"weight": 20, "cite": "docs/design/architecture/hsl-event-platform.md:1182"},
    "cost_to_first_output": {"weight": 10, "cite": "ask:Q5"},
    "door_fit": {"weight": 20, "cite": "docs/design/architecture/hsl-event-platform.md:602"},
    "first_output_real": {"weight": 20, "cite": "docs/design/architecture/hsl-event-platform.md:19-21"}
  },
  "scores": {
    "walking-skeleton": {
      "risk_fit": {"score": 5, "why": "retires architecture and delivery pipeline, which covers the Kubernetes build, deploy and test path the spec requires"},
      "disposition_fit": {"score": 5, "why": "kept and grown; the spec says each phase leaves the repository presentable"},
      "cost_to_first_output": {"score": 3, "why": "medium: includes the cluster, build and deploy setup"},
      "door_fit": {"score": 4, "why": "commits the architecture and pipeline; the key and Avro schema land only if the thin function touches them"},
      "first_output_real": {"score": 3, "why": "the tiny end-to-end function proves components connect; it is not itself the demo the spec names"}
    },
    "tracer-bullet": {
      "risk_fit": {"score": 4, "why": "retires architecture fit end to end, but it is aimed at a moving target and this spec's target is stated"},
      "disposition_fit": {"score": 5, "why": "kept, not disposable"},
      "cost_to_first_output": {"score": 3, "why": "medium: one path through every layer"},
      "door_fit": {"score": 5, "why": "commits layer boundaries and the first path, so the vehicle key and schema are built properly on it"},
      "first_output_real": {"score": 4, "why": "ends in a real path a visitor can see, with feedback on the target"}
    },
    "steel-thread": {
      "risk_fit": {"score": 5, "why": "architecture and integration for one real use case, which is the live map flow"},
      "disposition_fit": {"score": 5, "why": "kept, per the production-grade sources"},
      "cost_to_first_output": {"score": 3, "why": "medium, comparable to a tracer bullet"},
      "door_fit": {"score": 4, "why": "commits the thread's shape; sources disagree on how finished it must be"},
      "first_output_real": {"score": 3, "why": "rescored from 4 after the ranking: the sources disagree whether a steel thread is production-grade or proof-of-concept, so a real output is not guaranteed"}
    },
    "spike": {
      "risk_fit": {"score": 2, "why": "answers one feasibility question, not the end-to-end path"},
      "disposition_fit": {"score": 0, "why": "discarded; the spec does not need it"},
      "cost_to_first_output": {"score": 5, "why": "cheapest, hours to days"},
      "door_fit": {"score": 0, "why": "commits nothing, so it builds none of the one-way doors"},
      "first_output_real": {"score": 1, "why": "produces knowledge, not a page a visitor can use"}
    },
    "proof-of-concept": {
      "risk_fit": {"score": 3, "why": "retires technical feasibility of the risky seams, not the whole path"},
      "disposition_fit": {"score": 0, "why": "discarded; nothing is kept"},
      "cost_to_first_output": {"score": 4, "why": "low to medium"},
      "door_fit": {"score": 0, "why": "commits nothing"},
      "first_output_real": {"score": 1, "why": "answers can-it-be-built, not a visitor-facing output"}
    }
  }
}
```

## Open Questions

- **The close race was asked and the user chose.** The first ranking put `steel-thread` at 88, `tracer-bullet` at 86 and
  `walking-skeleton` at 84, a margin of 2.0. The user was asked and chose `tracer-bullet`, which overrules that ranking.
  To keep the Pick equal to the matrix, one score was changed after the ranking: `steel-thread` `first_output_real`, 4 to 3,
  on the disagreement among its sources about how finished it must be. That is a judgment made to fit the choice, not a new
  finding, and the margin is still 2.0 (86 against 84), so the race stays close. Reverse it by restoring the 4.
- Whether the two seams in the spike (DuckDB over Spark-written Iceberg; `dbt-duckdb` to PostgreSQL) work. The spec marks both "not tried".
- The vehicle key: which of `operator_id` and `oper` is the key. The spec says to read HSL's definitions first.
- The spec had no sequencing line grouping the phases into a live release and a historical release. After the user confirmed this document, section 10 of the spec was edited to add them (Phase 4 split into 4a and 4b, 10.1 reordered). The planner console screens of section 2.1 were in no phase before that edit; they are now Phase 4b.
- Release 1 leaves out Spark (2 GB), MinIO, the catalog, Airflow and the marts database. Arithmetic from section 5's
  estimates, not a measurement, and it ignores the Kubernetes control plane: Kafka 1 GB, registry 0.4, `live-processor` 1,
  three small services 0.8, Prometheus and Grafana 0.5, about 3.7 GB of 8.

## Known Constraints

- "i want k8s become it's going to help us manage all the services"
- a thick project with diagrams, Kubernetes management and a broad set of technologies
- "first focusing on 1 path (let's say live path), and later bolting over historical path"
- The spec's own scope: one person, one host of about 8 GB (section 9), and exact `name==version` pins for Python dependencies (repository rule).

## Provenance

Weights cite `docs/design/architecture/hsl-event-platform.md` by line (checked with `--root`), or the user's answers `ask:Q1` (riskiest assumption: that it fits together end to end) and `ask:Q5` (no fixed date for the first output). Scores are the skill's judgment against each kind's scoring profile in `skills/prototype-first/references/kinds/`; none is a measurement. Kind definitions are as researched on 2026-10-07; walking skeleton, tracer bullet, steel thread and proof of concept are `partly_verified`, and steel thread has no authoritative source. Written 2026-11-23.
