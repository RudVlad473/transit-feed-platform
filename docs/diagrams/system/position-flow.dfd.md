# Position flow, with technologies

Which component, technology and protocol carries each step of the position flow in [`docs/diagrams/domain/position-flow.dfd.md`](../domain/position-flow.dfd.md)?

This is that diagram with a component, a technology and a protocol put on every box and arrow. The layers and the order of the stores are the same, and "Check and write events" is `hfp-feed-ingest`. Each box says whether it is built. `?` marks what is still open, and Gold is left out for the same reason as in the domain diagram. Component names, technologies and ADRs: [`docs/adr/tech/`](../../adr/tech/). The scope here is the current one: the live processor, timetable data, marts and Airflow of the earlier design are out of scope for now.

One service, `refinement-processor`, a PySpark Structured Streaming application, reads the event log and does all three jobs after it: it archives the raw positions (Bronze), it cleans the positions with one DataFrame function, and it writes the clean ones to the history (Silver) and to the Clean event log. The raw positions (with their Kafka offset) and the clean positions (with `rule_version`) go to one Iceberg lake, the History lake, as a bronze table and a silver table. The lake sits in the Silver box, with both tables in it.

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
    clean("refinement‑processor<br/>PySpark&nbsp;Structured&nbsp;Streaming,&nbsp;DataFrame<br/>archives&nbsp;raw&nbsp;positions;&nbsp;removes&nbsp;duplicates&nbsp;and&nbsp;impossible&nbsp;jumps<br/>in&nbsp;one&nbsp;function&nbsp;(foreachBatch);&nbsp;writes&nbsp;the&nbsp;clean&nbsp;positions<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT&nbsp;(latency&nbsp;and&nbsp;memory:&nbsp;unmeasured)")
    cleanlog[["Clean&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka&nbsp;topic&nbsp;(name&nbsp;open)<br/>BROKER&nbsp;·&nbsp;NOT&nbsp;BUILT"]]
    lake[("History&nbsp;lake<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>bronze&nbsp;table:&nbsp;raw,&nbsp;bounded&nbsp;window&nbsp;(size&nbsp;open)<br/>silver&nbsp;table:&nbsp;clean,&nbsp;rule_version&nbsp;column<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  end

  feed -- "positions<br/>[MQTT / TLS]" --> ingest
  ingest -- "invalid: dead-letter<br/>[Kafka protocol]" --> bad
  ingest -- "valid: Avro<br/>[Kafka protocol]" --> log

  log -- "positions<br/>[Kafka protocol]" --> clean
  clean -- "bronze table<br/>[S3 API / HTTP]" --> lake
  clean -- "clean positions + rule_version<br/>[Kafka protocol, at-least-once]" --> cleanlog
  clean -- "silver table<br/>[S3 API / HTTP]" --> lake
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve
  lake -- "positions at a moment<br/>[?, DuckDB is the candidate]" --> serve
  serve -- "map<br/>[SSE / HTTP]" --> user
  user -- "time cursor<br/>[HTTP]" --> serve
```

The Schema Registry (Confluent, Avro schemas, looked up by `hfp-feed-ingest` over HTTP / REST) is the control side. The data flow leaves it out, so it is not drawn here.

## Reprocessing: changing a cleaning rule

How is Silver rebuilt when a cleaning rule changes, without a second copy of the rule?

The bronze table is the long-term source of truth, and Kafka holds only a short window (2 days). The cleaning is one DataFrame function. The streaming job calls it once per micro-batch (`foreachBatch`), and a rebuild calls the same function in batch mode over a time range of the bronze table, so no replay job and no replay topic are needed. The batch run replaces the affected date partitions of the silver table in one Iceberg commit, so a reader sees either the old rows or the new ones. A rule change applies to the live path from the moment the streaming job restarts with the new code, and the Clean event log is not rebuilt. Everything here is a proposal and nothing is built. The speed of a rebuild is unmeasured.

The batch run needs the previous position of each vehicle at the start of the range, so it reads from a little before the range (about the longest window). It does not write to the bronze table, which would hold every replayed report twice.

```mermaid
flowchart TB
  lake[("History&nbsp;lake<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>bronze&nbsp;table,&nbsp;silver&nbsp;table<br/>STORE&nbsp;·&nbsp;NOT&nbsp;BUILT")]
  batch("refinement‑processor,&nbsp;batch&nbsp;mode<br/>PySpark,&nbsp;DataFrame,&nbsp;same&nbsp;cleaning&nbsp;function,&nbsp;new&nbsp;rule_version<br/>PROCESSOR&nbsp;·&nbsp;NOT&nbsp;BUILT,&nbsp;runs&nbsp;on&nbsp;demand")

  lake -- "bronze table: one time range, plus a warm-up before it<br/>[S3 API / HTTP]" --> batch
  batch -- "silver table: replaces the affected date partitions in one commit<br/>[S3 API / HTTP]" --> lake
```
