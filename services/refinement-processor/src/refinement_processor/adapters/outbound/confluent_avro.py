"""Encoding Confluent's wire format over Spark's Avro functions.

Spark's `to_avro` gives the plain Avro payload, so Confluent's header
(`adapters/confluent_wire.py`) is put in front of it on the way out.
"""

from pyspark.sql import DataFrame

from refinement_processor.adapters.confluent_wire import RegisteredSchema, header_bytes
from refinement_processor.adapters.sql_query import run_sql_file
from refinement_processor.domain.cleaning_rules import RULE_VERSION


def encode_clean_records(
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
