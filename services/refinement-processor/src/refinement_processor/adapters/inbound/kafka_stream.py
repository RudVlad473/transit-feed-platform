"""Kafka as a Structured Streaming source, and the driver of the use case."""

from collections.abc import Callable

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.application.ports.inbound import CleanPositions
from refinement_processor.application.ports.outbound import WritePositions
from refinement_processor.settings import MAX_OFFSETS_PER_TRIGGER, Settings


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
        .option("maxOffsetsPerTrigger", MAX_OFFSETS_PER_TRIGGER)
        .load()
    )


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
