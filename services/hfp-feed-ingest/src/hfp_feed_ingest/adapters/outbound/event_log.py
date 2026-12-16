"""The event log: VehiclePosition and StopEvent records as Avro, and the dead-letter records as raw
bytes with headers, each handed to the shared keyed producer."""

from datetime import UTC
from enum import StrEnum
from typing import assert_never

from confluent_kafka.schema_registry.error import SchemaRegistryError
from confluent_kafka.serialization import MessageField, SerializationContext, SerializationError

from event_log_client.producer import AvroTopic, Headers, KeyedProducer
from hfp_feed_ingest.adapters.outbound.drop_reason import DropReason
from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.generated.events import StopEvent, VehiclePosition
from hfp_feed_ingest.log import LogEvent
from service_observability.log_line import log_event


class Header(StrEnum):
    """Header names stored with a record: never rename one."""

    REASON = "reason"
    MQTT_TOPIC = "mqtt_topic"
    INGEST_TIME = "ingest_time"
    PAYLOAD_BYTES = "payload_bytes"
    FEED_SOURCE = "feed_source"


def log_failed_delivery(reason: str) -> None:
    log_event(LogEvent.DELIVERY_FAILED, reason=reason)


def log_full_queue(key: str | None) -> None:
    log_event(LogEvent.RECORD_DROPPED, reason=DropReason.QUEUE_FULL, key=key or "")


class EventLogProducer:
    def __init__(
        self,
        producer: KeyedProducer,
        positions: AvroTopic,
        stop_events: AvroTopic,
        dlq_topic: str,
    ) -> None:
        self._producer = producer
        self._positions = positions
        self._stop_events = stop_events
        self._dlq_topic = dlq_topic

    def send(
        self, key: str, record: VehiclePosition | StopEvent, *, feed_source: FeedSourceEnum
    ) -> None:
        match record:
            case VehiclePosition():
                topic = self._positions
            case StopEvent():
                topic = self._stop_events
            case _:
                assert_never(record)
        try:
            value = topic.serialize_value(
                record.asdict(), SerializationContext(topic.name, MessageField.VALUE)
            )
        except (SerializationError, SchemaRegistryError) as error:
            log_event(
                LogEvent.RECORD_DROPPED,
                reason=DropReason.SERIALIZATION_FAILED,
                key=key,
                detail=str(error),
            )
            return
        headers: Headers = [(Header.FEED_SOURCE.value, feed_source.value.encode())]
        self._producer.produce(topic.name, key, value, headers)

    def send_rejected(self, dead_letter: DeadLetter) -> None:
        utc_time = dead_letter.ingest_time.astimezone(UTC).isoformat(timespec="milliseconds")
        texts = {
            Header.REASON: dead_letter.reason.value,
            Header.MQTT_TOPIC: dead_letter.mqtt_topic,
            Header.INGEST_TIME: utc_time.replace("+00:00", "Z"),
            Header.PAYLOAD_BYTES: str(dead_letter.payload_bytes),
        }
        headers: Headers = [(name.value, text.encode()) for name, text in texts.items()]
        self._producer.produce(self._dlq_topic, dead_letter.key, dead_letter.payload, headers)
