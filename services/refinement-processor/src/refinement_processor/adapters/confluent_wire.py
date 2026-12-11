"""Confluent's wire framing, shared by the decoding and the encoding side.

A Confluent record is a zero byte, the 4-byte big-endian id of the schema it was written with, and
the plain Avro payload.
"""

from dataclasses import dataclass

from pyspark.sql import Column
from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents

MAGIC_BYTE = b"\x00"


@dataclass(frozen=True)
class RegisteredSchema:
    """A schema as the Schema Registry holds it: the text and the id a record's frame names."""

    schema_id: int
    schema_text: str


def header_bytes(schema: RegisteredSchema) -> bytearray:
    """The bytes in front of every payload written with `schema`."""
    return bytearray(MAGIC_BYTE + schema.schema_id.to_bytes(4, "big"))


def header_column(schema: RegisteredSchema) -> Column:
    """`header_bytes` as a literal column."""
    return F.lit(header_bytes(schema))
