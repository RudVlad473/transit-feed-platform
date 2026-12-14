"""The archive: every record of a topic becomes a row of its history table, unchanged.

No cleaning rule, no filter and no watermark: a Duplicate, a Late report and a record nobody
could read are all rows.
"""

from collections.abc import Sequence

from pyspark.sql import DataFrame


def archive_raw_records(decoded: DataFrame, columns: Sequence[str]) -> DataFrame:
    """The table's `columns` of each record, in the table's order.

    A field of the value schema that the table has no column for is left out.
    """
    return decoded.select(*columns)
