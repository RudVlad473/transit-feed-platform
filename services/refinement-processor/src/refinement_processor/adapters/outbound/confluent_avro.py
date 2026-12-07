"""Encoding Confluent's wire format over Spark's Avro functions.

A Confluent record is a zero byte, the 4-byte big-endian id of the schema it was written with, and
the plain Avro payload. Spark's `to_avro` gives the plain payload, so the 5 bytes are put in front
of it on the way out.
"""

import json

from pyspark.sql import Column, DataFrame
from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents
from pyspark.sql.avro.functions import from_avro, to_avro

from refinement_processor.domain.cleaning_rules import RULE_VERSION
from refinement_processor.domain.registered_schema import RegisteredSchema

MAGIC_BYTE = b"\x00"


def _header(schema: RegisteredSchema) -> Column:
    return F.lit(bytearray(MAGIC_BYTE + schema.schema_id.to_bytes(4, "big")))


def encode_clean_records(
    frame: DataFrame, raw: RegisteredSchema, clean: RegisteredSchema
) -> DataFrame:
    """Rows of `key`, `payload` (a raw record) and `time_ms` as Kafka sink rows `key`, `value`.

    The record is the raw one with its Event time set to `time_ms` and `rule_version` added, so
    no other field changes.
    """
    record = from_avro(F.col("payload"), raw.schema_text)
    field_names: list[str] = [field["name"] for field in json.loads(raw.schema_text)["fields"]]
    columns = [
        F.timestamp_millis(F.col("time_ms")).alias(name)
        if name == "event_time"
        else record.getField(name).alias(name)
        for name in field_names
    ]
    clean_record = F.struct(*columns, F.lit(RULE_VERSION).alias("rule_version"))
    return frame.select(
        F.col("key"),
        F.concat(_header(clean), to_avro(clean_record, clean.schema_text)).alias("value"),
    )
