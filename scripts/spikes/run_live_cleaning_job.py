"""SPIKE-06 throwaway: a representative live-cleaning job, not the processor.

Kafka source, 5-byte Confluent header strip, `from_avro` (PERMISSIVE), a per-Vehicle
`transformWithState` (Row API, RocksDB state) whose comparisons cost what the four cleaning rules
cost, `observe` counters, the record rebuilt with a literal `rule_version`, `to_avro`, the header
put back, Kafka sink. A StreamingQueryListener prints one JSON line per progress. Plan 02 of phase
3 deletes this file together with the rest of scripts/spikes/.

Everything is read from the environment: KAFKA_BOOTSTRAP_SERVERS, SCHEMA_REGISTRY_URL, INPUT_TOPIC,
OUTPUT_TOPIC, CHECKPOINT_DIR. It runs inside refinement-processor:dev, where pyspark is installed;
the repository's root environment does not have it.
"""

import json
import math
import os
import sys
from collections.abc import Iterator
from typing import Any

from confluent_kafka.schema_registry import SchemaRegistryClient
from pyspark.sql import Row, SparkSession
from pyspark.sql import functions as F  # noqa: N812  # pyspark's documented alias
from pyspark.sql.avro.functions import from_avro, to_avro
from pyspark.sql.streaming import (
    StatefulProcessor,
    StatefulProcessorHandle,
    StreamingQueryListener,
)
from pyspark.sql.types import (
    BinaryType,
    DoubleType,
    IntegerType,
    LongType,
    StringType,
    StructField,
    StructType,
)

MAX_EVENT_AHEAD_MS = 5_000
MAX_GAP_MS = 10_000
MAX_REPEAT_MS = 3_000
MAX_SPEED_MS = 60.0
METRES_PER_DEGREE = 111_195.0
RULE_VERSION = 1
HEADER_BYTES = 5
REASONS = ("duplicate", "not_newer", "repeated_position", "impossible_jump")

LAST_KEPT_SCHEMA = StructType(
    [
        StructField("last_raw_ms", LongType(), nullable=False),
        StructField("last_time_ms", LongType(), nullable=False),
        StructField("latitude", DoubleType(), nullable=True),
        StructField("longitude", DoubleType(), nullable=True),
    ]
)
OPERATOR_INPUT = ["key", "partition", "offset", "raw_ms", "time_ms", "lat", "lon", "value"]
OPERATOR_OUTPUT = StructType(
    [
        StructField("key", StringType(), nullable=False),
        StructField("value", BinaryType(), nullable=False),
        StructField("drop_reason", StringType(), nullable=True),
    ]
)


def drop_reason(
    last: tuple[int, int, float | None, float | None] | None,
    raw_ms: int,
    time_ms: int,
    lat: float | None,
    lon: float | None,
) -> str | None:
    """None when the report is kept; else the reason it is dropped."""
    if last is None:
        return None
    last_raw, last_time, last_lat, last_lon = last
    if raw_ms == last_raw:
        return "duplicate"
    if time_ms <= last_time:
        return "not_newer"
    elapsed_ms = time_ms - last_time
    if lat is None or lon is None or last_lat is None or last_lon is None:
        return None
    if lat == last_lat and lon == last_lon and elapsed_ms <= MAX_REPEAT_MS:
        return "repeated_position"
    if elapsed_ms <= MAX_GAP_MS:
        north = (lat - last_lat) * METRES_PER_DEGREE
        east = (lon - last_lon) * METRES_PER_DEGREE * math.cos(math.radians(last_lat))
        if math.hypot(north, east) / (elapsed_ms / 1000) > MAX_SPEED_MS:
            return "impossible_jump"
    return None


class CleanVehicleProcessor(StatefulProcessor):
    def init(self, handle: StatefulProcessorHandle) -> None:
        self._last = handle.getValueState("last_kept", LAST_KEPT_SCHEMA)

    def handleInputRows(  # noqa: N802  # the name pyspark's StatefulProcessor declares
        self,
        key: Any,
        rows: Iterator[Row],
        timerValues: Any,  # noqa: N803  # the parameter name pyspark's interface declares
    ) -> Iterator[Row]:
        stored = self._last.get() if self._last.exists() else None
        last = None if stored is None else tuple(stored)
        for row in sorted(rows, key=lambda r: (r["partition"], r["offset"])):
            reason = drop_reason(last, row["raw_ms"], row["time_ms"], row["lat"], row["lon"])
            if reason is None:
                last = (
                    row["raw_ms"],
                    row["time_ms"],
                    row["lat"] if row["lat"] is not None else (last[2] if last else None),
                    row["lon"] if row["lon"] is not None else (last[3] if last else None),
                )
            yield Row(key=row["key"], value=row["value"], drop_reason=reason)
        if last is not None:
            self._last.update(last)

    def close(self) -> None:
        return None


class ProgressListener(StreamingQueryListener):
    def onQueryStarted(self, event: Any) -> None:  # noqa: N802  # pyspark's listener interface
        emit({"event": "query_started", "id": str(event.id)})

    def onQueryProgress(self, event: Any) -> None:  # noqa: N802  # pyspark's listener interface
        progress = event.progress
        source = progress.sources[0] if progress.sources else None
        emit(
            {
                "event": "progress",
                "batch_id": progress.batchId,
                "input_rows": progress.numInputRows,
                "offsets_behind_latest": (
                    source.metrics.get("maxOffsetsBehindLatest") if source else None
                ),
                "duration_ms": dict(progress.durationMs),
                "observed": {name: row.asDict() for name, row in progress.observedMetrics.items()},
            }
        )

    def onQueryIdle(self, event: Any) -> None:  # noqa: N802  # pyspark's listener interface
        return None

    def onQueryTerminated(self, event: Any) -> None:  # noqa: N802  # pyspark's listener interface
        emit({"event": "query_terminated", "exception": event.exception})


def emit(line: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(line, default=str) + "\n")
    sys.stdout.flush()


def latest_subject(registry: SchemaRegistryClient, subject: str) -> tuple[int, str]:
    registered = registry.get_latest_version(subject)
    return registered.schema_id, registered.schema.schema_str


def main() -> None:
    servers = os.environ["KAFKA_BOOTSTRAP_SERVERS"]
    input_topic = os.environ["INPUT_TOPIC"]
    output_topic = os.environ["OUTPUT_TOPIC"]
    checkpoint = os.environ["CHECKPOINT_DIR"]
    registry = SchemaRegistryClient({"url": os.environ["SCHEMA_REGISTRY_URL"]})
    _, writer_schema = latest_subject(registry, f"{input_topic}-value")
    output_id, output_schema = latest_subject(registry, f"{output_topic}-value")
    frame_prefix = bytearray(b"\x00" + output_id.to_bytes(4, "big"))

    # The tuning ladder of the load run (D-12) changes one of these per run; the defaults are the
    # settings of the first run.
    master = os.environ.get("SPIKE_MASTER", "local[2]")
    shuffle_partitions = os.environ.get("SPIKE_SHUFFLE_PARTITIONS", "1")
    extra_conf = [
        pair.split("=", 1) for pair in os.environ.get("SPIKE_EXTRA_CONF", "").split(",") if pair
    ]

    builder = (
        SparkSession.builder.master(master)
        .appName("live-cleaning-spike")
        .config("spark.sql.shuffle.partitions", shuffle_partitions)
        .config(
            "spark.sql.streaming.stateStore.providerClass",
            "org.apache.spark.sql.execution.streaming.state.RocksDBStateStoreProvider",
        )
        .config("spark.ui.enabled", "false")
        .config("spark.sql.session.timeZone", "UTC")
        .config("spark.local.dir", "/tmp")  # noqa: S108  # the pod's writable emptyDir
        .config("spark.sql.warehouse.dir", "/tmp/spark-warehouse")  # noqa: S108  # same emptyDir
    )
    for key, value in extra_conf:
        builder = builder.config(key, value)
    spark = builder.getOrCreate()
    spark.streams.addListener(ProgressListener())

    raw = (
        spark.readStream.format("kafka")
        .option("kafka.bootstrap.servers", servers)
        .option("subscribe", input_topic)
        .option("startingOffsets", "earliest")
        .option("maxOffsetsPerTrigger", 10_000)
        .option("failOnDataLoss", "false")
        .load()
    )
    payload = F.col("value").substr(F.lit(HEADER_BYTES + 1), F.length("value") - HEADER_BYTES)
    decoded = raw.select(
        F.col("key").cast("string").alias("key"),
        F.col("partition"),
        F.col("offset"),
        F.col("value"),
        from_avro(payload, writer_schema, {"mode": "PERMISSIVE"}).alias("record"),
    ).where(F.col("record").isNotNull())
    ingest_ms = F.unix_millis("record.ingest_time")
    event_ms = F.unix_millis("record.event_time")
    narrowed = decoded.select(
        F.col("key"),
        F.col("partition"),
        F.col("offset"),
        event_ms.alias("raw_ms"),
        F.least(event_ms, ingest_ms + F.lit(MAX_EVENT_AHEAD_MS)).alias("time_ms"),
        F.col("record.latitude").alias("lat"),
        F.col("record.longitude").alias("lon"),
        F.col("value"),
    ).select(*OPERATOR_INPUT)

    judged = narrowed.groupBy("key").transformWithState(
        CleanVehicleProcessor(), OPERATOR_OUTPUT, outputMode="Append", timeMode="None"
    )
    counted = judged.observe(
        "cleaning",
        F.count(F.when(F.col("drop_reason").isNull(), 1)).alias("kept"),
        *[F.count(F.when(F.col("drop_reason") == reason, 1)).alias(reason) for reason in REASONS],
    )
    kept = counted.where(F.col("drop_reason").isNull())
    redecoded = kept.select(
        F.col("key"),
        from_avro(
            F.col("value").substr(F.lit(HEADER_BYTES + 1), F.length("value") - HEADER_BYTES),
            writer_schema,
            {"mode": "PERMISSIVE"},
        ).alias("record"),
    )
    clean_record = F.struct(
        *[F.col(f"record.{field.name}").alias(field.name) for field in raw_fields(writer_schema)],
        F.lit(RULE_VERSION).cast(IntegerType()).alias("rule_version"),
    )
    framed = F.concat(F.lit(frame_prefix), to_avro(clean_record, output_schema))
    query = (
        redecoded.select(F.col("key").cast("binary").alias("key"), framed.alias("value"))
        .writeStream.format("kafka")
        .outputMode("append")
        .option("kafka.bootstrap.servers", servers)
        .option("topic", output_topic)
        .option("checkpointLocation", checkpoint)
        .trigger(processingTime="1 second")
        .start()
    )
    emit(
        {
            "event": "started",
            "input_topic": input_topic,
            "output_topic": output_topic,
            "master": master,
            "shuffle_partitions": shuffle_partitions,
            "extra_conf": extra_conf,
            "submit_args": os.environ.get("PYSPARK_SUBMIT_ARGS"),
            "malloc_arena_max": os.environ.get("MALLOC_ARENA_MAX"),
        }
    )
    query.awaitTermination()


def raw_fields(schema_json: str) -> list[StructField]:
    """The field names of the raw record, in the order its schema declares them."""
    return [StructField(field["name"], StringType()) for field in json.loads(schema_json)["fields"]]


if __name__ == "__main__":
    main()
