"""The event log's producing side: the Kafka producer, records under text keys, and the serializer
of a record's value against the Schema Registry."""

from collections.abc import Callable
from dataclasses import dataclass

from confluent_kafka import KafkaError, Message, Producer
from confluent_kafka.schema_registry import Schema, SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroSerializer
from confluent_kafka.serialization import SerializationContext, StringSerializer

ValueSerializer = Callable[[object, SerializationContext | None], bytes | None]
# As wide as the client's own parameter: a narrower list type would not match it.
Headers = list[tuple[str, str | bytes | None]]

FULL_QUEUE_POLL_SECONDS = 1.0


@dataclass(frozen=True)
class AvroTopic:
    """A topic and the serializer for its value subject."""

    name: str
    serialize_value: ValueSerializer


def create_producer(bootstrap_servers: str) -> Producer:
    return Producer(
        {
            "bootstrap.servers": bootstrap_servers,
            # Must equal `producer_partitioner` in contracts/event-log.json.
            "partitioner": "murmur2_random",
            "acks": "all",
            "linger.ms": 5,
            "compression.type": "lz4",
        }
    )


def create_value_serializer(
    registry: SchemaRegistryClient, schema: str | Schema
) -> ValueSerializer:
    """An Avro serializer that writes with the subject's latest version and never registers one."""
    serializer: ValueSerializer = AvroSerializer(
        registry, schema, conf={"auto.register.schemas": False, "use.latest.version": True}
    )
    return serializer


class KeyedProducer:
    """Produces with one retry on a full queue and reads the delivery reports. What happens to a
    message is told to the callbacks."""

    def __init__(
        self,
        producer: Producer,
        *,
        on_produced: Callable[[], None],
        on_delivered: Callable[[], None],
        on_delivery_failed: Callable[[str], None],
        on_queue_full: Callable[[str | None], None],
    ) -> None:
        """`on_produced` runs when a message is handed to the client, `on_delivered` when a
        delivery report says the broker has it."""
        self._producer = producer
        self._serialize_key = StringSerializer()
        self._on_produced = on_produced
        self._on_delivered = on_delivered
        self._on_delivery_failed = on_delivery_failed
        self._on_queue_full = on_queue_full

    def produce(self, topic: str, key: str | None, value: bytes | None, headers: Headers) -> None:
        key_bytes = self._serialize_key(key)

        def produce_once() -> None:
            self._producer.produce(
                topic,
                key=key_bytes,
                value=value,
                headers=headers,
                on_delivery=self._report_delivery,
            )

        try:
            produce_once()
        except BufferError:
            # The local queue is full: serve delivery reports to free room, then try once more.
            self._producer.poll(FULL_QUEUE_POLL_SECONDS)
            try:
                produce_once()
            except BufferError:
                self._on_queue_full(key)
                return
        self._on_produced()
        self._producer.poll(0)

    def _report_delivery(self, error: KafkaError | None, message: Message) -> None:
        if error is None:
            self._on_delivered()
        else:
            self._on_delivery_failed(str(error))
