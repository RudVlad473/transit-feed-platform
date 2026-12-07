"""Kafka as a Structured Streaming source."""

from pyspark.sql import DataFrame, SparkSession

from refinement_processor.settings import MAX_OFFSETS_PER_TRIGGER, Settings


def read_raw_records(spark: SparkSession, settings: Settings) -> DataFrame:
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
