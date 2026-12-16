"""EventLogProducer over the real Kafka client, with no broker: the Avro dict it makes of a record,
and its drop and failure branches.

The failure cases aim the client at a port nothing listens on and need no Docker.
"""

import io
import json
from datetime import UTC, date, datetime

import fastavro
import pytest
from confluent_kafka import Producer

from hfp_feed_ingest.adapters.outbound.event_log import EventLogProducer, to_avro
from hfp_feed_ingest.adapters.outbound.tests.event_log_samples import (
    DEAD_LETTER,
    DLQ_TOPIC,
    INTEGER_SERIALIZER,
    KEY,
    TOPIC,
    VEHICLE_POSITION,
    position,
)
from hfp_feed_ingest.adapters.outbound.tests.log_lines import log_lines
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.tests.hsl_example import VEHICLE_POSITION_SCHEMA, example_payload

# What librdkafka prints for a delivery that timed out, and for one purged from its queue: the
# reason the log must carry as is.
TIMED_OUT_REASON = 'KafkaError{code=_MSG_TIMED_OUT,val=-192,str="Local: Message timed out"}'
PURGED_REASON = 'KafkaError{code=_PURGE_QUEUE,val=-152,str="Local: Purged in queue"}'

# Nothing listens on port 1, so no message leaves the queue of a client aimed at it.
NO_BROKER = "127.0.0.1:1"


def client_without_a_broker(config: dict[str, int] | None = None) -> Producer:
    # A low log level: librdkafka would print every refused connection, and these cases cause
    # them on purpose.
    return Producer({"bootstrap.servers": NO_BROKER, "log_level": 2, **(config or {})})


def full_client_without_a_broker() -> Producer:
    """A client whose queue holds one message, and has it for good."""
    client = client_without_a_broker({"queue.buffering.max.messages": 1})
    client.produce(DLQ_TOPIC, value=b"fills the queue")
    return client


def test_to_avro_has_exactly_the_fields_of_the_schema() -> None:
    schema = json.loads(VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8"))

    assert set(to_avro(position())) == {field["name"] for field in schema["fields"]}


def test_to_avro_keeps_absent_fields_as_none_and_an_on_time_delay_as_zero() -> None:
    record = to_avro(position(example_payload(dl=0, lat=None, long=None)))

    assert record["delay_seconds"] == 0
    assert record["latitude"] is None
    assert record["longitude"] is None
    assert record["stop_id"] is None


def avro_round_trip(payload: bytes) -> dict[str, object]:
    schema = fastavro.parse_schema(json.loads(VEHICLE_POSITION_SCHEMA.read_text(encoding="utf-8")))
    buffer = io.BytesIO()
    fastavro.schemaless_writer(buffer, schema, to_avro(position(payload)))
    buffer.seek(0)
    decoded = fastavro.schemaless_reader(buffer, schema)
    assert isinstance(decoded, dict)
    return decoded


def test_documented_report_round_trips_through_avro_with_documented_values() -> None:
    decoded = avro_round_trip(example_payload())

    assert decoded == {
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


def test_delay_in_the_record_is_the_negation_of_the_wire_dl() -> None:
    assert avro_round_trip(example_payload(dl=600))["delay_seconds"] == -600
    assert avro_round_trip(example_payload(dl=-57))["delay_seconds"] == 57


def test_the_producer_serves_a_waiting_delivery_report_when_it_produces_the_next_message(
    capsys: pytest.CaptureFixture[str],
) -> None:
    client = client_without_a_broker()
    producer = EventLogProducer(client, TOPIC, DLQ_TOPIC, INTEGER_SERIALIZER)
    producer.send_rejected(DEAD_LETTER)
    # Gives the first message a delivery report, which waits until somebody polls.
    client.purge()

    producer.send_rejected(DEAD_LETTER)

    [line] = log_lines(capsys.readouterr().out)
    assert line["event"] == "delivery_failed"
    assert line["reason"] == PURGED_REASON


def test_a_queue_still_full_after_the_retry_drops_the_message_and_logs_it(
    capsys: pytest.CaptureFixture[str],
) -> None:
    producer = EventLogProducer(
        full_client_without_a_broker(), TOPIC, DLQ_TOPIC, INTEGER_SERIALIZER
    )

    producer.send_rejected(DEAD_LETTER)

    assert log_lines(capsys.readouterr().out) == [
        {"event": "record_dropped", "reason": "queue_full", "key": "0055/01216"}
    ]


def test_a_message_dropped_for_a_full_queue_is_not_reported_as_produced() -> None:
    events: list[str] = []
    producer = EventLogProducer(
        full_client_without_a_broker(),
        TOPIC,
        DLQ_TOPIC,
        INTEGER_SERIALIZER,
        on_produced=lambda: events.append("produced"),
    )

    producer.send_rejected(DEAD_LETTER)

    assert events == []


def test_a_serialization_failure_drops_the_message_logs_it_and_keeps_running(
    capsys: pytest.CaptureFixture[str],
) -> None:
    events: list[str] = []
    producer = EventLogProducer(
        client_without_a_broker(),
        TOPIC,
        DLQ_TOPIC,
        INTEGER_SERIALIZER,
        on_produced=lambda: events.append("produced"),
    )

    producer.send(KEY, VEHICLE_POSITION, feed_source=FeedSourceEnum.TEST)

    producer.send(KEY, VEHICLE_POSITION, feed_source=FeedSourceEnum.TEST)

    lines = log_lines(capsys.readouterr().out)
    refusal = "required argument is not an integer"
    assert events == []
    assert [(line["event"], line["reason"], line["key"], line["detail"]) for line in lines] == [
        ("record_dropped", "serialization_failed", "0055/01216", refusal)
    ] * 2


def test_a_failed_delivery_is_logged_with_its_reason(capsys: pytest.CaptureFixture[str]) -> None:
    client = client_without_a_broker({"message.timeout.ms": 100})
    producer = EventLogProducer(client, TOPIC, DLQ_TOPIC, INTEGER_SERIALIZER)
    producer.send_rejected(DEAD_LETTER)

    producer.flush()

    [line] = log_lines(capsys.readouterr().out)
    assert line["event"] == "delivery_failed"
    assert line["reason"] == TIMED_OUT_REASON


def test_a_failed_delivery_is_not_reported_as_delivered(
    capsys: pytest.CaptureFixture[str],
) -> None:
    events: list[str] = []
    producer = EventLogProducer(
        client_without_a_broker({"message.timeout.ms": 100}),
        TOPIC,
        DLQ_TOPIC,
        INTEGER_SERIALIZER,
        on_delivered=lambda: events.append("delivered"),
    )
    producer.send_rejected(DEAD_LETTER)

    producer.flush()

    assert [line["event"] for line in log_lines(capsys.readouterr().out)] == ["delivery_failed"]
    assert events == []
