"""Kafka as a Structured Streaming sink, and the wire format of what goes into it.

Spark's `to_avro` gives the plain Avro payload, so Confluent's header
(`event_log_client/confluent_wire.py`) is put in front of it on the way out.
"""

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

from event_log_client.confluent_wire import RegisteredSchema, header_bytes
from refinement_processor.adapters.sql_query import run_sql_file
from refinement_processor.domain.cleaning_rules import RULE_VERSION
from refinement_processor.settings import LIVE_QUERY_NAME, MICRO_BATCH, Settings


def encode_clean_positions(
    frame: DataFrame, raw: RegisteredSchema, clean: RegisteredSchema
) -> DataFrame:
    """Rows of `key`, `payload` (a raw record) and `time_ms` as Kafka sink rows `key`, `value`.

    The record is the raw one with its Event time set to `time_ms` and `rule_version` added, so
    no other field changes.
    """
    return run_sql_file(
        frame.sparkSession,
        __file__,
        "encode_clean_records.sql",
        {
            "header": header_bytes(clean),
            "raw_schema": raw.schema_text,
            "clean_schema": clean.schema_text,
            "rule_version": RULE_VERSION,
        },
        kept=frame,
    )


def write_clean_positions(
    kept: DataFrame, settings: Settings, raw: RegisteredSchema, clean_schema: RegisteredSchema
) -> StreamingQuery:
    """Append the kept reports to the Clean topic, a batch every trigger interval."""
    return (
        encode_clean_positions(kept, raw, clean_schema)
        .writeStream.queryName(LIVE_QUERY_NAME)
        .format("kafka")
        .outputMode("append")
        .option("kafka.bootstrap.servers", settings.kafka_bootstrap_servers)
        .option("topic", settings.clean_topic)
        .option("checkpointLocation", settings.checkpoint_dir)
        .trigger(processingTime=MICRO_BATCH.trigger_interval)
        .start()
    )
