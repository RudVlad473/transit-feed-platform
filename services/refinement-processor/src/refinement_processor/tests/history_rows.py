"""Prints the rows of the table named by the first argument, one JSON object per line.

`Platform.history_rows` of conftest.py hands this script to the Python of the processor's image,
so the tables are read through the image's own Spark and catalog. It is run as `python - <table>`.
"""

import sys

from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings


def print_rows(table: str) -> None:
    spark = create_session(Settings())
    # A null column is printed as null, not left out, so a case can tell it from a missing one.
    row = F.to_json(F.struct("*"), {"ignoreNullFields": "false"})
    for line in spark.read.table(table).select(row).collect():
        print(line[0])
    spark.stop()


if __name__ == "__main__":
    print_rows(sys.argv[1])
