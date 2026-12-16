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
  front("Traefik<br/>in&nbsp;its&nbsp;own&nbsp;namespace,&nbsp;Let's&nbsp;Encrypt&nbsp;certificate<br/>ends&nbsp;TLS&nbsp;and&nbsp;limits&nbsp;request&nbsp;rate&nbsp;and&nbsp;streams&nbsp;per&nbsp;visitor<br/>PUBLIC&nbsp;FRONT")

  reader["Reader<br/>a&nbsp;person&nbsp;or&nbsp;a&nbsp;script<br/>EXTERNAL"]
  dev["Developer<br/>flips&nbsp;the&nbsp;flag&nbsp;in&nbsp;Flipt's&nbsp;page<br/>EXTERNAL"]
  flipt[("Flipt<br/>flag&nbsp;service,&nbsp;flag&nbsp;live‑feed&nbsp;(off&nbsp;by&nbsp;default),&nbsp;flags&nbsp;on&nbsp;a&nbsp;claim<br/>chooses&nbsp;between&nbsp;HSL's&nbsp;broker&nbsp;and&nbsp;the&nbsp;test&nbsp;broker<br/>STORE")]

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
    %% Upkeep sits right of the lake only while every outside arrow ends on the group, not on a node in it.
    subgraph history["History&nbsp;storage"]
      direction RL
      lake[("History&nbsp;lake<br/>Apache&nbsp;Iceberg&nbsp;on&nbsp;SeaweedFS<br/>tables&nbsp;positions&nbsp;and&nbsp;stop_events:&nbsp;every&nbsp;raw&nbsp;record&nbsp;for&nbsp;7&nbsp;days<br/>STORE")]
      upkeep("history‑upkeep<br/>Kubernetes&nbsp;CronJob,&nbsp;PySpark,&nbsp;daily&nbsp;at&nbsp;02:30&nbsp;UTC<br/>compacts&nbsp;files,&nbsp;expires&nbsp;snapshots,&nbsp;deletes&nbsp;days&nbsp;past&nbsp;7<br/>JOB")
    end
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

  feed -- "positions and stop reports, while live-feed is on<br/>[MQTT]" --> ingest
  flipt -- "flag live-feed, read every 3 s, which broker the ingest reads<br/>[OFREP / HTTP]" --> ingest
  dev -- "turns live-feed on or off in Flipt's page<br/>[HTTP, through the SSH tunnel]" --> flipt
  ingest -- "invalid<br/>[Kafka protocol]" --> bad
  ingest -- "valid stops: Avro, with the source header live or test<br/>[Kafka protocol]" --> stoplog
  ingest -- "valid positions: Avro, with the source header live or test<br/>[Kafka protocol]" --> log
  stoplog -- "stop events, uncleaned<br/>[Kafka protocol]" --> serve

  stoplog -- "stop events, archived uncleaned<br/>[Kafka protocol]" --> clean
  log -- "positions, cleaned live and archived whole<br/>[Kafka protocol]" --> clean
  %% One two-headed arrow: a separate arrow up from the group makes mermaid.js set Silver beside Bronze.
  clean <-- "archive queries: every raw position to table positions and every stop event to table stop_events, every minute; the processor reads them back<br/>[S3, Iceberg]" --> history
  upkeep -- "compacts, expires snapshots, deletes days past 7<br/>[S3, Iceberg procedures]" --> lake
  clean -- "clean positions + rule_version<br/>[Kafka protocol, at-least-once]" --> cleanlog
  cleanlog -- "latest positions<br/>[Kafka protocol]" --> serve

  clean -- "clean positions at a given moment in time (cursor)<br/>[?]" --> serve

  serve -- "map<br/>[SSE / HTTP]" --> front
  front -- "map<br/>[SSE / HTTPS]" --> user
  user -- "time cursor<br/>[HTTPS]" --> front
  front -- "time cursor<br/>[HTTP]" --> serve

  scenario -. "scripted positions, test only<br/>[MQTT]" .-> testfeed
  testfeed -. "positions, test only, while live-feed is off<br/>[MQTT]" .-> ingest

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
  style history stroke-width:3px
  style telemetry stroke-width:3px
  classDef testMark stroke-dasharray: 5 5,opacity: 0.6
  class scenario,testfeed testMark
  linkStyle 21,22 stroke-dasharray: 5 5,opacity: 0.6
  linkStyle 0,1,2 stroke: #1f6fb2,stroke-width: 3px,stroke-dasharray: 10 4
```

## Open

- How the processor hands a cleaned range to `console-server` (the `?` arrows).
- How long a cursor request takes, and whether the memory holds.
- Whether playback drops reports ingested more than 180 s late, as the live path does.
