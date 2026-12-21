"""The archive: every record of a topic becomes a row of its history table, unchanged.

No cleaning rule, no filter and no watermark: a Duplicate, a Late report and a record nobody
could read are all rows.
"""

from collections.abc import Sequence

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.application.ports.outbound import WriteHistoryPort


def archive_raw_records(
    decoded: DataFrame, columns: Sequence[str], write: WriteHistoryPort
) -> StreamingQuery:
    """Hand `write` each record's table `columns`, in the table's order, and return its query.

    A field of the value schema that the table has no column for is left out.
    """
    return write(decoded.select(*columns))
