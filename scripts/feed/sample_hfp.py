#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = ["paho-mqtt==2.1.0"]
# ///
"""Sample HSL's public HFP MQTT feed, for looking at real messages.

    scripts/feed/sample_hfp.py                          # 1 message per event type, 20 s
    scripts/feed/sample_hfp.py -t vp -n 5 -s 10         # 5 vehicle positions
    scripts/feed/sample_hfp.py -t arr,dep -n 3 --fields tst,oday,start,dl,ttarr
    scripts/feed/sample_hfp.py -s 30 -n 0 -o /tmp/hfp.jsonl   # everything for 30 s, to a file

Each output line is JSON: {"topic": ..., "event": "VP", "payload": {...}}. The topic is kept
because mode, headsign and next stop exist only there.
"""

import argparse
import contextlib
import json
import sys
import time
from collections import Counter

import paho.mqtt.client as mqtt

HOST = "mqtt.hsl.fi"
DEFAULT_TOPIC = "/hfp/v2/journey/ongoing/+/+/+/+/+/+/+/+/+/#"


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument(
        "-s", "--seconds", type=float, default=20, help="how long to listen (default 20)"
    )
    ap.add_argument(
        "-n",
        "--per-type",
        type=int,
        default=1,
        help="messages to keep per event type; 0 keeps all (default 1)",
    )
    ap.add_argument(
        "-t",
        "--types",
        default="",
        help="comma list of event types to keep, e.g. vp,arr,dep (default all)",
    )
    ap.add_argument(
        "--fields", default="", help="comma list of payload fields to print (default all)"
    )
    ap.add_argument("--topic", default=DEFAULT_TOPIC, help="MQTT topic filter")
    ap.add_argument("-o", "--out", help="write JSON lines here instead of stdout")
    args = ap.parse_args()

    wanted = {t.upper() for t in args.types.split(",") if t}
    fields = [f for f in args.fields.split(",") if f]
    kept: Counter[str] = Counter()
    seen: Counter[str] = Counter()
    # nullcontext keeps stdout open: only a file this script opened is closed on exit.
    with open(args.out, "w") if args.out else contextlib.nullcontext(sys.stdout) as out:

        def on_message(_client, _userdata, msg):
            try:
                wrapper = json.loads(msg.payload)
                event, payload = next(iter(wrapper.items()))
            except (ValueError, StopIteration, AttributeError):
                event, payload = (
                    "UNPARSEABLE",
                    {"raw": msg.payload[:200].decode("utf-8", "replace")},
                )
            seen[event] += 1
            if wanted and event not in wanted:
                return
            if args.per_type and kept[event] >= args.per_type:
                return
            kept[event] += 1
            if fields and isinstance(payload, dict):
                payload = {f: payload.get(f) for f in fields}
            line = json.dumps({"topic": msg.topic, "event": event, "payload": payload})
            print(line, file=out, flush=True)

        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
        client.on_message = on_message
        client.connect(HOST, 1883)
        client.subscribe(args.topic)
        client.loop_start()
        time.sleep(args.seconds)
        client.loop_stop()

    # Summary on stderr, so stdout stays pure JSON lines.
    print(
        f"listened {args.seconds:g}s; seen by type: {dict(seen)}; kept: {dict(kept)}",
        file=sys.stderr,
    )
    return 0 if sum(kept.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
