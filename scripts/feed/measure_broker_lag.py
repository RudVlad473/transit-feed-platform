"""Measure feed lag outside the ingest pod, for comparison with the pod's own lag.

A cheap direct subscription to HSL's MQTT feed: per WINDOW seconds, the lag of each message at
the moment this process's callback sees it (wall clock - payload tst), with no parsing beyond tst.
The same feed and clock as the ingest pod, and its `vp` filter, but outside the pod: no CPU quota,
no Kafka, no Avro. If it stays low while the ingest pod's lag rises, the delay is inside the pod.

usage (paho comes from the ingest project):
  uv run --project services/hfp-feed-ingest python \\
    scripts/feed/measure_broker_lag.py TOTAL_SECONDS [WINDOW_SECONDS]
"""

import json
import statistics
import sys
import threading
import time
from datetime import datetime

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion

FILTER = "/hfp/v2/journey/ongoing/vp/#"  # one of the ingest service's four


def main() -> None:
    total = float(sys.argv[1])
    window = float(sys.argv[2]) if len(sys.argv) > 2 else 5.0
    lags: list[float] = []
    state = {"t": time.time()}
    start = time.time()
    print("utc      n/s  med_lag p90_lag max_lag", flush=True)

    def emit() -> None:
        now = time.time()
        dt = now - state["t"]
        if lags:
            q = statistics.quantiles(lags, n=10) if len(lags) >= 10 else [max(lags)] * 9
            txt = f"{statistics.median(lags):7.2f} {q[8]:7.2f} {max(lags):7.2f}"
        else:
            txt = "    n/a     n/a     n/a"
        print(
            f"{time.strftime('%H:%M:%S', time.gmtime(now))} {len(lags) / dt:5.0f} {txt}", flush=True
        )
        lags.clear()
        state["t"] = now

    def on_connect(client, userdata, flags, reason_code, properties):
        client.subscribe(FILTER)

    def on_message(client, userdata, message):
        now = time.time()
        try:
            tst = json.loads(message.payload)["VP"]["tst"]
        except (ValueError, KeyError, TypeError):
            return
        lags.append(now - datetime.fromisoformat(tst.replace("Z", "+00:00")).timestamp())
        if now - state["t"] >= window:
            emit()

    client = mqtt.Client(CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_message = on_message
    threading.Timer(total, client.disconnect).start()
    client.connect("mqtt.hsl.fi", 1883)
    client.loop_forever()
    emit()
    print(f"ran {time.time() - start:.0f} s", flush=True)


if __name__ == "__main__":
    main()
