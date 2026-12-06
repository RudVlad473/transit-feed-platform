"""SPIKE-06 throwaway: publish recorded HFP reports to a topic through the ingest's own code.

Run inside a pod of hfp-feed-ingest:dev, which holds the producer, the registry client and the
settings. The environment names the topic (VEHICLE_POSITION_TOPIC), the broker and the registry,
and the subject `<topic>-value` must already be registered:

    kubectl exec -i deploy/hfp-feed-ingest -- \\
        env VEHICLE_POSITION_TOPIC=spike.hfp.vehicle-position.v1 \\
        python -c "$(cat replay_reports_to_topic.py)" --rate 100 --count 5000 < recording.jsonl

Standard input holds JSON lines of the recording, `{"topic": ..., "event": ..., "payload": ...}`.
Each goes through `ingest_message`, the same function the MQTT feed calls. Sending stops at
`--count` reports or at the end of the input, and `--rate` reports per second is the pace. The first
line printed is `started_at <epoch seconds>`; the last is the number sent and the rate reached.
Plan 02 of phase 3 deletes this file.
"""

import argparse
import json
import sys
import time
from datetime import UTC, datetime

from hfp_feed_ingest.adapters.event_log import EventLogProducer
from hfp_feed_ingest.pipeline.pipeline import ingest_message
from hfp_feed_ingest.settings import Settings


def utc_now() -> datetime:
    return datetime.now(UTC)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--rate", type=float, required=True, help="reports per second")
    parser.add_argument("--count", type=int, required=True, help="reports to send at most")
    arguments = parser.parse_args()

    producer = EventLogProducer.from_settings(Settings())
    started = time.monotonic()
    print(f"started_at {time.time():.3f}", flush=True)
    sent = 0
    for line in sys.stdin:
        if sent >= arguments.count:
            break
        recorded = json.loads(line)
        message = json.dumps({recorded["event"]: recorded["payload"]}).encode()
        due = started + sent / arguments.rate
        pause = due - time.monotonic()
        if pause > 0:
            time.sleep(pause)
        ingest_message(recorded["topic"], message, clock=utc_now, send=producer.send)
        sent += 1
    producer.flush()
    elapsed = time.monotonic() - started
    print(f"sent {sent} reports in {elapsed:.2f} s, {sent / elapsed:.1f} reports/s")


if __name__ == "__main__":
    main()
