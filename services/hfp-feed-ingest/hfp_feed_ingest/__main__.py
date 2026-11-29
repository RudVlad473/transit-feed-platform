"""Process wiring: HSL's MQTT feed in, VehiclePosition records out (tested end to end, plan 01-12).

The produce work stays inside the MQTT callback. SPIKE-01 (docs/spikes/C-015-ingest-libraries.md)
ran this shape for 10 minutes at 1106 messages/s with no loss and no disconnect, although the
callback stalled for up to 12.6 s; a stall past paho's 60 s keepalive drops the connection, which
`on_connect` answers by subscribing again, and a loop that hangs for good fails the liveness probe.
"""

import signal
from datetime import UTC, datetime
from threading import Thread
from types import FrameType

import paho.mqtt.client as mqtt
from paho.mqtt.enums import CallbackAPIVersion
from paho.mqtt.properties import Properties
from paho.mqtt.reasoncodes import ReasonCode

from hfp_feed_ingest.accept import accept
from hfp_feed_ingest.health import HealthState, serve_health
from hfp_feed_ingest.log import log_event
from hfp_feed_ingest.normalize import normalize
from hfp_feed_ingest.parsing import ParseFailure
from hfp_feed_ingest.record import Recorder
from hfp_feed_ingest.settings import Settings

RECONNECT_MIN_SECONDS = 1
RECONNECT_MAX_SECONDS = 30


def utc_now() -> datetime:
    return datetime.now(UTC)


def main() -> None:
    settings = Settings()
    health = HealthState(utc_now)
    recorder = Recorder.from_settings(
        settings, on_produced=health.produced, on_delivered=health.delivered
    )
    health.producer_ready()

    health_server = serve_health(health, settings.health_port)
    Thread(target=health_server.serve_forever, daemon=True).start()

    client = mqtt.Client(CallbackAPIVersion.VERSION2)

    def on_connect(
        client: mqtt.Client,
        userdata: object,
        flags: mqtt.ConnectFlags,
        reason_code: ReasonCode,
        properties: Properties | None,
    ) -> None:
        # Subscribing here and not once at start makes a reconnect subscribe again.
        client.subscribe(settings.mqtt_topic_filter)
        health.connected()
        log_event("mqtt_connected", reason=str(reason_code))

    def on_disconnect(
        client: mqtt.Client,
        userdata: object,
        flags: mqtt.DisconnectFlags,
        reason_code: ReasonCode,
        properties: Properties | None,
    ) -> None:
        health.disconnected()
        log_event("mqtt_disconnected", reason=str(reason_code))

    def on_message(client: mqtt.Client, userdata: object, message: mqtt.MQTTMessage) -> None:
        health.message_seen()
        accepted = accept(message.topic, bytes(message.payload))
        if isinstance(accepted, ParseFailure):
            log_event("parse_failure", reason=accepted.reason.value, topic=message.topic)
            return
        recorder.record(normalize(accepted, utc_now))

    def on_sigterm(signal_number: int, frame: FrameType | None) -> None:
        client.disconnect()

    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = on_message
    client.reconnect_delay_set(RECONNECT_MIN_SECONDS, RECONNECT_MAX_SECONDS)
    signal.signal(signal.SIGTERM, on_sigterm)

    client.connect_async(settings.mqtt_host, settings.mqtt_port)
    client.loop_forever(retry_first_connection=True)

    recorder.flush()
    health_server.shutdown()


if __name__ == "__main__":
    main()
