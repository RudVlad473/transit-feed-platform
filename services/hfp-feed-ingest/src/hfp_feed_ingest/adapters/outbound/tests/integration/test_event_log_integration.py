"""EventLogProducer against a real Kafka and Schema Registry: what each topic holds afterwards."""

import time
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime

import pytest
from confluent_kafka import Consumer, Message, Producer, TopicPartition
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroDeserializer, AvroSerializer
from confluent_kafka.serialization import MessageField, SerializationContext

from hfp_feed_ingest.adapters.outbound.event_log import (
    AvroTopic,
    EventLogProducer,
    ValueSerializer,
)
from hfp_feed_ingest.adapters.outbound.tests.event_log_samples import (
    DEAD_LETTER,
    DLQ_TOPIC,
    INTEGER_SERIALIZER,
    KEY,
    TOPIC,
    VEHICLE_POSITION,
)
from hfp_feed_ingest.adapters.outbound.tests.log_lines import log_lines
from hfp_feed_ingest.application.accept import AcceptedStopEvent, accept
from hfp_feed_ingest.application.normalize import normalize_stop
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.generated.events import StopEvent
from hfp_feed_ingest.settings import Settings
from hfp_feed_ingest.tests.hsl_example import (
    VEHICLE_POSITION_SCHEMA,
    example_stop_payload,
    example_stop_topic,
    fixed_clock,
)


def departure() -> StopEvent:
    accepted = accept(example_stop_topic("dep"), example_stop_payload("DEP"))
    assert isinstance(accepted, AcceptedStopEvent)
    return normalize_stop(accepted, fixed_clock)


STOP_EVENT_TOPIC = "hfp.stop-event.v1"
STOP_EVENT = departure()
TIMEOUT_SECONDS = 30

DEAD_LETTER_HEADERS = [
    ("reason", b"json_decode_error"),
    ("mqtt_topic", b"/hfp/v2/x"),
    ("ingest_time", b"2026-12-07T18:00:00.123Z"),
    ("payload_bytes", b"9000"),
]


@pytest.fixture
def event_log_settings(
    kafka_bootstrap: str,
    registry_url: str,
    vehicle_position_topic: str,
    stop_event_topic: str,
    dlq_topic: str,
) -> Settings:
    return Settings(
        kafka_bootstrap_servers=kafka_bootstrap,
        schema_registry_url=registry_url,
        vehicle_position_topic=vehicle_position_topic,
        stop_event_topic=stop_event_topic,
        dlq_topic=dlq_topic,
        schema_path=str(VEHICLE_POSITION_SCHEMA),
    )


@pytest.fixture
def reader(kafka_bootstrap: str) -> Iterator[Consumer]:
    consumer = Consumer(
        {
            "bootstrap.servers": kafka_bootstrap,
            "group.id": "event-log-test",
            "enable.auto.commit": False,
        }
    )
    try:
        yield consumer
    finally:
        consumer.close()


def end_offset(reader: Consumer, topic: str) -> int:
    _, end = reader.get_watermark_offsets(TopicPartition(topic, 0), timeout=TIMEOUT_SECONDS)
    return int(end)


def messages_since(reader: Consumer, topic: str, start: int) -> list[Message]:
    """The messages of the topic's one partition, from offset `start` to its end."""
    count = end_offset(reader, topic) - start
    reader.assign([TopicPartition(topic, 0, start)])
    deadline = time.monotonic() + TIMEOUT_SECONDS
    messages: list[Message] = []
    while len(messages) < count:
        assert time.monotonic() < deadline, f"read {len(messages)} of {count} messages of {topic}"
        message = reader.poll(0.2)
        if message is not None:
            assert message.error() is None, message.error()
            messages.append(message)
    return messages


def decoded(registry_url: str, topic: str, message: Message) -> object:
    deserialize = AvroDeserializer(SchemaRegistryClient({"url": registry_url}))
    return deserialize(message.value(), SerializationContext(topic, MessageField.VALUE))


def registered_serializer(registry_url: str, topic: str) -> ValueSerializer:
    registry = SchemaRegistryClient({"url": registry_url})
    serializer: ValueSerializer = AvroSerializer(
        registry,
        registry.get_latest_version(f"{topic}-value").schema,
        conf={"auto.register.schemas": False, "use.latest.version": True},
    )
    return serializer


def test_a_position_report_is_recorded_under_the_vehicle_key_as_the_avro_record_of_its_topic(
    event_log_settings: Settings, reader: Consumer, registry_url: str
) -> None:
    producer = EventLogProducer.from_settings(event_log_settings)
    start = end_offset(reader, TOPIC)

    producer.send(KEY, VEHICLE_POSITION, feed_source=FeedSourceEnum.TEST)

    producer.flush()
    [message] = messages_since(reader, TOPIC, start)
    assert message.key() == b"0055/01216"
    assert message.headers() == [("feed_source", b"test")]
    assert decoded(registry_url, "hfp.vehicle-position.v1", message) == {
        "operator_id": "0055",
        "vehicle_number": "01216",
        "operating_contractor_id": 12,
        "mode": "bus",
        "route_id": "1069",
        "designation": "551",
        "direction": 0,
        "headsign": "Malmi",
        "operating_day": date(2019, 5, 23),
        "start_time": "13:40",
        "stop_id": None,
        "event_time": datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC),
        "ingest_time": datetime(2026, 11, 25, 12, 0, 0, tzinfo=UTC),
        "latitude": 24.9435,
        "longitude": 60.1967,
        "heading_degrees": 354,
        "speed_ms": 12.5,
        "delay_seconds": -600,
    }


def test_a_stop_event_is_recorded_on_its_own_topic_as_the_avro_record_of_that_topic(
    event_log_settings: Settings, reader: Consumer, registry_url: str
) -> None:
    producer = EventLogProducer.from_settings(event_log_settings)
    start = end_offset(reader, STOP_EVENT_TOPIC)
    position_start = end_offset(reader, TOPIC)

    producer.send_stop_event(KEY, STOP_EVENT, feed_source=FeedSourceEnum.LIVE)

    producer.flush()
    [message] = messages_since(reader, STOP_EVENT_TOPIC, start)
    assert message.key() == b"0055/01216"
    assert message.headers() == [("feed_source", b"live")]
    assert decoded(registry_url, "hfp.stop-event.v1", message) == {
        "event_type": "DEP",
        "operator_id": "0055",
        "vehicle_number": "01216",
        "operating_contractor_id": 12,
        "mode": "bus",
        "route_id": "1069",
        "designation": "551",
        "direction": 0,
        "headsign": "Malmi",
        "operating_day": date(2019, 5, 23),
        "start_time": "13:40",
        "stop_id": "1040129",
        "event_time": datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC),
        "ingest_time": datetime(2026, 11, 25, 12, 0, 0, tzinfo=UTC),
        "scheduled_time": datetime(2026, 12, 7, 18, 1, 30, tzinfo=UTC),
        "delay_seconds": -600,
        "latitude": 24.9435,
        "longitude": 60.1967,
    }
    assert messages_since(reader, TOPIC, position_start) == []


@pytest.mark.parametrize(("key", "key_bytes"), [(KEY, b"0055/01216"), (None, None)])
def test_a_rejected_message_is_produced_to_the_dead_letter_topic_unserialized(
    event_log_settings: Settings, reader: Consumer, key: str | None, key_bytes: bytes | None
) -> None:
    producer = EventLogProducer.from_settings(event_log_settings)
    start = end_offset(reader, DLQ_TOPIC)

    producer.send_rejected(replace(DEAD_LETTER, key=key))

    producer.flush()
    [message] = messages_since(reader, DLQ_TOPIC, start)
    assert (message.key(), message.value()) == (key_bytes, b"not json")
    assert message.headers() == DEAD_LETTER_HEADERS


def test_a_record_whose_subject_is_not_registered_is_dropped_logged_and_not_fatal(
    kafka_bootstrap: str, registry_url: str, capsys: pytest.CaptureFixture[str]
) -> None:
    events: list[str] = []
    serializer: ValueSerializer = AvroSerializer(
        SchemaRegistryClient({"url": registry_url}),
        VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8"),
        conf={"auto.register.schemas": False, "use.latest.version": True},
    )
    producer = EventLogProducer(
        Producer({"bootstrap.servers": kafka_bootstrap}),
        "hfp.unregistered.v1",
        DLQ_TOPIC,
        serializer,
        on_produced=lambda: events.append("produced"),
    )

    producer.send(KEY, VEHICLE_POSITION, feed_source=FeedSourceEnum.TEST)
    producer.send(KEY, VEHICLE_POSITION, feed_source=FeedSourceEnum.TEST)

    assert events == []
    lines = log_lines(capsys.readouterr().out)
    refusal = "Subject 'hfp.unregistered.v1-value' not found. (HTTP status code 404, SR code 40401)"
    assert [(line["event"], line["reason"], line["key"], line["detail"]) for line in lines] == [
        ("record_dropped", "serialization_failed", "0055/01216", refusal)
    ] * 2


def client_that_delivers_late(kafka_bootstrap: str, queue_limit: int = 100) -> Producer:
    """A client that holds a message back before it sends it, so that a case can tell a poll
    that waits for the delivery report from one that does not."""
    return Producer(
        {
            "bootstrap.servers": kafka_bootstrap,
            "linger.ms": 500,
            "queue.buffering.max.messages": queue_limit,
        }
    )


def fill(client: Producer) -> None:
    """Take the one place in the queue with a message the broker does not get at once."""
    # Connected, and the topic created, before the message that is timed.
    client.produce("event-log-test.filler", value=b"connects")
    client.flush(TIMEOUT_SECONDS)
    client.produce("event-log-test.filler", value=b"fills the queue")


def test_a_full_queue_is_polled_and_retried_once_and_the_message_is_produced(
    kafka_bootstrap: str, registry_url: str, reader: Consumer, vehicle_position_topic: str
) -> None:
    client = client_that_delivers_late(kafka_bootstrap, queue_limit=1)
    serializer = registered_serializer(registry_url, vehicle_position_topic)
    producer = EventLogProducer(client, vehicle_position_topic, DLQ_TOPIC, serializer)
    start = end_offset(reader, vehicle_position_topic)
    fill(client)

    producer.send(KEY, VEHICLE_POSITION, feed_source=FeedSourceEnum.TEST)

    producer.flush()
    [message] = messages_since(reader, vehicle_position_topic, start)
    assert message.key() == b"0055/01216"


def test_a_stop_event_meeting_a_full_queue_is_polled_and_retried(
    kafka_bootstrap: str, registry_url: str, reader: Consumer, stop_event_topic: str
) -> None:
    client = client_that_delivers_late(kafka_bootstrap, queue_limit=1)
    stop_events = AvroTopic(stop_event_topic, registered_serializer(registry_url, stop_event_topic))
    producer = EventLogProducer(
        client, TOPIC, DLQ_TOPIC, INTEGER_SERIALIZER, stop_events=stop_events
    )
    start = end_offset(reader, stop_event_topic)
    fill(client)

    producer.send_stop_event(KEY, STOP_EVENT, feed_source=FeedSourceEnum.LIVE)

    producer.flush()
    [message] = messages_since(reader, stop_event_topic, start)
    assert message.key() == b"0055/01216"


def test_a_dead_letter_meeting_a_full_queue_is_polled_and_retried_with_its_headers(
    kafka_bootstrap: str, reader: Consumer, dlq_topic: str
) -> None:
    client = client_that_delivers_late(kafka_bootstrap, queue_limit=1)
    producer = EventLogProducer(client, TOPIC, dlq_topic, INTEGER_SERIALIZER)
    start = end_offset(reader, dlq_topic)
    fill(client)

    producer.send_rejected(DEAD_LETTER)

    producer.flush()
    [message] = messages_since(reader, dlq_topic, start)
    assert message.headers() == DEAD_LETTER_HEADERS


def test_a_message_is_reported_as_produced_without_waiting_for_its_delivery(
    kafka_bootstrap: str, dlq_topic: str
) -> None:
    events: list[str] = []
    producer = EventLogProducer(
        client_that_delivers_late(kafka_bootstrap),
        TOPIC,
        dlq_topic,
        INTEGER_SERIALIZER,
        on_produced=lambda: events.append("produced"),
        on_delivered=lambda: events.append("delivered"),
    )

    producer.send_rejected(DEAD_LETTER)

    assert events == ["produced"]
    # Delivered before the case ends, or it lands in the topic while a later case is counting.
    producer.flush()


def test_flush_waits_for_the_delivery_which_is_reported_apart_from_the_produce(
    kafka_bootstrap: str, dlq_topic: str
) -> None:
    events: list[str] = []
    producer = EventLogProducer(
        client_that_delivers_late(kafka_bootstrap),
        TOPIC,
        dlq_topic,
        INTEGER_SERIALIZER,
        on_produced=lambda: events.append("produced"),
        on_delivered=lambda: events.append("delivered"),
    )
    producer.send_rejected(DEAD_LETTER)

    producer.flush()

    assert events == ["produced", "delivered"]


def test_a_successful_delivery_is_not_logged(
    kafka_bootstrap: str, dlq_topic: str, capsys: pytest.CaptureFixture[str]
) -> None:
    events: list[str] = []
    producer = EventLogProducer(
        Producer({"bootstrap.servers": kafka_bootstrap}),
        TOPIC,
        dlq_topic,
        INTEGER_SERIALIZER,
        on_delivered=lambda: events.append("delivered"),
    )
    producer.send_rejected(DEAD_LETTER)

    producer.flush()

    assert events == ["delivered"]
    assert capsys.readouterr().out == ""
