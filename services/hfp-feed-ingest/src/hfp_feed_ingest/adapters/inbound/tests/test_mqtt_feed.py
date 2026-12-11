"""MqttFeedConsumer: what it subscribes to on a real broker, and what it hands on.

The cases for what it hands on go through paho's own dispatch with no broker, because Mosquitto
disconnects a publisher whose topic is not UTF-8, so the test broker cannot deliver one.
"""

import threading

import paho.mqtt.client as mqtt
import pytest
from paho.mqtt.enums import CallbackAPIVersion
from paho.mqtt.properties import Properties
from paho.mqtt.reasoncodes import ReasonCode

from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.settings import Settings

TIMEOUT_SECONDS = 30

# The 18 event types of the HSL page, as the topic spells them.
EVENT_TYPE_LEVELS = (
    "vp", "due", "arr", "ars", "dep", "pde", "pas", "wait", "doo",
    "doc", "tlr", "tla", "da", "dout", "ba", "bout", "vja", "vjout",
)  # fmt: skip
# Published after all the others, on a topic the feed wants, so its arrival says they are through.
LAST_TOPIC = "/hfp/v2/journey/ongoing/vp/last"


@pytest.mark.integration
@pytest.mark.enable_socket
def test_feed_subscribes_to_the_four_wanted_event_types_when_it_connects(
    mqtt_address: tuple[str, int],
) -> None:
    host, port = mqtt_address
    granted: list[str] = []
    handed_on: list[str] = []
    subscribed = threading.Event()
    last_arrived = threading.Event()

    def take(topic: str, payload: bytes, topic_is_utf8: bool) -> None:
        handed_on.append(topic)
        if topic == LAST_TOPIC:
            last_arrived.set()

    def note_grant(
        client: mqtt.Client,
        userdata: object,
        mid: int,
        reason_codes: list[ReasonCode],
        properties: Properties | None,
    ) -> None:
        granted.extend(str(code) for code in reason_codes)
        subscribed.set()

    feed = MqttFeedConsumer(
        Settings(
            mqtt_host=host,
            mqtt_port=port,
            kafka_bootstrap_servers="kafka:9092",
            schema_registry_url="http://registry:8081",
        ),
        on_connected=lambda reason: None,
        on_disconnected=lambda reason: None,
        on_message=take,
    )
    # The feed sets no on_subscribe of its own; this one only reads what the broker granted.
    feed._client.on_subscribe = note_grant
    publisher = mqtt.Client(CallbackAPIVersion.VERSION2)
    publisher.connect(host, port)
    publisher.loop_start()
    running = threading.Thread(target=feed.run, daemon=True)

    running.start()

    try:
        assert subscribed.wait(TIMEOUT_SECONDS)
        published = [f"/hfp/v2/journey/ongoing/{level}/bus" for level in EVENT_TYPE_LEVELS]
        for topic in [*published, "/hfp/v2/journey/upcoming/vp/bus", LAST_TOPIC]:
            publisher.publish(topic, b"{}", qos=1).wait_for_publish(TIMEOUT_SECONDS)
        assert last_arrived.wait(TIMEOUT_SECONDS)
    finally:
        feed.stop()
        running.join(TIMEOUT_SECONDS)
        publisher.disconnect()
        publisher.loop_stop()
    # One subscription of four filters, each at QoS 0.
    assert granted == ["Granted QoS 0"] * 4
    assert handed_on == [
        "/hfp/v2/journey/ongoing/vp/bus",
        "/hfp/v2/journey/ongoing/arr/bus",
        "/hfp/v2/journey/ongoing/ars/bus",
        "/hfp/v2/journey/ongoing/dep/bus",
        "/hfp/v2/journey/ongoing/vp/last",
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
