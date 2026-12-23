"""Process wiring: an MQTT feed in; VehiclePosition, StopEvent and dead-letter records out.

The feed is HSL's broker or the test broker, as the flag `live-feed` says while the process runs."""

import signal
from datetime import UTC, datetime
from functools import partial
from pathlib import Path
from threading import Event, Thread
from types import FrameType

from confluent_kafka.schema_registry import SchemaRegistryClient
from prometheus_client import CollectorRegistry

from event_log_client.producer import (
    AvroTopic,
    KeyedProducer,
    create_producer,
    create_value_serializer,
)
from hfp_feed_ingest.adapters.health import HealthState
from hfp_feed_ingest.adapters.inbound.feed_flag import FeedFlagReader
from hfp_feed_ingest.adapters.inbound.mqtt_feed import MqttFeedConsumer
from hfp_feed_ingest.adapters.outbound.event_log import (
    EventLogProducer,
    log_failed_delivery,
    log_full_queue,
)
from hfp_feed_ingest.adapters.outbound.ingest_metrics import IngestMetrics
from hfp_feed_ingest.application.ingest_message import ingest_message
from hfp_feed_ingest.domain.feed_source import FeedSourceEnum
from hfp_feed_ingest.log import LogEvent
from hfp_feed_ingest.settings import FLAG_POLL_SECONDS, PRODUCER_FLUSH_SECONDS, Settings
from service_observability.health_server import health_response, serve_health
from service_observability.log_line import log_event


def utc_now() -> datetime:
    return datetime.now(UTC)


def stop_feed(feed: MqttFeedConsumer, running: Thread) -> None:
    """Return once the feed's thread has ended. paho-mqtt 2.2.0 loses a `disconnect` made while a
    connection attempt is under way, so it is made again until the thread ends."""
    while running.is_alive():
        feed.stop()
        running.join(1.0)


def handle_connected(health: HealthState, reason: str) -> None:
    health.connected()
    log_event(LogEvent.MQTT_CONNECTED, reason=reason)


def handle_disconnected(health: HealthState, reason: str) -> None:
    health.disconnected()
    log_event(LogEvent.MQTT_DISCONNECTED, reason=reason)


def handle_feed_message(
    health: HealthState,
    metrics: IngestMetrics,
    event_log: EventLogProducer,
    source: FeedSourceEnum,
    topic: str,
    payload: bytes,
    topic_is_utf8: bool,
) -> None:
    health.message_seen()
    send = partial(event_log.send, feed_source=source)
    ingest_message(
        topic,
        payload,
        topic_is_utf8=topic_is_utf8,
        clock=utc_now,
        send=send,
        send_stop_event=send,
        reject=event_log.send_rejected,
        count_rejected=metrics.count_rejected,
        ignore=metrics.count_ignored,
    )


def start_feed(
    settings: Settings,
    health: HealthState,
    metrics: IngestMetrics,
    event_log: EventLogProducer,
    source: FeedSourceEnum,
) -> tuple[MqttFeedConsumer, Thread]:
    broker = settings.resolve_broker(source)
    feed = MqttFeedConsumer(
        broker,
        partial(handle_connected, health),
        partial(handle_disconnected, health),
        # The source is bound here, so a record carries that of the client that got its message.
        partial(handle_feed_message, health, metrics, event_log, source),
    )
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


def get_start_source(settings: Settings) -> FeedSourceEnum:
    return settings.start_source


def handle_sigterm(stopping: Event, signal_number: int, frame: FrameType | None) -> None:
    stopping.set()


def main() -> None:
    settings = Settings()
    health = HealthState(utc_now)

    # The subject `<topic>-value` of each Avro topic must already be registered
    # (shared/libs/schema-registry/python/schema_registry.py): a producer cannot register an
    # unreviewed schema. Fetching them here stops the process at start if a subject is missing or
    # the registry unreachable; the cached version then survives a later registry restart.
    schema_registry = SchemaRegistryClient({"url": settings.schema_registry_url})
    schema_registry.get_latest_version(f"{settings.vehicle_position_topic}-value")
    stop_event_subject = schema_registry.get_latest_version(f"{settings.stop_event_topic}-value")
    positions = AvroTopic(
        settings.vehicle_position_topic,
        create_value_serializer(
            schema_registry, Path(settings.schema_path).read_text(encoding="utf-8")
        ),
    )
    stop_events = AvroTopic(
        settings.stop_event_topic,
        create_value_serializer(schema_registry, stop_event_subject.schema),
    )
    client = create_producer(settings.kafka_bootstrap_servers)
    producer = KeyedProducer(
        client,
        on_produced=health.produced,
        on_delivered=health.delivered,
        on_delivery_failed=log_failed_delivery,
        on_queue_full=log_full_queue,
    )
    event_log = EventLogProducer(producer, positions, stop_events, settings.dlq_topic)

    registry = CollectorRegistry()
    metrics = IngestMetrics(registry)
    health_server = serve_health(partial(health_response, health), registry, settings.health_port)

    fetch_source = (
        partial(get_start_source, settings)
        if settings.flag_service_url is None
        else FeedFlagReader(settings.flag_service_url).fetch_source
    )

    stopping = Event()
    signal.signal(signal.SIGTERM, partial(handle_sigterm, stopping))

    # Read before the first connection, so that a restart with the flag on starts on HSL's feed.
    wanted = fetch_source()
    source = settings.start_source if wanted is None else wanted
    if wanted is None:
        log_event(LogEvent.FLAG_UNREAD)
    feed, running = start_feed(settings, health, metrics, event_log, source)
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
            feed, running = start_feed(settings, health, metrics, event_log, source)
        was_read = wanted is not None

    stop_feed(feed, running)
    client.flush(PRODUCER_FLUSH_SECONDS)
    health_server.shutdown()


if __name__ == "__main__":
    main()
