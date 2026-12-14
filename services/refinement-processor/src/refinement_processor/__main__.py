"""Process wiring: the raw event log in, the Clean event log and the history out."""

import signal
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import partial
from pathlib import Path
from threading import Event, Thread
from types import FrameType

from prometheus_client import CollectorRegistry
from pyspark.sql import SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.adapters.inbound.confluent_avro import decode_history, decode_positions
from refinement_processor.adapters.inbound.health_server import serve_health
from refinement_processor.adapters.inbound.kafka_stream import run, run_archive
from refinement_processor.adapters.outbound.confluent_avro import encode_clean_records
from refinement_processor.adapters.outbound.drop_metrics import DropMetrics
from refinement_processor.adapters.outbound.iceberg_table import (
    HistoryTableEnum,
    create_history_tables,
    fetch_columns,
    write_history,
)
from refinement_processor.adapters.outbound.kafka_stream import write_clean_records
from refinement_processor.adapters.outbound.query_health import QueryHealthListener
from refinement_processor.adapters.outbound.schema_registry import (
    latest_schema,
    raw_and_clean_schemas,
)
from refinement_processor.adapters.outbound.topic_identity import topic_id
from refinement_processor.adapters.spark_session import create_session
from refinement_processor.application.archive_raw_records import archive_raw_records
from refinement_processor.application.clean_live_positions import clean_live_positions
from refinement_processor.health import HealthState, health_response
from refinement_processor.log import LogEvent, log_event
from refinement_processor.settings import (
    ARCHIVE_RESTART_BACKOFF,
    STOP_POLL_SECONDS,
    Settings,
    load_cleaning_thresholds,
)


def utc_now() -> datetime:
    return datetime.now(UTC)


def _start_archive(
    spark: SparkSession, settings: Settings, table: HistoryTableEnum, topic: str
) -> StreamingQuery:
    """Start the archive of `topic` into `table`: the one place an archive query is started.

    The topic's id and the latest value schema are read on every call, so a restarted query
    decodes with the schema registered when it starts. The tables are created here, where a
    history store that does not answer is retried.
    """
    create_history_tables(spark)
    return run_archive(
        spark,
        settings,
        topic,
        partial(
            decode_history,
            raw=latest_schema(settings, topic),
            topic_id=topic_id(settings, topic),
        ),
        partial(archive_raw_records, columns=fetch_columns(spark, table)),
        partial(
            write_history,
            settings=settings,
            table=table,
            query_name=f"archive-{table.short_name.replace('_', '-')}",
            checkpoint_dir=f"{settings.archive_checkpoint_dir}/{table.short_name}",
        ),
    )


@dataclass
class ArchiveState:
    """One archive query as its supervision last left it."""

    table: HistoryTableEnum
    topic: str
    backoff: timedelta = ARCHIVE_RESTART_BACKOFF.first
    # On the supervision's clock.
    next_start: float = 0.0
    query: StreamingQuery | None = None


def handle_archive(
    archive: ArchiveState,
    start: Callable[[HistoryTableEnum, str], StreamingQuery],
    clock: Callable[[], float],
) -> None:
    """One turn of an archive query's supervision, which raises nothing of the archive's.

    A query that ended, or did not start, is logged and started again after its backoff. A query
    that made progress waits the first backoff again.
    """
    if archive.query is not None:
        if not archive.query.isActive:
            if archive.query.lastProgress is not None:
                archive.backoff = ARCHIVE_RESTART_BACKOFF.first
            _record_failure(archive, str(archive.query.exception()), clock())
    elif clock() >= archive.next_start:
        try:
            archive.query = start(archive.table, archive.topic)
        # Whatever the store, the registry or Kafka raises: the archive never ends the process.
        except Exception as error:  # noqa: BLE001
            _record_failure(archive, str(error), clock())


def _record_failure(archive: ArchiveState, exception: str, now: float) -> None:
    log_event(LogEvent.ARCHIVE_QUERY_FAILED, table=archive.table, exception=exception)
    archive.query = None
    archive.next_start = now + archive.backoff.total_seconds()
    archive.backoff = min(archive.backoff * 2, ARCHIVE_RESTART_BACKOFF.longest)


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
    # Started by the loop below, so the live path does not wait for the history store.
    archives = (
        []
        if settings.catalog_uri is None
        else [
            ArchiveState(HistoryTableEnum.POSITIONS, settings.vehicle_position_topic),
            ArchiveState(HistoryTableEnum.STOP_EVENTS, settings.stop_event_topic),
        ]
    )
    start_archive = partial(_start_archive, spark, settings)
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
        for archive in archives:
            handle_archive(archive, start_archive, time.monotonic)
        query.awaitTermination(STOP_POLL_SECONDS)
    if not stop_requested.is_set():
        # The query ended on its own: this raises the failure, so the process exits non-zero.
        query.awaitTermination()
    log_event(LogEvent.PROCESSOR_STOPPING)
    for active in spark.streams.active:
        active.stop()
    spark.stop()
    health_server.shutdown()


if __name__ == "__main__":
    main()
