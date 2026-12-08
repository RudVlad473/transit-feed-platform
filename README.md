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
- **One gate, the same locally and in CI**: 48 steps in its full mode, covering image digests, exact version pins, Kafka held at 4.3.2, generated-code drift and leaked secrets → [constitution](docs/engineering-practices/CONSTITUTION.md)
- **Every technology choice has an exit**: 17 accepted ADRs, each naming the trigger that would unwind it, plus 4 domain decisions → [`docs/adr/`](docs/adr/)

## How it works

The data-flow diagram, with no protocols, languages or tool names and grouped by medallion layer, is [`docs/diagrams/domain/position-flow.dfd.md`](docs/diagrams/domain/position-flow.dfd.md).

The history is the raw positions, so it sits in **Bronze**. The **Silver** stage cleans positions once (duplicates, impossible jumps): the live map reads its output, and the history cursor asks it to clean a range of the raw history, so the two cannot disagree. The console never reads the history directly. There is no Gold layer: computed analytics are out of scope. Today the live map reads the Clean event log, `hfp.vehicle-position.clean.v1`, which the live cleaning query of `refinement-processor` writes from the raw topic; the archive query, the history and the range request are not built.

- **[Apache Kafka](https://kafka.apache.org/)** (KRaft, one node, deployed by [Strimzi](https://strimzi.io/)): the event log; replication factor 1.
- **[Confluent Schema Registry](https://docs.confluent.io/platform/current/schema-registry/)**: Avro subjects with compatibility set per subject.
- **[PySpark](https://spark.apache.org/docs/latest/streaming/index.html)** (`refinement-processor`): one Structured Streaming query in local mode that leaves out repeated and impossible reports and writes the rest to the Clean event log; its README is [`services/refinement-processor/README.md`](services/refinement-processor/README.md).
- **[Spring Boot](https://spring.io/projects/spring-boot)** (`console-server`): reads the Clean event log and pushes to browsers over server-sent events.
- **[MapLibre GL JS](https://maplibre.org/) and [deck.gl](https://deck.gl/)** (`console-client`): a tilted map over 3D buildings that deck.gl draws from [OpenFreeMap](https://openfreemap.org/) tiles, with a fading trail of the last 180 s behind each vehicle, coloured by mode, in the manner of deck.gl's trips example; the map runs 3 s behind the newest report.
- **[k3d](https://k3d.io/)**: Kubernetes in Docker, started from manifests in `deploy/`.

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
| Contract | Avro + Confluent Schema Registry | Compatibility is set per subject; the gate's `schema-compat` step checks it on a throwaway registry |
| Ingest | Python, `paho-mqtt`, `confluent-kafka` | Plain client libraries; every dependency pinned as `name==version` |
| Gateway | Spring Boot 4.2.0, `SseEmitter` on virtual threads | One-way push to browsers with a bounded pool and heartbeats |
| Console | React, MapLibre GL JS, deck.gl | A tilted map over 3D buildings that deck.gl draws from OpenFreeMap's vector tiles, with a fading trail of the last 180 s behind each vehicle, coloured by mode, drawn with deck.gl and running 3 s behind the newest report; the browser talks only to the gateway |
| Runtime | k3d | The whole platform starts from manifests in the repository |
| Tooling | mise, uv, Gradle, pnpm, ruff, mypy, gitleaks | Pinned, and enforced by one gate |
| Processing | PySpark Structured Streaming, `refinement-processor` | One cleaning rule for the live map and the history cursor (Kappa architecture); the live cleaning query is built (spike SPIKE-06: PASS), the archive query and range requests are not |
| History | Iceberg on SeaweedFS | Every position kept raw (Bronze); the cursor reads it through the cleaning stage; not built yet. How the stage hands a cleaned range to the console is still open |

## Quick start

Needs Docker, [mise](https://mise.jdx.dev/) and `fish`; developed on Ubuntu under WSL2.

```text
git clone https://github.com/RudVlad473/transit-feed-platform.git
cd transit-feed-platform
mise install
git config core.hooksPath .githooks    # runs the fast gate before each commit
fish scripts/checks/gate.fish --full
```

`gate.fish --full` prints one `PASS` line for each of its 48 steps and exits 0.

### Start the cluster

```text
fish scripts/cluster/cluster.fish up     # create or redeploy; the console is at http://127.0.0.1:18473
fish scripts/cluster/cluster.fish close  # pause it
```

An existing local cluster is normally paused, so it uses no CPU:

```text
fish scripts/cluster/cluster.fish run -- <command>   # open, run the command, close
fish scripts/cluster/cluster.fish open                # open and hold it open
fish scripts/cluster/cluster.fish close               # drop the hold and close
```

## Tests

One suite at a time, from the repository root:

```text
uv run pytest -q scripts/checks/tests                               # repository checks
uv run pytest -q scripts/feed/tests                                 # scenario model
uv --directory services/hfp-feed-ingest run pytest -q               # ingest, unit and property tests
fish scripts/cluster/deploy/build_images.fish mosquitto                    # the test broker's image, then:
uv --directory services/hfp-feed-ingest run pytest -m integration   # ingest, against real containers
uv --directory services/refinement-processor run pytest             # refinement-processor, unit tests
fish scripts/cluster/deploy/build_images.fish refinement-processor  # its image, then:
uv --directory services/refinement-processor run pytest -m integration   # refinement-processor, against real containers
./gradlew :console-server:check                                     # gateway, unit, property and integration tests
pnpm --dir services/console-client run test                         # console
```

A run in random order or with generated input prints its seed; how to replay each is in the [constitution](docs/engineering-practices/CONSTITUTION.md#2-testing-architecture). The `gate` workflow runs the full gate and then builds and scans the images.

### Stack tests

One command sends chosen messages into the running stack and asserts on the event log and the map. It switches the ingest to a local test broker, runs the specs tagged `@emulator` in `tests/browser`, and puts the live feed back, also when a spec fails. It needs the cluster and is run by hand:

```text
pnpm --dir tests/browser install --frozen-lockfile
pnpm --dir tests/browser exec playwright install chromium
fish scripts/cluster/cluster.fish run -- fish scripts/cluster/test_mode.fish run
```

The specs tagged `@live` run against the live feed:

```text
fish scripts/cluster/cluster.fish run -- pnpm --dir tests/browser exec playwright test
```

### Test mode by hand and publishing a scenario

```text
fish scripts/cluster/test_mode.fish enter     # test mode on, cluster held open
fish scripts/cluster/test_mode.fish forward -- scripts/feed/publish_scenario.py scripts/feed/scenarios/burst-with-duplicates.json
fish scripts/cluster/test_mode.fish leave     # live feed back, cluster closed
```

A scenario is one JSON file of messages ([schema](contracts/scenario.schema.json)): position reports, repeats of an earlier report, and raw text for a malformed message. `scripts/feed/publish_scenario.py <file> --dry-run` prints what would be sent. If a test run was killed and left test mode on, `test_mode.fish leave` restores the live feed.

## Project layout

```text
transit-feed-platform/
├── services/         hfp-feed-ingest (Python), refinement-processor (PySpark), console-server (Java), console-client (React), mosquitto (test broker image)
├── schemas/          Avro schemas
├── contracts/        push-stream, scenario and event-log contracts
├── deploy/           Kustomize manifests: Strimzi Kafka, schema registry, local and test overlays
├── scripts/          checks/ (the gate), cluster/ (cluster and test mode), feed/ (scenario publisher, record and replay), generate/
├── tests/browser/    Playwright specs of the console against the local cluster
├── docs/             adr/, spikes/, stack/, engineering-practices/
└── .planning/        roadmap, requirements, plans and summaries
```

## Status and roadmap

- [x] Phase 1: schemas and generators, ingest service, gateway, console, one-command cluster, gate and CI, capacity spike
- [x] Phase 01.1: per-stage Staleness, ingest saturation, evidence that survives a restart, browser frame readout
- [ ] Phase 2, in verification: feed emulator and test mode, tests moved into the services and the browser specs
- [ ] Phase 3, in verification: the refinement processor on the live path (the Clean event log, console-server reading it), hexagonal layouts for the three services, a ban on SQL text in Python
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
