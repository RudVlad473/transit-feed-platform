"""Measure the Stage age of the feed outside the ingest pod, for comparison with the pod's own.

A cheap direct subscription to HSL's MQTT feed: per WINDOW seconds, the Stage age of each message
at the moment this process's callback sees it (wall clock - payload tst), with no parsing beyond
tst. The same feed and clock as the ingest pod, and its `vp` filter, but outside the pod: no CPU
quota, no Kafka, no Avro. If it stays low while the ingest pod's Stage age rises, the delay is
inside the pod.

usage (paho comes from the ingest project):
  mise run feed:measure-stage-age TOTAL_SECONDS [WINDOW_SECONDS]
  uv run --project services/hfp-feed-ingest python \\
    scripts/feed/measure_stage_age.py TOTAL_SECONDS [WINDOW_SECONDS]
"""

import json
import statistics
import sys
import threading
import time
from datetime import datetime
from functools import partial

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion

FILTER = "/hfp/v2/journey/ongoing/vp/#"


def record_window(stage_ages: list[float], state: dict[str, float]) -> None:
    now = time.time()
    dt = now - state["t"]
    if stage_ages:
        q = (
            statistics.quantiles(stage_ages, n=10)
            if len(stage_ages) >= 10
            else [max(stage_ages)] * 9
        )
        txt = f"{statistics.median(stage_ages):7.2f} {q[8]:7.2f} {max(stage_ages):7.2f}"
    else:
        txt = "    n/a     n/a     n/a"
    print(
        f"{time.strftime('%H:%M:%S', time.gmtime(now))} {len(stage_ages) / dt:5.0f} {txt}",
        flush=True,
    )
    stage_ages.clear()
    state["t"] = now


def handle_connect(client, userdata, flags, reason_code, properties):
    client.subscribe(FILTER)


def handle_message(
    stage_ages: list[float], state: dict[str, float], window: float, client, userdata, message
):
    now = time.time()
    try:
        tst = json.loads(message.payload)["VP"]["tst"]
    except (ValueError, KeyError, TypeError):
        return
    stage_ages.append(now - datetime.fromisoformat(tst.replace("Z", "+00:00")).timestamp())
    if now - state["t"] >= window:
        record_window(stage_ages, state)


def main() -> None:
    total = float(sys.argv[1])
    window = float(sys.argv[2]) if len(sys.argv) > 2 else 5.0
    stage_ages: list[float] = []
    state = {"t": time.time()}
    start = time.time()
    print("utc      n/s  med_age p90_age max_age", flush=True)

    client = mqtt.Client(CallbackAPIVersion.VERSION2)
    client.on_connect = handle_connect
    client.on_message = partial(handle_message, stage_ages, state, window)
    threading.Timer(total, client.disconnect).start()
    client.connect("mqtt.hsl.fi", 1883)
    client.loop_forever()
    record_window(stage_ages, state)
    print(f"ran {time.time() - start:.0f} s", flush=True)


if __name__ == "__main__":
    main()
