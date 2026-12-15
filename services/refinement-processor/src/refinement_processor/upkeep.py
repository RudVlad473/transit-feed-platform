"""The history upkeep: `python -m refinement_processor.upkeep [--date YYYY-MM-DD]`.

Keeps the history tables to the days `[history] days` of project.toml names, compacted, with their
old snapshots expired. The date is the day the upkeep is run for, yesterday in UTC when it is not
given; the cutoff is computed from it, so a run for a past date deletes nothing a run for it did
not. It needs the processor's environment, the catalog and the store's keys included.
"""

import argparse
import sys
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from refinement_processor.adapters.outbound.history_upkeep import run_upkeep
from refinement_processor.adapters.outbound.iceberg_table import HistoryTableEnum
from refinement_processor.adapters.spark_session import create_session
from refinement_processor.domain.history_retention import expired_before
from refinement_processor.settings import Settings, load_history_days


def parse_run_date(arguments: Sequence[str], today: date) -> date:
    """The `--date` argument, or the day before `today`; a date that is not YYYY-MM-DD exits."""
    parser = argparse.ArgumentParser(prog="refinement_processor.upkeep")
    parser.add_argument("--date", type=date.fromisoformat, default=today - timedelta(days=1))
    run_date: date = parser.parse_args(arguments).date
    return run_date


def main() -> None:
    settings = Settings()
    if settings.catalog_uri is None:
        raise ValueError("CATALOG_URI is not set: there is no history to keep")
    run_date = parse_run_date(sys.argv[1:], datetime.now(UTC).date())
    cutoff = expired_before(run_date, load_history_days(Path(settings.project_settings_path)))
    spark = create_session(settings)
    try:
        for table in HistoryTableEnum:
            run_upkeep(spark, table, run_date, cutoff)
    finally:
        spark.stop()


if __name__ == "__main__":
    main()
