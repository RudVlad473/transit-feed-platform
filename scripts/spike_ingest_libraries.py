#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = [
#     "paho-mqtt==2.2.0",
#     "confluent-kafka[avro]==2.16.2",
#     "fastavro==1.13.1",
# ]
# ///
"""Spike C-015: paho-mqtt 2.x into confluent-kafka Avro through the Schema Registry.

    scripts/spike_ingest_libraries.py --seconds 30 --expect-zero-loss
    scripts/spike_ingest_libraries.py                  # 600 s, prints one JSON summary line

Needs the stack in scripts/spike_stack.compose.yaml. Throwaway: deleted once C-015 is closed.

The topic is /hfp/v2/journey/ongoing/vp/<mode>/<operator_id>/<vehicle_number>/..., so splitting
it on "/" gives a leading empty string and these zero-based indexes: 5 event type, 6 mode,
7 operator_id, 8 vehicle_number. The key is "<operator_id>/<vehicle_number>" from the topic,
never the payload's `oper` (ADR domain 0001). The indexes were read off live topics, because the
digitransit.fi documentation page answered 403 to this client on 2026-11-25.
"""

import argparse
import json
import os
import re
import sys
import time
from dataclasses import asdict, dataclass
from datetime import datetime

import confluent_kafka
import fastavro
import paho.mqtt as paho_pkg
import paho.mqtt.client as mqtt
from confluent_kafka import Consumer, KafkaError, KafkaException, Producer, TopicPartition
from confluent_kafka.admin import AdminClient, NewTopic
from confluent_kafka.schema_registry import SchemaRegistryClient, SchemaRegistryError
from confluent_kafka.schema_registry.avro import AvroDeserializer, AvroSerializer
from confluent_kafka.serialization import (
    MessageField,
    SerializationContext,
    SerializationError,
    StringSerializer,
)

TOPIC = "spike.hfp.vehicle-position"
MQTT_HOST = "mqtt.hsl.fi"
MQTT_FILTER = "/hfp/v2/journey/ongoing/vp/+/+/+/+/+/+/+/+/+/#"
OPERATOR_LEVEL = 7
VEHICLE_LEVEL = 8
KEY_PATTERN = re.compile(r"^\d{4}/\d{5}$")

# Spike-local schema, not the product's (plan 01-07 drafts that).
SCHEMA = json.dumps(
    {
        "type": "record",
        "name": "SpikeVehiclePosition",
        "namespace": "spike.hfp",
        "fields": [
            {"name": "operator_id", "type": "string"},
            {"name": "vehicle_number", "type": "string"},
            {
                "name": "event_time",
                "type": {"type": "long", "logicalType": "timestamp-millis"},
            },
            {"name": "latitude", "type": ["null", "double"], "default": None},
            {"name": "longitude", "type": ["null", "double"], "default": None},
            {"name": "delay_seconds", "type": ["null", "int"], "default": None},
        ],
    }
)


@dataclass
class Stats:
    mqtt_received: int = 0
    unparseable: int = 0
    produced_ok: int = 0
    produced_failed: int = 0
    buffer_errors: int = 0
    mqtt_disconnects: int = 0
    callback_max_ms: float = 0.0
    callbacks_over_100ms: int = 0


def to_record(topic: str, payload: bytes) -> tuple[str, dict]:
    _event, body = next(iter(json.loads(payload).items()))
    levels = topic.split("/")
    operator_id, vehicle_number = levels[OPERATOR_LEVEL], levels[VEHICLE_LEVEL]
    value = {
        "operator_id": operator_id,
        "vehicle_number": vehicle_number,
        "event_time": datetime.fromisoformat(body["tst"]),
        "latitude": body.get("lat"),
        "longitude": body.get("long"),
        "delay_seconds": body.get("dl"),
    }
    return f"{operator_id}/{vehicle_number}", value


def create_topic(admin: AdminClient) -> None:
    futures = admin.create_topics([NewTopic(TOPIC, num_partitions=1, replication_factor=1)])
    try:
        futures[TOPIC].result()
    except KafkaException as exc:
        if exc.args[0].code() != KafkaError.TOPIC_ALREADY_EXISTS:
            raise


def produce_phase(args: argparse.Namespace, registry: SchemaRegistryClient) -> tuple[Stats, float]:
    stats = Stats()
    producer = Producer(
        {"bootstrap.servers": args.bootstrap, "enable.idempotence": True, "client.id": "spike-c015"}
    )
    key_serializer = StringSerializer("utf8")
    # Default subject strategy gives "<topic>-value" = spike.hfp.vehicle-position-value.
    value_serializer = AvroSerializer(registry, SCHEMA, conf={"auto.register.schemas": True})
    context = SerializationContext(TOPIC, MessageField.VALUE)

    def on_delivery(err, _msg):
        if err is None:
            stats.produced_ok += 1
        else:
            stats.produced_failed += 1

    def send(key: bytes, value: bytes) -> None:
        try:
            producer.produce(TOPIC, key=key, value=value, on_delivery=on_delivery)
        except BufferError:
            stats.buffer_errors += 1
            producer.poll(1)
            producer.produce(TOPIC, key=key, value=value, on_delivery=on_delivery)

    def on_message(_client, _userdata, msg):
        started = time.perf_counter()
        stats.mqtt_received += 1
        try:
            key, record = to_record(msg.topic, msg.payload)
        except (ValueError, KeyError, IndexError, TypeError, AttributeError, StopIteration):
            stats.unparseable += 1
            return
        try:
            send(key_serializer(key), value_serializer(record, context))
            producer.poll(0)
        except (BufferError, KafkaException, SerializationError, SchemaRegistryError):
            stats.produced_failed += 1
        took_ms = (time.perf_counter() - started) * 1e3
        stats.callback_max_ms = max(stats.callback_max_ms, took_ms)
        stats.callbacks_over_100ms += took_ms > 100

    def on_connect(client, _userdata, _flags, reason_code, _properties):
        if reason_code.is_failure:
            print(f"mqtt connect refused: {reason_code}", file=sys.stderr)
            return
        client.subscribe(MQTT_FILTER)

    def on_disconnect(_client, _userdata, _flags, _reason_code, _properties):
        stats.mqtt_disconnects += 1

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = on_message
    client.reconnect_delay_set(min_delay=1, max_delay=30)
    client.connect(MQTT_HOST, 1883)
    client.loop_start()
    started = time.monotonic()
    time.sleep(args.seconds)
    client.loop_stop()
    elapsed = time.monotonic() - started
    # Our own disconnect() below also fires on_disconnect; count only drops during the run.
    drops = stats.mqtt_disconnects
    client.disconnect()
    stats.mqtt_disconnects = drops
    unflushed = producer.flush(30)
    stats.produced_failed += unflushed
    return stats, elapsed


def consume_phase(
    args: argparse.Namespace, registry: SchemaRegistryClient, baseline: int
) -> tuple[int, int]:
    consumer = Consumer(
        {
            "bootstrap.servers": args.bootstrap,
            "group.id": "spike-c015-verify",
            "enable.auto.commit": False,
        }
    )
    _low, end = consumer.get_watermark_offsets(TopicPartition(TOPIC, 0), timeout=10)
    consumer.assign([TopicPartition(TOPIC, 0, baseline)])
    deserializer = AvroDeserializer(registry)
    context = SerializationContext(TOPIC, MessageField.VALUE)
    consumed = bad_keys = 0
    next_offset = baseline
    while next_offset < end:
        for msg in consumer.consume(num_messages=5000, timeout=5):
            if msg.error():
                raise KafkaException(msg.error())
            next_offset = msg.offset() + 1
            record = deserializer(msg.value(), context)
            key = msg.key().decode("utf-8")
            consumed += 1
            if (
                not KEY_PATTERN.match(key)
                or key != f"{record['operator_id']}/{record['vehicle_number']}"
            ):
                bad_keys += 1
    consumer.close()
    return consumed, bad_keys


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("-s", "--seconds", type=float, default=600, help="run length (default 600)")
    ap.add_argument(
        "--bootstrap", default=os.environ.get("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
    )
    ap.add_argument(
        "--registry", default=os.environ.get("SCHEMA_REGISTRY_URL", "http://localhost:8081")
    )
    ap.add_argument(
        "--expect-zero-loss",
        action="store_true",
        help="exit non-zero on any loss, bad key, failed or unparseable message",
    )
    args = ap.parse_args()

    admin = AdminClient({"bootstrap.servers": args.bootstrap})
    create_topic(admin)
    registry = SchemaRegistryClient({"url": args.registry})
    probe = Consumer({"bootstrap.servers": args.bootstrap, "group.id": "spike-c015-probe"})
    _low, baseline = probe.get_watermark_offsets(TopicPartition(TOPIC, 0), timeout=10)
    probe.close()

    stats, elapsed = produce_phase(args, registry)
    consumed, bad_keys = consume_phase(args, registry, baseline)

    summary = {
        **asdict(stats),
        "consumed": consumed,
        "bad_keys": bad_keys,
        "loss": stats.mqtt_received - consumed,
        "seconds": round(elapsed, 1),
        "rate_per_s": round(stats.mqtt_received / elapsed, 1),
        "versions": {
            "paho.mqtt": paho_pkg.__version__,
            "confluent_kafka": confluent_kafka.version(),
            "librdkafka": confluent_kafka.libversion(),
            "fastavro": fastavro.__version__,
            "python": sys.version.split()[0],
        },
    }
    print(json.dumps(summary))
    if args.expect_zero_loss and (
        summary["loss"] != 0
        or bad_keys != 0
        or stats.produced_failed != 0
        or stats.unparseable != 0
        or stats.mqtt_received == 0
    ):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
