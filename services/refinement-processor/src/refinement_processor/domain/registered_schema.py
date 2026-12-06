"""A schema as the Schema Registry holds it: the text and the id a record's frame names."""

from dataclasses import dataclass


@dataclass(frozen=True)
class RegisteredSchema:
    schema_id: int
    schema_text: str
