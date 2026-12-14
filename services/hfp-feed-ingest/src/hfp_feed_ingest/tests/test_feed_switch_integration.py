"""The running service switching between two real brokers as the flag in a real Flipt says.

A report is told apart by its vehicle number, which each case has of its own, and its source is read
from the record's header in the event log.
"""

import json
import subprocess
import time
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

import paho.mqtt.client as mqtt
import pytest
from confluent_kafka import OFFSET_BEGINNING, Consumer, TopicPartition
from paho.mqtt.enums import CallbackAPIVersion
from testcontainers.core.network import Network

from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.settings import FLAG_POLL_SECONDS
from hfp_feed_ingest.tests.conftest import (
    FlagServiceDriver,
    free_port,
    running_broker,
    running_flag_service,
    running_ingest,
)
from hfp_feed_ingest.tests.hsl_example import example_payload, example_topic

pytestmark = [pytest.mark.integration, pytest.mark.enable_socket]

SWITCH_SECONDS = 15


@dataclass(frozen=True)
class PlatformSettings:
    """Where the service under test finds its brokers and its event log."""

    kafka_bootstrap: str
    registry_url: str
    topic: str
    brokers: dict[FeedSourceEnum, tuple[str, int]]


class FeedSwitchDriver:
    """A test's way into the running service: both brokers, the event log and its output."""

    def __init__(
        self,
        publishers: dict[FeedSourceEnum, mqtt.Client],
        consumer: Consumer,
        service: subprocess.Popen[bytes],
        output: Path,
    ) -> None:
        self._publishers = publishers
        self._consumer = consumer
        self._service = service
        self._output = output
        self._records: list[tuple[bytes, dict[str, object]]] = []

    def publish(self, broker: FeedSourceEnum, vehicle_number: str) -> None:
        topic = example_topic().replace("/0055/01216/", f"/0055/{vehicle_number}/")
        sent = self._publishers[broker].publish(topic, example_payload(), qos=1)
        sent.wait_for_publish(SWITCH_SECONDS)
        assert sent.is_published()

    def publish_until_recorded(
        self, broker: FeedSourceEnum, vehicle_number: str
    ) -> dict[str, object]:
        """The headers of the vehicle's first record. A report published before the service has
        subscribed to the broker is lost, so it is published again until one is recorded."""
        deadline = time.monotonic() + SWITCH_SECONDS
        while not self.recorded(vehicle_number):
            if time.monotonic() > deadline or self._service.poll() is not None:
                pytest.fail(
                    f"no record of a report published to the {broker} broker (service exit code "
                    f"{self._service.poll()}); the service's output:\n"
                    f"{self._output.read_text(encoding='utf-8')[-4000:]}",
                    pytrace=False,
                )
            self.publish(broker, vehicle_number)
            self._read_once()
        return self.recorded(vehicle_number)[0]

    def recorded(self, vehicle_number: str) -> list[dict[str, object]]:
        """The headers of each record of the vehicle among those read so far."""
        key = f"0055/{vehicle_number}".encode()
        return [headers for seen, headers in self._records if seen == key]

    def terminate(self) -> int:
        """Send SIGTERM, as a rollout does, and answer the service's exit status."""
        self._service.terminate()
        return self._service.wait(SWITCH_SECONDS)

    def logged(self, event: str) -> list[dict[str, str]]:
        """The service's log lines of one event."""
        lines = self._output.read_text(encoding="utf-8").splitlines()
        events = [json.loads(line) for line in lines if line.startswith("{")]
        return [line for line in events if line["event"] == event]

    def _read_once(self) -> None:
        message = self._consumer.poll(0.2)
        if message is None:
            return
        assert message.error() is None, message.error()
        key = message.key()
        assert isinstance(key, bytes)
        self._records.append((key, dict(message.headers() or [])))


@contextmanager
def running_switch(
    settings: PlatformSettings, flag_url: str, output: Path
) -> Iterator[FeedSwitchDriver]:
    """The service started in a test environment, reading the flag at `flag_url`."""
    live_host, live_port = settings.brokers[FeedSourceEnum.LIVE]
    test_host, test_port = settings.brokers[FeedSourceEnum.TEST]
    variables = {
        "KAFKA_BOOTSTRAP_SERVERS": settings.kafka_bootstrap,
        "SCHEMA_REGISTRY_URL": settings.registry_url,
        "MQTT_HOST": live_host,
        "MQTT_PORT": str(live_port),
        "TEST_BROKER_HOST": test_host,
        "TEST_BROKER_PORT": str(test_port),
        "TEST_ENVIRONMENT": "true",
        "FLAG_SERVICE_URL": flag_url,
    }
    publishers = {}
    for source, address in settings.brokers.items():
        publisher = mqtt.Client(CallbackAPIVersion.VERSION2)
        publisher.connect(*address)
        publisher.loop_start()
        publishers[source] = publisher
    consumer = Consumer(
        {
            "bootstrap.servers": settings.kafka_bootstrap,
            "group.id": "feed-switch-integration-test",
            "enable.auto.commit": False,
        }
    )
    consumer.assign([TopicPartition(settings.topic, 0, OFFSET_BEGINNING)])
    try:
        with running_ingest(variables, free_port(), output) as service:
            yield FeedSwitchDriver(publishers, consumer, service, output)
    finally:
        consumer.close()
        for publisher in publishers.values():
            publisher.disconnect()
            publisher.loop_stop()


@pytest.fixture(scope="module")
def second_mqtt_address(container_network: Network) -> Iterator[tuple[str, int]]:
    with running_broker(container_network) as address:
        yield address


@pytest.fixture(scope="module")
def platform_settings(
    kafka_bootstrap: str,
    registry_url: str,
    vehicle_position_topic: str,
    stop_event_topic: str,
    dlq_topic: str,
    mqtt_address: tuple[str, int],
    second_mqtt_address: tuple[str, int],
) -> PlatformSettings:
    return PlatformSettings(
        kafka_bootstrap=kafka_bootstrap,
        registry_url=registry_url,
        topic=vehicle_position_topic,
        brokers={FeedSourceEnum.LIVE: mqtt_address, FeedSourceEnum.TEST: second_mqtt_address},
    )


class TestFeedSwitchStartedWithTheFlagOff:
    def test_a_report_from_the_test_broker_is_recorded_as_test(
        self, platform_settings: PlatformSettings, flag_service: FlagServiceDriver, tmp_path: Path
    ) -> None:
        flag_service.apply_flag(enabled=False)

        with running_switch(platform_settings, flag_service.url, tmp_path / "output.log") as ingest:
            headers = ingest.publish_until_recorded(FeedSourceEnum.TEST, "00060")

        assert headers == {"feed_source": b"test"}

    def test_the_live_broker_is_read_once_the_flag_is_turned_on(
        self, platform_settings: PlatformSettings, flag_service: FlagServiceDriver, tmp_path: Path
    ) -> None:
        flag_service.apply_flag(enabled=False)
        with running_switch(platform_settings, flag_service.url, tmp_path / "output.log") as ingest:
            flag_service.apply_flag(enabled=True)

            headers = ingest.publish_until_recorded(FeedSourceEnum.LIVE, "00061")
            selected = ingest.logged("broker_selected")

        assert headers == {"feed_source": b"live"}
        assert [line["test_environment"] for line in selected] == ["true", "false"]
        # scripts/cluster/lifecycle/deploy.fish matches the fields in this order.
        assert list(selected[-1]) == ["event", "host", "port", "test_environment"]

    def test_the_test_broker_is_no_longer_read_once_the_flag_is_turned_on(
        self, platform_settings: PlatformSettings, flag_service: FlagServiceDriver, tmp_path: Path
    ) -> None:
        flag_service.apply_flag(enabled=False)
        with running_switch(platform_settings, flag_service.url, tmp_path / "output.log") as ingest:
            flag_service.apply_flag(enabled=True)
            ingest.publish_until_recorded(FeedSourceEnum.LIVE, "00062")

            ingest.publish(FeedSourceEnum.TEST, "00063")
            # A later report's record, so that one of the earlier report would have been read.
            ingest.publish_until_recorded(FeedSourceEnum.LIVE, "00064")

        assert ingest.recorded("00063") == []

    def test_sigterm_ends_the_service_with_status_zero_while_the_flag_is_being_read(
        self, platform_settings: PlatformSettings, flag_service: FlagServiceDriver, tmp_path: Path
    ) -> None:
        flag_service.apply_flag(enabled=False)
        with running_switch(platform_settings, flag_service.url, tmp_path / "output.log") as ingest:
            status = ingest.terminate()

        assert status == 0


class TestFeedSwitchStartedWithTheFlagOn:
    def test_the_live_broker_is_the_only_one_selected_in_a_test_environment(
        self, platform_settings: PlatformSettings, flag_service: FlagServiceDriver, tmp_path: Path
    ) -> None:
        flag_service.apply_flag(enabled=True)

        with running_switch(platform_settings, flag_service.url, tmp_path / "output.log") as ingest:
            headers = ingest.publish_until_recorded(FeedSourceEnum.LIVE, "00065")
            selected = ingest.logged("broker_selected")

        assert headers == {"feed_source": b"live"}
        assert [line["test_environment"] for line in selected] == ["false"]

    def test_the_test_broker_is_read_again_once_the_flag_is_turned_off(
        self, platform_settings: PlatformSettings, flag_service: FlagServiceDriver, tmp_path: Path
    ) -> None:
        flag_service.apply_flag(enabled=True)
        with running_switch(platform_settings, flag_service.url, tmp_path / "output.log") as ingest:
            flag_service.apply_flag(enabled=False)

            headers = ingest.publish_until_recorded(FeedSourceEnum.TEST, "00066")

        assert headers == {"feed_source": b"test"}

    def test_the_live_broker_is_still_read_once_the_flag_service_is_stopped(
        self, platform_settings: PlatformSettings, reaper: None, tmp_path: Path
    ) -> None:
        with running_flag_service() as stopping_service:
            stopping_service.apply_flag(enabled=True)
            with running_switch(
                platform_settings, stopping_service.url, tmp_path / "output.log"
            ) as ingest:
                stopping_service.stop()
                # Past two further reads, so that a line for each failed read would show.
                time.sleep(3 * FLAG_POLL_SECONDS)

                headers = ingest.publish_until_recorded(FeedSourceEnum.LIVE, "00067")
                unread = ingest.logged("flag_unread")

        assert headers == {"feed_source": b"live"}
        assert len(unread) == 1
