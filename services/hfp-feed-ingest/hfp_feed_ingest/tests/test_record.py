"""record: the key, the Avro dict, and the Recorder's three named outcomes (produced, dropped on a
full queue, dropped on a serialization failure).

The Kafka and registry hop is exercised for real by plan 01-12's Testcontainers test; the stub
producer here only drives the retry and drop branches that a healthy broker never reaches.
"""

import json
from collections.abc import Callable

import pytest
from confluent_kafka import KafkaError, Message
from confluent_kafka.schema_registry.error import SchemaRegistryError
from confluent_kafka.serialization import MessageField, SerializationContext, SerializationError

from hfp_feed_ingest.accept import Accepted, accept
from hfp_feed_ingest.generated.events import VehiclePosition
from hfp_feed_ingest.normalize import normalize
from hfp_feed_ingest.record import Recorder, record_key, to_avro
from hfp_feed_ingest.tests.hsl_example import (
    VEHICLE_POSITION_SCHEMA,
    example_payload,
    example_topic,
    fixed_clock,
)

TOPIC = "hfp.vehicle-position.v1"

# What librdkafka prints for a delivery that timed out: the reason the log must carry as is.
TIMED_OUT_REASON = 'KafkaError{code=_MSG_TIMED_OUT,val=-192,str="Local: Message timed out"}'


def position(payload: bytes | None = None) -> VehiclePosition:
    accepted = accept(example_topic(), example_payload() if payload is None else payload)
    assert isinstance(accepted, Accepted)
    return normalize(accepted, fixed_clock)


def test_record_key_joins_operator_id_and_vehicle_number_with_a_slash() -> None:
    assert record_key("0055", "01216") == "0055/01216"


def test_record_key_keeps_the_zero_padding() -> None:
    assert record_key("0012", "00007") == "0012/00007"


def test_two_operators_with_the_same_vehicle_number_have_different_keys() -> None:
    assert record_key("0012", "01216") != record_key("0055", "01216")


def test_to_avro_has_exactly_the_fields_of_the_schema() -> None:
    schema = json.loads(VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8"))

    assert set(to_avro(position())) == {field["name"] for field in schema["fields"]}


def test_to_avro_keeps_absent_fields_as_none_and_an_on_time_delay_as_zero() -> None:
    record = to_avro(position(example_payload(dl=0, lat=None, long=None)))

    assert record["delay_seconds"] == 0
    assert record["latitude"] is None
    assert record["longitude"] is None
    assert record["stop_id"] is None


class StubProducer:
    def __init__(self, buffer_errors: int = 0) -> None:
        self.buffer_errors_left = buffer_errors
        self.produced: list[tuple[str, bytes | None, bytes | None]] = []
        self.polls: list[float] = []
        self.flushes: list[float] = []

    def produce(
        self,
        topic: str,
        *,
        key: bytes | None,
        value: bytes | None,
        on_delivery: Callable[[KafkaError | None, Message], None],
    ) -> None:
        if self.buffer_errors_left > 0:
            self.buffer_errors_left -= 1
            raise BufferError
        self.produced.append((topic, key, value))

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


def test_recorder_produces_the_serialized_record_under_the_vehicle_key() -> None:
    producer = StubProducer()

    Recorder(producer, TOPIC, serialize_to_fixed_bytes).record(position())

    assert producer.produced == [(TOPIC, b"0055/01216", b"avro-bytes")]


def test_recorder_serializes_the_avro_dict_in_a_value_context_for_its_topic() -> None:
    seen: list[tuple[object, SerializationContext | None]] = []

    def serialize(record: object, context: SerializationContext | None) -> bytes | None:
        seen.append((record, context))
        return b"x"

    Recorder(StubProducer(), TOPIC, serialize).record(position())

    [(record, context)] = seen
    assert isinstance(record, dict)
    assert (record["operator_id"], record["vehicle_number"]) == ("0055", "01216")
    assert context is not None
    assert (context.topic, context.field) == (TOPIC, MessageField.VALUE)


def test_recorder_polls_for_delivery_reports_after_each_produce() -> None:
    producer = StubProducer()

    Recorder(producer, TOPIC, serialize_to_fixed_bytes).record(position())

    assert producer.polls == [0]


def test_a_full_queue_is_polled_and_retried_once_and_the_message_is_produced() -> None:
    producer = StubProducer(buffer_errors=1)

    Recorder(producer, TOPIC, serialize_to_fixed_bytes).record(position())

    assert len(producer.produced) == 1
    assert producer.polls[0] > 0


def test_a_queue_still_full_after_the_retry_drops_the_message_and_logs_it(
    capsys: pytest.CaptureFixture[str],
) -> None:
    producer = StubProducer(buffer_errors=2)

    Recorder(producer, TOPIC, serialize_to_fixed_bytes).record(position())

    assert producer.produced == []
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
    producer = StubProducer()
    recorder = Recorder(producer, TOPIC, raising(error))

    recorder.record(position())
    recorder.record(position())

    assert producer.produced == []
    lines = log_lines(capsys.readouterr().out)
    assert [(line["event"], line["reason"], line["key"], line["detail"]) for line in lines] == [
        ("record_dropped", "serialization_failed", "0055/01216", detail)
    ] * 2


def test_a_failed_delivery_is_logged_and_a_successful_one_is_not(
    capsys: pytest.CaptureFixture[str],
) -> None:
    deliveries: list[Callable[[KafkaError | None, Message], None]] = []

    class CapturingProducer(StubProducer):
        def produce(
            self,
            topic: str,
            *,
            key: bytes | None,
            value: bytes | None,
            on_delivery: Callable[[KafkaError | None, Message], None],
        ) -> None:
            deliveries.append(on_delivery)
            super().produce(topic, key=key, value=value, on_delivery=on_delivery)

    Recorder(CapturingProducer(), TOPIC, serialize_to_fixed_bytes).record(position())
    [on_delivery] = deliveries

    on_delivery(None, Message())
    assert capsys.readouterr().out == ""

    on_delivery(KafkaError(KafkaError._MSG_TIMED_OUT), Message())
    [line] = log_lines(capsys.readouterr().out)
    assert line["event"] == "delivery_failed"
    assert line["reason"] == TIMED_OUT_REASON


def capture_deliveries(
    recorder_kwargs: dict[str, Callable[[], None]],
) -> tuple[Recorder, list[Callable[[KafkaError | None, Message], None]]]:
    deliveries: list[Callable[[KafkaError | None, Message], None]] = []

    class CapturingProducer(StubProducer):
        def produce(
            self,
            topic: str,
            *,
            key: bytes | None,
            value: bytes | None,
            on_delivery: Callable[[KafkaError | None, Message], None],
        ) -> None:
            deliveries.append(on_delivery)
            super().produce(topic, key=key, value=value, on_delivery=on_delivery)

    recorder = Recorder(CapturingProducer(), TOPIC, serialize_to_fixed_bytes, **recorder_kwargs)
    return recorder, deliveries


def test_the_recorder_reports_a_produced_message_and_a_delivered_one_separately() -> None:
    events: list[str] = []
    recorder, deliveries = capture_deliveries(
        {
            "on_produced": lambda: events.append("produced"),
            "on_delivered": lambda: events.append("delivered"),
        }
    )

    recorder.record(position())
    assert events == ["produced"]

    deliveries[0](None, Message())
    assert events == ["produced", "delivered"]


def test_a_failed_delivery_is_not_reported_as_delivered() -> None:
    events: list[str] = []
    recorder, deliveries = capture_deliveries({"on_delivered": lambda: events.append("delivered")})
    recorder.record(position())

    deliveries[0](KafkaError(KafkaError._MSG_TIMED_OUT), Message())

    assert events == []


def test_a_message_dropped_for_a_full_queue_is_not_reported_as_produced() -> None:
    events: list[str] = []
    recorder = Recorder(
        StubProducer(buffer_errors=2),
        TOPIC,
        serialize_to_fixed_bytes,
        on_produced=lambda: events.append("produced"),
    )

    recorder.record(position())

    assert events == []


def test_flush_waits_for_outstanding_deliveries() -> None:
    producer = StubProducer()

    Recorder(producer, TOPIC, serialize_to_fixed_bytes).flush()

    assert len(producer.flushes) == 1
    assert producer.flushes[0] > 0
