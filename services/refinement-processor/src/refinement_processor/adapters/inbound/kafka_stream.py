"""Kafka as a Structured Streaming source, its wire format decoded, and the driver of the use cases.

Spark's `from_avro` takes the plain Avro payload, so the 5 bytes of Confluent's header
(`event_log_client/confluent_wire.py`) are checked and cut off on the way in.
"""

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from event_log_client.confluent_wire import RegisteredSchema, header_bytes
from refinement_processor.adapters.sql_query import run_sql_file
from refinement_processor.application.ports.inbound import (
    ArchiveRecordsPort,
    CleanLivePositionsPort,
)
from refinement_processor.settings import ARCHIVE_MICRO_BATCH, MICRO_BATCH, Settings


def _read_raw_records(spark: SparkSession, settings: Settings) -> DataFrame:
    """The raw topic's records: `key`, `value`, `partition`, `offset` and Kafka's other columns.

    A new checkpoint starts at the newest offsets; an existing one resumes where it stopped. A
    deleted or expired offset is skipped, not fatal (the local Kafka is ephemeral).
    """
    return (
        spark.readStream.format("kafka")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("subscribe", settings.vehicle_position_topic)
        .option("startingOffsets", "latest")
        .option("failOnDataLoss", "false")
        .option("maxOffsetsPerTrigger", MICRO_BATCH.max_offsets)
        .load()
    )


def _read_archived_records(spark: SparkSession, settings: Settings, topic: str) -> DataFrame:
    """The topic's records with their `headers`.

    A new checkpoint takes everything the topic still holds; an existing one resumes where it
    stopped. A deleted or expired offset is skipped, not fatal (the local Kafka is ephemeral).
    """
    return (
        spark.readStream.format("kafka")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("subscribe", topic)
        .option("startingOffsets", "earliest")
        .option("failOnDataLoss", "false")
        .option("includeHeaders", "true")
        .option("maxOffsetsPerTrigger", ARCHIVE_MICRO_BATCH.max_offsets)
        .load()
    )


def decode_positions(frame: DataFrame, raw: RegisteredSchema) -> DataFrame:
    """The Kafka source's rows as the processor's input columns, plus `decodable`.

    A row is decodable when it has a key, starts with the zero byte and the id of `raw` (a record
    of any other id is not decoded) and the payload reads as the raw schema, whose
    required Event time is then not null.
    """
    return run_sql_file(
        frame.sparkSession,
        __file__,
        "decode_positions.sql",
        {"header": header_bytes(raw), "raw_schema": raw.schema_text},
        frame=frame,
    )


def decode_history(frame: DataFrame, raw: RegisteredSchema, topic_id: str) -> DataFrame:
    """The Kafka source's rows as the fields of `raw` and the archive's own columns.

    A record is decoded when it starts with the zero byte and the id of `raw` and its payload
    reads as that schema. Any other record has null fields and its value in `undecoded_value`.
    """
    return run_sql_file(
        frame.sparkSession,
        __file__,
        "decode_history.sql",
        {"header": header_bytes(raw), "raw_schema": raw.schema_text, "topic_id": topic_id},
        frame=frame,
    )


def run_archive(
    spark: SparkSession,
    settings: Settings,
    topic: str,
    raw: RegisteredSchema,
    topic_id: str,
    archive: ArchiveRecordsPort,
) -> StreamingQuery:
    """Read one topic, decode it, hand the frame to the archive use case and return its query."""
    return archive(decode_history(_read_archived_records(spark, settings, topic), raw, topic_id))


def run_live(
    spark: SparkSession,
    settings: Settings,
    raw: RegisteredSchema,
    clean: CleanLivePositionsPort,
) -> StreamingQuery:
    """Read the raw topic, decode it, hand the frame to the live use case and return its query.

    The use case's write port starts the query on its writer (Spark starts a streaming query
    there), so the query the use case answers with is the one returned here.
    """
    return clean(decode_positions(_read_raw_records(spark, settings), raw))
