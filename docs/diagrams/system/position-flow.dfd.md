# Position flow, with technologies

Which component, technology and protocol carries each step of the position flow in [`docs/diagrams/domain/position-flow.dfd.md`](../domain/position-flow.dfd.md)?

This is that diagram with a component, a technology and a protocol put on every box and arrow. The layers and the order of the stores are the same, and "Check and write events" is `hfp-feed-ingest`. Each box says whether it is built. `?` marks what is still open, and Gold is left out for the same reason as in the domain diagram. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

```mermaid
flowchart TB
  feed["HSL MQTT broker<br/>public feed<br/>publishes vehicle positions<br/>EXTERNAL"]
  user["Browser<br/>runs console-client:<br/>React, MapLibre GL JS, deck.gl<br/>EXTERNAL"]

  serve("console-server<br/>Spring Boot, SSE<br/>serves live positions and history to the browser<br/>SERVING · BUILT (history read: ?)")

  subgraph bronze["Bronze: as received"]
    ingest("hfp-feed-ingest<br/>Python, paho-mqtt, confluent-kafka<br/>validates messages (quarantine: not built)<br/>INGEST · BUILT")
    bad[["Rejected<br/>Kafka dead-letter topic<br/>BROKER · NOT BUILT"]]
    log[["Event log<br/>Apache Kafka, KRaft mode, Strimzi<br/>hfp.vehicle-position.v1<br/>BROKER · BUILT"]]
  end

  subgraph silver["Silver: deduplicated"]
    hist("history-processor<br/>PySpark<br/>keeps history tables current, without duplicates<br/>PROCESSOR · NOT BUILT")
    lake[("History<br/>Apache Iceberg on SeaweedFS<br/>STORE · NOT BUILT")]
  end

  feed -- "positions<br/>[MQTT / TLS]" --> ingest
  ingest -- "invalid: dead-letter<br/>[Kafka protocol]" --> bad
  ingest -- "valid: Avro<br/>[Kafka protocol]" --> log

  log -- "latest positions<br/>[Kafka protocol]" --> serve
  log -- "positions<br/>[Kafka protocol]" --> hist
  hist -- "Parquet files, checkpoint<br/>[S3 API / HTTP]" --> lake
  lake -- "positions at a moment<br/>[?, DuckDB is the candidate]" --> serve
  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve
```

The Schema Registry (Confluent, Avro schemas, looked up by `hfp-feed-ingest` over HTTP / REST) is the control side. The data flow leaves it out, so it is not drawn here.
