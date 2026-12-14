"""Process wiring: an MQTT feed in; VehiclePosition, StopEvent and dead-letter records out.

The feed is HSL's broker or the test broker, as the flag `live-feed` says while the process runs.
tests/test_service_integration.py runs it as a process against a real broker and event log, and
tests/test_feed_switch_integration.py switches it between two brokers.
"""

import signal
from datetime import UTC, datetime
from functools import partial
from threading import Event, Thread
from types import FrameType

from prometheus_client import CollectorRegistry

from hfp_feed_ingest.adapters.inbound.feed_flag import FeedFlagReader
from hfp_feed_ingest.adapters.inbound.health_server import serve_health
from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.adapters.outbound.event_log import EventLogProducer
from hfp_feed_ingest.adapters.outbound.ingest_metrics import IngestMetrics
from hfp_feed_ingest.application.ingest_message import ingest_message
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.health import HealthState, health_response
from hfp_feed_ingest.log import LogEvent, log_event
from hfp_feed_ingest.settings import FLAG_POLL_SECONDS, Settings


def utc_now() -> datetime:
    return datetime.now(UTC)


def stop_feed(feed: MqttFeedConsumer, running: Thread) -> None:
    """Return once the feed's thread has ended. paho-mqtt 2.2.0 loses a `disconnect` made while a
    connection attempt is under way, so it is made again until the thread ends."""
    while running.is_alive():
        feed.stop()
        running.join(1.0)


def main() -> None:
    settings = Settings()
    health = HealthState(utc_now)
    producer = EventLogProducer.from_settings(
        settings, on_produced=health.produced, on_delivered=health.delivered
    )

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

    def start_feed(source: FeedSourceEnum) -> tuple[MqttFeedConsumer, Thread]:
        # Bound here, so that a record carries the source of the client that got its message.
        send = partial(producer.send, feed_source=source)
        send_stop_event = partial(producer.send_stop_event, feed_source=source)

        def on_message(topic: str, payload: bytes, topic_is_utf8: bool) -> None:
            health.message_seen()
            ingest_message(
                topic,
                payload,
                topic_is_utf8=topic_is_utf8,
                clock=utc_now,
                send=send,
                send_stop_event=send_stop_event,
                reject=producer.send_rejected,
                count_rejected=metrics.count_rejected,
                ignore=metrics.count_ignored,
            )

        broker = settings.resolve_broker(source)
        feed = MqttFeedConsumer(broker, on_connected, on_disconnected, on_message)
        health.apply_source(source)
        log_event(
            LogEvent.BROKER_SELECTED,
            host=broker.host,
            port=str(broker.port),
            test_environment=str(source is FeedSourceEnum.TEST).lower(),
        )
        running = Thread(target=feed.run, daemon=True)
        running.start()
        return feed, running

    def get_start_source() -> FeedSourceEnum:
        return settings.start_source

    fetch_source = (
        get_start_source
        if settings.flag_service_url is None
        else FeedFlagReader(settings.flag_service_url).fetch_source
    )

    stopping = Event()

    def on_sigterm(signal_number: int, frame: FrameType | None) -> None:
        stopping.set()

    signal.signal(signal.SIGTERM, on_sigterm)

    # Read before the first connection, so that a restart with the flag on starts on HSL's feed.
    wanted = fetch_source()
    source = settings.start_source if wanted is None else wanted
    if wanted is None:
        log_event(LogEvent.FLAG_UNREAD)
    feed, running = start_feed(source)
    was_read = wanted is not None

    while not stopping.wait(FLAG_POLL_SECONDS):
        if not running.is_alive():
            # An error in the feed's thread ends that thread alone; ending the process restarts it.
            raise RuntimeError("the MQTT feed stopped on its own")
        wanted = fetch_source()
        if wanted is None:
            if was_read:
                log_event(LogEvent.FLAG_UNREAD)
        elif wanted is not source:
            stop_feed(feed, running)
            source = wanted
            feed, running = start_feed(source)
        was_read = wanted is not None

    stop_feed(feed, running)
    producer.flush()
    health_server.shutdown()


if __name__ == "__main__":
    main()
