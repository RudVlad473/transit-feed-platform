"""Process wiring: the raw event log in, the Clean event log out."""

import signal
from datetime import UTC, datetime
from functools import partial
from pathlib import Path
from threading import Event, Thread
from types import FrameType

from prometheus_client import CollectorRegistry

from refinement_processor.adapters.inbound.confluent_avro import decode_positions
from refinement_processor.adapters.inbound.health_server import serve_health
from refinement_processor.adapters.inbound.kafka_stream import run
from refinement_processor.adapters.outbound.confluent_avro import encode_clean_records
from refinement_processor.adapters.outbound.drop_metrics import DropMetrics
from refinement_processor.adapters.outbound.kafka_stream import write_clean_records
from refinement_processor.adapters.outbound.query_health import QueryHealthListener
from refinement_processor.adapters.outbound.schema_registry import raw_and_clean_schemas
from refinement_processor.adapters.spark_session import create_session
from refinement_processor.application.clean_live_positions import clean_live_positions
from refinement_processor.health import HealthState, health_response
from refinement_processor.log import LogEvent, log_event
from refinement_processor.settings import STOP_POLL_SECONDS, Settings, load_cleaning_thresholds


def utc_now() -> datetime:
    return datetime.now(UTC)


def main() -> None:
    settings = Settings()
    thresholds = load_cleaning_thresholds(Path(settings.project_settings_path))
    health = HealthState(utc_now)
    registry = CollectorRegistry()

    # Before Spark: the JVM takes a while to start, and the probes have to reach a server meanwhile.
    health_server = serve_health(partial(health_response, health), registry, settings.health_port)
    Thread(target=health_server.serve_forever, daemon=True).start()

    raw, clean_schema = raw_and_clean_schemas(settings)
    spark = create_session(settings)
    spark.streams.addListener(QueryHealthListener(health, DropMetrics(registry).record))

    query = run(
        spark,
        settings,
        partial(decode_positions, raw=raw),
        partial(clean_live_positions, thresholds=thresholds),
        lambda kept: write_clean_records(encode_clean_records(kept, raw, clean_schema), settings),
    )
    log_event(
        LogEvent.PROCESSOR_STARTED,
        raw_topic=settings.vehicle_position_topic,
        clean_topic=settings.clean_topic,
    )

    stop_requested = Event()

    def on_sigterm(signal_number: int, frame: FrameType | None) -> None:
        stop_requested.set()

    signal.signal(signal.SIGTERM, on_sigterm)
    while query.isActive and not stop_requested.is_set():
        query.awaitTermination(STOP_POLL_SECONDS)
    if not stop_requested.is_set():
        # The query ended on its own: this raises the failure, so the process exits non-zero.
        query.awaitTermination()
    log_event(LogEvent.PROCESSOR_STOPPING)
    query.stop()
    spark.stop()
    health_server.shutdown()


if __name__ == "__main__":
    main()
