# Ingest and cleaning rules

What can happen to one message between HSL's feed and the Clean event log? Two diagrams: what the ingest does with a message, then what cleaning does with a position report. Read each from the top: the checks run in this order, and the first exit is final. Red is Rejected, white is Ignored, amber is Dropped and green is Accepted or Kept.

Read from the code at commit `359a8c2`. The ingest part is `application/accept.py`, `application/parsing/topic.py`, `application/parsing/feed_payload.py` and `application/normalize.py` of `hfp-feed-ingest`. The cleaning part is `domain/cleaning_rules.py` and `adapters/inbound/kafka_stream.py` of `refinement-processor`, which since plan 06-02 hold the drop reasons and the decoding that were in files of their own. The thresholds of 5 s, 180 s, 3 s, 10 s and 60 m/s are in `project.toml`; 8,192 bytes and 7,200 s are in the ingest's `settings.py`.

## Ingest

```mermaid
flowchart TD
  m(["MQTT message from the Feed"]) --> t["1. topic well formed?"]
  t -- no --> r1[["Rejected<br/>invalid_topic"]]
  t -- yes --> k["2. which event type?"]
  k -- "unknown" --> r2[["Rejected<br/>invalid_topic"]]
  k -- "other 14" --> i1(["Ignored<br/>event type"])
  k -- "vp, arr, ars, dep" --> um["3. mode is ubus or robot?"]
  um -- yes --> i2(["Ignored<br/>mode"])
  um -- no --> ids["4. mode and vehicle ids valid?"]
  ids -- yes --> sz["5. payload ≤ 8,192 bytes?"]
  ids -- no --> r3[["Rejected<br/>invalid_topic"]]
  sz -- no --> r4[["Rejected<br/>payload_too_large"]]
  sz -- yes --> js["6. valid JSON?"]
  js -- yes --> ob["7. a JSON object?"]
  js -- no --> r5[["Rejected<br/>json_decode_error"]]
  ob -- no --> r6[["Rejected<br/>invalid_payload"]]
  ob -- yes --> wr["8. has its type's wrapper key?"]
  wr -- yes --> fl["9. fields parse?"]
  wr -- no --> r7[["Rejected<br/>missing_wrapper"]]
  fl -- no --> r8[["Rejected<br/>invalid_payload"]]
  fl -- yes --> A("Accepted")
  A -- "arr, ars, dep" --> S[("stop-event log<br/>no cleaning")]
  A -- vp --> L[("raw event log")]

  style r1 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r2 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r3 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r4 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r5 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r6 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r7 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style r8 fill:#ffd6d6,stroke:#a40000,stroke-width:3px,color:#000
  style i1 fill:#ffffff,stroke:#555555,stroke-width:2px,color:#000
  style i2 fill:#ffffff,stroke:#555555,stroke-width:2px,color:#000
  style A fill:#cdeccd,stroke:#1b6e1b,stroke-width:3px,color:#000
  linkStyle default stroke-width:2.5px
```

| Check | In full |
| --- | --- |
| 1 | The topic is UTF-8, has 14 levels or more and starts `/hfp/v2/journey/ongoing/`. |
| 2 | HSL has 18 event types. `vp`, `arr`, `ars` and `dep` are taken, the other 14 are Ignored, and anything else is Rejected. |
| 4 | The mode is known, the operator id is 4 digits and the vehicle number 5 digits. |
| 9 | `arr`, `ars` and `dep` need a stop. |

| Outcome | Where it goes | Metric |
| --- | --- | --- |
| Rejected | the dead-letter topic `hfp.dlq.v1`, with the reason | `rejected_total` |
| Ignored | nowhere, and never the dead-letter topic | `ignored_total` or `ignored_mode_total` |
| Accepted, `vp` | the raw event log `hfp.vehicle-position.v1` | |
| Accepted, `arr`, `ars`, `dep` | the stop-event log `hfp.stop-event.v1` | |

The dead-letter topic holds only messages that were expected to work and are broken. An event type or a mode the platform does not take is therefore Ignored, not Rejected. A Delay beyond 7,200 s either way does not reject a report either, because its position is still good: the report is Accepted with its Delay unknown. The later levels of an Ignored message's topic, and its payload, are not read.

## Cleaning

```mermaid
flowchart TD
  L(["vp report from the raw log"]) --> d0["record readable?"]
  d0 -- no --> x0[/"Dropped: undecodable<br/>state unchanged"/]
  d0 -- yes --> c["time = Event time,<br/>capped at Ingest time + 5 s"]
  c --> old["ingested over 180 s<br/>after Event time?"]
  old -- no --> f["Vehicle has a<br/>last kept report?"]
  old -- yes --> x1[/"Dropped: too_old<br/>state unchanged"/]
  f -- no --> k0("Keep")
  f -- yes --> d1["1. same Event time, uncapped?"]
  d1 -- no --> d2["2. time not after last kept?"]
  d1 -- yes --> x2[/"Dropped: duplicate<br/>state unchanged"/]
  d2 -- yes --> x3[/"Dropped: not_newer<br/>state unchanged"/]
  d2 -- no --> g["3. position here,<br/>and one kept before?"]
  g -- yes --> d3["4. same position,<br/>3 s or less later?"]
  g -- no --> k1("Keep")
  d3 -- yes --> x4[/"Dropped: same_position<br/>state unchanged"/]
  d3 -- no --> g2["5. over 10 s since<br/>that position?"]
  g2 -- no --> d4["6. move implies over 60 m/s?"]
  g2 -- yes --> k2("Keep")
  d4 -- yes --> x5[/"Dropped: impossible_jump<br/>state unchanged"/]
  d4 -- no --> k3("Keep")

  style x0 fill:#ffe3a3,stroke:#8a5a00,stroke-width:3px,color:#000
  style x1 fill:#ffe3a3,stroke:#8a5a00,stroke-width:3px,color:#000
  style x2 fill:#ffe3a3,stroke:#8a5a00,stroke-width:3px,color:#000
  style x3 fill:#ffe3a3,stroke:#8a5a00,stroke-width:3px,color:#000
  style x4 fill:#ffe3a3,stroke:#8a5a00,stroke-width:3px,color:#000
  style x5 fill:#ffe3a3,stroke:#8a5a00,stroke-width:3px,color:#000
  style k0 fill:#cdeccd,stroke:#1b6e1b,stroke-width:3px,color:#000
  style k1 fill:#cdeccd,stroke:#1b6e1b,stroke-width:3px,color:#000
  style k2 fill:#cdeccd,stroke:#1b6e1b,stroke-width:3px,color:#000
  style k3 fill:#cdeccd,stroke:#1b6e1b,stroke-width:3px,color:#000
  linkStyle default stroke-width:2.5px
```

A kept report becomes the Vehicle's last kept report and is written to the Clean log `hfp.vehicle-position.clean.v1`. A Dropped report leaves the last kept report unchanged and counts in `position_reports_dropped_total`.

- A record is readable when its key, its raw schema id and its Event time can be read.
- A report ingested exactly 180 s after its Event time is not too old. This check needs no last kept report, so a Vehicle's first report can be Dropped by it, and a copy that arrives after the limit counts as `too_old`, not `duplicate`. The raw log still holds the report.
- Checks 3 to 6 compare with the position of the last kept report that had one, which need not be the last kept report. A kept report without a position leaves that position in place.
- The Clean log record is the raw record with its Event time set to the capped time and `rule_version` added.
- The reports of one Vehicle in one micro-batch are decided in Kafka offset order.

Not drawn, because they are failures of the write and not rules: the ingest logs `record_dropped` and loses a message it cannot serialize or cannot queue, and logs `delivery_failed` for a record the broker did not confirm.

A past moment is cleaned with the same rules, from the history tables ([ADR-tech-0023](../../adr/tech/0023-history-read-path.md)).
