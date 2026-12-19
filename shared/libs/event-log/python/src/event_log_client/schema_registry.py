"""The Schema Registry: the schema text and id that records are read and written with."""

from confluent_kafka.schema_registry import SchemaRegistryClient

from event_log_client.confluent_wire import RegisteredSchema


def fetch_latest_schema(registry_url: str, topic: str) -> RegisteredSchema:
    """The latest version of the subject `<topic>-value`, asked by a client of its own.

    The subject must already be registered (shared/libs/schema-registry/python/schema_registry.py):
    the processor never registers a schema. A missing subject or an unreachable registry raises.

    A client keeps the latest version it was first told (confluent-kafka 2.16, with no
    `cache.latest.ttl.sec`), so a shared one would answer a restarted query with that of its
    first start.
    """
    subject = f"{topic}-value"
    registered = SchemaRegistryClient({"url": registry_url}).get_latest_version(subject)
    schema = registered.schema
    if registered.schema_id is None or schema is None or schema.schema_str is None:
        raise LookupError(f"the registry answered with no schema text or id for {subject}")
    return RegisteredSchema(registered.schema_id, schema.schema_str)
