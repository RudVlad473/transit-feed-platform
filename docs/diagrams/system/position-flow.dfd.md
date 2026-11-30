# Position flow, with technologies

Which component, technology and protocol carries each step of the position flow in [`docs/diagrams/domain/position-flow.dfd.md`](../domain/position-flow.dfd.md)?

This is that diagram with a component, a technology and a protocol put on every box and arrow. The layers and the order of the stores are the same, and "Check and write events" is `hfp-feed-ingest`. Each box says whether it is built. `?` marks what is still open, and Gold is left out for the same reason as in the domain diagram. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

One service, `refinement-processor`, reads the event log and does all three jobs after it: it cleans the positions, it archives the raw ones (Bronze) and it appends the clean ones to the history (Silver). The Bronze archive and the History are its two Iceberg outputs.

```mermaid
flowchart TB
  feed["HSL&nbsp;MQTT&nbsp;broker<br/>public&nbsp;feed<br/>publishes&nbsp;vehicle&nbsp;positions<br/>EXTERNAL"]
  user["Browser<br/>runs&nbsp;console‑client:<br/>React,&nbsp;MapLibre&nbsp;GL&nbsp;JS,&nbsp;deck.gl<br/>EXTERNAL"]

  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>serves&nbsp;live&nbsp;positions&nbsp;and&nbsp;history&nbsp;to&nbsp;the&nbsp;browser<br/>SERVING&nbsp;·&nbsp;BUILT&nbsp;(history&nbsp;read:&nbsp;?)")

  subgraph bronze["Bronze: as received"]
    ingest("hfp‑feed‑ingest<br/>Python,&nbsp;paho‑mqtt,&nbsp;confluent‑kafka<br/>validates&nbsp;messages&nbsp;(quarantine:&nbsp;not&nbsp;built)<br/>INGEST&nbsp;·&nbsp;BUILT")
    bad[["Rejected<br/>Kafka&nbsp;dead‑letter&nbsp;topic<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
    log[["Event&nbsp;log<br/>Apache&nbsp;Kafka,&nbsp;KRaft&nbsp;mode,&nbsp;Strimzi<br/>hfp.vehicle‑position.v1<br/>BROKER&nbsp;·&nbsp;BUILT"]]
    bronzelake[("Bronze&nbsp;archive<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>kept&nbsp;for&nbsp;a&nbsp;bounded&nbsp;window&nbsp;(size&nbsp;open)<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  end

  subgraph silver["Silver: cleaned once"]
    clean("refinement‑processor<br/>Kafka&nbsp;Streams,&nbsp;Java&nbsp;(ADR&nbsp;0003,&nbsp;role&nbsp;not&nbsp;yet&nbsp;decided),&nbsp;Iceberg&nbsp;writer&nbsp;(open)<br/>removes&nbsp;duplicates&nbsp;and&nbsp;impossible&nbsp;jumps,&nbsp;archives&nbsp;raw&nbsp;positions,<br/>appends&nbsp;clean&nbsp;positions&nbsp;to&nbsp;the&nbsp;history<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT")
    cleanlog[["Clean&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka&nbsp;topic&nbsp;(name&nbsp;open)<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
    lake[("History<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>rule_version&nbsp;column<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  end

  feed -- "positions<br/>[MQTT / TLS]" --> ingest
  ingest -- "invalid: dead-letter<br/>[Kafka protocol]" --> bad
  ingest -- "valid: Avro<br/>[Kafka protocol]" --> log

  log -- "positions<br/>[Kafka protocol]" --> clean
  clean -- "raw positions with Kafka offset<br/>[S3 API / HTTP]" --> bronzelake
  clean -- "clean positions + rule_version<br/>[Kafka protocol]" --> cleanlog
  clean -- "clean positions + rule_version<br/>[S3 API / HTTP]" --> lake
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve
  lake -- "positions at a moment<br/>[?, DuckDB is the candidate]" --> serve
  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve
```

The Schema Registry (Confluent, Avro schemas, looked up by `hfp-feed-ingest` over HTTP / REST) is the control side. The data flow leaves it out, so it is not drawn here.

## Reprocessing: changing a cleaning rule

How is Silver rebuilt when a cleaning rule changes, without a second copy of the rule?

The Bronze archive is the long-term source of truth, and Kafka holds only a short window (2 days). A rule change is a replay of the archive through the same `refinement-processor` code under a new `application.id`, into a new versioned topic. Everything here is a proposal and nothing is built. The number of partitions of the replay topic, and whether Kafka Streams keeps up with a replay, are unmeasured (the spike's 15,718 messages/s was Kafka alone, on one partition).

Because `v1` and `v2` run side by side, only `v1` archives raw positions: `v2` reads the replay topic and has archiving switched off, or the Bronze archive would hold every replayed report twice. While `v2` runs, `v1` stops appending to the History for the date range being rebuilt.

```mermaid
flowchart TB
  bronzelake[("Bronze&nbsp;archive<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  replay("replay‑job&nbsp;(name&nbsp;proposed)<br/>PySpark<br/>reads&nbsp;a&nbsp;time&nbsp;range&nbsp;of&nbsp;the&nbsp;archive,&nbsp;keyed&nbsp;by&nbsp;vehicle<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT,&nbsp;runs&nbsp;on&nbsp;demand")
  replaylog[["Replay&nbsp;topic<br/>Apache&nbsp;Kafka,&nbsp;several&nbsp;partitions&nbsp;(count&nbsp;open)<br/>temporary<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
  clean2("refinement‑processor&nbsp;v2<br/>Kafka&nbsp;Streams,&nbsp;same&nbsp;code,&nbsp;new&nbsp;application.id,&nbsp;archiving&nbsp;off<br/>carries&nbsp;the&nbsp;new&nbsp;rule_version<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT,&nbsp;runs&nbsp;on&nbsp;demand")
  cleanlog2[["Clean&nbsp;event&nbsp;log&nbsp;v2<br/>Apache&nbsp;Kafka&nbsp;topic<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
  cleanlog1[["Clean&nbsp;event&nbsp;log&nbsp;v1<br/>Apache&nbsp;Kafka&nbsp;topic<br/>dropped&nbsp;after&nbsp;the&nbsp;switch<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
  lake[("History<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>rule_version&nbsp;column<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>SERVING&nbsp;·&nbsp;BUILT")

  bronzelake -- "positions, one time range<br/>[S3 API / HTTP]" --> replay
  replay -- "positions<br/>[Kafka protocol]" --> replaylog
  replaylog -- "positions<br/>[Kafka protocol]" --> clean2
  clean2 -- "clean positions + new rule_version<br/>[Kafka protocol]" --> cleanlog2
  clean2 -- "drops the affected date partitions, appends again<br/>[S3 API / HTTP]" --> lake
  cleanlog2 -. "readers switch over<br/>[Kafka protocol]" .-> serve
  cleanlog1 -. "read until the switch<br/>[Kafka protocol]" .-> serve
```

The dotted arrows are the cut-over: `console-server` stops reading `v1` and starts reading `v2` once `v2` has been checked against `v1`, then `v1` is dropped.
