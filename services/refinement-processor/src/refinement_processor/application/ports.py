"""What the use case needs from outside, as callables its caller supplies."""

from collections.abc import Callable

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

# The raw reports as a streaming frame with the columns of `domain.vehicle_cleaning_processor`'s
# INPUT_COLUMNS, and `decodable`, true for a report that could be read.
ReadPositions = Callable[[], DataFrame]
# Takes the kept reports (`key`, `payload`, `time_ms`), writes them out, and returns the query.
WritePositions = Callable[[DataFrame], StreamingQuery]
