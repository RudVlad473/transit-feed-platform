"""EventLogProducer: its three named outcomes (produced, dropped on a full queue, dropped on a
serialization failure), its two health hooks and its flush.

The Kafka and registry hop is exercised for real by tests/test_service_integration.py; the stub
producer here only drives the retry and drop branches that a healthy broker never reaches.
"""

import json
from collections.abc import Callable
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from typing import TypedDict

import pytest
from confluent_kafka import KafkaError, Message
from confluent_kafka.schema_registry.error import SchemaRegistryError
from confluent_kafka.serialization import MessageField, SerializationContext, SerializationError

from hfp_feed_ingest.adapters.outbound.event_log import AvroTopic, EventLogProducer, Headers
from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.domain.parse_failure import FailureReason

TOPIC = "hfp.vehicle-position.v1"
DLQ_TOPIC = "hfp.dlq.v1"
KEY = "0055/01216"
AVRO_RECORD: dict[str, object] = {"operator_id": "0055", "vehicle_number": "01216"}

# What librdkafka prints for a delivery that timed out: the reason the log must carry as is.
TIMED_OUT_REASON = 'KafkaError{code=_MSG_TIMED_OUT,val=-192,str="Local: Message timed out"}'


class StubProducer:
    def __init__(self, buffer_errors: int = 0) -> None:
        self.buffer_errors_left = buffer_errors
        self.produced: list[tuple[str, bytes | None, bytes | None]] = []
        self.headers: list[Headers | None] = []
        self.polls: list[float] = []
        self.flushes: list[float] = []

    def produce(
        self,
        topic: str,
        *,
        key: bytes | None,
        value: bytes | None,
        headers: Headers | None,
        on_delivery: Callable[[KafkaError | None, Message], None],
    ) -> None:
        if self.buffer_errors_left > 0:
            self.buffer_errors_left -= 1
            raise BufferError
        self.produced.append((topic, key, value))
        self.headers.append(headers)

    def poll(self, timeout: float) -> int:
        self.polls.append(timeout)
        return 0

    def flush(self, timeout: float) -> int:
        self.flushes.append(timeout)
        return 0


def serialize_to_fixed_bytes(record: object, context: SerializationContext | None) -> bytes | None:
    return b"avro-bytes"


def raising(error: Exception) -> Callable[[object, SerializationContext | None], bytes | None]:
    def serialize(record: object, context: SerializationContext | None) -> bytes | None:
        raise error

    return serialize


def log_lines(captured: str) -> list[dict[str, str]]:
    return [json.loads(line) for line in captured.splitlines()]


class Hooks(TypedDict, total=False):
    on_produced: Callable[[], None]
    on_delivered: Callable[[], None]


def capture_deliveries(
    hooks: Hooks,
) -> tuple[EventLogProducer, list[Callable[[KafkaError | None, Message], None]]]:
    deliveries: list[Callable[[KafkaError | None, Message], None]] = []

    class CapturingProducer(StubProducer):
        def produce(
            self,
            topic: str,
            *,
            key: bytes | None,
            value: bytes | None,
            headers: Headers | None,
            on_delivery: Callable[[KafkaError | None, Message], None],
        ) -> None:
            deliveries.append(on_delivery)
            super().produce(topic, key=key, value=value, headers=headers, on_delivery=on_delivery)

    producer = EventLogProducer(
        CapturingProducer(), TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes, **hooks
    )
    return producer, deliveries


def test_the_producer_produces_the_serialized_record_under_the_vehicle_key() -> None:
    stub = StubProducer()
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes)

    producer.send(KEY, AVRO_RECORD)

    assert stub.produced == [(TOPIC, b"0055/01216", b"avro-bytes")]


def test_the_producer_serializes_the_avro_dict_in_a_value_context_for_its_topic() -> None:
    seen: list[tuple[object, SerializationContext | None]] = []

    def serialize(record: object, context: SerializationContext | None) -> bytes | None:
        seen.append((record, context))
        return b"x"

    producer = EventLogProducer(StubProducer(), TOPIC, DLQ_TOPIC, serialize)

    producer.send(KEY, AVRO_RECORD)

    [(record, context)] = seen
    assert isinstance(record, dict)
    assert (record["operator_id"], record["vehicle_number"]) == ("0055", "01216")
    assert context is not None
    assert (context.topic, context.field) == (TOPIC, MessageField.VALUE)


def test_the_producer_polls_for_delivery_reports_after_each_produce() -> None:
    stub = StubProducer()
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes)

    producer.send(KEY, AVRO_RECORD)

    assert stub.polls == [0]


def test_a_full_queue_is_polled_and_retried_once_and_the_message_is_produced() -> None:
    stub = StubProducer(buffer_errors=1)
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes)

    producer.send(KEY, AVRO_RECORD)

    assert len(stub.produced) == 1
    assert stub.polls[0] > 0


def test_a_queue_still_full_after_the_retry_drops_the_message_and_logs_it(
    capsys: pytest.CaptureFixture[str],
) -> None:
    stub = StubProducer(buffer_errors=2)
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes)

    producer.send(KEY, AVRO_RECORD)

    assert stub.produced == []
    assert log_lines(capsys.readouterr().out) == [
        {"event": "record_dropped", "reason": "queue_full", "key": "0055/01216"}
    ]


@pytest.mark.parametrize(
    ("error", "detail"),
    [
        (SerializationError("no such subject"), "no such subject"),
        (
            SchemaRegistryError(404, 40401, "Subject not found"),
            "Subject not found (HTTP status code 404, SR code 40401)",
        ),
    ],
)
def test_a_serialization_failure_drops_the_message_logs_it_and_keeps_running(
    capsys: pytest.CaptureFixture[str], error: Exception, detail: str
) -> None:
    stub = StubProducer()
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, raising(error))

    producer.send(KEY, AVRO_RECORD)
    producer.send(KEY, AVRO_RECORD)

    assert stub.produced == []
    lines = log_lines(capsys.readouterr().out)
    assert [(line["event"], line["reason"], line["key"], line["detail"]) for line in lines] == [
        ("record_dropped", "serialization_failed", "0055/01216", detail)
    ] * 2


def test_a_successful_delivery_is_not_logged(capsys: pytest.CaptureFixture[str]) -> None:
    producer, deliveries = capture_deliveries({})
    producer.send(KEY, AVRO_RECORD)
    [on_delivery] = deliveries

    on_delivery(None, Message())

    assert capsys.readouterr().out == ""


def test_a_failed_delivery_is_logged_with_its_reason(capsys: pytest.CaptureFixture[str]) -> None:
    producer, deliveries = capture_deliveries({})
    producer.send(KEY, AVRO_RECORD)
    [on_delivery] = deliveries

    on_delivery(KafkaError(KafkaError._MSG_TIMED_OUT), Message())

    [line] = log_lines(capsys.readouterr().out)
    assert line["event"] == "delivery_failed"
    assert line["reason"] == TIMED_OUT_REASON


def test_the_producer_reports_a_produced_message_before_its_delivery_report() -> None:
    events: list[str] = []
    producer, _ = capture_deliveries(
        {
            "on_produced": lambda: events.append("produced"),
            "on_delivered": lambda: events.append("delivered"),
        }
    )

    producer.send(KEY, AVRO_RECORD)

    assert events == ["produced"]


def test_the_producer_reports_a_delivered_message_separately_from_the_produced_one() -> None:
    events: list[str] = []
    producer, deliveries = capture_deliveries(
        {
            "on_produced": lambda: events.append("produced"),
            "on_delivered": lambda: events.append("delivered"),
        }
    )
    producer.send(KEY, AVRO_RECORD)

    deliveries[0](None, Message())

    assert events == ["produced", "delivered"]


def test_a_failed_delivery_is_not_reported_as_delivered() -> None:
    events: list[str] = []
    producer, deliveries = capture_deliveries({"on_delivered": lambda: events.append("delivered")})
    producer.send(KEY, AVRO_RECORD)

    deliveries[0](KafkaError(KafkaError._MSG_TIMED_OUT), Message())

    assert events == []


def test_a_message_dropped_for_a_full_queue_is_not_reported_as_produced() -> None:
    events: list[str] = []
    producer = EventLogProducer(
        StubProducer(buffer_errors=2),
        TOPIC,
        DLQ_TOPIC,
        serialize_to_fixed_bytes,
        on_produced=lambda: events.append("produced"),
    )

    producer.send(KEY, AVRO_RECORD)

    assert events == []


DEAD_LETTER = DeadLetter(
    key=KEY,
    payload=b"not json",
    payload_bytes=9000,
    reason=FailureReason.JSON_DECODE_ERROR,
    mqtt_topic="/hfp/v2/x",
    # Helsinki winter time: the header must be written in UTC.
    ingest_time=datetime(2026, 12, 7, 20, 0, 0, 123000, tzinfo=timezone(timedelta(hours=2))),
)
DEAD_LETTER_HEADERS = [
    ("reason", b"json_decode_error"),
    ("mqtt_topic", b"/hfp/v2/x"),
    ("ingest_time", b"2026-12-07T18:00:00.123Z"),
    ("payload_bytes", b"9000"),
]


@pytest.mark.parametrize(("key", "key_bytes"), [(KEY, b"0055/01216"), (None, None)])
def test_a_rejected_message_is_produced_to_the_dead_letter_topic_unserialized(
    key: str | None, key_bytes: bytes | None
) -> None:
    stub = StubProducer()
    serializer_called = raising(AssertionError("a dead letter is not Avro"))
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serializer_called)

    producer.send_rejected(replace(DEAD_LETTER, key=key))

    assert stub.produced == [("hfp.dlq.v1", key_bytes, b"not json")]
    assert stub.headers == [DEAD_LETTER_HEADERS]


def test_a_dead_letter_meeting_a_full_queue_is_polled_and_retried_with_its_headers() -> None:
    stub = StubProducer(buffer_errors=1)
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes)

    producer.send_rejected(DEAD_LETTER)

    assert stub.headers == [DEAD_LETTER_HEADERS]
    assert stub.polls[0] > 0


STOP_EVENT_RECORD: dict[str, object] = {"event_type": "ARS", "stop_id": "1130106"}


def test_a_stop_event_is_produced_to_its_own_topic_by_its_own_serializer() -> None:
    stub = StubProducer()
    seen: list[tuple[object, str, str]] = []

    def serialize_stop_event(record: object, context: SerializationContext | None) -> bytes | None:
        assert context is not None
        seen.append((record, context.topic, context.field))
        return b"stop-event-bytes"

    producer = EventLogProducer(
        stub,
        TOPIC,
        DLQ_TOPIC,
        raising(AssertionError("a stop event is not a Position report")),
        stop_events=AvroTopic("hfp.stop-event.v1", serialize_stop_event),
    )

    producer.send_stop_event(KEY, STOP_EVENT_RECORD)

    assert stub.produced == [("hfp.stop-event.v1", b"0055/01216", b"stop-event-bytes")]
    # The registry subject is derived from the context's topic.
    assert seen == [(STOP_EVENT_RECORD, "hfp.stop-event.v1", MessageField.VALUE)]


def test_a_stop_event_meeting_a_full_queue_is_polled_and_retried() -> None:
    stub = StubProducer(buffer_errors=1)
    producer = EventLogProducer(
        stub,
        TOPIC,
        DLQ_TOPIC,
        serialize_to_fixed_bytes,
        stop_events=AvroTopic("hfp.stop-event.v1", serialize_to_fixed_bytes),
    )

    producer.send_stop_event(KEY, STOP_EVENT_RECORD)

    assert stub.produced == [("hfp.stop-event.v1", b"0055/01216", b"avro-bytes")]
    assert stub.polls[0] > 0


def test_flush_waits_for_outstanding_deliveries() -> None:
    stub = StubProducer()
    producer = EventLogProducer(stub, TOPIC, DLQ_TOPIC, serialize_to_fixed_bytes)

    producer.flush()

    assert len(stub.flushes) == 1
    assert stub.flushes[0] > 0
