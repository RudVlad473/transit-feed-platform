"""Process wiring: the raw event log in, the Clean event log and the history out."""

import signal
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import partial
from threading import Event
from types import FrameType

from prometheus_client import CollectorRegistry
from pyspark.sql import SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from event_log_client.schema_registry import fetch_latest_schema
from refinement_processor.adapters.health import HealthState
from refinement_processor.adapters.inbound.kafka_stream import run_archive, run_live
from refinement_processor.adapters.outbound.iceberg.table import (
    HistoryTableEnum,
    create_history_tables,
    fetch_columns,
    write_history,
)
from refinement_processor.adapters.outbound.kafka.stream import write_clean_positions
from refinement_processor.adapters.outbound.kafka.topic_identity import (
    build_checkpoint_dir,
    load_earlier_checkpoint,
    topic_id,
)
from refinement_processor.adapters.outbound.query_progress.archive_progress import (
    ArchiveLossListener,
)
from refinement_processor.adapters.outbound.query_progress.drop_metrics import DropMetrics
from refinement_processor.adapters.outbound.query_progress.offsets_behind import (
    OffsetsBehindMetrics,
)
from refinement_processor.adapters.outbound.query_progress.progress_log import QueryProgressLog
from refinement_processor.adapters.outbound.query_progress.query_health import QueryHealthListener
from refinement_processor.application.archive_raw_records_service import archive_raw_records
from refinement_processor.application.clean_live_positions_service import clean_live_positions
from refinement_processor.log import LogEvent
from refinement_processor.settings import (
    ARCHIVE_RESTART_BACKOFF,
    STOP_POLL_SECONDS,
    TOPIC_ID_CHECK_SECONDS,
    Settings,
)
from refinement_processor.spark_session import create_session
from service_observability.health_server import health_response, serve_health
from service_observability.log_line import log_event


def utc_now() -> datetime:
    return datetime.now(UTC)


def archive_query_name(table: HistoryTableEnum) -> str:
    return f"archive-{table.short_name.replace('_', '-')}"


def _start_archive(
    spark: SparkSession, settings: Settings, table: HistoryTableEnum, topic: str
) -> tuple[StreamingQuery, str]:
    """Start the archive of `topic` into `table`: the one place an archive query is started.

    The topic's id and the latest value schema are read on every call, so a restarted query
    decodes with the schema registered when it starts. The checkpoint is the id's own, so a topic
    created again is read from its start. The tables are created here, where a history store that
    does not answer is retried. The answer is the query and the id it archives.
    """
    create_history_tables(spark)
    current_id = topic_id(settings, topic)
    table_dir = f"{settings.archive_checkpoint_dir}/{table.short_name}"
    earlier = load_earlier_checkpoint(table_dir, current_id)
    if earlier is not None:
        old_id, last_offset = earlier
        log_event(
            LogEvent.TOPIC_RECREATED,
            table=table,
            old_topic_id=old_id,
            new_topic_id=current_id,
            last_offset=last_offset,
        )
    raw = fetch_latest_schema(settings.schema_registry_url, topic)
    query = run_archive(
        spark,
        settings,
        topic,
        raw,
        current_id,
        partial(
            archive_raw_records,
            columns=fetch_columns(spark, table),
            write=partial(
                write_history,
                settings=settings,
                table=table,
                query_name=archive_query_name(table),
                checkpoint_dir=build_checkpoint_dir(table_dir, current_id),
            ),
        ),
    )
    return query, current_id


@dataclass
class ArchiveState:
    """One archive query as its supervision last left it."""

    table: HistoryTableEnum
    topic: str
    backoff: timedelta = ARCHIVE_RESTART_BACKOFF.first
    # On the supervision's clock.
    next_start: float = 0.0
    query: StreamingQuery | None = None
    topic_id: str = ""
    next_id_check: float = 0.0


def handle_archive(
    archive: ArchiveState,
    start: Callable[[HistoryTableEnum, str], tuple[StreamingQuery, str]],
    fetch_topic_id: Callable[[str], str],
    clock: Callable[[], float],
) -> None:
    """One turn of an archive query's supervision, which raises nothing of the archive's.

    A query that ended, or did not start, is started again after its backoff. A running query
    whose topic has a new id is stopped, and the next turn starts it on that id.
    """
    if archive.query is None:
        if clock() >= archive.next_start:
            try:
                archive.query, archive.topic_id = start(archive.table, archive.topic)
                archive.next_id_check = clock() + TOPIC_ID_CHECK_SECONDS
            except Exception as error:  # noqa: BLE001  # the archive never ends the process
                record_failure(archive, str(error), clock())
    elif not archive.query.isActive:
        made_progress = archive.query.lastProgress is not None
        record_failure(archive, str(archive.query.exception()), clock(), made_progress)
    elif clock() >= archive.next_id_check:
        archive.next_id_check = clock() + TOPIC_ID_CHECK_SECONDS
        try:
            if fetch_topic_id(archive.topic) != archive.topic_id:
                archive.query.stop()
                archive.query = None
        except Exception as error:  # noqa: BLE001  # Kafka may have no id for a deleted topic
            log_event(LogEvent.TOPIC_ID_CHECK_FAILED, table=archive.table, exception=str(error))


def record_failure(
    archive: ArchiveState, exception: str, now: float, made_progress: bool = False
) -> None:
    """Log an archive query that ended, or did not start, and set when its next start is due.

    The wait is the backoff, which doubles for the time after. A query that made progress waits
    the first one again.
    """
    if made_progress:
        archive.backoff = ARCHIVE_RESTART_BACKOFF.first
    log_event(LogEvent.ARCHIVE_QUERY_FAILED, table=archive.table, exception=exception)
    archive.query = None
    archive.next_start = now + archive.backoff.total_seconds()
    archive.backoff = min(archive.backoff * 2, ARCHIVE_RESTART_BACKOFF.longest)


def handle_sigterm(stop_requested: Event, signal_number: int, frame: FrameType | None) -> None:
    stop_requested.set()


def main() -> None:
    settings = Settings()
    thresholds = settings.load_cleaning_thresholds()
    health = HealthState(utc_now)
    registry = CollectorRegistry()

    # Before Spark: the JVM takes a while to start, and the probes have to reach a server meanwhile.
    health_server = serve_health(partial(health_response, health), registry, settings.health_port)

    raw = fetch_latest_schema(settings.schema_registry_url, settings.vehicle_position_topic)
    clean_schema = fetch_latest_schema(settings.schema_registry_url, settings.clean_topic)
    spark = create_session(settings)
    spark.streams.addListener(
        QueryHealthListener(
            health,
            DropMetrics(registry).record,
            # The gauge first, so a progress the log cannot read still sets it.
            [OffsetsBehindMetrics(registry).record, QueryProgressLog(utc_now()).record],
        )
    )
    spark.streams.addListener(
        ArchiveLossListener({archive_query_name(table): table for table in HistoryTableEnum})
    )

    query = run_live(
        spark,
        settings,
        raw,
        partial(
            clean_live_positions,
            thresholds=thresholds,
            write=partial(
                write_clean_positions, settings=settings, raw=raw, clean_schema=clean_schema
            ),
        ),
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
    fetch_topic_id = partial(topic_id, settings)
    log_event(
        LogEvent.PROCESSOR_STARTED,
        raw_topic=settings.vehicle_position_topic,
        clean_topic=settings.clean_topic,
    )

    stop_requested = Event()
    signal.signal(signal.SIGTERM, partial(handle_sigterm, stop_requested))
    while query.isActive and not stop_requested.is_set():
        for archive in archives:
            handle_archive(archive, start_archive, fetch_topic_id, time.monotonic)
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
