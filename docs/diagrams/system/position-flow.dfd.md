# Position flow, with technologies

Which component, technology and protocol carries each step of the position flow in [`docs/diagrams/domain/position-flow.dfd.md`](../domain/position-flow.dfd.md)?

This is that diagram with a component, a technology and a protocol put on every box and arrow. The layers and the order of the stores are the same, and "Check and write events" is `hfp-feed-ingest`. Each box says whether it is built. `?` marks what is still open, and Gold is left out for the same reason as in the domain diagram. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

```mermaid
flowchart TB
  feed["HSL&nbsp;MQTT&nbsp;broker<br/>public&nbsp;feed<br/>publishes&nbsp;vehicle&nbsp;positions<br/>EXTERNAL"]
  user["Browser<br/>runs&nbsp;console‑client:<br/>React,&nbsp;MapLibre&nbsp;GL&nbsp;JS,&nbsp;deck.gl<br/>EXTERNAL"]

  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>serves&nbsp;live&nbsp;positions&nbsp;and&nbsp;history&nbsp;to&nbsp;the&nbsp;browser<br/>SERVING&nbsp;·&nbsp;BUILT&nbsp;(history&nbsp;read:&nbsp;?)")

  subgraph bronze["Bronze: as received"]
    ingest("hfp‑feed‑ingest<br/>Python,&nbsp;paho‑mqtt,&nbsp;confluent‑kafka<br/>validates&nbsp;messages&nbsp;(quarantine:&nbsp;not&nbsp;built)<br/>INGEST&nbsp;·&nbsp;BUILT")
    bad[["Rejected<br/>Kafka&nbsp;dead‑letter&nbsp;topic<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
    log[["Event&nbsp;log<br/>Apache&nbsp;Kafka,&nbsp;KRaft&nbsp;mode,&nbsp;Strimzi<br/>hfp.vehicle‑position.v1<br/>BROKER&nbsp;·&nbsp;BUILT"]]
  end

  subgraph silver["Silver: cleaned once"]
    clean("position‑cleaner&nbsp;(name&nbsp;proposed)<br/>Kafka&nbsp;Streams,&nbsp;Java&nbsp;(ADR&nbsp;0003,&nbsp;role&nbsp;not&nbsp;yet&nbsp;decided)<br/>removes&nbsp;duplicates&nbsp;and&nbsp;impossible&nbsp;jumps<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT")
    cleanlog[["Clean&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka&nbsp;topic&nbsp;(name&nbsp;open)<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
    hist("history‑writer&nbsp;(name&nbsp;proposed)<br/>PySpark<br/>appends&nbsp;the&nbsp;clean&nbsp;log&nbsp;to&nbsp;the&nbsp;history&nbsp;tables<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT")
    lake[("History<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  end

  feed -- "positions<br/>[MQTT / TLS]" --> ingest
  ingest -- "invalid: dead-letter<br/>[Kafka protocol]" --> bad
  ingest -- "valid: Avro<br/>[Kafka protocol]" --> log

  log -- "positions<br/>[Kafka protocol]" --> clean
  clean -- "clean positions<br/>[Kafka protocol]" --> cleanlog
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve
  cleanlog -- "clean positions<br/>[Kafka protocol]" --> hist
  hist -- "Parquet files, checkpoint<br/>[S3 API / HTTP]" --> lake
  lake -- "positions at a moment<br/>[?, DuckDB is the candidate]" --> serve
  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve
```

The Schema Registry (Confluent, Avro schemas, looked up by `hfp-feed-ingest` over HTTP / REST) is the control side. The data flow leaves it out, so it is not drawn here.
