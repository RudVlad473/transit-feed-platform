## Deferred Items

- A non-UTF-8 MQTT topic can still raise out of the ingest's message callback
  status: open
  **What:** `adapters/mqtt_feed.py`, `handle_message`, reads `message.topic`; paho-mqtt 2.2.0
  decodes it there, and a `MQTTMessage` with the topic `b"/hfp/\xff"` raised `UnicodeDecodeError`
  (probed, plan 02-04). paho's `_handle_on_message` catches that error for its own filter matching
  and still calls `on_message`.
  **Not verified:** whether the process then ends (research read paho's `suppress_exceptions` default
  as re-raising), and whether HSL's broker or Mosquitto would relay such a topic at all.
  **Why left:** D-09 is narrow (integers and timestamps), and the properties start at
  `ingest_message`, behind the adapter.

- The Strimzi cluster operator keeps restarting on the local cluster
  status: open
  **What:** `strimzi-cluster-operator` went from 11 restarts (end of plan 02-16; 8 after 02-01) to 16
  during plan 02-05, across many pause and unpause cycles. The two exits read had code 1 and a log
  ending in the shutdown hook. In the plan's second deploy, stage 4 waited 154 s for its rollout.
  **Not verified:** the cause, and whether the unpause is what triggers it.
  **Why left:** nothing plan 02-05 changed touches the operator.
