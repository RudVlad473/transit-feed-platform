"""All configuration (Constitution Section 1).

`Settings` is read once in `__main__` from environment variables, whose names are the upper-case
field names with no service prefix. The module-level values are fixed in code, and the cleaning
thresholds and the kept days are read from project.toml.
"""

import tomllib
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

from refinement_processor.domain.cleaning_rules import MILLISECONDS_PER_SECOND, CleaningThresholds
from refinement_processor.domain.past_moment import MomentWindow
from refinement_processor.domain.recording_gaps import INGEST_BUCKET_MS


@dataclass(frozen=True)
class SparkSessionSettings:
    master: str
    shuffle_partitions: int
    state_store_provider: str
    # Spark's warehouse and local directories.
    scratch_dir: str


# One query in one JVM (docs/spikes/SPIKE-06-pyspark-live-cleaning.md). One shuffle partition per
# core, so a batch fits its trigger (docs/engineering-practices/PERFORMANCE.md). A checkpoint keeps
# the partition count it started with. The driver's memory is set in the Dockerfile through
# PYSPARK_SUBMIT_ARGS, because the JVM is already running when a session is built.
SPARK_SESSION = SparkSessionSettings(
    master="local[2]",
    shuffle_partitions=2,
    state_store_provider="org.apache.spark.sql.execution.streaming.state.RocksDBStateStoreProvider",
    scratch_dir="/tmp",  # noqa: S108  # the pod mounts a volume there
)

# The options only the upkeep's session takes: its sort's shuffle and spill files are compressed
# with zstd in place of Spark's default lz4, so they take less of the pod's /tmp
# (docs/spikes/C-046-history-read-path.md, "What changes").
UPKEEP_SESSION_OPTIONS = {"spark.io.compression.codec": "zstd"}


@dataclass(frozen=True)
class MicroBatchSettings:
    max_offsets: int
    trigger_interval: str


@dataclass(frozen=True)
class DuckDbSettings:
    # Where the image holds the extensions; DuckDB looks under <version>/<platform>/ inside it.
    extension_directory: str
    temp_directory: str
    threads: int
    memory_limit: str


# The history reader's database, as C-046 ran it: threads at the pod's CPU limit, and DuckDB's own
# memory limit well under the pod's (docs/spikes/C-046-history-read-path.md, "Setup").
DUCKDB = DuckDbSettings(
    extension_directory="/app/duckdb-extensions",
    temp_directory="/tmp/duckdb",  # noqa: S108  # the pod mounts a volume at /tmp
    threads=2,
    memory_limit="256MB",
)

# The offset bound keeps a batch small while the processor catches up; the spike read without one.
MICRO_BATCH = MicroBatchSettings(max_offsets=10_000, trigger_interval="1 second")

# Each archive query's bound and trigger (docs/spikes/SPIKE-05-iceberg-seams.md, Decisions).
ARCHIVE_MICRO_BATCH = MicroBatchSettings(max_offsets=500_000, trigger_interval="1 minute")

# The query whose progress is the process's health; every other query is supervised apart.
LIVE_QUERY_NAME = "live-cleaning"


@dataclass(frozen=True)
class BackoffSettings:
    first: timedelta
    longest: timedelta


# The wait before an archive query that ended, or did not start, is started again; it doubles.
ARCHIVE_RESTART_BACKOFF = BackoffSettings(
    first=timedelta(seconds=5), longest=timedelta(seconds=300)
)

TOPIC_DESCRIBE_TIMEOUT = timedelta(seconds=30)

# How often each running archive query's topic id is compared with the topic's.
TOPIC_ID_CHECK_SECONDS = 30

# The longest the query may go without a progress or idle event before the pod is restarted.
LIVENESS_TIMEOUT = timedelta(seconds=120)

# How often the wait for the query is interrupted to see whether the process was told to stop.
STOP_POLL_SECONDS = 1

Port = Annotated[int, Field(ge=1, le=65535)]
NonEmpty = Annotated[str, Field(min_length=1)]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(frozen=True)

    kafka_bootstrap_servers: NonEmpty
    schema_registry_url: NonEmpty
    vehicle_position_topic: str = "hfp.vehicle-position.v1"
    clean_topic: str = "hfp.vehicle-position.clean.v1"
    stop_event_topic: str = "hfp.stop-event.v1"
    checkpoint_dir: str = "/var/lib/refinement-processor/checkpoint"
    health_port: Port = 8080
    # Where the history reader answers past moments.
    history_api_port: Port = 8000
    # How many moments the reader answers at a time, and what a refused request is told to wait
    # (docs/adr/tech/0023-history-read-path.md, "Capacity"). The wait is console-server's own for
    # an unreachable reader.
    history_concurrency: Annotated[int, Field(ge=1)] = 1
    history_retry_after_seconds: Annotated[int, Field(ge=1)] = 5
    # How often the reader scans the newly appended rows. The ADR counts this period into
    # console-server's retention: a longer one opens a band no source answers.
    history_refresh_seconds: Annotated[int, Field(ge=1)] = 10
    project_settings_path: str = "project.toml"
    # The history's catalog and the object store behind it. With a catalog, the endpoint and both
    # keys are required; the store's clients read the keys from the environment themselves.
    catalog_uri: str | None = None
    s3_endpoint: str | None = None
    history_warehouse: str = "s3://history"
    # The archive queries' checkpoints, one folder per table; the pod mounts its claim there.
    archive_checkpoint_dir: str = "/var/lib/refinement-processor/archive"
    archive_trigger_interval: str = ARCHIVE_MICRO_BATCH.trigger_interval
    aws_access_key_id: str | None = None
    aws_secret_access_key: SecretStr | None = None

    def load_history_days(self) -> int:
        """Read `[history] days`, the complete days kept; a missing or mistyped key raises."""
        with Path(self.project_settings_path).open("rb") as file:
            document: dict[str, object] = tomllib.load(file)
        return _HistoryFile.model_validate(document).history.days

    def load_history_gap_seconds(self) -> int:
        """Read `[history] gap_seconds`, which must be longer than a bucket of Ingest time; a
        missing or mistyped key raises."""
        with Path(self.project_settings_path).open("rb") as file:
            document: dict[str, object] = tomllib.load(file)
        return _GapFile.model_validate(document).history.gap_seconds

    def load_moment_window(self) -> MomentWindow:
        """Read `[trail]`'s length, spacing and count, `[history]`'s warm-up, look-ahead and halt
        look-back and `[vehicle] age_limit_seconds`; a missing or mistyped key raises."""
        with Path(self.project_settings_path).open("rb") as file:
            document: dict[str, object] = tomllib.load(file)
        project = _MomentFile.model_validate(document)
        return MomentWindow(
            trail_ms=project.trail.seconds * MILLISECONDS_PER_SECOND,
            warmup_ms=project.history.warmup_seconds * MILLISECONDS_PER_SECOND,
            lookahead_ms=project.history.lookahead_seconds * MILLISECONDS_PER_SECOND,
            point_spacing_ms=project.trail.point_spacing_seconds * MILLISECONDS_PER_SECOND,
            max_points=project.trail.max_points,
            age_limit_ms=project.vehicle.age_limit_seconds * MILLISECONDS_PER_SECOND,
            halt_lookback_ms=project.history.halt_lookback_seconds * MILLISECONDS_PER_SECOND,
        )

    def load_cleaning_thresholds(self) -> CleaningThresholds:
        """Read `[cleaning]` and `[trail] max_gap_seconds`; a missing or mistyped key raises."""
        with Path(self.project_settings_path).open("rb") as file:
            document: dict[str, object] = tomllib.load(file)
        project = _ProjectFile.model_validate(document)
        return CleaningThresholds(
            max_event_ahead_seconds=project.cleaning.max_event_ahead_seconds,
            max_event_behind_seconds=project.cleaning.max_event_behind_seconds,
            max_gap_seconds=project.trail.max_gap_seconds,
            max_speed_ms=project.cleaning.max_speed_ms,
            max_repeat_seconds=project.cleaning.max_repeat_seconds,
        )


class _CleaningTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    max_event_ahead_seconds: int
    max_event_behind_seconds: int
    max_speed_ms: float
    max_repeat_seconds: int


class _TrailTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    max_gap_seconds: int


class _ProjectFile(BaseModel):
    """The two tables of project.toml the processor reads; the other keys are the console's."""

    model_config = ConfigDict(frozen=True)

    cleaning: _CleaningTable
    trail: _TrailTable


class _MomentTrailTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    seconds: int
    point_spacing_seconds: int
    max_points: Annotated[int, Field(ge=1)]


class _MomentHistoryTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    warmup_seconds: int
    lookahead_seconds: int
    halt_lookback_seconds: int


class _MomentVehicleTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    age_limit_seconds: int


class _MomentFile(BaseModel):
    """What the history reader reads of project.toml besides the cleaning thresholds."""

    model_config = ConfigDict(frozen=True)

    trail: _MomentTrailTable
    history: _MomentHistoryTable
    vehicle: _MomentVehicleTable


class _GapHistoryTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    # A gap is looked for between two buckets only, so none shorter than a bucket is seen.
    gap_seconds: Annotated[int, Field(gt=INGEST_BUCKET_MS // MILLISECONDS_PER_SECOND)]


class _GapFile(BaseModel):
    """The gap limit of project.toml; the upkeep, which reads `[history]` too, does not take it."""

    model_config = ConfigDict(frozen=True)

    history: _GapHistoryTable


class _HistoryTable(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True)

    days: int


class _HistoryFile(BaseModel):
    """The one table of project.toml the upkeep reads besides the settings above."""

    model_config = ConfigDict(frozen=True)

    history: _HistoryTable
