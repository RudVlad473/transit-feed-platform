"""The built image between a real Kafka and a real Schema Registry.

The fixtures are in conftest.py. Reports go in on the raw topic, framed as the ingest frames them,
and what the processor kept is read from the Clean topic with the Confluent deserializer. Nothing
here imports pyspark. Each case has a Vehicle of its own and ends with a newer report of that
Vehicle: it is on the Clean topic after everything the processor decided before it.
"""

import itertools
import time
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
from confluent_kafka import OFFSET_BEGINNING, Consumer, Producer, TopicPartition
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroDeserializer, AvroSerializer
from confluent_kafka.serialization import MessageField, SerializationContext
from testcontainers.core.container import DockerContainer

from refinement_processor.tests.conftest import CLEAN_TOPIC, RAW_TOPIC, REPO_ROOT

pytestmark = [pytest.mark.integration, pytest.mark.enable_socket, pytest.mark.timeout(600)]

TIMEOUT_SECONDS = 30
# Starting the JVM and the first batch take a while on a loaded host.
STARTUP_TIMEOUT_SECONDS = 240
T0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
OPERATOR = "0055"

Record = dict[str, object]


def raw_report(
    vehicle: str,
    seconds: int,
    *,
    latitude: float | None = 60.17,
    longitude: float | None = 24.94,
    ingest_seconds: int | None = None,
    **fields: object,
) -> Record:
    """A raw VehiclePosition. Event time is T0 plus `seconds`, Ingest time one second later."""
    event = T0 + timedelta(seconds=seconds)
    ingest = T0 + timedelta(seconds=seconds + 1 if ingest_seconds is None else ingest_seconds)
    record: Record = {
        "operator_id": OPERATOR,
        "vehicle_number": vehicle,
        "operating_contractor_id": None,
        "mode": "bus",
        "route_id": None,
        "designation": None,
        "direction": None,
        "headsign": None,
        "operating_day": None,
        "start_time": None,
        "stop_id": None,
        "event_time": event,
        "ingest_time": ingest,
        "latitude": latitude,
        "longitude": longitude,
        "heading_degrees": None,
        "speed_ms": None,
        "delay_seconds": None,
    }
    record.update(fields)
    return record


def key_of(vehicle: str) -> bytes:
    return f"{OPERATOR}/{vehicle}".encode()


class Platform:
    """The two ends of the running processor: the raw topic it reads and the Clean one it writes."""

    def __init__(
        self,
        producer: Producer,
        consumer: Consumer,
        serialize: AvroSerializer,
        deserialize: AvroDeserializer,
        container: DockerContainer,
    ) -> None:
        self._producer = producer
        self._consumer = consumer
        self._serialize = serialize
        self._deserialize = deserialize
        self._container = container
        self._records: list[tuple[bytes, Record]] = []
        self._markers = itertools.count(1)
        self._running = False

    def frame(self, report: Record) -> bytes:
        framed = self._serialize(report, SerializationContext(RAW_TOPIC, MessageField.VALUE))
        assert framed is not None
        return framed

    def send(self, key: bytes | None, value: bytes) -> None:
        """Publish bytes as they are, so a test can send a copy or something that is no frame.

        The processor is known to be reading first: what is published before it plans its first
        batch is never read.
        """
        self._ensure_running()
        self._produce(key, value)

    def publish(self, vehicle: str, report: Record) -> None:
        self.send(key_of(vehicle), self.frame(report))

    def _produce(self, key: bytes | None, value: bytes) -> None:
        self._producer.produce(RAW_TOPIC, key=key, value=value)
        self._producer.flush(TIMEOUT_SECONDS)

    def recorded(self, vehicle: str, until: datetime) -> list[Record]:
        """Every Clean record of the Vehicle, once one with Event time `until` has come out."""
        self._ensure_running()
        key = key_of(vehicle)
        self._wait_for(lambda: self._has(key, until), TIMEOUT_SECONDS, f"the report at {until}")
        return [value for seen, value in self._records if seen == key]

    def restart_processor(self) -> None:
        """Stop and start the same container, so its checkpoint is still on disk."""
        self._container.get_wrapped_container().restart(timeout=60)
        self._running = False
        self._ensure_running()

    def _ensure_running(self) -> None:
        """Publish reports of a marker Vehicle until one of them comes out the other end.

        The query starts from the newest offsets, so reports published before it has planned its
        first batch are never read; one that comes out shows it is reading.
        """
        if self._running:
            return
        marker = next(self._markers)
        vehicle = f"marker{marker}"
        key = key_of(vehicle)
        deadline = time.monotonic() + STARTUP_TIMEOUT_SECONDS
        sent = 0
        while not any(seen == key for seen, _ in self._records):
            if time.monotonic() > deadline or self._stopped():
                self._fail("no report of the marker Vehicle came out")
            sent += 1
            # Moving on every turn, so no marker is a repeat of the one before it.
            marker_report = raw_report(vehicle, 10 * sent, latitude=60.0 + sent / 10_000)
            self._produce(key, self.frame(marker_report))
            self._read_for(2.0)
        self._running = True

    def _stopped(self) -> bool:
        self._container.get_wrapped_container().reload()
        return str(self._container.get_wrapped_container().status) != "running"

    def _has(self, key: bytes, event_time: datetime) -> bool:
        return any(
            seen == key and value["event_time"] == event_time for seen, value in self._records
        )

    def _wait_for(self, done: Callable[[], bool], seconds: float, what: str) -> None:
        deadline = time.monotonic() + seconds
        while not done():
            if time.monotonic() > deadline or self._stopped():
                self._fail(f"{what} did not come out")
            self._read_once(0.2)

    def _read_for(self, seconds: float) -> None:
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            self._read_once(0.2)

    def _read_once(self, timeout: float) -> None:
        message = self._consumer.poll(timeout)
        if message is None:
            return
        assert message.error() is None, message.error()
        raw_key = message.key()
        assert isinstance(raw_key, bytes)
        value = self._deserialize(
            message.value(), SerializationContext(CLEAN_TOPIC, MessageField.VALUE)
        )
        assert isinstance(value, dict)
        self._records.append((raw_key, value))

    def _fail(self, what: str) -> None:
        wrapped = self._container.get_wrapped_container()
        wrapped.reload()
        output = wrapped.logs(tail=60).decode("utf-8", errors="replace")
        seen = [(key.decode(), value["event_time"]) for key, value in self._records]
        pytest.fail(
            f"{what} (processor container status {wrapped.status}); records read from the Clean "
            f"topic: {seen}; the processor's last output:\n{output}",
            pytrace=False,
        )


@pytest.fixture(scope="module")
def platform(
    processor: DockerContainer, kafka_bootstrap: str, registry_url: str
) -> Iterator[Platform]:
    registry = SchemaRegistryClient({"url": registry_url})
    raw_schema = (REPO_ROOT / "schemas" / "VehiclePosition.avsc").read_text(encoding="utf-8")
    producer = Producer({"bootstrap.servers": kafka_bootstrap, "partitioner": "murmur2_random"})
    consumer = Consumer(
        {
            "bootstrap.servers": kafka_bootstrap,
            "group.id": "processor-integration-test",
            "enable.auto.commit": False,
        }
    )
    consumer.assign([TopicPartition(CLEAN_TOPIC, 0, OFFSET_BEGINNING)])
    try:
        yield Platform(
            producer,
            consumer,
            AvroSerializer(
                registry,
                raw_schema,
                conf={"auto.register.schemas": False, "use.latest.version": True},
            ),
            AvroDeserializer(registry),
            processor,
        )
    finally:
        consumer.close()


def test_a_copy_of_a_report_is_removed_and_the_newer_report_follows(platform: Platform) -> None:
    first = platform.frame(raw_report("01216", 0))
    newer = raw_report("01216", 2, latitude=60.1703)

    platform.send(key_of("01216"), first)
    platform.send(key_of("01216"), first)
    platform.publish("01216", newer)

    records = platform.recorded("01216", T0 + timedelta(seconds=2))
    assert [record["event_time"] for record in records] == [
        datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC),
        datetime(2026, 12, 1, 10, 0, 2, tzinfo=UTC),
    ]
    assert [record["rule_version"] for record in records] == [1, 1]
    assert [record["vehicle_number"] for record in records] == ["01216", "01216"]


def test_bytes_that_are_no_frame_and_a_frame_of_an_unknown_schema_id_are_skipped(
    platform: Platform,
) -> None:
    vehicle = "02001"
    frame = platform.frame(raw_report(vehicle, 0))
    unknown_schema_id = frame[:1] + (99999).to_bytes(4, "big") + frame[5:]

    platform.send(key_of(vehicle), b"\x07these bytes are no frame at all")
    platform.send(key_of(vehicle), unknown_schema_id)
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=60.1703))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=2))
    assert [record["event_time"] for record in records] == [
        datetime(2026, 12, 1, 10, 0, 2, tzinfo=UTC)
    ]


def test_of_two_reports_with_one_event_time_the_earlier_offsets_position_is_kept(
    platform: Platform,
) -> None:
    vehicle = "02002"

    platform.publish(vehicle, raw_report(vehicle, 0, latitude=60.1700))
    platform.publish(vehicle, raw_report(vehicle, 0, latitude=60.1705))
    platform.publish(vehicle, raw_report(vehicle, 12, latitude=60.1706))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=12))
    assert [(record["event_time"], record["latitude"]) for record in records] == [
        (datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC), 60.1700),
        (datetime(2026, 12, 1, 10, 0, 12, tzinfo=UTC), 60.1706),
    ]


def test_a_report_1012_metres_from_the_previous_one_a_second_later_is_absent(
    platform: Platform,
) -> None:
    vehicle = "02003"

    platform.publish(vehicle, raw_report(vehicle, 0, latitude=60.1700))
    platform.publish(vehicle, raw_report(vehicle, 1, latitude=60.1791))
    platform.publish(vehicle, raw_report(vehicle, 12, latitude=60.1701))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=12))
    assert [(record["event_time"], record["latitude"]) for record in records] == [
        (datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC), 60.1700),
        (datetime(2026, 12, 1, 10, 0, 12, tzinfo=UTC), 60.1701),
    ]


def test_a_report_without_coordinates_comes_out_with_null_latitude_and_longitude(
    platform: Platform,
) -> None:
    vehicle = "02004"

    platform.publish(vehicle, raw_report(vehicle, 0))
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=None, longitude=None))
    platform.publish(vehicle, raw_report(vehicle, 4, latitude=60.1703))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=4))
    assert [
        (record["event_time"], record["latitude"], record["longitude"]) for record in records
    ] == [
        (datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC), 60.17, 24.94),
        (datetime(2026, 12, 1, 10, 0, 2, tzinfo=UTC), None, None),
        (datetime(2026, 12, 1, 10, 0, 4, tzinfo=UTC), 60.1703, 24.94),
    ]


def test_an_event_time_an_hour_after_the_ingest_time_is_capped_at_ingest_time_plus_5_seconds(
    platform: Platform,
) -> None:
    vehicle = "02005"

    platform.publish(vehicle, raw_report(vehicle, 3600, ingest_seconds=0))
    platform.publish(vehicle, raw_report(vehicle, 20))

    records = platform.recorded(vehicle, T0 + timedelta(seconds=20))
    assert [record["event_time"] for record in records] == [
        datetime(2026, 12, 1, 10, 0, 5, tzinfo=UTC),
        datetime(2026, 12, 1, 10, 0, 20, tzinfo=UTC),
    ]


def test_a_kept_report_changes_nothing_but_its_rule_version(platform: Platform) -> None:
    vehicle = "02006"
    report = raw_report(
        vehicle,
        0,
        operating_contractor_id=12,
        route_id=None,
        designation="550",
        direction=1,
        headsign="Itis",
        operating_day=date(2026, 12, 1),
        start_time="12:00",
        stop_id="1234",
        heading_degrees=90,
        speed_ms=10.5,
        delay_seconds=-5,
    )

    platform.publish(vehicle, report)
    platform.publish(vehicle, raw_report(vehicle, 20))

    [kept, _] = platform.recorded(vehicle, T0 + timedelta(seconds=20))
    assert kept == {
        "operator_id": "0055",
        "vehicle_number": "02006",
        "operating_contractor_id": 12,
        "mode": "bus",
        "route_id": None,
        "designation": "550",
        "direction": 1,
        "headsign": "Itis",
        "operating_day": date(2026, 12, 1),
        "start_time": "12:00",
        "stop_id": "1234",
        "event_time": datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC),
        "ingest_time": datetime(2026, 12, 1, 10, 0, 1, tzinfo=UTC),
        "latitude": 60.17,
        "longitude": 24.94,
        "heading_degrees": 90,
        "speed_ms": 10.5,
        "delay_seconds": -5,
        "rule_version": 1,
    }


def test_after_a_restart_of_the_processor_a_copy_of_the_last_kept_report_is_still_dropped(
    platform: Platform,
) -> None:
    vehicle = "02007"

    platform.publish(vehicle, raw_report(vehicle, 0, speed_ms=10.0))
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=60.1703, speed_ms=10.0))
    platform.recorded(vehicle, T0 + timedelta(seconds=2))
    platform.restart_processor()
    # Same Event time as the last kept report, a speed of its own to tell it from the original.
    platform.publish(vehicle, raw_report(vehicle, 2, latitude=60.1703, speed_ms=99.0))
    platform.publish(vehicle, raw_report(vehicle, 12, latitude=60.1704, speed_ms=10.0))

    # A micro-batch replayed after the restart may repeat records, so this asserts on the copy.
    records = platform.recorded(vehicle, T0 + timedelta(seconds=12))
    assert 99.0 not in [record["speed_ms"] for record in records]
