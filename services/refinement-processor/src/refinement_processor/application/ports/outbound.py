"""What the use cases send out, as callables their caller supplies."""

from collections.abc import Callable, Iterator

from pyspark.sql import DataFrame
from pyspark.sql.streaming.query import StreamingQuery

from refinement_processor.domain.past_moment import HaltRead, Halts, PositionRow
from refinement_processor.domain.recording_gaps import IngestScan

# Takes the kept reports (`key`, `payload`, `time_ms`), writes them out, and returns the query.
WriteCleanPositionsPort = Callable[[DataFrame], StreamingQuery]

# Takes the rows of one history table, writes them out, and returns the query.
WriteHistoryPort = Callable[[DataFrame], StreamingQuery]

# Takes the first and last Ingest time of a window, in milliseconds, both inside it, and gives its
# position rows: one Vehicle's rows together, in the order they arrived.
FetchPositionRowsPort = Callable[[int, int], Iterator[PositionRow]]
# The halts running at the moment and those that ended in the trail before it.
FetchHaltRowsPort = Callable[[HaltRead], Halts]
# Takes an append time in milliseconds, or none, and gives the buckets of Ingest time of the
# positions appended after it (every position with none), with the newest append time among them.
FetchIngestBucketsPort = Callable[[int | None], IngestScan]
