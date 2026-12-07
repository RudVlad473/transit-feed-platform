"""MqttFeedConsumer's callbacks, called as paho calls them, with no broker.

The message cases go through paho's own dispatch, because Mosquitto disconnects a publisher whose
topic is not UTF-8, so the test broker cannot deliver one.
"""

from collections.abc import Callable
from typing import cast

import paho.mqtt.client as mqtt
import pytest
from paho.mqtt.packettypes import PacketTypes
from paho.mqtt.reasoncodes import ReasonCode

from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.settings import Settings


def test_feed_subscribes_to_the_four_wanted_event_types_when_it_connects(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    subscribed: list[object] = []
    feed = MqttFeedConsumer(
        Settings(kafka_bootstrap_servers="kafka:9092", schema_registry_url="http://registry:8081"),
        on_connected=lambda reason: None,
        on_disconnected=lambda reason: None,
        on_message=lambda topic, payload, utf8: None,
    )
    monkeypatch.setattr(feed._client, "subscribe", subscribed.append)
    # paho types `on_connect` as its version 1 callback, whatever version the client was built for.
    handle_connect = cast("Callable[..., None]", feed._client.on_connect)

    handle_connect(
        feed._client,
        None,
        mqtt.ConnectFlags(session_present=False),
        ReasonCode(PacketTypes.CONNACK),
        None,
    )

    assert subscribed == [
        [
            ("/hfp/v2/journey/ongoing/vp/#", 0),
            ("/hfp/v2/journey/ongoing/arr/#", 0),
            ("/hfp/v2/journey/ongoing/ars/#", 0),
            ("/hfp/v2/journey/ongoing/dep/#", 0),
        ]
    ]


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
