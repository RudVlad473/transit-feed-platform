"""MqttFeedConsumer on a real broker: what it subscribes to, and what it hands on from there."""

import threading
from functools import partial

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion
from paho.mqtt.properties import Properties
from paho.mqtt.reasoncodes import ReasonCode

from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.settings import BrokerSettings

TIMEOUT_SECONDS = 30

# The event types of the HSL page, as the topic spells them.
EVENT_TYPE_LEVELS = (
    "vp", "due", "arr", "ars", "dep", "pde", "pas", "wait", "doo",
    "doc", "tlr", "tla", "da", "dout", "ba", "bout", "vja", "vjout",
)  # fmt: skip
# Published after all the others, on a topic the feed wants, so its arrival says they are through.
LAST_TOPIC = "/hfp/v2/journey/ongoing/vp/last"


def receive_topic(
    handed_on: list[str],
    last_arrived: threading.Event,
    topic: str,
    payload: bytes,
    topic_is_utf8: bool,
) -> None:
    handed_on.append(topic)
    if topic == LAST_TOPIC:
        last_arrived.set()


def record_grant(
    granted: list[str],
    subscribed: threading.Event,
    client: mqtt.Client,
    userdata: object,
    mid: int,
    reason_codes: list[ReasonCode],
    properties: Properties | None,
) -> None:
    granted.extend(str(code) for code in reason_codes)
    subscribed.set()


def test_feed_subscribes_to_the_four_wanted_event_types_when_it_connects(
    mqtt_address: tuple[str, int],
) -> None:
    host, port = mqtt_address
    granted: list[str] = []
    handed_on: list[str] = []
    subscribed = threading.Event()
    last_arrived = threading.Event()
    feed = MqttFeedConsumer(
        BrokerSettings(host=host, port=port),
        on_connected=lambda reason: None,
        on_disconnected=lambda reason: None,
        on_message=partial(receive_topic, handed_on, last_arrived),
    )
    # The feed sets no on_subscribe of its own; this one only reads what the broker granted.
    feed._client.on_subscribe = partial(record_grant, granted, subscribed)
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
    assert granted == ["Granted QoS 0"] * 4
    assert handed_on == [
        "/hfp/v2/journey/ongoing/vp/bus",
        "/hfp/v2/journey/ongoing/arr/bus",
        "/hfp/v2/journey/ongoing/ars/bus",
        "/hfp/v2/journey/ongoing/dep/bus",
        "/hfp/v2/journey/ongoing/vp/last",
    ]
