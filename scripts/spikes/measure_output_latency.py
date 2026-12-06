"""SPIKE-06 throwaway: latency of the clean records, from the output topic.

Run inside the load pod (hfp-feed-ingest:dev), which holds confluent-kafka, fastavro and the broker
and registry addresses in its environment:

    kubectl exec -i live-cleaning-load -- python - spike.hfp.vehicle-position.clean.v1 < this_file

Reads the whole topic (one partition) up to the end offset it has when the read starts. For every
record it prints no row; the last line is one JSON object: the record count and the p50, p95, p99,
minimum and maximum of (the record's append time minus the record's ingest_time) in milliseconds.
The topic must be created with message.timestamp.type=LogAppendTime, and the script fails if a
record carries another timestamp type. The percentile is nearest-rank. Plan 02 of phase 3 deletes
this file.
"""

import io
import json
import math
import os
import sys
from array import array
from datetime import datetime

import fastavro
from confluent_kafka import OFFSET_BEGINNING, TIMESTAMP_LOG_APPEND_TIME, Consumer, TopicPartition
from confluent_kafka.schema_registry import SchemaRegistryClient

HEADER_BYTES = 5
POLL_SECONDS = 5.0


def nearest_rank(sorted_values: array, fraction: float) -> float:
    return sorted_values[math.ceil(fraction * len(sorted_values)) - 1]


def to_millis(value: object) -> float:
    if isinstance(value, datetime):
        return value.timestamp() * 1000
    return float(value)  # type: ignore[arg-type]


def main() -> None:
    topic = sys.argv[1]
    registry = SchemaRegistryClient({"url": os.environ["SCHEMA_REGISTRY_URL"]})
    schemas: dict[int, object] = {}
    consumer = Consumer(
        {
            "bootstrap.servers": os.environ["KAFKA_BOOTSTRAP_SERVERS"],
            "group.id": "spike-latency-reader",
            "enable.auto.commit": False,
        }
    )
    _, end = consumer.get_watermark_offsets(TopicPartition(topic, 0), timeout=30)
    consumer.assign([TopicPartition(topic, 0, OFFSET_BEGINNING)])
    latencies = array("d")
    next_offset = 0
    while next_offset < end:
        message = consumer.poll(POLL_SECONDS)
        if message is None:
            sys.exit(f"no record within {POLL_SECONDS} s at offset {next_offset} of {end}")
        if message.error():
            sys.exit(f"consumer error: {message.error()}")
        next_offset = message.offset() + 1
        timestamp_type, append_ms = message.timestamp()
        if timestamp_type != TIMESTAMP_LOG_APPEND_TIME:
            sys.exit(f"timestamp type {timestamp_type} at {message.offset()}, not append time")
        value = message.value()
        schema_id = int.from_bytes(value[1:HEADER_BYTES], "big")
        if schema_id not in schemas:
            schema = json.loads(registry.get_schema(schema_id).schema_str)
            schemas[schema_id] = fastavro.parse_schema(schema)
        record = fastavro.schemaless_reader(io.BytesIO(value[HEADER_BYTES:]), schemas[schema_id])
        latencies.append(append_ms - to_millis(record["ingest_time"]))
    consumer.close()
    if not latencies:
        sys.exit(f"{topic} holds no record")
    ordered = array("d", sorted(latencies))
    print(
        json.dumps(
            {
                "records": len(ordered),
                "p50_ms": nearest_rank(ordered, 0.50),
                "p95_ms": nearest_rank(ordered, 0.95),
                "p99_ms": nearest_rank(ordered, 0.99),
                "min_ms": ordered[0],
                "max_ms": ordered[-1],
            }
        )
    )


if __name__ == "__main__":
    main()
