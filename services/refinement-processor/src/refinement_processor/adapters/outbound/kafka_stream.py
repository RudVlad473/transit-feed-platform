"""Kafka as a Structured Streaming sink."""

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.settings import LIVE_QUERY_NAME, MICRO_BATCH, Settings


def write_clean_records(frame: DataFrame, settings: Settings) -> StreamingQuery:
    """Append the `key` and `value` rows to the Clean topic, a batch every trigger interval."""
    return (
        frame.writeStream.queryName(LIVE_QUERY_NAME)
        .format("kafka")
        .outputMode("append")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("topic", settings.clean_topic)
        .option("checkpointLocation", settings.checkpoint_dir)
        .trigger(processingTime=MICRO_BATCH.trigger_interval)
        .start()
    )
