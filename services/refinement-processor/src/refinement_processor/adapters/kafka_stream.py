"""Kafka as a Structured Streaming source and sink."""

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.settings import MAX_OFFSETS_PER_TRIGGER, TRIGGER_INTERVAL, Settings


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


def write_clean_records(frame: DataFrame, settings: Settings) -> StreamingQuery:
    """Append the `key` and `value` rows to the Clean topic, a batch every trigger interval."""
    return (
        frame.writeStream.format("kafka")
        .outputMode("append")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("topic", settings.clean_topic)
        .option("checkpointLocation", settings.checkpoint_dir)
        .trigger(processingTime=TRIGGER_INTERVAL)
        .start()
    )
