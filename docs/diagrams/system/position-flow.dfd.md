# Position flow, with technologies

Grey dashed: test only. Blue dashed: schema lookups. Double sides: Kafka topic. Cylinder: other store. `?`: open.
Message outcomes: [`ingest-and-cleaning-rules.md`](ingest-and-cleaning-rules.md).

```mermaid
flowchart TB
  %% The console-server scrape points against its data so that Telemetry sits level with Silver.
  registry["Schema&nbsp;Registry<br/>Confluent<br/>holds&nbsp;the&nbsp;Avro&nbsp;schemas&nbsp;of&nbsp;the&nbsp;topics<br/>REGISTRY"]
  feed["HSL&nbsp;MQTT&nbsp;broker<br/>public&nbsp;feed<br/>publishes&nbsp;vehicle&nbsp;positions<br/>EXTERNAL"]
  user["Browser<br/>runs&nbsp;console‑client:<br/>React,&nbsp;MapLibre&nbsp;GL&nbsp;JS,&nbsp;deck.gl<br/>EXTERNAL"]

  serve("console‑server<br/>Spring&nbsp;Boot,&nbsp;SSE<br/>serves&nbsp;live&nbsp;positions&nbsp;and&nbsp;playback&nbsp;to&nbsp;the&nbsp;browser<br/>SERVING")

  reader["Reader<br/>a&nbsp;person&nbsp;or&nbsp;a&nbsp;script<br/>EXTERNAL"]

  subgraph testonly["Test only"]
    scenario("scripts/feed/publish_scenario.py<br/>Python,&nbsp;paho‑mqtt<br/>publishes&nbsp;a&nbsp;scenario<br/>TEST&nbsp;ONLY")
    testfeed["Test&nbsp;broker<br/>Eclipse&nbsp;Mosquitto<br/>stands&nbsp;in&nbsp;for&nbsp;the&nbsp;HSL&nbsp;broker<br/>TEST&nbsp;ONLY"]
  end

  subgraph bronze["Bronze: validated, not cleaned"]
    ingest("hfp‑feed‑ingest<br/>Python,&nbsp;paho‑mqtt,&nbsp;confluent‑kafka<br/>validates&nbsp;messages<br/>INGEST")
    stoplog[["Stop&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka<br/>hfp.stop-event.v1<br/>BROKER"]]
    log[["Event&nbsp;log<br/>Apache&nbsp;Kafka,&nbsp;KRaft&nbsp;mode,&nbsp;Strimzi<br/>hfp.vehicle‑position.v1<br/>BROKER"]]
    bad[["Rejected<br/>Kafka&nbsp;dead‑letter&nbsp;topic<br/>hfp.dlq.v1<br/>BROKER"]]
  end

  subgraph silver["Silver: cleaned once"]
    clean("refinement‑processor<br/>PySpark&nbsp;Structured&nbsp;Streaming,&nbsp;local&nbsp;mode<br/>cleaning&nbsp;rules:&nbsp;removes&nbsp;duplicates&nbsp;and&nbsp;impossible&nbsp;jumps<br/>PROCESSOR")
    cleanlog[["Clean&nbsp;event&nbsp;log<br/>Apache&nbsp;Kafka<br/>hfp.vehicle‑position.clean.v1<br/>BROKER"]]
    lake[("History&nbsp;lake<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>stores&nbsp;raw&nbsp;positions&nbsp;and&nbsp;stop&nbsp;events&nbsp;for&nbsp;7&nbsp;days<br/>STORE")]
  end

  subgraph telemetry["Telemetry and logs: readings of the node and its containers, not of the vehicles"]
    kubelet["kubelet<br/>cAdvisor&nbsp;endpoint&nbsp;of&nbsp;the&nbsp;node<br/>EXTERNAL"]
    nodelogs["Container&nbsp;log&nbsp;files<br/>written&nbsp;by&nbsp;the&nbsp;container&nbsp;runtime&nbsp;on&nbsp;the&nbsp;node<br/>EXTERNAL"]
    prom[("Prometheus<br/>scrapes&nbsp;every&nbsp;5&nbsp;or&nbsp;15&nbsp;s,&nbsp;records&nbsp;one&nbsp;rule<br/>keeps&nbsp;7&nbsp;days&nbsp;or&nbsp;1700&nbsp;MB,&nbsp;PVC&nbsp;data‑prometheus‑0<br/>COLLECTOR&nbsp;AND&nbsp;STORE")]
    fb[("Fluent&nbsp;Bit<br/>tails&nbsp;the&nbsp;log&nbsp;files&nbsp;into&nbsp;JSON&nbsp;lines,&nbsp;PVC&nbsp;fluent‑bit‑logs<br/>100&nbsp;MB&nbsp;a&nbsp;file,&nbsp;about&nbsp;2.1&nbsp;GB&nbsp;in&nbsp;all<br/>COLLECTOR&nbsp;AND&nbsp;STORE")]
  end

  %% These three come first so that the registry is laid out at the left; linkStyle counts arrows by position.
  registry -. "schemas<br/>[HTTP / REST]" .-> ingest
  registry -. "schemas<br/>[HTTP / REST]" .-> clean
  registry -. "schemas<br/>[HTTP / REST]" .-> serve

  feed -- "positions and stop reports<br/>[MQTT]" --> ingest
  ingest -- "invalid<br/>[Kafka protocol]" --> bad
  ingest -- "valid stops: Avro<br/>[Kafka protocol]" --> stoplog
  ingest -- "valid positions: Avro<br/>[Kafka protocol]" --> log
  stoplog -- "stop events, uncleaned<br/>[Kafka protocol]" --> serve

  stoplog -- "stop events, archived uncleaned<br/>[Kafka protocol]" --> clean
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

  linkStyle default stroke-width:3px
  classDef default stroke-width:3px
  style testonly stroke-width:3px
  style bronze stroke-width:3px
  style silver stroke-width:3px
  style telemetry stroke-width:3px
  classDef testMark stroke-dasharray: 5 5,opacity: 0.6
  class scenario,testfeed testMark
  linkStyle 17,18 stroke-dasharray: 5 5,opacity: 0.6
  linkStyle 0,1,2 stroke: #1f6fb2,stroke-width: 3px,stroke-dasharray: 10 4
```

## Open

- How the processor hands a cleaned range to `console-server` (the `?` arrows).
- How long a cursor request takes, and whether the memory holds.
- Whether playback drops reports ingested more than 180 s late, as the live path does.
