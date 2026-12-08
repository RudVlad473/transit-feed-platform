# Ingest and cleaning rules

What can happen to one message between HSL's feed and the Clean event log? Read the diagram from the top: the diamonds are checked in this order, and the first exit that reaches an outcome is final. The outcomes have their own shapes: Ignored is the pill, Rejected the box with double sides, Dropped the slanted box and Kept the rounded box.

Read from the code at commit `359a8c2`. The ingest part is `application/accept.py`, `application/parsing/topic.py`, `application/parsing/feed_payload.py` and `application/normalize.py` of `hfp-feed-ingest`. The cleaning part is `domain/cleaning_rules.py`, `domain/drop_reason.py` and `adapters/inbound/confluent_avro.py` of `refinement-processor`. The thresholds of 5 s, 180 s, 3 s, 10 s and 60 m/s are in `project.toml`; 8,192 bytes and 7,200 s are in the ingest's `settings.py`.

```mermaid
flowchart TD
  m["MQTT message from the Feed"] --> t{"topic is UTF-8, has 14 levels or more,<br/>starts /hfp/v2/journey/ongoing/?"}
  t -- "no: invalid_topic" --> R
  t -- yes --> k{"which event type?"}
  k -- "one of the other 14" --> I
  k -- "none of the 18: invalid_topic" --> R
  k -- "vp, arr, ars, dep" --> um{"mode is ubus or robot?"}
  um -- yes --> I
  um -- no --> ids{"mode known, operator id 4 digits,<br/>vehicle number 5 digits?"}
  ids -- "no: invalid_topic" --> R
  ids -- yes --> sz{"payload at most 8,192 bytes?"}
  sz -- "no: payload_too_large" --> R
  sz -- yes --> js{"valid JSON?"}
  js -- "no: json_decode_error" --> R
  js -- yes --> ob{"a JSON object?"}
  ob -- "no: invalid_payload" --> R
  ob -- yes --> wr{"has the wrapper key of its type?"}
  wr -- "no: missing_wrapper" --> R
  wr -- yes --> fl{"fields parse?<br/>arr, ars and dep need a stop"}
  fl -- "no: invalid_payload" --> R
  fl -- yes --> A["Accepted<br/>a Delay beyond 7,200 s either way<br/>is recorded as unknown"]

  A -- "arr, ars, dep" --> S["stop-event log hfp.stop-event.v1<br/>no cleaning"]
  A -- "vp" --> L["raw event log hfp.vehicle-position.v1"]

  L --> d0{"record readable?<br/>key, raw schema id, Event time"}
  d0 -- "no: undecodable" --> D
  d0 -- yes --> c["time = Event time,<br/>capped at Ingest time + 5 s"]
  c --> old{"Ingest time over<br/>180 s after<br/>Event time?"}
  old -- "yes: too_old" --> D
  old -- no --> f{"the Vehicle has a<br/>last kept report?"}
  f -- "no: keep" --> K
  f -- yes --> d1{"1. same Event time, uncapped?"}
  d1 -- "yes: duplicate" --> D
  d1 -- no --> d2{"2. time not after the last kept one?"}
  d2 -- "yes: not_newer" --> D
  d2 -- no --> g{"3. a position in this report,<br/>and one kept before?"}
  g -- "no: keep" --> K
  g -- yes --> d3{"4. same position, 3 s or less later?"}
  d3 -- "yes: same_position" --> D
  d3 -- no --> g2{"5. more than 10 s since that position?"}
  g2 -- "yes: keep" --> K
  g2 -- no --> d4{"6. the move implies over 60 m/s?"}
  d4 -- "no: keep" --> K
  d4 -- "yes: impossible_jump" ----> D

  I(["Ignored<br/>ignored_total or ignored_mode_total<br/>never in hfp.dlq.v1"])
  R[["Rejected<br/>to hfp.dlq.v1 with the reason<br/>rejected_total"]]
  D[/"Dropped<br/>the last kept report stays unchanged<br/>position_reports_dropped_total"/]
  K("Kept: becomes the last kept report,<br/>written to the Clean log<br/>hfp.vehicle-position.clean.v1")
```

The dead-letter topic holds only messages that were expected to work and are broken. An event type or a mode the platform does not take is therefore Ignored, not Rejected. A Delay beyond the bound does not reject a report either, because its position is still good: the report is Accepted with its Delay unknown. The later levels of an Ignored message's topic, and its payload, are not read.

In the cleaning part:

- A report ingested exactly 180 s after its Event time is not too old. This check needs no last kept report, so a Vehicle's first report can be Dropped by it, and a copy that arrives after the limit counts as `too_old`, not `duplicate`. The raw log still holds the report.
- Checks 3 to 6 compare with the position of the last kept report that had one, which need not be the last kept report. A kept report without a position leaves that position in place.
- The Clean log record is the raw record with its Event time set to the capped time and `rule_version` added.
- The reports of one Vehicle in one micro-batch are decided in Kafka offset order.

Not drawn, because they are failures of the write and not rules: the ingest logs `record_dropped` and loses a message it cannot serialize or cannot queue, and logs `delivery_failed` for a record the broker did not confirm.
