"""Decoding Confluent's wire format over Spark's Avro functions.

Spark's `from_avro` takes the plain Avro payload, so the 5 bytes of Confluent's header
(`adapters/confluent_wire.py`) are checked and cut off on the way in.
"""

from pyspark.sql import DataFrame

from refinement_processor.adapters.confluent_wire import RegisteredSchema, header_bytes
from refinement_processor.adapters.sql_query import run_sql_file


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
