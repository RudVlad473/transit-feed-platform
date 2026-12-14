"""Kafka as a Structured Streaming source, and the driver of the use case."""

from collections.abc import Callable

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.application.ports.inbound import ArchiveRecords, CleanPositions
from refinement_processor.application.ports.outbound import WriteHistory, WritePositions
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


def run_archive(
    spark: SparkSession,
    settings: Settings,
    topic: str,
    decode: Callable[[DataFrame], DataFrame],
    archive: ArchiveRecords,
    write: WriteHistory,
) -> StreamingQuery:
    """Drive the archive of one topic: read it, decode it, shape the rows and start the query."""
    return write(archive(decode(_read_archived_records(spark, settings, topic))))


def run(
    spark: SparkSession,
    settings: Settings,
    decode: Callable[[DataFrame], DataFrame],
    clean: CleanPositions,
    write: WritePositions,
) -> StreamingQuery:
    """Drive the use case: read the topic, decode it, clean it, write it, and start the one query.

    `write` starts the query on its writer (Spark starts a streaming query there), so the query it
    returns is the one returned here.
    """
    return write(clean(decode(_read_raw_records(spark, settings))))
