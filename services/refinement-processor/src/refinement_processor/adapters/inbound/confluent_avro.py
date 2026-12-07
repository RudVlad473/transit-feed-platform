"""Decoding Confluent's wire format over Spark's Avro functions.

A Confluent record is a zero byte, the 4-byte big-endian id of the schema it was written with, and
the plain Avro payload. Spark's `from_avro` takes the plain payload, so the 5 bytes are checked
and cut off on the way in.
"""

from pyspark.sql import Column, DataFrame
from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents
from pyspark.sql.avro.functions import from_avro

from refinement_processor.domain.registered_schema import RegisteredSchema

MAGIC_BYTE = b"\x00"
HEADER_LENGTH = 5
# A bad payload becomes a record of nulls instead of failing the query.
PERMISSIVE = {"mode": "PERMISSIVE"}


def _header(schema: RegisteredSchema) -> Column:
    return F.lit(bytearray(MAGIC_BYTE + schema.schema_id.to_bytes(4, "big")))


def decode_positions(frame: DataFrame, raw: RegisteredSchema) -> DataFrame:
    """The Kafka source's rows as the processor's input columns, plus `decodable`.

    A row is decodable when it has a key, starts with the zero byte and the id of `raw` (a record
    of any other id is not decoded) and the payload reads as the raw schema, whose
    required Event time is then not null.
    """
    value = F.col("value")
    framed = (
        value.isNotNull()
        & (F.length(value) > HEADER_LENGTH)
        & (value.substr(F.lit(1), F.lit(HEADER_LENGTH)) == _header(raw))
    )
    payload = value.substr(F.lit(HEADER_LENGTH + 1), F.length(value) - HEADER_LENGTH)
    record = from_avro(payload, raw.schema_text, PERMISSIVE)
    return frame.select(
        F.col("key"),
        F.col("partition"),
        F.col("offset"),
        payload.alias("payload"),
        framed.alias("framed"),
        record.alias("record"),
    ).select(
        F.col("key"),
        F.col("partition"),
        F.col("offset"),
        F.col("payload"),
        (
            F.col("key").isNotNull()
            & F.col("framed")
            & F.col("record").getField("event_time").isNotNull()
        ).alias("decodable"),
        F.unix_millis(F.col("record").getField("event_time")).alias("event_ms"),
        F.unix_millis(F.col("record").getField("ingest_time")).alias("ingest_ms"),
        F.col("record").getField("latitude").alias("latitude"),
        F.col("record").getField("longitude").alias("longitude"),
    )
