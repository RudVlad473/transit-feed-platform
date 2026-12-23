"""The history upkeep's statements for one table, each safe to repeat."""

from datetime import UTC, date, datetime, time, timedelta
from time import monotonic

from pyspark.sql import SparkSession

from refinement_processor.adapters.sql_query import run_sql_file
from refinement_processor.log import LogEvent
from service_observability.log_line import log_event


def run_upkeep(spark: SparkSession, table: str, run_date: date, cutoff: datetime) -> None:
    """Delete the days before `cutoff`, set the row-group size, compact `run_date`, then tidy.

    Every statement leaves the table as it found it when there is nothing left for it to do, so a
    run that stopped half way is finished by running it again with the same arguments. The files
    of the days deleted here are removed one run later: the snapshots kept still name them.
    """
    day_start = datetime.combine(run_date, time.min, tzinfo=UTC)
    on_table: dict[str, object] = {"table": str(table)}
    steps = (
        ("delete_expired_days", on_table | {"cutoff": cutoff}),
        # Before compact_day, so the files it writes already have the smaller row groups.
        ("set_row_group_size", on_table),
        ("compact_day", on_table | {"day_start": day_start, "day_end": day_start + timedelta(1)}),
        ("rewrite_manifests", on_table),
        ("expire_snapshots", on_table),
        ("remove_orphan_files", on_table),
    )
    for step, args in steps:
        started = monotonic()
        run_sql_file(spark, __file__, f"{step}.sql", args)
        log_event(
            LogEvent.UPKEEP_STEP,
            table=str(table),
            step=step,
            seconds=f"{monotonic() - started:.1f}",
        )
