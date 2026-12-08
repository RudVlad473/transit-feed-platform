# Position flow, with technologies

Which component, technology and protocol carries each step of the position flow in [`docs/diagrams/domain/position-flow.dfd.md`](../domain/position-flow.dfd.md)?

This is that diagram with a component, a technology and a protocol put on every box and arrow. The layers and the order of the stores are the same, and "Check and write events" is `hfp-feed-ingest`. `?` marks what is still open, and Gold is left out for the same reason as in the domain diagram. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

The History lake holds only raw positions; it is drawn in Silver, beside the one service that writes and reads it. Nothing stores cleaned positions for the long term: Silver is the Clean event log, and a cleaned history is computed on request. One service, `refinement-processor`, a PySpark application, is the only place the cleaning rules run. It does three jobs: a streaming query archives the raw positions to the lake (about once a minute), a second, independent streaming query cleans the live stream into the Clean event log, and on request it reads a range of the lake, cleans it and hands it to `console-server` for the playback cursor. `console-server` never reads the lake directly. The live cleaning query reads `hfp.vehicle-position.v1`, drops a repeated or impossible report, or one ingested more than 180 s after its Event time, and writes the rest to `hfp.vehicle-position.clean.v1`, and `console-server` serves the live map and the reconnect backlog from that topic.

Stop reports (`arr`, `ars`, `dep`), which the domain diagram does not draw, go from the ingest to `hfp.stop-event.v1` and from there straight to `console-server`, with no cleaning. What can happen to each message on the way, Ignored, Rejected or Dropped included, is in [`ingest-and-cleaning-rules.md`](ingest-and-cleaning-rules.md).

The dashed boxes and arrows are test only: in test mode the ingest reads a local test broker instead of the HSL broker, and `scripts/feed/publish_scenario.py` publishes a scenario into it. They are not part of the platform that runs on the live feed.

```mermaid
flowchart TB
  feed["HSL&nbsp;MQTT&nbsp;broker<br/>public&nbsp;feed<br/>publishes&nbsp;vehicle&nbsp;positions<br/>EXTERNAL"]
  user["Browser<br/>runs&nbsp;console‑client:<br/>React,&nbsp;MapLibre&nbsp;GL&nbsp;JS,&nbsp;deck.gl<br/>EXTERNAL"]

  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>serves&nbsp;live&nbsp;positions&nbsp;and&nbsp;playback&nbsp;to&nbsp;the&nbsp;browser<br/>SERVING")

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

  feed -- "positions and stop reports<br/>[MQTT]" --> ingest
  ingest -- "invalid: dead-letter<br/>[Kafka protocol]" --> bad
  ingest -- "valid positions: Avro<br/>[Kafka protocol]" --> log
  ingest -- "valid stop reports: Avro<br/>[Kafka protocol]" --> stoplog
  stoplog -- "stop events<br/>[Kafka protocol]" --> serve

  log -- "positions<br/>[Kafka protocol]" --> clean
  clean -- "write<br/>[S3]" --> lake
  lake -- "read<br/>[S3]" --> clean
  clean -- "clean positions + rule_version<br/>[Kafka protocol, at-least-once]" --> cleanlog
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve

  serve -- "range request<br/>[?]" --> clean
  clean -- "clean positions for the range<br/>[?]" --> serve

  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve

  scenario -. "scripted positions, test only<br/>[MQTT]" .-> testfeed
  testfeed -. "positions, test only<br/>[MQTT]" .-> ingest

  classDef testMark stroke-dasharray: 5 5,opacity: 0.6
  class scenario,testfeed testMark
  linkStyle 14,15 stroke-dasharray: 5 5,opacity: 0.6
```

The Schema Registry (Confluent, Avro schemas, looked up by `hfp-feed-ingest` over HTTP / REST) is the control side. The data flow leaves it out, so it is not drawn here.

## Changing a cleaning rule

There is no cleaned history to rebuild, because none is stored. A rule change applies to the live path when the streaming job restarts with the new code. Playback takes it on the next range request, since that request cleans raw rows with the current rule.

## Measured for the live cleaning query

`docs/spikes/SPIKE-06-pyspark-live-cleaning.md` (verdict PASS, 2026-12-06) ran a representative job, not the processor, at 1,200 reports/s for 10 minutes on this host, twice: `memory.peak` 1.32 and 1.34 GB against the 1.5 GB bar, and a p95 latency from ingest to the Clean topic of 4.0 and 4.4 s. That leaves 0.6 to 1.0 s of the 5 s target (95% of reports from ingest to `console-server`) for the console leg, which the spike did not measure. The reading on the built processor is in `docs/engineering-practices/PERFORMANCE.md`.

## Open in this design

- **How the processor hands a cleaned range to `console-server`** (the two arrows marked `?`): a Kafka topic per request, a small HTTP or gRPC service in front of the processor, or Spark Connect. Each has a cost on a host with about 3 GB free, and none is measured.
- **Cursor latency.** A range request makes a Spark job read Iceberg and clean the rows while the streaming query keeps running. How long it takes, and whether the memory holds, is unmeasured.
- **The bronze window.** How far back the cursor can reach is the size of the lake's window.
- **Buffered tracks in playback.** The live rules drop a report ingested more than 180 s after its Event time. Playback cleans with the same rules, so it would leave out a track that was sent from a buffer but is real; whether it applies that rule is not decided.
