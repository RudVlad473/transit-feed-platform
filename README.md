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

The vocabulary (Feed, Position report, Operating day, Vehicle) is defined in [`CONTEXT.md`](CONTEXT.md). How a position travels from the feed to the browser is drawn in the [position flow diagram](docs/diagrams/system/position-flow.dfd.md).

## Design decisions

### Separate services, not one server

**Decision.** Ingest (`hfp-feed-ingest`), cleaning (`refinement-processor`) and serving (`console-server`) are separate services, with Kafka between them.

**Why.** One server would work at this size; the volume does not force a split. The split buys independence when something breaks or changes:

- **The Feed does not wait.** MQTT delivers reports as they happen, and we know of no way to ask HSL to send missed ones again. If ingest shared a process with PySpark, a Spark out-of-memory crash or an unrelated redeploy would lose live positions. A small ingest writing to Kafka lets everything downstream be down for a while and catch up afterwards.
- **Different resource needs.** Spark takes gigabytes and starts slowly; ingest is small and restarts in seconds.
- **Heavy queries stay away from live traffic.** A large history lookup cannot stall the map when it runs elsewhere.
- **Different languages.** `console-server` is Java and the other two are Python. This is a choice, not a constraint.
- **Separate scaling.** Several console servers can run without several ingests, which would duplicate every message. Not needed today.

**Cost.** More services to build and deploy, schemas and topics to keep as contracts between them, Kafka and a schema registry to operate, and more memory.

**Where the line matters most.** Ingest stays on its own, with something durable after it. Merging the processor into the console server would be much easier to defend, at the price of rewriting one in the other's language and tying the live map's uptime to Spark. The test for any boundary: if this piece dies or is redeployed, what else must keep working? If nothing, it does not need to be a service.

### Kappa, not Lambda

**Decision.** One stream-processing path over a replayable log serves both the live map and historical lookups; there is no separate batch layer.

**Why.** The platform does both real-time eventing and historical lookups. Lambda would answer them with two paths, a speed layer and a batch layer, each with its own copy of the cleaning rules, which can drift apart. With Kappa the rules live in one place, so the live map and the history cursor cannot disagree about what a clean position is.

**Cost.** A historical lookup depends on the same cleaning stage as the live map instead of reading tables a batch job prepared. Kafka keeps only days of events, so older periods are reprocessed from the raw history on Iceberg.

**Status.** The live path is built. The raw history and the range lookup are designed, not built yet.

## Tech stack

| Layer | Choice | Why this one |
| --- | --- | --- |
| Event log | Kafka 4.3.2, KRaft, Strimzi 1.3.1 | One node on an 8 GB host; key and partition count are fixed once and recorded |
| Contract | Avro + Confluent Schema Registry | Compatibility is set per subject; an integration test of the ingest checks it on a throwaway registry |
| Ingest | Python, `paho-mqtt`, `confluent-kafka` | Plain client libraries; every dependency pinned as `name==version` |
| Gateway | Spring Boot 4.2.0, `SseEmitter` on virtual threads | One-way push to browsers with a bounded pool and heartbeats |
| Console | React, MapLibre GL JS, deck.gl | A tilted map over 3D buildings that deck.gl draws from OpenFreeMap's vector tiles, with a fading trail of the last 180 s behind each vehicle, coloured by mode, drawn with deck.gl and running 3 s behind the newest report; the page is static files on Vercel, and its data comes only from the gateway |
| Runtime | k3d on a rented server, deployed with Skaffold from this machine; the console's page on Vercel | The whole platform deploys from manifests in the repository; this machine cannot run the cluster beside the tests, and the server does not host the page |
| Tooling | mise, uv, Gradle, pnpm, ruff, mypy, gitleaks | Pinned, and enforced by one gate |
| Processing | PySpark Structured Streaming, `refinement-processor` | One cleaning rule for the live map and the history cursor (Kappa architecture); the live cleaning query is built (spike SPIKE-06: PASS), the archive query and range requests are not |
| History | Iceberg on SeaweedFS | Every position kept raw (Bronze); the cursor reads it through the cleaning stage; not built yet. How the stage hands a cleaned range to the console is still open |

## Documentation

| | |
| --- | --- |
| [`CONTEXT.md`](CONTEXT.md) | The domain vocabulary every name follows |
| [`docs/adr/`](docs/adr/) | 17 technology and 4 domain decisions, with alternatives and unwind triggers |
| [`docs/spikes/`](docs/spikes/) | Measured results: ingest libraries, partitions and retention |
| [`docs/engineering-practices/CONSTITUTION.md`](docs/engineering-practices/CONSTITUTION.md) | Folder layout, testing, lint, security tooling, CI |
| [`docs/stack/`](docs/stack/) | Technology triage, defaults, deferred decisions, conventions |
| [`.planning/ROADMAP.md`](.planning/ROADMAP.md) | Phases, success criteria and plan status |
