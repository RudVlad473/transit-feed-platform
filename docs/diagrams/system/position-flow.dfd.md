# Position flow, with technologies

How does a position report get from HSL's feed to the map in the browser, which component, technology and protocol carries each step, and what holds data on the way?

The boxes are grouped by medallion layer: Bronze holds reports as they arrived, once checked; Silver holds them cleaned once, for the live map and the history cursor alike; Gold would hold computed answers, and is left out because no computed analytics exist yet (Delay summaries and heatmaps are out of scope). `?` marks what is still open. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The group "Telemetry and logs" adds what Prometheus scrapes from the services and where Fluent Bit writes the container logs, so this one diagram shows everything `deploy/` runs; it carries no position data and is described in [Telemetry and logs](#telemetry-and-logs) below. The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

The History lake holds only raw positions; it is drawn in Silver, beside the one service that writes and reads it. Nothing stores cleaned positions for the long term: Silver is the Clean event log, and a cleaned history is computed on request. One service, `refinement-processor`, a PySpark application, is the only place the cleaning rules run, so the live map and the history cursor see the same data. It does three jobs: a streaming query archives the raw positions to the lake (about once a minute), a second, independent streaming query cleans the live stream into the Clean event log, and when the playback cursor is moved it reads the lake, cleans the positions at the chosen moment in time and hands them to `console-server`. `console-server` never reads the lake directly. The live cleaning query reads `hfp.vehicle-position.v1`, drops a repeated or impossible report, or one ingested more than 180 s after its Event time, and writes the rest to `hfp.vehicle-position.clean.v1`, and `console-server` serves the live map and the reconnect backlog from that topic. A rule that belongs only to the live view, such as removing a silent vehicle from the map, is not cleaning; it runs in `console-client` and is not part of this flow.

Stop reports (`arr`, `ars`, `dep`) go from the ingest to `hfp.stop-event.v1` and from there straight to `console-server`, with no cleaning. What can happen to each message on the way, Ignored, Rejected or Dropped included, is in [`ingest-and-cleaning-rules.md`](ingest-and-cleaning-rules.md).

The grey dashed boxes and arrows are test only: in test mode the ingest reads a local test broker instead of the HSL broker, and `scripts/feed/publish_scenario.py` publishes a scenario into it. A scenario is a scripted set of reports that stands in for the live feed, so a test can say exactly what arrives and what must come out. The grey boxes and arrows are not part of the platform that runs on the live feed. Each blue dashed arrow labelled schemas is a service reading the Avro schemas of its topics from the Schema Registry over HTTP; this is the control side and carries no position data. A box with double sides is a Kafka topic, and a cylinder is a store that is not Kafka.

```mermaid
flowchart TB
  feed["HSL&nbsp;MQTT&nbsp;broker<br/>public&nbsp;feed<br/>publishes&nbsp;vehicle&nbsp;positions<br/>EXTERNAL"]
  user["Browser<br/>runs&nbsp;console‑client:<br/>React,&nbsp;MapLibre&nbsp;GL&nbsp;JS,&nbsp;deck.gl<br/>EXTERNAL"]

  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>serves&nbsp;live&nbsp;positions&nbsp;and&nbsp;playback&nbsp;to&nbsp;the&nbsp;browser<br/>SERVING")

  reader["Reader<br/>a&nbsp;person&nbsp;or&nbsp;a&nbsp;script<br/>EXTERNAL"]

  registry["Schema&nbsp;Registry<br/>Confluent<br/>holds&nbsp;the&nbsp;Avro&nbsp;schemas&nbsp;of&nbsp;the&nbsp;topics<br/>REGISTRY"]

  subgraph testonly["Test only"]
    scenario("scripts/feed/publish_scenario.py<br/>Python,&nbsp;paho‑mqtt<br/>publishes&nbsp;a&nbsp;scenario<br/>TEST&nbsp;ONLY")
    testfeed["Test&nbsp;broker<br/>Eclipse&nbsp;Mosquitto<br/>stands&nbsp;in&nbsp;for&nbsp;the&nbsp;HSL&nbsp;broker<br/>TEST&nbsp;ONLY"]
  end

  subgraph bronze["Bronze: validated, not cleaned"]
    ingest("hfp‑feed‑ingest<br/>Python,&nbsp;paho‑mqtt,&nbsp;confluent‑kafka<br/>validates&nbsp;messages<br/>INGEST")
    log[["Event&nbsp;log<br/>Apache&nbsp;Kafka,&nbsp;KRaft&nbsp;mode,&nbsp;Strimzi<br/>hfp.vehicle‑position.v1<br/>BROKER"]]
    stoplog[["Stop&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka<br/>hfp.stop-event.v1<br/>BROKER"]]
    bad[["Rejected<br/>Kafka&nbsp;dead‑letter&nbsp;topic<br/>hfp.dlq.v1<br/>BROKER"]]
  end

  subgraph silver["Silver: cleaned once"]
    clean("refinement‑processor<br/>PySpark&nbsp;Structured&nbsp;Streaming,&nbsp;local&nbsp;mode<br/>cleaning&nbsp;rules:&nbsp;removes&nbsp;duplicates&nbsp;and&nbsp;impossible&nbsp;jumps<br/>PROCESSOR")
    cleanlog[["Clean&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka<br/>hfp.vehicle‑position.clean.v1<br/>BROKER"]]
    lake[("History&nbsp;lake<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>stores&nbsp;raw&nbsp;positions<br/>STORE")]
  end

  subgraph telemetry["Telemetry and logs: readings of the node and its containers, not of the vehicles"]
    kubelet["kubelet<br/>cAdvisor&nbsp;endpoint&nbsp;of&nbsp;the&nbsp;node<br/>EXTERNAL"]
    nodelogs["Container&nbsp;log&nbsp;files<br/>written&nbsp;by&nbsp;the&nbsp;container&nbsp;runtime&nbsp;on&nbsp;the&nbsp;node<br/>EXTERNAL"]
    prom[("Prometheus<br/>scrapes&nbsp;every&nbsp;5&nbsp;or&nbsp;15&nbsp;s,&nbsp;records&nbsp;one&nbsp;rule<br/>keeps&nbsp;7&nbsp;days&nbsp;or&nbsp;1700&nbsp;MB,&nbsp;PVC&nbsp;data‑prometheus‑0<br/>COLLECTOR&nbsp;AND&nbsp;STORE")]
    fb[("Fluent&nbsp;Bit<br/>tails&nbsp;the&nbsp;log&nbsp;files&nbsp;into&nbsp;JSON&nbsp;lines,&nbsp;PVC&nbsp;fluent‑bit‑logs<br/>100&nbsp;MB&nbsp;a&nbsp;file,&nbsp;about&nbsp;2.1&nbsp;GB&nbsp;in&nbsp;all<br/>COLLECTOR&nbsp;AND&nbsp;STORE")]
  end

  feed -- "positions and stop reports<br/>[MQTT]" --> ingest
  ingest -- "invalid<br/>[Kafka protocol]" --> bad
  ingest -- "valid positions: Avro<br/>[Kafka protocol]" --> log
  ingest -- "valid stops: Avro<br/>[Kafka protocol]" --> stoplog
  stoplog -- "stop events<br/>[Kafka protocol]" --> serve

  log -- "positions<br/>[Kafka protocol]" --> clean
  clean -- "write<br/>[S3]" --> lake
  lake -- "read<br/>[S3]" --> clean
  clean -- "clean positions + rule_version<br/>[Kafka protocol, at-least-once]" --> cleanlog
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve

  clean -- "clean positions at a given moment in time (cursor)<br/>[?]" --> serve

  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve

  scenario -. "scripted positions, test only<br/>[MQTT]" .-> testfeed
  testfeed -. "positions, test only<br/>[MQTT]" .-> ingest

  prom -- "scrape: stage_age_*, ingest_to_console_*, staleness_seconds<br/>[HTTP, every 5 s]" --> serve
  clean -- "position_reports_dropped_total<br/>[HTTP, every 15 s]" --> prom
  ingest -- "rejected_total, ignored_total, ignored_mode_total<br/>[HTTP, every 15 s]" --> prom
  kubelet -- "CPU use, CPU limits, CFS throttling, memory of hsl-platform containers<br/>[HTTPS, every 15 s]" --> prom
  prom -- "answer to a query<br/>[HTTP API, through the Kubernetes API server]" --> reader

  nodelogs -- "lines, Fluent Bit's own excluded<br/>[file tail]" --> fb
  fb -- "copied files<br/>[tar over SSH]" --> reader

  pods["Every&nbsp;hsl-platform&nbsp;container<br/>services,&nbsp;Kafka,&nbsp;Schema&nbsp;Registry,&nbsp;test&nbsp;broker,&nbsp;Prometheus<br/>PLATFORM"]
  pods -- "stdout and stderr<br/>[container runtime]" --> nodelogs
  pods -- "CPU and memory use<br/>[cgroups]" --> kubelet

  registry -. "schemas<br/>[HTTP / REST]" .-> ingest
  registry -. "schemas<br/>[HTTP / REST]" .-> clean
  registry -. "schemas<br/>[HTTP / REST]" .-> serve

  classDef testMark stroke-dasharray: 5 5,opacity: 0.6
  class scenario,testfeed testMark
  linkStyle 13,14 stroke-dasharray: 5 5,opacity: 0.6
  linkStyle 24,25,26 stroke: #1f6fb2,stroke-width: 2px,stroke-dasharray: 10 4
```

## Telemetry and logs

The group "Telemetry and logs" is what the platform says about itself, deployed in the namespace `hsl-platform` by `deploy/base/prometheus` and `deploy/base/fluent-bit` (the `nonprod/2-platform` overlay brings them up). It carries no position data. Prometheus and Fluent Bit are each one box that collects and stores, with its volume named in it, so there is no separate box for the readings or the log lines. The kubelet and the container log files sit inside the group because they belong to the node and only these two read them.

The box "Every hsl-platform container" stands for all of them: the container runtime writes each one's output to the node's log files, and the kubelet's cAdvisor reports each one's CPU and memory, so one box with two arrows replaces an arrow per container.

One arrow is drawn against the data: the scrape of `console-server` points from Prometheus to the service, and the series come back on the same HTTP connection. The other three scrapes are drawn in the direction of the data. The mixed direction is deliberate: the layout puts a node one level below every node with an arrow into it, and with the `console-server` arrow pointing into Prometheus the group "Telemetry and logs" could not sit level with "Silver" (user request, 2026-12-09). To restore one direction, point it back and the group drops below `console-server`.

Prometheus pulls readings; it scrapes four jobs and itself. Each job keeps only the series named on its arrow, so nothing else is stored. The three services are scraped through a ClusterIP Service of a private metrics port (`console-server-metrics:8081`, `refinement-processor-metrics:8080`, `hfp-feed-ingest-metrics:8080`). The cAdvisor job is the only one without a Service: Prometheus finds the node by Kubernetes discovery and sends its own ServiceAccount token, which the kubelet requires. Prometheus also scrapes its own process (`process_resident_memory_bytes`, every 15 s, kept whole), which is not drawn as a loop. Every 15 s it evaluates one recorded rule, `hsl:report_reached_console_within_5s:ratio_1h`: the share of reports that reached `console-server` within 5 s of Ingest time over a rolling hour, computed from `ingest_to_console_seconds`. Readings are kept for 7 days or 1700 MB, whichever comes first. There is no Grafana, and Prometheus has no Service outside the cluster, so a reader queries its HTTP API through the Kubernetes API server.

Fluent Bit tails the container log files of every `hsl-platform` container (Kafka, the Schema Registry, the test broker and Prometheus as well as the three services; its own are excluded) and writes them as one JSON object per line into rotated files on its own volume. Rotation is by size only (100 MB a file, about 2.1 GB in all), so how many days that holds is not enforced. A reader copies the files off the node and reads them with `duckdb` or `grep`.

## Changing a cleaning rule

There is no cleaned history to rebuild, because none is stored. A rule change applies to the live path when the streaming job restarts with the new code. Playback takes it on the next cursor request, since that request cleans raw rows with the current rule.

## Measured for the live cleaning query

`docs/spikes/SPIKE-06-pyspark-live-cleaning.md` (verdict PASS, 2026-12-06) ran a representative job, not the processor, at 1,200 reports/s for 10 minutes on this host, twice: `memory.peak` 1.32 and 1.34 GB against the 1.5 GB bar, and a p95 latency from ingest to the Clean topic of 4.0 and 4.4 s. That leaves 0.6 to 1.0 s of the 5 s target (95% of reports from ingest to `console-server`) for the console leg, which the spike did not measure. The reading on the built processor is in `docs/engineering-practices/PERFORMANCE.md`.

## Open in this design

- **How the processor hands a cleaned range to `console-server`** (the two arrows marked `?`): a Kafka topic per request, a small HTTP or gRPC service in front of the processor, or Spark Connect. Each has a cost on a host with about 3 GB free, and none is measured.
- **Cursor latency.** A cursor request makes a Spark job read Iceberg and clean the rows while the streaming query keeps running. How long it takes, and whether the memory holds, is unmeasured.
- **The bronze window.** How far back the cursor can reach is the size of the lake's window.
- **Buffered tracks in playback.** The live rules drop a report ingested more than 180 s after its Event time. Playback cleans with the same rules, so it would leave out a track that was sent from a buffer but is real; whether it applies that rule is not decided.
