"""MqttFeedConsumer's message callback, fed paho's own message object through paho's own dispatch.

Mosquitto disconnects a publisher whose topic is not UTF-8, so the test broker cannot deliver one.
"""

import json

import paho.mqtt.client as mqtt
import pytest

from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.settings import Settings


def test_feed_drops_and_logs_a_message_whose_topic_is_not_utf8(
    capsys: pytest.CaptureFixture[str],
) -> None:
    handed_on: list[tuple[str, bytes]] = []
    feed = MqttFeedConsumer(
        Settings(kafka_bootstrap_servers="kafka:9092", schema_registry_url="http://registry:8081"),
        on_connected=lambda reason: None,
        on_disconnected=lambda reason: None,
        on_message=lambda topic, payload: handed_on.append((topic, payload)),
    )
    message = mqtt.MQTTMessage(topic=b"/hfp/\xff")
    message.payload = b"{}"

    feed._client._handle_on_message(message)

    assert handed_on == []
    [line] = capsys.readouterr().out.splitlines()
    assert json.loads(line) == {
        "event": "parse_failure",
        "reason": "invalid_topic",
        "topic": "/hfp/\\xff",
    }
