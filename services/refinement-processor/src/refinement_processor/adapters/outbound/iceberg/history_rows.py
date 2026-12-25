"""The history reader's access to the lake: DuckDB over the Iceberg catalog, reads only.

No Spark: the processor's other Iceberg modules run their SQL in a Spark session, which this
process does not have.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from urllib.parse import urlsplit

import duckdb

from refinement_processor.domain.past_moment import (
    EndedHalt,
    HaltRead,
    Halts,
    PositionRow,
    RunningHalt,
)
from refinement_processor.domain.recording_gaps import (
    INGEST_BUCKET_MS,
    IngestBucket,
    IngestScan,
)
from refinement_processor.settings import DUCKDB, Settings

# The rows turned into Python objects at a time, so the column arrays and all their objects are
# never held together (C-046, "What was tried on this machine first").
ROWS_PER_SLICE = 20_000
# How far before the first Ingest time of a window, or the newest append time of a scan, a row to
# be read may have been appended.
APPENDED_SLACK = timedelta(seconds=10)
EPOCH = datetime(1970, 1, 1, tzinfo=UTC)


def _read_query(name: str) -> str:
    # As adapters/sql_query.py loads a query; that module imports Spark.
    return Path(__file__).with_name(name).read_text(encoding="utf-8")


def connect_lake(settings: Settings) -> duckdb.DuckDBPyConnection:
    """A database with the history catalog attached as `lake`.

    The extensions come from the image: nothing is installed or loaded by itself. A missing
    setting raises.
    """
    if (
        settings.catalog_uri is None
        or settings.s3_endpoint is None
        or settings.aws_access_key_id is None
        or settings.aws_secret_access_key is None
    ):
        raise ValueError(
            "CATALOG_URI, S3_ENDPOINT, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY must be set"
        )
    store = urlsplit(settings.s3_endpoint)
    connection = duckdb.connect(
        config={
            "extension_directory": DUCKDB.extension_directory,
            "autoinstall_known_extensions": False,
            "autoload_known_extensions": False,
            "temp_directory": DUCKDB.temp_directory,
            # Both hold for the whole database, whichever cursor runs a query.
            "threads": DUCKDB.threads,
            "memory_limit": DUCKDB.memory_limit,
        }
    )
    # A key reaches the database only as a bound parameter, never as part of a statement's text.
    for statement, value in (
        ("SET VARIABLE key_id = ?", settings.aws_access_key_id),
        ("SET VARIABLE secret = ?", settings.aws_secret_access_key.get_secret_value()),
        ("SET VARIABLE s3_host = ?", store.netloc),
        ("SET VARIABLE s3_use_ssl = ?", store.scheme == "https"),
        ("SET VARIABLE catalog_uri = ?", settings.catalog_uri),
    ):
        connection.execute(statement, [value])
    connection.execute(_read_query("attach_lake.sql"))
    return connection


def fetch_halt_rows(connection: duckdb.DuckDBPyConnection, read: HaltRead) -> Halts:
    """The halts running at the moment and those ended in the trail, paired by halt_rows.sql.

    Each call has a cursor of its own, as fetch_position_rows has.
    """
    ingest_from = EPOCH + timedelta(milliseconds=read.ingest_from_ms)
    parameters = {
        "appended_from": ingest_from - APPENDED_SLACK,
        "ingest_from": ingest_from,
        "ingest_to": EPOCH + timedelta(milliseconds=read.ingest_to_ms),
        "at_ms": read.at_ms,
        "ended_from_ms": read.ended_from_ms,
        "max_event_ahead_ms": read.max_event_ahead_ms,
    }
    with connection.cursor() as cursor:
        rows = cursor.execute(_read_query("halt_rows.sql"), parameters).fetchall()
    running: list[RunningHalt] = []
    ended: list[EndedHalt] = []
    for operator_id, vehicle_number, mode, arrival_ms, departure_ms, latitude, longitude in rows:
        if departure_ms is None:
            running.append(
                RunningHalt(operator_id, vehicle_number, mode, arrival_ms, latitude, longitude)
            )
        else:
            ended.append(
                EndedHalt(
                    operator_id,
                    vehicle_number,
                    mode,
                    arrival_ms,
                    departure_ms,
                    latitude,
                    longitude,
                )
            )
    return Halts(tuple(running), tuple(ended))


def fetch_ingest_buckets(
    connection: duckdb.DuckDBPyConnection, appended_after_ms: int | None
) -> IngestScan:
    """The buckets of the positions appended after `appended_after_ms`, of every one with none.

    It reads again from a little before that time, which a bucket merged twice does not change, so
    a row appended in the same instant as the newest one scanned is not missed. Each call has a
    cursor of its own: in DuckDB calls from two threads on one connection wait for each other.
    """
    appended_from = (
        EPOCH
        if appended_after_ms is None
        else EPOCH + timedelta(milliseconds=appended_after_ms) - APPENDED_SLACK
    )
    parameters = {"appended_from": appended_from, "bucket_ms": INGEST_BUCKET_MS}
    with connection.cursor() as cursor:
        rows = cursor.execute(_read_query("ingest_buckets.sql"), parameters).fetchall()
    return IngestScan(
        tuple(IngestBucket(start_ms, first_ms, last_ms) for start_ms, first_ms, last_ms, _ in rows),
        max((appended_to_ms for *_, appended_to_ms in rows), default=None),
    )


def fetch_position_rows(
    connection: duckdb.DuckDBPyConnection, ingest_from_ms: int, ingest_to_ms: int
) -> Iterator[PositionRow]:
    """The positions ingested in the window, one Vehicle's rows together in arrival order.

    Each call has a cursor of its own: a second query on a shared connection drops the first
    one's result.
    """
    ingest_from = EPOCH + timedelta(milliseconds=ingest_from_ms)
    parameters = {
        "appended_from": ingest_from - APPENDED_SLACK,
        "ingest_from": ingest_from,
        "ingest_to": EPOCH + timedelta(milliseconds=ingest_to_ms),
    }
    with connection.cursor() as cursor:
        # A column with a null comes as a masked array, whose tolist() gives None there.
        columns = list(
            cursor.execute(_read_query("position_rows.sql"), parameters).fetchnumpy().values()
        )
    for start in range(0, len(columns[0]), ROWS_PER_SLICE):
        yield from zip(
            *(column[start : start + ROWS_PER_SLICE].tolist() for column in columns), strict=True
        )
