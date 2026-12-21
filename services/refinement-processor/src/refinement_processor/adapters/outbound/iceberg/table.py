"""The history's Iceberg tables: their definition, and the streaming sink that appends to them."""

from enum import StrEnum

from pyspark.sql import DataFrame, SparkSession
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.adapters.sql_query import run_sql_script
from refinement_processor.settings import Settings


class HistoryTableEnum(StrEnum):
    """The history's tables, as `create_history_tables.sql` names them."""

    POSITIONS = "lake.history.positions"
    STOP_EVENTS = "lake.history.stop_events"

    @property
    def short_name(self) -> str:
        return self.value.rsplit(".", 1)[1]


def create_history_tables(spark: SparkSession) -> None:
    run_sql_script(spark, __file__, "create_history_tables.sql")


def fetch_columns(spark: SparkSession, table: str) -> list[str]:
    """The columns the table has in the catalog now, in the order a row has to hold them."""
    return spark.table(table).columns


def write_history(
    frame: DataFrame, settings: Settings, table: str, query_name: str, checkpoint_dir: str
) -> StreamingQuery:
    """Append the rows to the table, one snapshot per trigger that found any.

    Iceberg's own sink records the query and the batch in the snapshot, so a batch replayed
    after a restart is not appended twice.
    """
    return (
        frame.writeStream.queryName(query_name)
        .format("iceberg")
        .outputMode("append")
        .option("checkpointLocation", checkpoint_dir)
        # A batch can hold two days' records, and a streaming write does not sort them by day.
        .option("fanout-enabled", "true")
        .trigger(processingTime=settings.archive_trigger_interval)
        .toTable(table)
    )
