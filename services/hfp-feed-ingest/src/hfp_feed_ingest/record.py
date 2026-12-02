"""The `record` stage: a VehiclePosition becomes a keyed Avro record on the event log."""

from collections.abc import Callable
from pathlib import Path
from typing import Protocol, Self

from confluent_kafka import KafkaError, Message, Producer
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroSerializer
from confluent_kafka.schema_registry.error import SchemaRegistryError
from confluent_kafka.serialization import (
    MessageField,
    SerializationContext,
    SerializationError,
    StringSerializer,
)

from hfp_feed_ingest.generated.events import VehiclePosition
from hfp_feed_ingest.log import log_event
from hfp_feed_ingest.settings import Settings

DeliveryCallback = Callable[[KafkaError | None, Message], None]
ValueSerializer = Callable[[object, SerializationContext | None], bytes | None]

POLL_ON_FULL_QUEUE_SECONDS = 1.0
FLUSH_SECONDS = 10.0


# One-way door (ADR 0001, domain ADR 0001): a different key re-places every Vehicle's records
# on other partitions and breaks per-Vehicle ordering for data already in the topic.
def record_key(operator_id: str, vehicle_number: str) -> str:
    return f"{operator_id}/{vehicle_number}"


def to_avro(vehicle_position: VehiclePosition) -> dict[str, object]:
    return dict(vehicle_position.asdict())


class Producing(Protocol):
    """What the Kafka client's `Producer` provides, named so a test can drive the branches
    (a full queue) that a healthy broker never reaches."""

    def produce(
        self, topic: str, *, key: bytes | None, value: bytes | None, on_delivery: DeliveryCallback
    ) -> None: ...

    def poll(self, timeout: float) -> int: ...

    def flush(self, timeout: float) -> int: ...


def _nothing() -> None:
    """The default for a callback nobody needs."""


class Recorder:
    def __init__(
        self,
        producer: Producing,
        topic: str,
        serialize_value: ValueSerializer,
        on_produced: Callable[[], None] = _nothing,
        on_delivered: Callable[[], None] = _nothing,
    ) -> None:
        """`on_produced` runs when a message is handed to the producer, `on_delivered` when a
        delivery report says the broker has it; the health state reads both."""
        self._producer = producer
        self._topic = topic
        self._serialize_value = serialize_value
        self._serialize_key = StringSerializer()
        self._on_produced = on_produced
        self._on_delivered = on_delivered

    @classmethod
    def from_settings(
        cls,
        settings: Settings,
        on_produced: Callable[[], None] = _nothing,
        on_delivered: Callable[[], None] = _nothing,
    ) -> Self:
        """Build the real producer and the registry-backed Avro serializer.

        The subject `<topic>-value` must already be registered (scripts/cluster/
        manage_schema_registry.py does it): a producer cannot register an unreviewed schema
        (T-01-21). Fetching the latest version here makes a missing subject or an unreachable
        registry stop the process at start. The serializer then caches that version for good, so
        a registry restart later cannot reach a running service.
        """
        registry = SchemaRegistryClient({"url": settings.schema_registry_url})
        registry.get_latest_version(f"{settings.vehicle_position_topic}-value")
        serializer = AvroSerializer(
            registry,
            Path(settings.schema_path).read_text(encoding="utf-8"),
            conf={"auto.register.schemas": False, "use.latest.version": True},
        )
        producer = Producer(
            {
                "bootstrap.servers": settings.kafka_bootstrap_servers,
                # The value of `producer_partitioner` in contracts/event-log.json; plan 01-15's
                # check holds the two together.
                "partitioner": "murmur2_random",
                "acks": "all",
                "linger.ms": 5,
                "compression.type": "lz4",
            }
        )
        return cls(producer, settings.vehicle_position_topic, serializer, on_produced, on_delivered)

    def record(self, vehicle_position: VehiclePosition) -> None:
        key = record_key(vehicle_position.operator_id, vehicle_position.vehicle_number)
        try:
            value = self._serialize_value(
                to_avro(vehicle_position), SerializationContext(self._topic, MessageField.VALUE)
            )
        except (SerializationError, SchemaRegistryError) as error:
            log_event("record_dropped", reason="serialization_failed", key=key, detail=str(error))
            return
        self._produce(key, value)

    def flush(self) -> None:
        self._producer.flush(FLUSH_SECONDS)

    def _produce(self, key: str, value: bytes | None) -> None:
        key_bytes = self._serialize_key(key)

        def send() -> None:
            self._producer.produce(
                self._topic, key=key_bytes, value=value, on_delivery=self._report_delivery
            )

        try:
            send()
        except BufferError:
            # The local queue is full: serve delivery reports to free room, then try once more.
            self._producer.poll(POLL_ON_FULL_QUEUE_SECONDS)
            try:
                send()
            except BufferError:
                log_event("record_dropped", reason="queue_full", key=key)
                return
        self._on_produced()
        self._producer.poll(0)

    def _report_delivery(self, error: KafkaError | None, message: Message) -> None:
        if error is None:
            self._on_delivered()
        else:
            log_event("delivery_failed", reason=str(error))
