"""The MQTT feed of one broker, HSL's or the test broker.

The produce work stays inside the MQTT callback. SPIKE-01 (docs/spikes/C-015-ingest-libraries.md)
ran this shape for 10 minutes at 1106 messages/s with no loss and no disconnect, although the
callback stalled for up to 12.6 s. A stall past 1.5 times paho's 60 s keepalive drops the
connection (Mosquitto 2.0.23 dropped one at 91 s and not a 70 s one), which `on_connect` answers by
subscribing again; while the live broker is read, a loop that hangs for good fails the liveness
probe.
"""

from collections.abc import Callable
from functools import partial

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion
from paho.mqtt.properties import Properties
from paho.mqtt.reasoncodes import ReasonCode

from hfp_feed_ingest.application.ports.inbound import IngestMessagePort
from hfp_feed_ingest.domain.event_type import EventType
from hfp_feed_ingest.settings import (
    ONGOING_JOURNEY_PREFIX,
    BrokerSettings,
    ReconnectDelaySeconds,
)

# One filter per event type the platform takes, so the broker sends no other.
TOPIC_FILTERS = [
    ("/".join([*ONGOING_JOURNEY_PREFIX, event_type.value.lower(), "#"]), 0)
    for event_type in EventType
]


def _handle_connect(
    on_connected: Callable[[str], None],
    client: mqtt.Client,
    userdata: object,
    flags: mqtt.ConnectFlags,
    reason_code: ReasonCode,
    properties: Properties | None,
) -> None:
    # Subscribing here and not once at start makes a reconnect subscribe again.
    client.subscribe(TOPIC_FILTERS)
    on_connected(str(reason_code))


def _handle_disconnect(
    on_disconnected: Callable[[str], None],
    client: mqtt.Client,
    userdata: object,
    flags: mqtt.DisconnectFlags,
    reason_code: ReasonCode,
    properties: Properties | None,
) -> None:
    on_disconnected(str(reason_code))


def _handle_message(
    on_message: IngestMessagePort,
    client: mqtt.Client,
    userdata: object,
    message: mqtt.MQTTMessage,
) -> None:
    topic_is_utf8 = True
    try:
        topic = message.topic  # paho decodes the bytes on this read
    except UnicodeDecodeError as error:
        topic = error.object.decode(errors="backslashreplace")
        topic_is_utf8 = False
    on_message(topic, bytes(message.payload), topic_is_utf8)


class MqttFeedConsumer:
    def __init__(
        self,
        broker: BrokerSettings,
        on_connected: Callable[[str], None],
        on_disconnected: Callable[[str], None],
        on_message: IngestMessagePort,
    ) -> None:
        """`on_connected` and `on_disconnected` get the client's reason as text, `on_message` the
        topic, the payload and whether the topic was UTF-8; if not, each invalid byte is a
        backslash escape in the text."""
        self._broker = broker
        client = mqtt.Client(CallbackAPIVersion.VERSION2)
        client.on_connect = partial(_handle_connect, on_connected)
        client.on_disconnect = partial(_handle_disconnect, on_disconnected)
        client.on_message = partial(_handle_message, on_message)
        client.reconnect_delay_set(ReconnectDelaySeconds.MIN, ReconnectDelaySeconds.MAX)
        self._client = client

    def run(self) -> None:
        """Block until `stop`, connecting again after every failure, the first one included."""
        self._client.connect_async(self._broker.host, self._broker.port)
        self._client.loop_forever(retry_first_connection=True)

    def stop(self) -> None:
        self._client.disconnect()
