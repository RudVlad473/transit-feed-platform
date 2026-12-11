"""The event log: keyed Avro records to Kafka, serialized against the Schema Registry, and the
dead-letter records, which are raw bytes with headers."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC
from enum import StrEnum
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

from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition
from hfp_feed_ingest.log import LogEvent, log_event
from hfp_feed_ingest.settings import FLUSH_SECONDS, POLL_ON_FULL_QUEUE_SECONDS, Settings


class DropReason(StrEnum):
    QUEUE_FULL = "queue_full"
    SERIALIZATION_FAILED = "serialization_failed"


class Header(StrEnum):
    """Header names stored with a dead-letter record: never rename one."""

    REASON = "reason"
    MQTT_TOPIC = "mqtt_topic"
    INGEST_TIME = "ingest_time"
    PAYLOAD_BYTES = "payload_bytes"


DeliveryCallback = Callable[[KafkaError | None, Message], None]
ValueSerializer = Callable[[object, SerializationContext | None], bytes | None]
# As wide as the client's own parameter: a narrower list type would not match it.
Headers = list[tuple[str, str | bytes | None]]


class Producing(Protocol):
    """What the Kafka client's `Producer` provides, named so a test can drive the branches
    (a full queue) that a healthy broker never reaches."""

    def produce(
        self,
        topic: str,
        *,
        key: bytes | None,
        value: bytes | None,
        headers: Headers | None,
        on_delivery: DeliveryCallback,
    ) -> None: ...

    def poll(self, timeout: float) -> int: ...

    def flush(self, timeout: float) -> int: ...


@dataclass(frozen=True)
class AvroTopic:
    """A topic and the serializer for its value subject."""

    name: str
    serialize_value: ValueSerializer


def _nothing() -> None:
    """The default for a callback nobody needs."""


def to_avro(normalized: VehiclePosition | StopEvent) -> dict[str, object]:
    return dict(normalized.asdict())


class EventLogProducer:
    def __init__(
        self,
        producer: Producing,
        topic: str,
        dlq_topic: str,
        serialize_value: ValueSerializer,
        on_produced: Callable[[], None] = _nothing,
        on_delivered: Callable[[], None] = _nothing,
        *,
        stop_events: AvroTopic | None = None,
    ) -> None:
        """`on_produced` runs when a message is handed to the producer, `on_delivered` when a
        delivery report says the broker has it; the health state reads both."""
        self._producer = producer
        self._positions = AvroTopic(topic, serialize_value)
        self._stop_events = stop_events
        self._dlq_topic = dlq_topic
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
        """Build the real producer and the registry-backed Avro serializers.

        The subject `<topic>-value` of each Avro topic must already be registered
        (scripts/cluster/deploy/manage_schema_registry.py): a producer cannot register an unreviewed
        schema. Fetching them here stops the process at start if a subject is missing or the
        registry unreachable; the cached version then survives a later registry restart.
        """
        registry = SchemaRegistryClient({"url": settings.schema_registry_url})
        registry.get_latest_version(f"{settings.vehicle_position_topic}-value")
        stop_event_subject = registry.get_latest_version(f"{settings.stop_event_topic}-value")
        conf = {"auto.register.schemas": False, "use.latest.version": True}
        serializer = AvroSerializer(
            registry, Path(settings.schema_path).read_text(encoding="utf-8"), conf=conf
        )
        stop_event_serializer = AvroSerializer(registry, stop_event_subject.schema, conf=conf)
        producer = Producer(
            {
                "bootstrap.servers": settings.kafka_bootstrap_servers,
                # Must equal `producer_partitioner` in contracts/event-log.json.
                "partitioner": "murmur2_random",
                "acks": "all",
                "linger.ms": 5,
                "compression.type": "lz4",
            }
        )
        return cls(
            producer,
            settings.vehicle_position_topic,
            settings.dlq_topic,
            serializer,
            on_produced,
            on_delivered,
            stop_events=AvroTopic(settings.stop_event_topic, stop_event_serializer),
        )

    def send_stop_event(self, key: str, stop_event: StopEvent) -> None:
        if self._stop_events is None:
            raise RuntimeError("this producer was built without a stop-event topic")
        self._send_avro(self._stop_events, key, to_avro(stop_event))

    def send(self, key: str, vehicle_position: VehiclePosition) -> None:
        self._send_avro(self._positions, key, to_avro(vehicle_position))

    def _send_avro(self, topic: AvroTopic, key: str, avro_record: dict[str, object]) -> None:
        try:
            value = topic.serialize_value(
                avro_record, SerializationContext(topic.name, MessageField.VALUE)
            )
        except (SerializationError, SchemaRegistryError) as error:
            log_event(
                LogEvent.RECORD_DROPPED,
                reason=DropReason.SERIALIZATION_FAILED,
                key=key,
                detail=str(error),
            )
            return
        self._produce(topic.name, key, value)

    def send_rejected(self, dead_letter: DeadLetter) -> None:
        utc_time = dead_letter.ingest_time.astimezone(UTC).isoformat(timespec="milliseconds")
        texts = {
            Header.REASON: dead_letter.reason.value,
            Header.MQTT_TOPIC: dead_letter.mqtt_topic,
            Header.INGEST_TIME: utc_time.replace("+00:00", "Z"),
            Header.PAYLOAD_BYTES: str(dead_letter.payload_bytes),
        }
        headers: Headers = [(name.value, text.encode()) for name, text in texts.items()]
        self._produce(self._dlq_topic, dead_letter.key, dead_letter.payload, headers)

    def flush(self) -> None:
        self._producer.flush(FLUSH_SECONDS)

    def _produce(
        self,
        topic: str,
        key: str | None,
        value: bytes | None,
        headers: Headers | None = None,
    ) -> None:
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
            self._producer.poll(POLL_ON_FULL_QUEUE_SECONDS)
            try:
                produce_once()
            except BufferError:
                log_event(LogEvent.RECORD_DROPPED, reason=DropReason.QUEUE_FULL, key=key or "")
                return
        self._on_produced()
        self._producer.poll(0)

    def _report_delivery(self, error: KafkaError | None, message: Message) -> None:
        if error is None:
            self._on_delivered()
        else:
            log_event(LogEvent.DELIVERY_FAILED, reason=str(error))
