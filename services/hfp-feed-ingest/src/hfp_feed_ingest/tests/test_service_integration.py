"""The running service between a real Mosquitto and a real Kafka with its Schema Registry (D-10).

The fixtures are in conftest.py. Messages go in through the broker, and what the service did with
them is read from the event log, decoded with the registry's schema.
"""

import itertools
import json
import subprocess
import time
from collections.abc import Iterator
from pathlib import Path

import paho.mqtt.client as mqtt
import pytest
from confluent_kafka import OFFSET_BEGINNING, Consumer, TopicPartition
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroDeserializer
from confluent_kafka.serialization import MessageField, SerializationContext
from paho.mqtt.enums import CallbackAPIVersion

from hfp_feed_ingest.tests.hsl_example import example_payload, example_topic

pytestmark = [pytest.mark.integration, pytest.mark.enable_socket]

TIMEOUT_SECONDS = 30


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
            example_topic().replace("/0055/01216/", f"/0099/{marker_vehicle}/"),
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


def test_startup_output_says_the_service_is_not_in_a_test_environment(
    ingest_service: subprocess.Popen[bytes], ingest_output: Path
) -> None:
    output = ingest_output.read_text(encoding="utf-8")

    events = [json.loads(line) for line in output.splitlines() if line.startswith("{")]

    [selected] = [event for event in events if event["event"] == "broker_selected"]
    assert selected["test_environment"] == "false"
