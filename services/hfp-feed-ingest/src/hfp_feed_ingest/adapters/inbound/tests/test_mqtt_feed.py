"""MqttFeedConsumer's message callback, fed paho's own message object through paho's own dispatch.

Mosquitto disconnects a publisher whose topic is not UTF-8, so the test broker cannot deliver one.
"""

import paho.mqtt.client as mqtt
import pytest

from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.settings import Settings


@pytest.mark.parametrize(
    ("wire_topic", "handed_topic", "topic_is_utf8"),
    [
        (b"/hfp/\xff", "/hfp/\\xff", False),
        (b"/hfp/v2", "/hfp/v2", True),
    ],
)
def test_feed_hands_on_a_message_with_its_topic_as_text_and_whether_it_was_utf8(
    wire_topic: bytes, handed_topic: str, topic_is_utf8: bool
) -> None:
    handed_on: list[tuple[str, bytes, bool]] = []
    feed = MqttFeedConsumer(
        Settings(kafka_bootstrap_servers="kafka:9092", schema_registry_url="http://registry:8081"),
        on_connected=lambda reason: None,
        on_disconnected=lambda reason: None,
        on_message=lambda topic, payload, utf8: handed_on.append((topic, payload, utf8)),
    )
    message = mqtt.MQTTMessage(topic=wire_topic)
    message.payload = b"{}"

    feed._client._handle_on_message(message)

    assert handed_on == [(handed_topic, b"{}", topic_is_utf8)]
