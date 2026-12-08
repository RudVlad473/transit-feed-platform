"""All configuration (Constitution Section 1).

`Settings` is read once in `__main__` from environment variables, whose names are the upper-case
field names with no service prefix. The module-level values are fixed in code, and the cleaning
thresholds are read from project.toml.
"""

import tomllib
from datetime import timedelta
from pathlib import Path
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from refinement_processor.domain.cleaning_rules import CleaningThresholds

# One query in one JVM (docs/spikes/SPIKE-06-pyspark-live-cleaning.md). Two shuffle partitions, one
# per core, so a batch fits its trigger (docs/engineering-practices/PERFORMANCE.md). A checkpoint
# keeps the partition count it started with.
SPARK_MASTER = "local[2]"
SPARK_SHUFFLE_PARTITIONS = 2
STATE_STORE_PROVIDER = "org.apache.spark.sql.execution.streaming.state.RocksDBStateStoreProvider"
# Spark's warehouse and local directories; the pod's root filesystem is read-only and /tmp is not.
SPARK_SCRATCH_DIR = "/tmp"  # noqa: S108  # the pod mounts a volume there
# The driver's memory is set in the Dockerfile through PYSPARK_SUBMIT_ARGS,
# because the JVM is already running when a session is built.

# Bounds a batch while the processor catches up; the spike read without a bound.
MAX_OFFSETS_PER_TRIGGER = 10_000
TRIGGER_INTERVAL = "1 second"

# The longest the query may go without a progress or idle event before the pod is restarted.
LIVENESS_TIMEOUT = timedelta(seconds=120)

Port = Annotated[int, Field(ge=1, le=65535)]
NonEmpty = Annotated[str, Field(min_length=1)]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(frozen=True)

    kafka_bootstrap_servers: NonEmpty
    schema_registry_url: NonEmpty
    vehicle_position_topic: str = "hfp.vehicle-position.v1"
    clean_topic: str = "hfp.vehicle-position.clean.v1"
    checkpoint_dir: str = "/var/lib/refinement-processor/checkpoint"
    health_port: Port = 8080
    project_settings_path: str = "project.toml"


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


def load_cleaning_thresholds(path: Path) -> CleaningThresholds:
    """Read `[cleaning]` and `[trail] max_gap_seconds`; a missing or mistyped key raises."""
    with path.open("rb") as file:
        document: dict[str, object] = tomllib.load(file)
    project = _ProjectFile.model_validate(document)
    return CleaningThresholds(
        max_event_ahead_seconds=project.cleaning.max_event_ahead_seconds,
        max_event_behind_seconds=project.cleaning.max_event_behind_seconds,
        max_gap_seconds=project.trail.max_gap_seconds,
        max_speed_ms=project.cleaning.max_speed_ms,
        max_repeat_seconds=project.cleaning.max_repeat_seconds,
    )
