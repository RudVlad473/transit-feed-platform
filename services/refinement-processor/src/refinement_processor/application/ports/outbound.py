"""What the use case sends out, as callables its caller supplies."""

from collections.abc import Callable

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

# Takes the kept reports (`key`, `payload`, `time_ms`), writes them out, and returns the query.
WritePositions = Callable[[DataFrame], StreamingQuery]

# Takes the rows of one history table, writes them out, and returns the query.
WriteHistory = Callable[[DataFrame], StreamingQuery]
