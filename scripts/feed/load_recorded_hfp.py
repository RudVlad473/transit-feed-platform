#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = ["confluent-kafka==2.16.2"]
# ///
"""Send a recorded HFP file into Kafka at a multiple of its recorded rate, and measure consumer lag.

A load generator for SPIKE-02 (partition count and retention) and, in Phase 5, SPIKE-04. It is not
the Replay surface: "Replay" in CONTEXT.md means recomputing a past period with identical results.

    scripts/feed/load_recorded_hfp.py produce --input data/hfp-vp-0800.jsonl \\
        --bootstrap localhost:9092 --topic spike.hfp --partitions 4 --multiplier 1.5 --duration 600
    scripts/feed/load_recorded_hfp.py produce ... --dry-run   # no broker: plan, keys, shares
    scripts/feed/load_recorded_hfp.py consume --bootstrap localhost:9092 --topic spike.hfp \\
        --group spike-lag --duration 600

Start `consume` once `produce` has created the topic: `produce` deletes and recreates it.

The input is the JSON lines of scripts/feed/sample_hfp.py. The value sent is the raw payload
JSON, not Avro (the product schema does not exist yet), so byte rates are higher and decode cost
lower than the real consumer's.
"""

import argparse
import json
import re
import statistics
import sys
import time
from array import array
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

from confluent_kafka import (
    TIMESTAMP_NOT_AVAILABLE,
    Consumer,
    KafkaError,
    KafkaException,
    Producer,
    TopicPartition,
)
from confluent_kafka.admin import AdminClient, NewTopic

# The levels after the transport mode of an HFP topic: owning operator_id, then vehicle_number.
# ADR domain 0001: the key is the topic's operator_id, never the payload's `oper`, which is the
# operator running the trip and differs from the owner in 15% of messages.
TOPIC_KEY = re.compile(r"^/hfp/v2/journey/ongoing/vp/[^/]+/(\d{4})/(\d{5})/")

REPORT_EVERY_S = 10
LAG_LIMIT_MS = 10_000
RATE_TOLERANCE = 0.05
SHARE_SUM_PLACES = 6
BUSIEST_KEYS_SHOWN = 5


def murmur2(data: bytes) -> int:
    """Kafka's murmur2 (Utils.murmur2 in the Java client), as an unsigned 32-bit integer."""
    mask = 0xFFFFFFFF
    m = 0x5BD1E995
    h = (0x9747B28C ^ len(data)) & mask
    whole = len(data) - len(data) % 4
    for i in range(0, whole, 4):
        k = (int.from_bytes(data[i : i + 4], "little") * m) & mask
        k ^= k >> 24
        k = (k * m) & mask
        h = ((h * m) & mask) ^ k
    tail = data[whole:]
    if tail:
        for i, byte in enumerate(tail):
            h ^= byte << (8 * i)
        h = (h * m) & mask
    h ^= h >> 13
    h = (h * m) & mask
    return h ^ (h >> 15)


def partition_of(key: str, partitions: int) -> int:
    """The partition the Java default partitioner and librdkafka's murmur2_random pick."""
    return (murmur2(key.encode()) & 0x7FFFFFFF) % partitions


@dataclass
class Recording:
    """Where each message of a recorded file sits, held as compact arrays and not as the lines.

    An hour of Position reports is millions of lines, so the lines stay on disk and are read back
    by byte offset at send time.
    """

    path: Path
    keys: list[str]
    key_ids: array  # type 'I': index into keys, per message
    seconds: array  # type 'q': the payload's tsi, per message
    offsets: array  # type 'Q': byte offset of the line, per message
    order: list[int]  # message numbers sorted by tsi; arrival order is not tsi order
    skipped: int  # lines without a usable topic key or tsi

    @property
    def span_s(self) -> int:
        return self.seconds[self.order[-1]] - self.seconds[self.order[0]] + 1


def index_recording(path: Path) -> Recording:
    keys: list[str] = []
    key_index: dict[str, int] = {}
    key_ids = array("I")
    seconds = array("q")
    offsets = array("Q")
    skipped = 0
    position = 0
    with path.open("rb") as handle:
        for line in handle:
            try:
                record = json.loads(line)
                match = TOPIC_KEY.match(record["topic"])
                tsi = int(record["payload"]["tsi"])
            except (ValueError, KeyError, TypeError):
                match = None
            if match is None:
                skipped += 1
            else:
                key = f"{match[1]}/{match[2]}"
                key_ids.append(key_index.setdefault(key, len(keys)))
                if len(keys) < len(key_index):
                    keys.append(key)
                seconds.append(tsi)
                offsets.append(position)
            position += len(line)
    _clamp_to_steady_seconds(seconds)
    order = sorted(range(len(seconds)), key=seconds.__getitem__)
    return Recording(path, keys, key_ids, seconds, offsets, order, skipped)


def _clamp_to_steady_seconds(seconds: array) -> None:
    """Move messages stamped before the first or after the last busy second into that second.

    A recording opens with stale messages stamped up to ten seconds before the rest (about 1 a
    second against about 1,100 a second in the 2026-11-25 sample), and the plan paces by stamp.
    Left alone they stretch the plan's head and tail into near-silence and the send rate stops
    being the recorded rate times the multiplier. No message is dropped.
    """
    if not seconds:
        return
    per_second = Counter(seconds)
    floor = statistics.median(per_second.values()) / 2
    busy = [second for second, count in per_second.items() if count >= floor]
    low, high = min(busy), max(busy)
    for i, second in enumerate(seconds):
        seconds[i] = min(max(second, low), high)


def send_plan(rec: Recording, multiplier: float, duration: float) -> Iterator[tuple[float, int]]:
    """Yield (send offset in seconds, message number) for `duration` seconds of sending.

    Each recorded second of messages is spread evenly over 1/multiplier seconds, and gaps between
    recorded seconds are kept, so the send rate is the recorded rate times the multiplier. The
    file is looped when `duration` outlasts the recorded span.
    """
    order, seconds = rec.order, rec.seconds
    first, span = seconds[order[0]], rec.span_s
    for loop in range(sys.maxsize):
        start = 0
        while start < len(order):
            second = seconds[order[start]]
            end = start
            while end < len(order) and seconds[order[end]] == second:
                end += 1
            for step, message in enumerate(order[start:end]):
                offset = (loop * span + (second - first) + step / (end - start)) / multiplier
                if offset >= duration:
                    return
                yield offset, message
            start = end


def dry_run(rec: Recording, args: argparse.Namespace) -> dict[str, object]:
    per_second: Counter[int] = Counter()
    per_key: Counter[int] = Counter()
    for offset, message in send_plan(rec, args.multiplier, args.duration):
        per_second[int(offset)] += 1
        per_key[rec.key_ids[message]] += 1
    planned = sum(per_key.values())
    per_partition: Counter[int] = Counter()
    for key_id, count in per_key.items():
        per_partition[partition_of(rec.keys[key_id], args.partitions)] += count
    shares = {
        p: round(per_partition[p] / planned, SHARE_SUM_PLACES) for p in range(args.partitions)
    }
    busiest = max(shares, key=lambda p: shares[p])
    rates = [per_second[s] for s in range(int(args.duration))]
    return {
        "recorded_messages": len(rec.order),
        "recorded_span_s": rec.span_s,
        "recorded_rate_per_s": round(len(rec.order) / rec.span_s, 1),
        "multiplier": args.multiplier,
        "planned_messages": planned,
        "planned_per_s": {
            "mean": round(planned / args.duration, 1),
            "min": min(rates),
            "max": max(rates),
        },
        "key_count": len(per_key),
        "busiest_keys": [
            {"key": rec.keys[k], "messages": n} for k, n in per_key.most_common(BUSIEST_KEYS_SHOWN)
        ],
        "partitions": args.partitions,
        "partition_share": shares,
        "busiest_partition": {"partition": busiest, "share": shares[busiest]},
        "skipped_lines": rec.skipped,
    }


def create_topic(bootstrap: str, topic: str, partitions: int) -> None:
    """Create `topic` with replication factor 1, deleting an existing topic of that name first."""
    admin = AdminClient({"bootstrap.servers": bootstrap})
    if topic in admin.list_topics(timeout=15).topics:
        for future in admin.delete_topics([topic], operation_timeout=30).values():
            future.result()
        for _ in range(60):
            if topic not in admin.list_topics(timeout=15).topics:
                break
            time.sleep(0.5)
        else:
            raise KafkaException(KafkaError(KafkaError._TIMED_OUT, f"{topic} was not deleted"))
    new_topic = NewTopic(topic, num_partitions=partitions, replication_factor=1)
    for attempt in range(20):
        try:
            for future in admin.create_topics([new_topic]).values():
                future.result()
        except KafkaException as exc:
            # A delete that has not finished propagating still reports the topic as existing.
            if exc.args[0].code() != KafkaError.TOPIC_ALREADY_EXISTS or attempt == 19:
                raise
            time.sleep(0.5)
        else:
            return


def produce(args: argparse.Namespace) -> int:
    rec = index_recording(Path(args.input))
    if not rec.order:
        print(
            f"no usable Position report with a topic key and tsi in {args.input}", file=sys.stderr
        )
        return 1
    if args.dry_run:
        print(json.dumps(dry_run(rec, args), indent=2))
        return 0

    create_topic(args.bootstrap, args.topic, args.partitions)
    producer = Producer(
        {
            "bootstrap.servers": args.bootstrap,
            # Java clients place a key with murmur2; librdkafka's own default is CRC32-based,
            # which would put the same key on another partition than the real producers do.
            "partitioner": "murmur2_random",
            "acks": "all",
            "linger.ms": 5,
            "compression.type": "lz4",
        }
    )
    outcomes: Counter[str] = Counter()

    def on_delivery(err: KafkaError | None, _message: object) -> None:
        outcomes["failed" if err else "delivered"] += 1

    planned = 0
    queue_full_waits = 0
    start = time.monotonic()
    with rec.path.open("rb") as handle:
        for offset, message in send_plan(rec, args.multiplier, args.duration):
            late_by = start + offset - time.monotonic()
            if late_by > 0.001:
                time.sleep(late_by)
            handle.seek(rec.offsets[message])
            payload = json.loads(handle.readline())["payload"]
            value = json.dumps(payload, separators=(",", ":")).encode()
            key = rec.keys[rec.key_ids[message]]
            while True:
                try:
                    # CreateTime is the send time: no timestamp is passed, so the client stamps it.
                    producer.produce(args.topic, key=key, value=value, on_delivery=on_delivery)
                    break
                except BufferError:
                    queue_full_waits += 1
                    producer.poll(0.05)
            planned += 1
            producer.poll(0)
    elapsed = max(time.monotonic() - start, args.duration)
    undelivered = producer.flush(60)

    sent = outcomes["delivered"]
    achieved = sent / elapsed
    target = planned / args.duration
    summary = {
        "sent": sent,
        "achieved_rate_per_s": round(achieved, 1),
        "target_rate_per_s": round(target, 1),
        "rate_ok": abs(achieved - target) <= RATE_TOLERANCE * target,
        "delivery_failed": outcomes["failed"],
        "undelivered_after_flush": undelivered,
        "queue_full_waits": queue_full_waits,
        "elapsed_s": round(elapsed, 2),
        "partitions": args.partitions,
        "multiplier": args.multiplier,
        "skipped_lines": rec.skipped,
    }
    print(json.dumps(summary))
    # Some message was not acknowledged: the run measured the broker's failure, not its capacity.
    return 0 if sent == planned else 1


def quantile(sorted_values: list[int], percent: int) -> int:
    return sorted_values[min(len(sorted_values) - 1, len(sorted_values) * percent // 100)]


def consume(args: argparse.Namespace) -> int:
    consumer = Consumer(
        {
            "bootstrap.servers": args.bootstrap,
            "group.id": args.group,
            # `produce` recreates the topic, so "earliest" starts at its first message. "latest"
            # joins after the opening burst has begun: a 60 s smoke run read 141,615 of 142,045.
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
            # Find a topic that `produce` creates after this consumer subscribed.
            "topic.metadata.refresh.interval.ms": 1000,
        }
    )
    assignments = 0

    def on_assign(_consumer: Consumer, _partitions: list[TopicPartition]) -> None:
        nonlocal assignments
        assignments += 1

    consumer.subscribe([args.topic], on_assign=on_assign)
    state: dict[str, object] = {}  # stands in for the processor's per-key state
    window: list[int] = []
    every_lag = array("q")  # the whole run's lags, for the run's own percentiles
    # Nothing is committed, so a rejoin after a coordinator stall restarts at "earliest" and
    # re-reads the topic. A message at or below the highest offset already taken is that re-read:
    # it is counted apart and kept out of the lag figures, which would otherwise read the age of
    # old messages (one run reported 2,023 s that way).
    highest_offset: dict[int, int] = {}
    reread = 0
    count = undecodable = 0
    max_lag_ms: int | None = None
    started = time.monotonic()
    next_report = started + REPORT_EVERY_S
    try:
        while time.monotonic() - started < args.duration:
            message = consumer.poll(0.5)
            if message is not None:
                error = message.error()
                if error is not None:
                    # The topic may not exist yet when this starts before `produce` has created it.
                    if error.code() == KafkaError.UNKNOWN_TOPIC_OR_PART:
                        continue
                    raise KafkaException(error)
                if message.offset() <= highest_offset.get(message.partition(), -1):
                    reread += 1
                    continue
                highest_offset[message.partition()] = message.offset()
                try:
                    state[(message.key() or b"").decode()] = json.loads(message.value())
                except json.JSONDecodeError:
                    undecodable += 1
                timestamp_type, timestamp_ms = message.timestamp()
                if timestamp_type != TIMESTAMP_NOT_AVAILABLE:
                    lag_ms = time.time_ns() // 1_000_000 - timestamp_ms
                    window.append(lag_ms)
                    every_lag.append(lag_ms)
                    max_lag_ms = lag_ms if max_lag_ms is None else max(max_lag_ms, lag_ms)
                count += 1
            if time.monotonic() >= next_report:
                next_report += REPORT_EVERY_S
                print(json.dumps(window_report(window, started, len(state))), flush=True)
                window.clear()
    finally:
        consumer.close()
    ordered_lags = sorted(every_lag)
    print(
        json.dumps(
            {
                "summary": True,
                "count": count,
                "undecodable": undecodable,
                "assignments": assignments,  # 1 when the consumer never left the group
                "reread": reread,
                "keys": len(state),
                "p50_lag_ms": quantile(ordered_lags, 50) if ordered_lags else None,
                "p99_lag_ms": quantile(ordered_lags, 99) if ordered_lags else None,
                "max_lag_ms": max_lag_ms,
                # A run that saw no record has no lag to be under the limit.
                "under_10s": max_lag_ms is not None and max_lag_ms < LAG_LIMIT_MS,
            }
        )
    )
    return 0 if count else 1


def window_report(window: list[int], started: float, keys: int) -> dict[str, object]:
    report: dict[str, object] = {"t_s": round(time.monotonic() - started), "count": len(window)}
    if window:
        ordered = sorted(window)
        report |= {
            "p50_ms": quantile(ordered, 50),
            "p99_ms": quantile(ordered, 99),
            "max_ms": ordered[-1],
        }
    return report | {"keys": keys}


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)

    send = commands.add_parser("produce", help="send a recorded file into a topic")
    send.add_argument("--input", required=True, help="JSON lines from scripts/feed/sample_hfp.py")
    send.add_argument("--bootstrap", required=True, help="HOST:PORT of a broker")
    send.add_argument("--topic", required=True)
    send.add_argument("--partitions", type=int, required=True)
    send.add_argument("--multiplier", type=float, required=True, help="times the recorded rate")
    send.add_argument("--duration", type=float, required=True, help="seconds of sending")
    send.add_argument("--dry-run", action="store_true", help="plan only; no broker is contacted")
    send.set_defaults(run=produce)

    read = commands.add_parser("consume", help="measure consumer lag on a topic")
    read.add_argument("--bootstrap", required=True, help="HOST:PORT of a broker")
    read.add_argument("--topic", required=True)
    read.add_argument("--group", required=True, help="consumer group id")
    read.add_argument("--duration", type=float, required=True, help="seconds of reading")
    read.set_defaults(run=consume)
    return parser


def main() -> int:
    args = build_parser().parse_args()
    if getattr(args, "partitions", 1) < 1 or getattr(args, "multiplier", 1) <= 0:
        print("--partitions must be at least 1 and --multiplier above 0", file=sys.stderr)
        return 2
    if args.duration <= 0:
        print("--duration must be above 0", file=sys.stderr)
        return 2
    try:
        return args.run(args)
    except KafkaException as exc:
        print(f"kafka error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
