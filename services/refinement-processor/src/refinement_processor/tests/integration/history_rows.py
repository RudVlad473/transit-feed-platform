"""Answers each table name read from standard input with that table's rows, until the input ends.

`HistoryReader` of history_reader.py hands this script to the Python of the processor's image, so
the tables are read through the image's own Spark and catalog. An answer is one line of standard
output: `{"rows": [...]}`, or `{"error": "<traceback>"}` for a read that failed.
"""

import json
import sys
import traceback

from pyspark.sql import functions as F  # noqa: N812  # the alias pyspark documents

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings


def serve_rows() -> None:
    spark = create_session(Settings())
    # The session outlives many reads, and the catalog would answer a later one from the table it
    # loaded for an earlier one, without the commits made since.
    spark.conf.set("spark.sql.catalog.lake.cache-enabled", "false")
    # A null column is printed as null, not left out, so a case can tell it from a missing one.
    row = F.to_json(F.struct("*"), {"ignoreNullFields": "false"})
    for request in sys.stdin:
        try:
            lines = spark.read.table(request.strip()).select(row).collect()
            answer = '{"rows": [' + ",".join(line[0] for line in lines) + "]}"
        except Exception:  # noqa: BLE001  # every failure of a read goes back to who asked
            answer = json.dumps({"error": traceback.format_exc()})
        print(answer, flush=True)
    spark.stop()


if __name__ == "__main__":
    serve_rows()
