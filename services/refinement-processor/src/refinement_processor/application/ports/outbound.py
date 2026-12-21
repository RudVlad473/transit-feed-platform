"""What the use cases send out, as callables their caller supplies."""

from collections.abc import Callable

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

# Takes the kept reports (`key`, `payload`, `time_ms`), writes them out, and returns the query.
WriteCleanPositionsPort = Callable[[DataFrame], StreamingQuery]

# Takes the rows of one history table, writes them out, and returns the query.
WriteHistoryPort = Callable[[DataFrame], StreamingQuery]
