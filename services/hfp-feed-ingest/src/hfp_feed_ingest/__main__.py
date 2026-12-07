"""Process wiring: HSL's MQTT feed in; VehiclePosition, StopEvent and dead-letter records out.

tests/test_service_integration.py runs it as a process against a real broker and event log.
"""

import signal
from datetime import UTC, datetime
from functools import partial
from threading import Thread
from types import FrameType

from prometheus_client import CollectorRegistry

from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.adapters.outbound.event_log import EventLogProducer
from hfp_feed_ingest.adapters.outbound.health_server import serve_health
from hfp_feed_ingest.adapters.outbound.ingest_metrics import IngestMetrics
from hfp_feed_ingest.application.dead_letter import DeadLetter
from hfp_feed_ingest.application.ingest_message import ingest_message
from hfp_feed_ingest.health import HealthState, health_response
from hfp_feed_ingest.log import LogEvent, log_event
from hfp_feed_ingest.settings import Settings


def utc_now() -> datetime:
    return datetime.now(UTC)


def main() -> None:
    settings = Settings()
    health = HealthState(utc_now, idle_ends_liveness=not settings.test_environment)
    producer = EventLogProducer.from_settings(
        settings, on_produced=health.produced, on_delivered=health.delivered
    )
    health.producer_ready()

    registry = CollectorRegistry()
    metrics = IngestMetrics(registry)
    health_server = serve_health(partial(health_response, health), registry, settings.health_port)
    Thread(target=health_server.serve_forever, daemon=True).start()

    def on_connected(reason: str) -> None:
        health.connected()
        log_event(LogEvent.MQTT_CONNECTED, reason=reason)

    def on_disconnected(reason: str) -> None:
        health.disconnected()
        log_event(LogEvent.MQTT_DISCONNECTED, reason=reason)

    def reject(letter: DeadLetter) -> None:
        producer.send_rejected(letter)
        metrics.count_rejected(letter.reason)

    def on_message(topic: str, payload: bytes, topic_is_utf8: bool) -> None:
        health.message_seen()
        ingest_message(
            topic,
            payload,
            topic_is_utf8=topic_is_utf8,
            clock=utc_now,
            send=producer.send,
            send_stop_event=producer.send_stop_event,
            reject=reject,
            ignore=metrics.count_ignored,
        )

    feed = MqttFeedConsumer(settings, on_connected, on_disconnected, on_message)

    def on_sigterm(signal_number: int, frame: FrameType | None) -> None:
        feed.stop()

    signal.signal(signal.SIGTERM, on_sigterm)
    host, port = settings.broker_address()
    log_event(
        LogEvent.BROKER_SELECTED,
        host=host,
        port=str(port),
        test_environment=str(settings.test_environment).lower(),
    )
    feed.run()

    producer.flush()
    health_server.shutdown()


if __name__ == "__main__":
    main()
