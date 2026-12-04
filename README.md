<div align="center">

# HSL transit event platform

**For anyone who needs HSL's live vehicle feed as a governed Kafka stream: every report is checked against a schema and shown on a live map.**

[![Gate](https://github.com/RudVlad473/transit-feed-platform/actions/workflows/gate.yml/badge.svg)](https://github.com/RudVlad473/transit-feed-platform/actions/workflows/gate.yml)
[![Last commit](https://img.shields.io/github/last-commit/RudVlad473/transit-feed-platform)](https://github.com/RudVlad473/transit-feed-platform/commits)

[Documentation](docs/) · [Report an issue](https://github.com/RudVlad473/transit-feed-platform/issues/new)

</div>

## What it is

Helsinki Regional Transport (HSL) publishes the position of every bus, tram, train, metro and ferry about once a second over a public MQTT feed. The payloads drift in type and nothing says when they go stale. This platform reads that feed, validates each report against an Avro schema, writes it to Kafka and pushes it to a map in the browser. Every position is also kept raw in a history on Iceberg tables, and a time cursor in the browser can be moved back and forth, up to the current state, to see where vehicles were; one cleaning step serves both the live map and the cursor. The design is a **Kappa architecture**: a single stream-processing path over a replayable log, with the raw history as the source for reprocessing and no separate batch copy of the rules (designed, not built yet). Computed analytics (Delay summaries, heatmaps) are out of scope for now.

**Example.** On one Thursday afternoon the feed delivered about 1,570 position reports per second; 5,650,608 of them in a recorded hour, 23% of those duplicate copies. Each report is checked against the schema, written to `hfp.vehicle-position.v1` and drawn as a moving vehicle.

| Without it | With it |
| --- | --- |
| The feed sends `stop` as an integer though HSL's page says String; strict parsing rejected 42% of real messages | One normalised record: `stop_id` is always text, and a test pins both shapes |
| A vehicle's reports can land in any order | The record key is `operator_id` plus `vehicle_number`, so one vehicle's reports stay ordered in a partition |

The vocabulary (Feed, Position report, Operating day, Vehicle) is defined in [`CONTEXT.md`](CONTEXT.md).

## Highlights

- **Capacity measured before the one-way door**: one recorded hour replayed into a test Kafka at 1.5×, 5× and 10× the recorded rate; one partition held 15,718 messages/s with p99 lag of 52 ms, while the 1.5× cells broke the 10 s maximum-lag limit on a shared machine → [spike C-019](docs/spikes/C-019-partitions-and-retention.md)
- **The real rate, not the assumed one**: 1,570 reports/s measured against the 810 the design assumed → [spike C-019](docs/spikes/C-019-partitions-and-retention.md)
- **Disk cost measured**: a stored position report is about 85 B in Kafka as Avro (measured on a 300,000-line slice), against 471 B per Feed line → [spike C-019](docs/spikes/C-019-partitions-and-retention.md)
- **One gate, the same locally and in CI**: 20 steps in 207 s, covering image digests, exact version pins, Kafka held at 4.3.2, generated-code drift and leaked secrets → [constitution](docs/engineering-practices/CONSTITUTION.md)
- **Tests are shown failing first**: every new test is proven red by flipping one line of production code → [`CLAUDE.md`](CLAUDE.md#test-tasks)
- **Every technology choice has an exit**: 17 accepted ADRs, each naming the trigger that would unwind it, plus 4 domain decisions → [`docs/adr/`](docs/adr/)

## How it works

The data-flow diagram, with no protocols, languages or tool names and grouped by medallion layer, is [`docs/diagrams/domain/position-flow.dfd.md`](docs/diagrams/domain/position-flow.dfd.md).

The history is the raw positions, so it sits in **Bronze**. The **Silver** stage cleans positions once (duplicates, impossible jumps): the live map reads its output, and the history cursor asks it to clean a range of the raw history, so the two cannot disagree. The console never reads the history directly. There is no Gold layer: computed analytics are out of scope. Today the live map reads the event log directly, and the Silver stage and the history are not built.

- **[Apache Kafka](https://kafka.apache.org/)** (KRaft, one node, deployed by [Strimzi](https://strimzi.io/)): the event log; replication factor 1.
- **[Confluent Schema Registry](https://docs.confluent.io/platform/current/schema-registry/)**: Avro subjects with compatibility set per subject.
- **[Spring Boot](https://spring.io/projects/spring-boot)** (`console-server`): reads Kafka and pushes to browsers over server-sent events.
- **[MapLibre GL JS](https://maplibre.org/) and [deck.gl](https://deck.gl/)** (`console-client`): a tilted map over 3D buildings that deck.gl draws from [OpenFreeMap](https://openfreemap.org/) tiles, with a fading trail of the last 180 s behind each vehicle, coloured by mode, in the manner of deck.gl's trips example; the map runs 3 s behind the newest report.
- **[k3d](https://k3d.io/)**: Kubernetes in Docker, started from manifests in `deploy/`.

## Tech stack

| Layer | Choice | Why this one |
| --- | --- | --- |
| Event log | Kafka 4.3.2, KRaft, Strimzi 1.3.1 | One node on an 8 GB host; key and partition count are fixed once and recorded |
| Contract | Avro + Confluent Schema Registry | Compatibility is set per subject; its CI check lands in plan 01-15 |
| Ingest | Python, `paho-mqtt`, `confluent-kafka` | Plain client libraries; every dependency pinned as `name==version` |
| Gateway | Spring Boot 4.2.0, `SseEmitter` on virtual threads | One-way push to browsers with a bounded pool and heartbeats |
| Console | React, MapLibre GL JS, deck.gl | A tilted map over 3D buildings that deck.gl draws from OpenFreeMap's vector tiles, with a fading trail of the last 180 s behind each vehicle, coloured by mode, drawn with deck.gl and running 3 s behind the newest report; the browser talks only to the gateway |
| Runtime | k3d | The whole platform starts from manifests in the repository |
| Tooling | mise, uv, Gradle, pnpm, ruff, mypy, gitleaks | Pinned, and enforced by one gate |
| Processing | PySpark Structured Streaming, `refinement-processor` | One cleaning rule for the live map and the history cursor (Kappa architecture); two streaming queries, clean and archive; not built yet, latency and memory unmeasured |
| History | Iceberg on SeaweedFS | Every position kept raw (Bronze); the cursor reads it through the cleaning stage; not built yet. How the stage hands a cleaned range to the console is still open |

## Quick start

> [!NOTE]
> The one-command cluster start is not finished (plan 01-16 of 17). Today you can run the gate and the test suites. Needs Docker, [mise](https://mise.jdx.dev/) and `fish`; developed on Ubuntu under WSL2.

```text
git clone https://github.com/RudVlad473/transit-feed-platform.git
cd transit-feed-platform
mise install
git config core.hooksPath .githooks    # runs the fast gate before each commit
fish scripts/checks/gate.fish --full
```

The gate prints `PASS` for each of its 20 steps and exits 0. For one suite at a time:

```text
uv run pytest -q                                    # repository tests
(cd services/hfp-feed-ingest && uv run pytest -q)   # ingest service
./gradlew :console-server:check                     # gateway
(cd services/console-client && pnpm test)           # console
```

Each service's integration tests live inside the service: the gateway's run with `:console-server:check`, and the ingest's with `pytest -m integration` once the `mosquitto:dev` image is built ([ingest README](services/hfp-feed-ingest/README.md#test)). The end-result tests in `tests/browser` drive the page against the local cluster and are run by hand. The `gate` workflow runs the full gate, which includes the schema compatibility check, and then builds and scans the images.

An existing local cluster is normally paused, so it uses no CPU (`up_cluster.fish` creates or redeploys it):

```text
fish scripts/cluster/with_cluster.fish -- <command>   # open, run the command, close
fish scripts/cluster/open_cluster.fish                # open and hold it open
fish scripts/cluster/close_cluster.fish               # drop the hold and close
```

## Project layout

```text
transit-feed-platform/
├── services/         hfp-feed-ingest (Python), console-server (Java), console-client (React)
├── schemas/          Avro schemas; contracts/ holds the push-stream and event-log contracts
├── deploy/           Kustomize manifests: Strimzi Kafka, schema registry, local overlays
├── scripts/          checks/ (the gate), cluster/, feed/ (record and replay tools), generate/
├── tests/browser/    Playwright end-result tests of the console against the local cluster
├── docs/             adr/, spikes/, stack/, engineering-practices/
└── .planning/        roadmap, requirements, plans and summaries
```

## Status and roadmap

- [x] Phase 1, plans 01-01 to 01-14: schemas and generators, ingest service, gateway, console, thin-path acceptance test (retired in Phase 2), gate and CI, capacity spike
- [ ] Phase 1, plan 01-15: partition count and retention decision, topic manifest, subject compatibility check
- [ ] Phase 1, plan 01-16: one-command cluster start with a live report reaching the host
- [ ] Phase 1, plan 01-17: browser check against the cluster
- [ ] Next: live map behaviour (last-data label, staleness banner, vehicles leaving the map, dead-letter topic), then history capture on Iceberg, then a time cursor in the browser to scrub through the history, then measured acceptance
- Left out on purpose: the live processor, Delay computation, Trip matching, summary marts, the heatmap and other planner screens, Drills, Replay and the health panel. They can return if the project grows

Not done, deliberately: no authentication on the event stream and no write timeout for a stalled client, still undecided (ADR 0009 marks ASVS V8 as partial); the Iceberg storage per day is unmeasured, so the history window is not yet known; HSL's terms of use for redistributing its data have not been reviewed, and the map shows its basemap attribution.

## Documentation

| | |
| --- | --- |
| [`CONTEXT.md`](CONTEXT.md) | The domain vocabulary every name follows |
| [`docs/adr/`](docs/adr/) | 17 technology and 4 domain decisions, with alternatives and unwind triggers |
| [`docs/spikes/`](docs/spikes/) | Measured results: ingest libraries, partitions and retention |
| [`docs/engineering-practices/CONSTITUTION.md`](docs/engineering-practices/CONSTITUTION.md) | Folder layout, testing, lint, security tooling, CI |
| [`docs/stack/`](docs/stack/) | Technology triage, defaults, deferred decisions, conventions |
| [`.planning/ROADMAP.md`](.planning/ROADMAP.md) | Phases, success criteria and plan status |
