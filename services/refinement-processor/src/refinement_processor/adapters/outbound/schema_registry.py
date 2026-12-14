"""The Schema Registry: the schema text and id the processor reads and writes with."""

from confluent_kafka.schema_registry import SchemaRegistryClient

from refinement_processor.adapters.confluent_wire import RegisteredSchema
from refinement_processor.settings import Settings


def _latest_schema(registry: SchemaRegistryClient, topic: str) -> RegisteredSchema:
    """The latest version of the subject `<topic>-value`.

    The subject must already be registered (scripts/cluster/deploy/schema_registry.py): the
    processor never registers a schema. A missing subject or an unreachable registry raises, which
    stops the process at start.
    """
    subject = f"{topic}-value"
    registered = registry.get_latest_version(subject)
    schema = registered.schema
    if registered.schema_id is None or schema is None or schema.schema_str is None:
        raise LookupError(f"the registry answered with no schema text or id for {subject}")
    return RegisteredSchema(registered.schema_id, schema.schema_str)


def latest_schema(settings: Settings, topic: str) -> RegisteredSchema:
    """The topic's latest value schema, asked by a client of its own.

    A client keeps the latest version it was first told (confluent-kafka 2.16, with no
    `cache.latest.ttl.sec`), so a shared one would answer a restarted query with that of its
    first start.
    """
    return _latest_schema(SchemaRegistryClient({"url": settings.schema_registry_url}), topic)


def raw_and_clean_schemas(settings: Settings) -> tuple[RegisteredSchema, RegisteredSchema]:
    registry = SchemaRegistryClient({"url": settings.schema_registry_url})
    return (
        _latest_schema(registry, settings.vehicle_position_topic),
        _latest_schema(registry, settings.clean_topic),
    )
