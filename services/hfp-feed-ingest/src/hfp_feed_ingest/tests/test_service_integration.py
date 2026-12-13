"""The running service between a real Mosquitto and a real Kafka with its Schema Registry.

The fixtures are in conftest.py. Messages go in through the broker, and what the service did with
them is read from the event log, decoded with the registry's schema, and from the dead-letter topic.
"""

import itertools
import json
import subprocess
import time
import urllib.request
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import paho.mqtt.client as mqtt
import pytest
from confluent_kafka import OFFSET_BEGINNING, Consumer, Message, TopicPartition
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroDeserializer
from confluent_kafka.serialization import MessageField, SerializationContext
from hypothesis import given, settings
from hypothesis import strategies as st
from paho.mqtt.enums import CallbackAPIVersion

from hfp_feed_ingest.log import LogEvent
from hfp_feed_ingest.tests.hsl_example import (
    example_payload,
    example_payload_without,
    example_stop_payload,
    example_topic,
)

pytestmark = [pytest.mark.integration, pytest.mark.enable_socket]

TIMEOUT_SECONDS = 30


def vehicle_topic(vehicle_number: str, operator_id: str = "0055") -> str:
    """The documented example's topic, for another vehicle."""
    return example_topic().replace("/0055/01216/", f"/{operator_id}/{vehicle_number}/")


class Platform:
    """The two ends of the running service: the broker it reads and the event log it writes."""

    def __init__(
        self,
        publisher: mqtt.Client,
        consumer: Consumer,
        deserialize: AvroDeserializer,
        topic: str,
        service: subprocess.Popen[bytes],
        output: Path,
    ) -> None:
        self._publisher = publisher
        self._consumer = consumer
        self._deserialize = deserialize
        self._topic = topic
        self._service = service
        self._output = output
        self._records: list[tuple[str, dict[str, object]]] = []
        self._markers = itertools.count(1)

    def publish(self, feed_topic: str, payload: bytes) -> None:
        sent = self._publisher.publish(feed_topic, payload, qos=1)
        sent.wait_for_publish(TIMEOUT_SECONDS)
        assert sent.is_published()

    def recorded(self, key: str) -> list[dict[str, object]]:
        """Every record under `key`, once the service has handled all that was published.

        A marker report of its own vehicle is published and awaited first. The service handles
        messages one after another into one partition, so a record of an earlier message is in the
        log before the marker's.
        """
        marker = next(self._markers)
        marker_vehicle = f"{90000 + marker}"
        self.publish(
            vehicle_topic(marker_vehicle, operator_id="0099"),
            # A payload no other message has, so the marker is never a copy of the one before it.
            example_payload(tsi=marker),
        )
        deadline = time.monotonic() + TIMEOUT_SECONDS
        while all(seen != f"0099/{marker_vehicle}" for seen, _ in self._records):
            if time.monotonic() > deadline or self._service.poll() is not None:
                pytest.fail(
                    f"no record of the marker (service exit code {self._service.poll()}); "
                    f"the service's output:\n{self._output.read_text(encoding='utf-8')[-4000:]}",
                    pytrace=False,
                )
            self._read_once()
        return [value for seen, value in self._records if seen == key]

    def _read_once(self) -> None:
        message = self._consumer.poll(0.2)
        if message is None:
            return
        assert message.error() is None, message.error()
        raw_key = message.key()
        assert isinstance(raw_key, bytes)
        value = self._deserialize(
            message.value(), SerializationContext(self._topic, MessageField.VALUE)
        )
        assert isinstance(value, dict)
        self._records.append((raw_key.decode(), value))


@pytest.fixture(scope="module")
def platform(
    ingest_service: subprocess.Popen[bytes],
    ingest_output: Path,
    kafka_bootstrap: str,
    registry_url: str,
    vehicle_position_topic: str,
    mqtt_address: tuple[str, int],
) -> Iterator[Platform]:
    publisher = mqtt.Client(CallbackAPIVersion.VERSION2)
    publisher.connect(*mqtt_address)
    publisher.loop_start()
    consumer = Consumer(
        {
            "bootstrap.servers": kafka_bootstrap,
            "group.id": "service-integration-test",
            "enable.auto.commit": False,
        }
    )
    consumer.assign([TopicPartition(vehicle_position_topic, 0, OFFSET_BEGINNING)])
    try:
        yield Platform(
            publisher,
            consumer,
            AvroDeserializer(SchemaRegistryClient({"url": registry_url})),
            vehicle_position_topic,
            ingest_service,
            ingest_output,
        )
    finally:
        consumer.close()
        publisher.disconnect()
        publisher.loop_stop()


def test_one_published_report_is_recorded_under_its_vehicle_with_the_documented_values(
    platform: Platform,
) -> None:
    report = example_payload()

    platform.publish(example_topic(), report)

    [record] = platform.recorded("0055/01216")
    assert record["operating_contractor_id"] == 12
    assert record["mode"] == "bus"
    assert record["latitude"] == 24.9435
    assert record["delay_seconds"] == -600


def test_a_report_without_a_delay_is_recorded_with_an_unknown_delay_and_timestamps(
    platform: Platform,
) -> None:
    # A second of slack, because the record holds the Ingest time in whole milliseconds.
    earliest_ingest = datetime.now(UTC) - timedelta(seconds=1)

    platform.publish(vehicle_topic("00040"), example_payload_without("dl"))

    [record] = platform.recorded("0055/00040")
    latest_ingest = datetime.now(UTC)
    assert record["delay_seconds"] is None
    assert record["event_time"] == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
    ingest_time = record["ingest_time"]
    assert isinstance(ingest_time, datetime)
    assert earliest_ingest <= ingest_time <= latest_ingest


def test_malformed_messages_are_dropped_and_the_following_report_is_recorded(
    platform: Platform,
) -> None:
    topic = vehicle_topic("00001")
    report = example_payload()
    wrong_wrapper = report.replace(b'"VP"', b'"ARR"')

    for payload in (b"", report[: len(report) // 2], wrong_wrapper, report):
        platform.publish(topic, payload)

    assert len(platform.recorded("0055/00001")) == 1


def test_values_the_record_cannot_hold_are_dropped_and_the_service_keeps_running(
    platform: Platform, ingest_service: subprocess.Popen[bytes]
) -> None:
    topic = vehicle_topic("00002")
    contractor_id_beyond_int32 = example_payload(oper=2147483648)
    instant_beyond_utc = example_payload(tst="9999-12-31T23:59:59-01:00")
    report = example_payload()

    for payload in (contractor_id_beyond_int32, instant_beyond_utc, report):
        platform.publish(topic, payload)

    [record] = platform.recorded("0055/00002")
    assert record["operating_contractor_id"] == 12
    assert record["event_time"] == datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)
    assert ingest_service.poll() is None


# Each generated run has a vehicle of its own, because the event log keeps the earlier runs.
_generated_vehicles = itertools.count(10000)


# Few runs: each one goes through the real broker and event log. Never one copy, so that every
# run has a repeat to lose.
@settings(max_examples=5, deadline=None)
@given(copies=st.integers(2, 4), wire_delay=st.integers(-900, 900))
def test_every_copy_of_a_report_is_recorded(
    platform: Platform, copies: int, wire_delay: int
) -> None:
    vehicle = f"{next(_generated_vehicles)}"
    report = example_payload(dl=wire_delay)

    for _ in range(copies):
        platform.publish(vehicle_topic(vehicle), report)

    assert len(platform.recorded(f"0055/{vehicle}")) == copies


def test_a_late_copy_and_a_report_that_jumps_are_recorded(platform: Platform) -> None:
    first = example_payload(tst="2019-05-23T14:15:16.000Z")
    newer = example_payload(tst="2019-05-23T14:15:18.000Z")
    # One degree of latitude from the example's position, a second after the report before it.
    jump = example_payload(tst="2019-05-23T14:15:19.000Z", lat=25.9435)

    for payload in (first, newer, first, jump):
        platform.publish(vehicle_topic("00043"), payload)

    records = platform.recorded("0055/00043")
    assert [(record["event_time"], record["latitude"]) for record in records] == [
        (datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC), 24.9435),
        (datetime(2019, 5, 23, 14, 15, 18, tzinfo=UTC), 24.9435),
        (datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC), 24.9435),
        (datetime(2019, 5, 23, 14, 15, 19, tzinfo=UTC), 25.9435),
    ]


def consumer_from_start(kafka_bootstrap: str, topic: str) -> Iterator[Consumer]:
    consumer = Consumer(
        {
            "bootstrap.servers": kafka_bootstrap,
            "group.id": f"{topic}-integration-test",
            "enable.auto.commit": False,
        }
    )
    consumer.assign([TopicPartition(topic, 0, OFFSET_BEGINNING)])
    try:
        yield consumer
    finally:
        consumer.close()


@pytest.fixture(scope="module")
def position_consumer(kafka_bootstrap: str, vehicle_position_topic: str) -> Iterator[Consumer]:
    yield from consumer_from_start(kafka_bootstrap, vehicle_position_topic)


@pytest.fixture(scope="module")
def dead_letter_consumer(kafka_bootstrap: str, dlq_topic: str) -> Iterator[Consumer]:
    yield from consumer_from_start(kafka_bootstrap, dlq_topic)


@pytest.fixture(scope="module")
def stop_event_consumer(kafka_bootstrap: str, stop_event_topic: str) -> Iterator[Consumer]:
    yield from consumer_from_start(kafka_bootstrap, stop_event_topic)


def read_through(consumer: Consumer, is_last: Callable[[Message], bool]) -> list[Message]:
    """The messages read, up to and with the first one `is_last` accepts."""
    deadline = time.monotonic() + TIMEOUT_SECONDS
    messages: list[Message] = []
    while time.monotonic() < deadline:
        message = consumer.poll(0.2)
        if message is None:
            continue
        assert message.error() is None, message.error()
        messages.append(message)
        if is_last(message):
            return messages
    pytest.fail(f"the awaited message did not arrive after {len(messages)} others", pytrace=False)


def headers_of(message: Message) -> dict[str, object]:
    return dict(message.headers() or [])


def feed_topic_of(dead_letter: Message) -> bytes:
    feed_topic = headers_of(dead_letter)["mqtt_topic"]
    assert isinstance(feed_topic, bytes)
    return feed_topic


def dead_letters_through(consumer: Consumer, feed_topic: str) -> list[Message]:
    """The dead letters read, up to and with that of the message published on `feed_topic`."""
    return read_through(consumer, lambda message: feed_topic_of(message) == feed_topic.encode())


def test_a_report_from_the_configured_broker_is_recorded_as_from_the_live_feed(
    platform: Platform, position_consumer: Consumer
) -> None:
    platform.publish(vehicle_topic("00050"), example_payload())

    messages = read_through(position_consumer, lambda message: message.key() == b"0055/00050")
    assert headers_of(messages[-1]) == {"feed_source": b"live"}


# The 18 event types of the HSL page, as the topic spells them.
EVENT_TYPE_LEVELS = (
    "vp", "due", "arr", "ars", "dep", "pde", "pas", "wait", "doo",
    "doc", "tlr", "tla", "da", "dout", "ba", "bout", "vja", "vjout",
)  # fmt: skip


def test_of_the_18_event_types_four_are_recorded_and_none_is_a_dead_letter(
    platform: Platform,
    stop_event_consumer: Consumer,
    dead_letter_consumer: Consumer,
    registry_url: str,
    stop_event_topic: str,
) -> None:
    for level in EVENT_TYPE_LEVELS:
        topic = vehicle_topic("00030").replace("/vp/", f"/{level}/")
        platform.publish(topic, example_stop_payload(level.upper()))
    # The service handles one message after another, so a marker's record follows the 18's.
    stop_marker = vehicle_topic("00031").replace("/vp/", "/dep/")
    platform.publish(stop_marker, example_stop_payload("DEP"))
    dead_letter_marker = vehicle_topic("00032")
    platform.publish(dead_letter_marker, b"not json")

    positions = platform.recorded("0055/00030")
    stop_messages = read_through(
        stop_event_consumer, lambda message: message.key() == b"0055/00031"
    )
    dead_letters = dead_letters_through(dead_letter_consumer, dead_letter_marker)

    deserialize = AvroDeserializer(SchemaRegistryClient({"url": registry_url}))
    context = SerializationContext(stop_event_topic, MessageField.VALUE)
    stop_events = [
        deserialize(message.value(), context)
        for message in stop_messages
        if message.key() == b"0055/00030"
    ]
    assert len(positions) == 1
    assert [(event["event_type"], event["stop_id"]) for event in stop_events] == [
        ("ARR", "1040129"),
        ("ARS", "1040129"),
        ("DEP", "1040129"),
    ]
    assert [letter for letter in dead_letters if b"/0055/00030/" in feed_topic_of(letter)] == []


def test_stop_events_are_recorded_with_the_event_and_ingest_times_as_timestamps(
    platform: Platform,
    stop_event_consumer: Consumer,
    registry_url: str,
    stop_event_topic: str,
) -> None:
    arrival = example_stop_payload("ARS", tst="2019-05-23T14:15:16.000Z")
    departure = example_stop_payload("DEP", tst="2019-05-23T14:15:36.000Z")
    earliest_ingest = datetime.now(UTC) - timedelta(seconds=1)

    platform.publish(vehicle_topic("00041").replace("/vp/", "/ars/"), arrival)
    platform.publish(vehicle_topic("00041").replace("/vp/", "/dep/"), departure)
    stop_marker = vehicle_topic("00042").replace("/vp/", "/dep/")
    platform.publish(stop_marker, example_stop_payload("DEP"))

    stop_messages = read_through(
        stop_event_consumer, lambda message: message.key() == b"0055/00042"
    )
    latest_ingest = datetime.now(UTC)
    deserialize = AvroDeserializer(SchemaRegistryClient({"url": registry_url}))
    context = SerializationContext(stop_event_topic, MessageField.VALUE)
    stop_events = [
        deserialize(message.value(), context)
        for message in stop_messages
        if message.key() == b"0055/00041"
    ]
    assert [(event["event_type"], event["event_time"]) for event in stop_events] == [
        ("ARS", datetime(2019, 5, 23, 14, 15, 16, tzinfo=UTC)),
        ("DEP", datetime(2019, 5, 23, 14, 15, 36, tzinfo=UTC)),
    ]
    assert [headers_of(message) for message in stop_messages if message.key() == b"0055/00041"] == [
        {"feed_source": b"live"},
        {"feed_source": b"live"},
    ]
    for event in stop_events:
        assert isinstance(event["ingest_time"], datetime)
        assert earliest_ingest <= event["ingest_time"] <= latest_ingest


# Each case has a vehicle of its own, so that its dead letter and its following report are its own.
@pytest.mark.parametrize(
    ("vehicle", "feed_topic", "payload", "reason", "value"),
    [
        ("00010", vehicle_topic("00010"), b"not json", b"json_decode_error", b"not json"),
        ("00011", vehicle_topic("00011"), b"{}", b"missing_wrapper", b"{}"),
        ("00012", vehicle_topic("123"), b"{}", b"invalid_topic", b"{}"),
        ("00013", vehicle_topic("00013"), b'{"VP":{}}', b"invalid_payload", b'{"VP":{}}'),
        ("00014", vehicle_topic("00014"), b"x" * 8193, b"payload_too_large", b"x" * 8192),
        (
            "00016",
            vehicle_topic("00016").replace("/vp/", "/dep/"),
            b'{"DEP":{"tst":"2019-05-23T14:15:16.000Z"}}',
            b"invalid_payload",
            b'{"DEP":{"tst":"2019-05-23T14:15:16.000Z"}}',
        ),
    ],
    ids=[
        "json_decode_error",
        "missing_wrapper",
        "invalid_topic",
        "invalid_payload",
        "payload_too_large",
        "dep_without_stop",
    ],
)
def test_a_rejected_message_lands_in_the_dead_letter_topic_and_the_next_report_is_recorded(
    platform: Platform,
    dead_letter_consumer: Consumer,
    vehicle: str,
    feed_topic: str,
    payload: bytes,
    reason: bytes,
    value: bytes,
) -> None:
    platform.publish(feed_topic, payload)
    platform.publish(vehicle_topic(vehicle), example_payload())

    letter = dead_letters_through(dead_letter_consumer, feed_topic)[-1]
    assert headers_of(letter)["reason"] == reason
    assert letter.value() == value
    assert len(platform.recorded(f"0055/{vehicle}")) == 1


def invalid_payload_count(health_port: int) -> float:
    """The running service's `rejected_total` for `invalid_payload`, as it serves it."""
    series = 'rejected_total{reason="invalid_payload"} '
    with urllib.request.urlopen(f"http://127.0.0.1:{health_port}/metrics", timeout=5) as answer:
        lines = answer.read().decode().splitlines()
    [value] = [line.removeprefix(series) for line in lines if line.startswith(series)]
    return float(value)


def test_a_rejected_message_is_counted_on_the_metrics_path(
    platform: Platform, health_port: int
) -> None:
    before = invalid_payload_count(health_port)

    platform.publish(vehicle_topic("00020"), b'{"VP":{}}')
    # Returns once the service has handled everything published before it.
    platform.recorded("0055/00020")

    assert invalid_payload_count(health_port) == before + 1


def test_startup_output_says_the_service_is_not_in_a_test_environment(
    ingest_service: subprocess.Popen[bytes], ingest_output: Path
) -> None:
    output = ingest_output.read_text(encoding="utf-8")

    events = [json.loads(line) for line in output.splitlines() if line.startswith("{")]

    [selected] = [event for event in events if event["event"] == LogEvent.BROKER_SELECTED]
    assert selected["test_environment"] == "false"
