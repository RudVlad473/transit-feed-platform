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
  **Plan 02-07:** 18 restarts at the first reading and 24 at the later one, `CrashLoopBackOff` at
  two of three readings. `schema-registry` had restarted once by then (cause not read).
  **Plan 02-08:** after a stopped cluster was started, the Kafka resource and its StrimziPodSet still
  reported Ready with no `hsl-dual-0` pod, and the pod was created only about five minutes after the
  operator's informers synced (up_cluster stage 6 took 344 s). 4 restarts at the last reading.
  **Not verified:** that the operator's 300 s operation timeout is what delayed it.

- The browser tests' end-offset read can come back empty on a loaded host
  status: open
  **What:** `tests/browser/event-log.ts`, `readEndOffset`: `kafka-get-offsets.sh` exited 0 with
  nothing on stdout once (plan 02-07, the first run after a 325 s deploy), which failed the burst
  spec before it published anything. The helper now puts the tool's stderr in the error.
  **Not verified:** the cause; the stderr of that failure was thrown away.
  **Why left:** seen once, and a retry would be a guess until the stderr of a second case is read.

- `tests/browser` no longer passes a type check
  status: open
  **What:** the helpers import `node:` modules and the config reads `process.env`, and
  `@types/node` is not installed, so `tsc6 --noEmit` reports TS2591. It passed before plan 02-07.
  ESLint (the gate step) passes and Playwright runs the files.
  **Why left:** plan 02-07 installs no package (T-02-SC). The fix is `@types/node` pinned to
  Node 24 with `"types": ["node"]`, and no gate step type-checks this project either way.

- Constitution Section 1 and 2 do not know the `@emulator` specs
  status: open
  **What:** the Browser end-to-end test row says every title carries `@live` and runs against the
  live feed. `@emulator` specs run in test mode through `run_stack_tests.fish`, and a plain
  `playwright test` leaves them out unless `FEED_TEST_MODE=1`.
  **Why left:** for the phase's `rushmore update` (plan 02-15).
