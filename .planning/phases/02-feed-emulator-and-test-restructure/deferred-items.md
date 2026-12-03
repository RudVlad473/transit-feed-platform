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
