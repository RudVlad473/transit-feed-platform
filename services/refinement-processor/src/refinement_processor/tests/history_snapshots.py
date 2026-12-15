"""Gives each table named after the first argument that many more snapshots, one row each.

`Platform.create_snapshots` of conftest.py hands this script to the Python of the processor's
image, so the commits go through the image's own Spark and catalog. It is run as
`python - <count> <table>...`. Each row is a copy of one row the table holds, stamped a day before
the cutoff of the upkeep the case runs, so that run deletes every row this script wrote.
"""

import sys
from collections.abc import Sequence
from datetime import UTC, datetime

from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings

APPENDED_TIME = datetime(2026, 12, 1, 12, tzinfo=UTC)
# No case publishes to a topic of this id, so no case counts these rows as its own.
TOPIC_ID = "filler-rows-of-the-upkeep-case"


def append_snapshots(count: int, tables: Sequence[str]) -> None:
    spark = create_session(Settings())
    for table in tables:
        existing = spark.read.table(table).limit(1)
        row = spark.createDataFrame(existing.collect(), existing.schema)
        filler = row.withColumn("appended_time", F.lit(APPENDED_TIME)).withColumn(
            "kafka_topic_id", F.lit(TOPIC_ID)
        )
        for _ in range(count):
            filler.writeTo(table).append()
    spark.stop()


if __name__ == "__main__":
    append_snapshots(int(sys.argv[1]), sys.argv[2:])
