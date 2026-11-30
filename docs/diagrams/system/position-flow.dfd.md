# Position flow, with technologies

Which component, technology and protocol carries each step of the position flow in [`docs/diagrams/domain/position-flow.dfd.md`](../domain/position-flow.dfd.md)?

This is that diagram with a component, a technology and a protocol put on every box and arrow. The layers and the order of the stores are the same, and "Check and write events" is `hfp-feed-ingest`. Each box says whether it is built. `?` marks what is still open, and Gold is left out for the same reason as in the domain diagram. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

The History lake holds only raw positions, so it is Bronze. Nothing stores cleaned positions for the long term: Silver is the Clean event log, and a cleaned history is computed on request. One service, `refinement-processor`, a PySpark application working on DataFrames, is the only reader of the lake and the only place the cleaning rules run. It does three jobs: a streaming query archives the raw positions to the lake (about once a minute), a second, independent streaming query cleans the live stream into the Clean event log (every second or two), and on request it reads a range of the lake, cleans it and hands it to `console-server` for the playback cursor. `console-server` never reads the lake directly.

```mermaid
flowchart TB
  feed["HSL&nbsp;MQTT&nbsp;broker<br/>public&nbsp;feed<br/>publishes&nbsp;vehicle&nbsp;positions<br/>EXTERNAL"]
  user["Browser<br/>runs&nbsp;console‑client:<br/>React,&nbsp;MapLibre&nbsp;GL&nbsp;JS,&nbsp;deck.gl<br/>EXTERNAL"]

  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>serves&nbsp;live&nbsp;positions&nbsp;and&nbsp;playback&nbsp;to&nbsp;the&nbsp;browser<br/>SERVING&nbsp;·&nbsp;BUILT&nbsp;(live&nbsp;from&nbsp;the&nbsp;event&nbsp;log&nbsp;only)")

  subgraph bronze["Bronze: validated, not cleaned"]
    ingest("hfp‑feed‑ingest<br/>Python,&nbsp;paho‑mqtt,&nbsp;confluent‑kafka<br/>validates&nbsp;messages&nbsp;(quarantine:&nbsp;not&nbsp;built)<br/>INGEST&nbsp;·&nbsp;BUILT")
    bad[["Rejected<br/>Kafka&nbsp;dead‑letter&nbsp;topic<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
    log[["Event&nbsp;log<br/>Apache&nbsp;Kafka,&nbsp;KRaft&nbsp;mode,&nbsp;Strimzi<br/>hfp.vehicle‑position.v1<br/>BROKER&nbsp;·&nbsp;BUILT"]]
    lake[("History&nbsp;lake<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>raw&nbsp;positions&nbsp;with&nbsp;their&nbsp;Kafka&nbsp;offset,&nbsp;bounded&nbsp;window&nbsp;(size&nbsp;open)<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  end

  subgraph silver["Silver: cleaned once"]
    clean("refinement‑processor<br/>PySpark&nbsp;Structured&nbsp;Streaming,&nbsp;DataFrame<br/>one&nbsp;cleaning&nbsp;rule:&nbsp;removes&nbsp;duplicates&nbsp;and&nbsp;impossible&nbsp;jumps<br/>two&nbsp;streaming&nbsp;queries&nbsp;(clean,&nbsp;archive),&nbsp;each&nbsp;with&nbsp;its&nbsp;own&nbsp;checkpoint;&nbsp;batch&nbsp;mode&nbsp;on&nbsp;request<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT&nbsp;(latency&nbsp;and&nbsp;memory:&nbsp;unmeasured)")
    cleanlog[["Clean&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka&nbsp;topic&nbsp;(name&nbsp;open)<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
  end

  feed -- "positions<br/>[MQTT / TLS]" --> ingest
  ingest -- "invalid: dead-letter<br/>[Kafka protocol]" --> bad
  ingest -- "valid: Avro<br/>[Kafka protocol]" --> log

  log -- "positions<br/>[Kafka protocol]" --> clean
  lake <-- "writes raw positions, reads one range on request<br/>[S3 API / HTTP]" --> clean
  clean -- "clean positions + rule_version<br/>[Kafka protocol, at-least-once]" --> cleanlog
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve

  serve -- "range request<br/>[?]" --> clean
  clean -- "clean positions for the range<br/>[?]" --> serve

  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve
```

The Schema Registry (Confluent, Avro schemas, looked up by `hfp-feed-ingest` over HTTP / REST) is the control side. The data flow leaves it out, so it is not drawn here.

## Changing a cleaning rule

There is no cleaned history to rebuild, because none is stored. A rule change applies to the live path when the streaming job restarts with the new code, and to playback on the next range request, since that request cleans raw rows with the current rule. Everything here is a proposal and nothing is built.

## Open in this design

- **How the processor hands a cleaned range to `console-server`** (the two arrows marked `?`): a Kafka topic per request, a small HTTP or gRPC service in front of the processor, or Spark Connect. Each has a cost on a host with about 3 GB free, and none is measured.
- **Cursor latency.** A range request makes a Spark job read Iceberg and clean the rows while the streaming queries keep running. How long it takes, and whether the memory holds, is unmeasured.
- **The bronze window.** How far back the cursor can reach is the size of the lake's window.
